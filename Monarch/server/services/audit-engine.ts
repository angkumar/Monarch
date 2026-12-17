import { and, eq } from 'drizzle-orm';
import {
  auditFindings,
  auditRuns,
  businesses,
  contractItems,
  contracts,
  customers,
  documents,
  findingEvents,
  invoiceItems,
  invoices,
  purchaseOrderItems,
  purchaseOrders,
  vendors,
  workRecords,
} from '../db/schema';
import { db, newId, nowIso } from '../db';
import { computeLineTotalCents, formatMoney, formatQuantity } from '@shared/money';
import type { FindingClassification, Severity } from '@shared/schemas';
import { addDays, diffDays, safeJson } from '../lib/http';

const ENGINE_VERSION = '1.0';
const DOC_THRESHOLD_CENTS = 50_000;

type InvoiceRow = typeof invoices.$inferSelect;
type InvoiceItemRow = typeof invoiceItems.$inferSelect;
type PurchaseOrderRow = typeof purchaseOrders.$inferSelect;
type PurchaseOrderItemRow = typeof purchaseOrderItems.$inferSelect;
type ContractRow = typeof contracts.$inferSelect;
type ContractItemRow = typeof contractItems.$inferSelect;
type WorkRecordRow = typeof workRecords.$inferSelect;
type DocumentRow = typeof documents.$inferSelect;

interface AuditContext {
  business: typeof businesses.$inferSelect;
  invoices: InvoiceRow[];
  itemsByInvoice: Map<string, InvoiceItemRow[]>;
  vendorNames: Map<string, string>;
  purchaseOrders: PurchaseOrderRow[];
  poItemsByOrder: Map<string, PurchaseOrderItemRow[]>;
  contracts: ContractRow[];
  contractItemsByContract: Map<string, ContractItemRow[]>;
  workRecords: WorkRecordRow[];
  documentsByInvoice: Map<string, DocumentRow[]>;
}

interface DraftFinding {
  fingerprint: string;
  ruleId: string;
  classification: FindingClassification;
  severity: Severity;
  confidence: number;
  title: string;
  explanation: string;
  recommendation: string;
  expectedCents: number | null;
  actualCents: number | null;
  differenceCents: number | null;
  evidence: unknown;
}

interface RuleCounters {
  duplicateChecks: number;
  quantityComparisons: number;
  priceComparisons: number;
  mathChecks: number;
  documentationChecks: number;
  lineItemChecks: number;
}

interface Match<T> {
  row: T;
  score: number;
}

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'this',
  'that',
  'invoice',
  'receipt',
  'bill',
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
  'jan',
  'feb',
  'mar',
  'apr',
  'jun',
  'jul',
  'aug',
  'sep',
  'sept',
  'oct',
  'nov',
  'dec',
  'services',
  'service',
  'fees',
  'fee',
  'charge',
  'charges',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token) && !/^\d+$/.test(token))
    .map((token) => (token.endsWith('s') && token.length > 3 ? token.slice(0, -1) : token));
}

/** Containment score: how much of the shorter description is in the longer. */
export function descriptionSimilarity(left: string, right: string): number {
  const a = new Set(tokenize(left));
  const b = new Set(tokenize(right));
  if (a.size === 0 || b.size === 0) return 0;
  let overlap = 0;
  for (const token of a) if (b.has(token)) overlap += 1;
  const base = overlap / Math.min(a.size, b.size);
  const normalizedA = [...a].sort().join(' ');
  const normalizedB = [...b].sort().join(' ');
  const bonus = normalizedA === normalizedB ? 1 : normalizedA.includes(normalizedB) || normalizedB.includes(normalizedA) ? 0.15 : 0;
  return Math.min(1, base * 0.9 + bonus);
}

function bestMatch<T>(rows: T[], description: string, getText: (row: T) => string): Match<T> | null {
  let best: Match<T> | null = null;
  for (const row of rows) {
    const score = descriptionSimilarity(description, getText(row));
    if (!best || score > best.score) best = { row, score };
  }
  return best && best.score >= 0.4 ? best : null;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) return Math.round(((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2);
  return sorted[middle] ?? 0;
}

function normalizeNumber(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function roundPercent(value: number): number {
  return Math.round(value * 1000) / 10;
}

function loadContext(businessId: string): AuditContext {
  const business = db.select().from(businesses).where(eq(businesses.id, businessId)).get();
  if (!business) throw new Error('Business not found');
  const invoiceRows = db.select().from(invoices).where(eq(invoices.businessId, businessId)).all();
  const itemRows = db.select().from(invoiceItems).where(eq(invoiceItems.businessId, businessId)).all();
  const vendorRows = db.select().from(vendors).where(eq(vendors.businessId, businessId)).all();
  const poRows = db.select().from(purchaseOrders).where(eq(purchaseOrders.businessId, businessId)).all();
  const poItemRows = db
    .select()
    .from(purchaseOrderItems)
    .where(eq(purchaseOrderItems.businessId, businessId))
    .all();
  const contractRows = db.select().from(contracts).where(eq(contracts.businessId, businessId)).all();
  const contractItemRows = db
    .select()
    .from(contractItems)
    .where(eq(contractItems.businessId, businessId))
    .all();
  const workRows = db.select().from(workRecords).where(eq(workRecords.businessId, businessId)).all();
  const documentRows = db.select().from(documents).where(eq(documents.businessId, businessId)).all();

  const itemsByInvoice = new Map<string, InvoiceItemRow[]>();
  for (const item of itemRows) {
    const list = itemsByInvoice.get(item.invoiceId) ?? [];
    list.push(item);
    itemsByInvoice.set(item.invoiceId, list);
  }
  const poItemsByOrder = new Map<string, PurchaseOrderItemRow[]>();
  for (const item of poItemRows) {
    const list = poItemsByOrder.get(item.purchaseOrderId) ?? [];
    list.push(item);
    poItemsByOrder.set(item.purchaseOrderId, list);
  }
  const contractItemsByContract = new Map<string, ContractItemRow[]>();
  for (const item of contractItemRows) {
    const list = contractItemsByContract.get(item.contractId) ?? [];
    list.push(item);
    contractItemsByContract.set(item.contractId, list);
  }
  const documentsByInvoice = new Map<string, DocumentRow[]>();
  for (const document of documentRows) {
    if (!document.invoiceId) continue;
    const list = documentsByInvoice.get(document.invoiceId) ?? [];
    list.push(document);
    documentsByInvoice.set(document.invoiceId, list);
  }

  return {
    business,
    invoices: invoiceRows,
    itemsByInvoice,
    vendorNames: new Map(vendorRows.map((vendor) => [vendor.id, vendor.name])),
    purchaseOrders: poRows,
    poItemsByOrder,
    contracts: contractRows,
    contractItemsByContract,
    workRecords: workRows,
    documentsByInvoice,
  };
}

function activeContractsFor(ctx: AuditContext, vendorId: string, issueDate: string): ContractRow[] {
  return ctx.contracts.filter(
    (contract) =>
      contract.vendorId === vendorId &&
      contract.status === 'active' &&
      contract.startDate <= issueDate &&
      (!contract.endDate || contract.endDate >= issueDate),
  );
}

function openPurchaseOrdersFor(ctx: AuditContext, vendorId: string, issueDate: string): PurchaseOrderRow[] {
  return ctx.purchaseOrders.filter(
    (order) =>
      order.vendorId === vendorId &&
      order.status !== 'cancelled' &&
      order.issueDate >= addDays(issueDate, -180) &&
      order.issueDate <= addDays(issueDate, 60),
  );
}

function approvedWorkFor(ctx: AuditContext, vendorId: string, issueDate: string): WorkRecordRow[] {
  return ctx.workRecords.filter(
    (record) =>
      record.vendorId === vendorId &&
      record.status === 'approved' &&
      record.workedOn >= addDays(issueDate, -90) &&
      record.workedOn <= addDays(issueDate, 30),
  );
}

function findingFor(
  invoice: InvoiceRow,
  ruleId: string,
  key: string,
  classification: FindingClassification,
  severity: Severity,
  confidence: number,
  title: string,
  explanation: string,
  recommendation: string,
  amounts: { expectedCents?: number | null; actualCents?: number | null; differenceCents?: number | null },
  evidence: unknown,
): DraftFinding {
  return {
    fingerprint: `${ruleId}:${invoice.id}:${normalizeNumber(key) || 'all'}`,
    ruleId,
    classification,
    severity,
    confidence,
    title,
    explanation,
    recommendation,
    expectedCents: amounts.expectedCents ?? null,
    actualCents: amounts.actualCents ?? null,
    differenceCents: amounts.differenceCents ?? null,
    evidence: {
      ...((evidence as object) ?? {}),
      invoice: {
        id: invoice.id,
        number: invoice.number,
        issueDate: invoice.issueDate,
        totalCents: invoice.totalCents,
        vendorName: null,
      },
    },
  };
}

function auditInvoice(ctx: AuditContext, invoice: InvoiceRow, counters: RuleCounters): DraftFinding[] {
  const findings: DraftFinding[] = [];
  const items = ctx.itemsByInvoice.get(invoice.id) ?? [];
  const currency = ctx.business.currency;
  const format = (cents: number) => formatMoney(cents, currency);
  const vendorName = invoice.vendorId ? ctx.vendorNames.get(invoice.vendorId) ?? 'Unassigned vendor' : 'Unassigned vendor';
  const enrichEvidence = (value: unknown) => ({
    ...((value as object) ?? {}),
    invoice: {
      id: invoice.id,
      number: invoice.number,
      issueDate: invoice.issueDate,
      totalCents: invoice.totalCents,
      vendorName,
    },
    reviewNote: 'A difference is not proof of fraud. Confirm facts with the vendor and the approved records.',
  });

  // 1. Duplicate invoice references and documents.
  counters.duplicateChecks += 1;
  if (invoice.vendorId && invoice.number.trim()) {
    const normalized = normalizeNumber(invoice.number);
    const otherInvoices = ctx.invoices.filter(
      (other) =>
        other.id !== invoice.id &&
        other.businessId === invoice.businessId &&
        other.direction === 'payable' &&
        other.status === 'sent' &&
        other.vendorId === invoice.vendorId &&
        normalizeNumber(other.number) === normalized,
    );
    for (const other of otherInvoices) {
      const sameTotal = other.totalCents === invoice.totalCents;
      const draft = findingFor(
          invoice,
          sameTotal ? 'duplicate_invoice' : 'duplicate_reference',
          other.id,
          sameTotal ? 'confirmed' : 'potential',
          sameTotal ? 'high' : 'medium',
          sameTotal ? 95 : 70,
          sameTotal ? `Duplicate invoice ${invoice.number}` : `Invoice number reused: ${invoice.number}`,
          sameTotal
            ? `${vendorName} submitted the same invoice number (${invoice.number}) with the same total of ${format(invoice.totalCents)} on ${other.issueDate}. The two records are separate entries.`
            : `${vendorName} submitted invoice number ${invoice.number} more than once, but the totals differ (${format(invoice.totalCents)} and ${format(other.totalCents)}). This may be a reissued invoice.`,
          sameTotal
            ? 'Compare both documents. If the second invoice is a copy, dismiss this finding. If it is real, request a credit note before paying.'
            : 'Ask the vendor which invoice is current. Void or dismiss the record that is not valid.',
          sameTotal ? { expectedCents: null, actualCents: invoice.totalCents, differenceCents: invoice.totalCents } : {},
          enrichEvidence({
            duplicateOf: {
              invoiceId: other.id,
              number: other.number,
              issueDate: other.issueDate,
              totalCents: other.totalCents,
            },
            comparedRecords: [{ type: 'invoice', id: other.id, label: other.number }],
          }),
        );
      // One finding per duplicate pair, even when both invoices are audited.
      // The fingerprint does not depend on which invoice the audit started from.
      draft.fingerprint = `duplicate_pair:${[invoice.id, other.id].sort().join(':')}`;
      findings.push(draft);
    }
  }

  const invoiceDocs = ctx.documentsByInvoice.get(invoice.id) ?? [];
  const otherDocumentsWithHash = new Map<string, string>();
  for (const document of db.select().from(documents).where(eq(documents.businessId, ctx.business.id)).all()) {
    if (document.invoiceId && document.invoiceId !== invoice.id) {
      otherDocumentsWithHash.set(document.sha256, document.invoiceId);
    }
  }
  for (const document of invoiceDocs) {
    const otherInvoiceId = otherDocumentsWithHash.get(document.sha256);
    if (!otherInvoiceId) continue;
    const other = ctx.invoices.find((candidate) => candidate.id === otherInvoiceId);
    findings.push(
      findingFor(
        invoice,
        'duplicate_document',
        document.sha256,
        'confirmed',
        'high',
        99,
        'The same invoice file is used twice',
        `The uploaded file "${document.filename}" is byte-for-byte identical to a file attached to another invoice${other ? ` (${other.number})` : ''}.`,
        'Confirm which invoice is correct. If this is a duplicate submission, dismiss the copy or request a credit note.',
        { expectedCents: null, actualCents: invoice.totalCents, differenceCents: invoice.totalCents },
        enrichEvidence({
          document: { id: document.id, filename: document.filename, sha256: document.sha256 },
          duplicateOfInvoiceId: otherInvoiceId,
        }),
      ),
    );
    break;
  }

  // 2. Line item totals, invoice totals and repeated lines.
  counters.mathChecks += 1;
  let computedSubtotal = 0;
  for (const item of items) {
    computedSubtotal += computeLineTotalCents(item.quantityMilli, item.unitPriceCents);
  }
  const computedTotal = computedSubtotal + invoice.taxCents;
  const subtotalMismatch = computedSubtotal !== invoice.subtotalCents;
  const totalMismatch = computedTotal !== invoice.totalCents;
  if (subtotalMismatch || totalMismatch) {
    const parts: string[] = [];
    if (subtotalMismatch) {
      parts.push(
        `The line items add up to ${format(computedSubtotal)}, but the invoice subtotal is ${format(invoice.subtotalCents)}.`,
      );
    }
    if (totalMismatch) {
      parts.push(
        `The subtotal plus tax is ${format(computedTotal)}, but the invoice total is ${format(invoice.totalCents)}.`,
      );
    }
    findings.push(
      findingFor(
        invoice,
        'total_mismatch',
        'totals',
        'confirmed',
        'high',
        99,
        'Invoice totals do not reconcile',
        `${parts.join(' ')} The difference is ${format(Math.abs(invoice.totalCents - computedTotal))}.`,
        'Ask the vendor to reissue the invoice with correct totals before you approve payment.',
        { expectedCents: computedTotal, actualCents: invoice.totalCents, differenceCents: invoice.totalCents - computedTotal },
        enrichEvidence({
          computedSubtotal,
          storedSubtotal: invoice.subtotalCents,
          taxCents: invoice.taxCents,
          computedTotal,
          storedTotal: invoice.totalCents,
        }),
      ),
    );
  }

  counters.lineItemChecks += 1;
  const lineGroups = new Map<string, InvoiceItemRow[]>();
  for (const item of items) {
    const key = `${normalizeNumber(item.description)}:${item.quantityMilli}:${item.unitPriceCents}`;
    const list = lineGroups.get(key) ?? [];
    list.push(item);
    lineGroups.set(key, list);
  }
  for (const [, group] of lineGroups) {
    if (group.length < 2) continue;
    const first = group[0];
    if (!first) continue;
    findings.push(
      findingFor(
        invoice,
        'duplicate_line_item',
        `${first.description}:${first.quantityMilli}:${first.unitPriceCents}`,
        'informational',
        'low',
        45,
        'Repeated line item',
        `The line "${first.description}" appears ${group.length} times with the same quantity (${formatQuantity(first.quantityMilli)}) and unit price (${format(first.unitPriceCents)}). This can be correct if the work was truly repeated.`,
        'Confirm each repeated line is real. If one line is an error, ask for a corrected invoice.',
        {
          expectedCents: first.lineTotalCents * (group.length - 1),
          actualCents: invoice.totalCents,
          differenceCents: first.lineTotalCents * (group.length - 1),
        },
        enrichEvidence({
          lineItems: group.map((item) => ({
            id: item.id,
            description: item.description,
            quantityMilli: item.quantityMilli,
            unitPriceCents: item.unitPriceCents,
            lineTotalCents: item.lineTotalCents,
          })),
        }),
      ),
    );
  }

  if (!invoice.vendorId) return findings;

  const vendorId = invoice.vendorId;
  const contractsActive = activeContractsFor(ctx, vendorId, invoice.issueDate);
  const contractItemsForVendor = contractsActive.flatMap(
    (contract) => ctx.contractItemsByContract.get(contract.id) ?? [],
  );
  const poList = openPurchaseOrdersFor(ctx, vendorId, invoice.issueDate);
  const poItemsForVendor = poList.flatMap((order) => ctx.poItemsByOrder.get(order.id) ?? []);
  const workList = approvedWorkFor(ctx, vendorId, invoice.issueDate);

  // 3. Quantity above approved work or purchase order.
  for (const item of items) {
    if (item.quantityMilli <= 0 || item.unitPriceCents <= 0) continue;
    counters.quantityComparisons += 1;
    const poMatch = bestMatch(poItemsForVendor, item.description, (row) => row.description);
    let approvedQuantity = 0;
    let evidence:
      | { type: 'purchase_order'; id: string; label: string; quantityMilli: number; unitPriceCents: number; similarity: number; date: string }
      | { type: 'work_record'; id: string; label: string; quantityMilli: number; unitPriceCents: number; similarity: number; date: string }
      | null = null;
    let matchScore = 0;

    if (poMatch) {
      const po = poList.find((order) => order.id === poMatch.row.purchaseOrderId);
      approvedQuantity = poMatch.row.quantityMilli;
      matchScore = poMatch.score;
      evidence = {
        type: 'purchase_order',
        id: poMatch.row.purchaseOrderId,
        label: `Purchase order ${po?.number ?? ''}`,
        quantityMilli: poMatch.row.quantityMilli,
        unitPriceCents: poMatch.row.unitPriceCents,
        similarity: Math.round(poMatch.score * 100) / 100,
        date: po?.issueDate ?? invoice.issueDate,
      };
    } else {
      const workMatches = workList
        .map((record) => ({ record, score: descriptionSimilarity(item.description, record.description) }))
        .filter((match) => match.score >= 0.5)
        .sort((a, b) => b.score - a.score);
      if (workMatches.length > 0) {
        const top = workMatches[0]!;
        const relevant = workMatches.filter((match) => match.score >= Math.max(0.5, top.score - 0.15));
        approvedQuantity = relevant.reduce((sum, match) => sum + match.record.quantityMilli, 0);
        matchScore = top.score;
        const first = relevant[0]!.record;
        evidence = {
          type: 'work_record',
          id: first.id,
          label: `Approved work record from ${first.workedOn}`,
          quantityMilli: approvedQuantity,
          unitPriceCents: item.unitPriceCents,
          similarity: Math.round(top.score * 100) / 100,
          date: first.workedOn,
        };
      }
    }

    if (!evidence || approvedQuantity <= 0) continue;
    const tolerance = Math.max(250, Math.round(approvedQuantity * 0.01));
    if (item.quantityMilli <= approvedQuantity + tolerance) continue;

    const overage = item.quantityMilli - approvedQuantity;
    const differenceCents = Math.round((overage * item.unitPriceCents) / 1000);
    if (differenceCents <= 0) continue;
    const confidence = Math.round(matchScore * 100);
    const confirmed = matchScore >= 0.7;
    const percent = approvedQuantity > 0 ? roundPercent((overage / approvedQuantity) * 100) : 0;
    findings.push(
      findingFor(
        invoice,
        'quantity_variance',
        `${item.description}:${item.quantityMilli}`,
        confirmed ? 'confirmed' : 'potential',
        differenceCents >= 25_000 || percent >= 20 ? 'high' : 'medium',
        Math.min(96, Math.max(55, confidence)),
        `Billed quantity is ${formatQuantity(overage)} above the approved amount`,
        `The invoice bills ${formatQuantity(item.quantityMilli)} of "${item.description}". The supporting ${evidence.type === 'purchase_order' ? 'purchase order' : 'approved work record'} shows ${formatQuantity(approvedQuantity)}. At the invoiced rate of ${format(item.unitPriceCents)}, the excess is ${format(differenceCents)} (${percent}% above approval).`,
        'Compare the work record with the vendor. If the extra work was not approved, ask for a corrected invoice. If it was approved, record the approval and resize the finding as resolved.',
        {
          expectedCents: Math.round((approvedQuantity * item.unitPriceCents) / 1000),
          actualCents: item.lineTotalCents,
          differenceCents,
        },
        enrichEvidence({
          match: {
            invoiceItemId: item.id,
            description: item.description,
            quantityMilli: item.quantityMilli,
            unitPriceCents: item.unitPriceCents,
            approvedQuantityMilli: approvedQuantity,
            overageQuantityMilli: overage,
            evidenceType: evidence.type,
            evidenceId: evidence.id,
            evidenceLabel: evidence.label,
            evidenceDate: evidence.date,
            similarity: evidence.similarity,
          },
          comparedRecords: [{ type: evidence.type, id: evidence.id, label: evidence.label }],
        }),
      ),
    );
  }

  // 4. Unit price above contract, PO, or historical rate.
  for (const item of items) {
    if (item.quantityMilli <= 0 || item.unitPriceCents <= 0) continue;
    counters.priceComparisons += 1;

    const contractMatch = bestMatch(contractItemsForVendor, item.description, (row) => row.description);
    let agreedPrice: number | null = null;
    let matchScore = 0;
    let evidenceType: 'contract' | 'purchase_order' | null = null;
    let evidenceId: string | null = null;
    let evidenceLabel = '';

    if (contractMatch && contractMatch.score >= 0.45) {
      const contract = contractsActive.find((candidate) =>
        (ctx.contractItemsByContract.get(candidate.id) ?? []).some((row) => row.id === contractMatch.row.id),
      );
      agreedPrice = contractMatch.row.unitPriceCents;
      matchScore = contractMatch.score;
      evidenceType = 'contract';
      evidenceId = contract?.id ?? null;
      evidenceLabel = contract ? `Contract: ${contract.title}` : 'Contract rate';
    } else {
      const poMatch = bestMatch(poItemsForVendor, item.description, (row) => row.description);
      if (poMatch && poMatch.score >= 0.45) {
        const po = poList.find((order) => order.id === poMatch.row.purchaseOrderId);
        agreedPrice = poMatch.row.unitPriceCents;
        matchScore = poMatch.score;
        evidenceType = 'purchase_order';
        evidenceId = poMatch.row.purchaseOrderId;
        evidenceLabel = po ? `Purchase order ${po.number}` : 'Purchase order rate';
      }
    }

    if (agreedPrice !== null && agreedPrice >= 0) {
      const allowed = Math.max(50, Math.round(agreedPrice * 0.01));
      if (item.unitPriceCents <= agreedPrice + allowed) continue;
      const differencePerUnit = item.unitPriceCents - agreedPrice;
      const differenceCents = Math.round((differencePerUnit * item.quantityMilli) / 1000);
      const confirmed = matchScore >= 0.65;
      const percent = agreedPrice > 0 ? roundPercent((differencePerUnit / agreedPrice) * 100) : 0;
      findings.push(
        findingFor(
          invoice,
          'price_variance',
          `${item.description}:${agreedPrice}`,
          confirmed ? 'confirmed' : 'potential',
          differenceCents >= 25_000 ? 'high' : 'medium',
          Math.min(96, Math.max(55, Math.round(matchScore * 100))),
          `Unit price is ${format(differencePerUnit)} above the agreed rate`,
          `The invoice bills "${item.description}" at ${format(item.unitPriceCents)}. The ${evidenceType === 'contract' ? 'contract' : 'purchase order'} rate is ${format(agreedPrice)}. The difference is ${format(differenceCents)}${percent > 0 ? ` (${percent}% above the agreed rate)` : ''}.`,
          'Check the agreement and any approved price changes. Ask the vendor for a corrected invoice if the rate was not approved in writing.',
          {
            expectedCents: Math.round((agreedPrice * item.quantityMilli) / 1000),
            actualCents: item.lineTotalCents,
            differenceCents,
          },
          enrichEvidence({
            match: {
              invoiceItemId: item.id,
              description: item.description,
              quantityMilli: item.quantityMilli,
              actualUnitPriceCents: item.unitPriceCents,
              agreedUnitPriceCents: agreedPrice,
              evidenceType,
              evidenceId,
              evidenceLabel,
              similarity: Math.round(matchScore * 100) / 100,
            },
            comparedRecords: evidenceId ? [{ type: evidenceType, id: evidenceId, label: evidenceLabel }] : [],
          }),
        ),
      );
      continue;
    }

    // No contract or PO: compare with this vendor's prior invoices.
    const priorInvoices = ctx.invoices.filter(
      (other) =>
        other.id !== invoice.id &&
        other.businessId === invoice.businessId &&
        other.direction === 'payable' &&
        other.status === 'sent' &&
        other.vendorId === vendorId &&
        other.issueDate < invoice.issueDate,
    );
    const priorItems = priorInvoices
      .flatMap((other) => ctx.itemsByInvoice.get(other.id) ?? [])
      .map((row) => ({ row, score: descriptionSimilarity(item.description, row.description) }))
      .filter((entry) => entry.score >= 0.55)
      .sort((a, b) => (a.row.quantityMilli > b.row.quantityMilli ? -1 : 1));
    if (priorItems.length < 2) continue;
    const benchmark = median(priorItems.map((entry) => entry.row.unitPriceCents));
    if (benchmark <= 0) continue;
    if (item.unitPriceCents <= benchmark * 1.15 || item.unitPriceCents - benchmark < 100) continue;
    const differenceCents = Math.round(((item.unitPriceCents - benchmark) * item.quantityMilli) / 1000);
    findings.push(
      findingFor(
        invoice,
        'pricing_change',
        `${item.description}:${benchmark}`,
        'potential',
        'low',
        60,
        'Price is above this vendor’s usual rate',
        `The invoice bills "${item.description}" at ${format(item.unitPriceCents)}. The median of ${priorItems.length} earlier line items from ${vendorName} is ${format(benchmark)}. No active contract or purchase order rate was found. This may be a price change, but MONARCH cannot confirm that it was approved.`,
        'Ask the vendor about the price change. If there is no written approval, request a corrected invoice or record an approved new rate.',
        {
          expectedCents: Math.round((benchmark * item.quantityMilli) / 1000),
          actualCents: item.lineTotalCents,
          differenceCents,
        },
        enrichEvidence({
          match: {
            invoiceItemId: item.id,
            description: item.description,
            quantityMilli: item.quantityMilli,
            actualUnitPriceCents: item.unitPriceCents,
            benchmarkUnitPriceCents: benchmark,
            comparison: 'median of earlier invoices',
            sampleSize: priorItems.length,
            evidenceType: 'invoice_history',
          },
          comparedRecords: priorItems.slice(0, 5).map((entry) => ({
            type: 'invoice_item',
            id: entry.row.id,
            label: entry.row.description,
          })),
        }),
      ),
    );
  }

  // 5. Missing purchase order, contract or approved work record.
  counters.documentationChecks += 1;
  if (invoice.totalCents >= DOC_THRESHOLD_CENTS) {
    const hasPo = poList.length > 0;
    const hasContract = contractsActive.length > 0;
    const hasWork = workList.length > 0;
    if (!hasPo && !hasContract && !hasWork) {
      findings.push(
        findingFor(
          invoice,
          'missing_documentation',
          'missing',
          'missing_documentation',
          'low',
          55,
          'No supporting approval on file',
          `This ${format(invoice.totalCents)} invoice from ${vendorName} has no purchase order, active contract or approved work record in MONARCH. That does not mean the charge is wrong. It means the approval trail is missing.`,
          'Attach the purchase order, contract or approved work record. If none exists, confirm who approved the spend and record a note in the audit finding.',
          { expectedCents: null, actualCents: invoice.totalCents, differenceCents: null },
          enrichEvidence({
            documentation: {
              purchaseOrdersChecked: poList.length,
              contractsChecked: contractsActive.length,
              workRecordsChecked: workList.length,
              uploadedInvoiceFiles: invoiceDocs.length,
            },
          }),
        ),
      );
    }
  }

  return findings;
}

export interface AuditSummary {
  runId: string;
  invoicesChecked: number;
  invoicesSkipped: number;
  findingsCreated: number;
  findingsUpdated: number;
  reviewedKept: number;
  totalFindings: number;
  bySeverity: Record<Severity, number>;
  byClassification: Record<FindingClassification, number>;
  checks: RuleCounters;
  durationMs: number;
  engineVersion: string;
}

export interface AuditRunResult {
  summary: AuditSummary;
  findings: Array<typeof auditFindings.$inferSelect>;
}

export function runAudit(businessId: string, userId: string, invoiceId?: string): AuditRunResult {
  const started = Date.now();
  const ctx = loadContext(businessId);
  const runId = newId();
  const createdAt = nowIso();
  db.insert(auditRuns)
    .values({
      id: runId,
      businessId,
      invoiceId: invoiceId ?? null,
      runBy: userId,
      status: 'running',
      engineVersion: ENGINE_VERSION,
      createdAt,
    })
    .run();

  const counters: RuleCounters = {
    duplicateChecks: 0,
    quantityComparisons: 0,
    priceComparisons: 0,
    mathChecks: 0,
    documentationChecks: 0,
    lineItemChecks: 0,
  };

  const bySeverity: Record<Severity, number> = { high: 0, medium: 0, low: 0, info: 0 };
  const byClassification: Record<FindingClassification, number> = {
    confirmed: 0,
    potential: 0,
    missing_documentation: 0,
    informational: 0,
  };
  let findingsCreated = 0;
  let findingsUpdated = 0;
  let reviewedKept = 0;
  let invoicesChecked = 0;
  let invoicesSkipped = 0;

  try {
    const targets = ctx.invoices.filter((invoice) => {
      if (invoice.direction !== 'payable') return false;
      if (invoice.status === 'void') return false;
      if (invoiceId && invoice.id !== invoiceId) return false;
      return true;
    });

    for (const invoice of ctx.invoices) {
      if (invoice.direction !== 'payable' || invoice.status === 'void') invoicesSkipped += 1;
    }

    const touchedFingerprints = new Set<string>();
    for (const invoice of targets) {
      if (invoiceId && invoice.id !== invoiceId) continue;
      if (invoice.status === 'draft') {
        invoicesSkipped += 1;
        continue;
      }
      invoicesChecked += 1;
      const drafts = auditInvoice(ctx, invoice, counters);
      for (const draft of drafts) {
        if (touchedFingerprints.has(draft.fingerprint)) continue;
        touchedFingerprints.add(draft.fingerprint);
        const existing = db
          .select()
          .from(auditFindings)
          .where(and(eq(auditFindings.businessId, businessId), eq(auditFindings.fingerprint, draft.fingerprint)))
          .orderBy(auditFindings.createdAt)
          .get();

        if (existing && (existing.status === 'resolved' || existing.status === 'dismissed')) {
          reviewedKept += 1;
          bySeverity[existing.severity] += 1;
          byClassification[existing.classification] += 1;
          continue;
        }

        const values = {
          businessId,
          auditRunId: runId,
          invoiceId: invoice.id,
          ruleId: draft.ruleId,
          classification: draft.classification,
          severity: draft.severity,
          confidence: draft.confidence,
          title: draft.title,
          explanation: draft.explanation,
          recommendation: draft.recommendation,
          expectedCents: draft.expectedCents,
          actualCents: draft.actualCents,
          differenceCents: draft.differenceCents,
          evidenceJson: JSON.stringify(draft.evidence),
          fingerprint: draft.fingerprint,
          updatedAt: nowIso(),
        };
        if (existing) {
          db.update(auditFindings).set(values).where(eq(auditFindings.id, existing.id)).run();
          findingsUpdated += 1;
        } else {
          const findingId = newId();
          db.insert(auditFindings)
            .values({
              ...values,
              id: findingId,
              status: 'open',
              createdAt: nowIso(),
            })
            .run();
          db.insert(findingEvents)
            .values({
              id: newId(),
              businessId,
              findingId,
              actorId: userId,
              action: 'created',
              note: `Created by audit run ${runId}.`,
              createdAt: nowIso(),
            })
            .run();
          findingsCreated += 1;
        }
        bySeverity[draft.severity] += 1;
        byClassification[draft.classification] += 1;
      }
    }

    const summary: AuditSummary = {
      runId,
      invoicesChecked,
      invoicesSkipped,
      findingsCreated,
      findingsUpdated,
      reviewedKept,
      totalFindings: findingsCreated + findingsUpdated + reviewedKept,
      bySeverity,
      byClassification,
      checks: counters,
      durationMs: Date.now() - started,
      engineVersion: ENGINE_VERSION,
    };

    db.update(auditRuns)
      .set({ status: 'completed', summaryJson: JSON.stringify(summary), completedAt: nowIso() })
      .where(eq(auditRuns.id, runId))
      .run();

    const findings = db
      .select()
      .from(auditFindings)
      .where(eq(auditFindings.businessId, businessId))
      .orderBy(auditFindings.createdAt)
      .all()
      .filter((finding) => finding.auditRunId === runId);

    return { summary, findings };
  } catch (error) {
    db.update(auditRuns)
      .set({
        status: 'failed',
        summaryJson: JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
        completedAt: nowIso(),
      })
      .where(eq(auditRuns.id, runId))
      .run();
    throw error;
  }
}

export function listAuditRuns(businessId: string) {
  return db
    .select()
    .from(auditRuns)
    .where(eq(auditRuns.businessId, businessId))
    .orderBy(auditRuns.createdAt)
    .all()
    .reverse()
    .map((run) => ({
      ...run,
      summary: safeJson<AuditSummary | null>(run.summaryJson, null),
    }));
}
