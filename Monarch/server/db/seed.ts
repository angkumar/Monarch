/**
 * Demo seed for MONARCH.
 *
 * This writes only demo data. It is idempotent unless SEED_RESET=1, which
 * removes the demo business (and its dependent rows) before it runs.
 * The demo workspace is always flagged is_demo and the UI shows a demo banner.
 */
import { and, eq } from 'drizzle-orm';
import {
  auditLogs,
  businesses,
  contracts,
  contractItems,
  customers,
  expenses,
  inventoryItems,
  inventoryMovements,
  invoiceItems,
  invoices,
  memberships,
  payments,
  purchaseOrderItems,
  purchaseOrders,
  users,
  vendors,
  workRecords,
} from './schema';
import { db, newId, nowIso } from './index';
import { hashPassword } from '../auth';
import { addDays, monthStart, todayIso } from '../lib/http';
import { priceInvoice } from '../lib/invoice-math';
import { runAudit } from '../services/audit-engine';
import { refreshNotifications } from '../services/notifications';
import type { InvoiceDirection } from '@shared/schemas';

const DEMO_EMAIL = 'demo@monarch.demo';
const DEMO_PASSWORD = 'MonarchDemo!2026';
const today = todayIso();

function isoInMonth(monthsAgo: number, day: number): string {
  const now = new Date();
  const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsAgo, Math.min(day, 28)));
  const iso = date.toISOString().slice(0, 10);
  return iso > today ? today : iso;
}

function n(value: string): number {
  return Number(value);
}

interface SeedItem {
  description: string;
  quantityMilli: number;
  unitPriceCents: number;
}

interface InvoiceSpec {
  direction: InvoiceDirection;
  number: string;
  customerId?: string;
  vendorId?: string;
  issueDate: string;
  dueDate: string;
  items: SeedItem[];
  taxCents?: number;
  paidCents?: number;
  paidOn?: string;
  totalOverrideCents?: number;
  subtotalOverrideCents?: number;
  notes?: string;
}

function createInvoice(spec: InvoiceSpec, userId: string, actorId: string): string {
  const priced = priceInvoice(spec.items, spec.taxCents ?? 0);
  const id = newId();
  db.insert(invoices)
    .values({
      id,
      businessId: businessIdGlobal,
      direction: spec.direction,
      number: spec.number,
      customerId: spec.customerId ?? null,
      vendorId: spec.vendorId ?? null,
      issueDate: spec.issueDate,
      dueDate: spec.dueDate,
      currency: 'USD',
      subtotalCents: spec.subtotalOverrideCents ?? priced.subtotalCents,
      taxCents: priced.taxCents,
      totalCents: spec.totalOverrideCents ?? priced.totalCents,
      notes: spec.notes ?? null,
      status: 'sent',
      createdBy: userId,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    })
    .run();
  for (const item of priced.items) {
    db.insert(invoiceItems)
      .values({
        id: newId(),
        businessId: businessIdGlobal,
        invoiceId: id,
        description: item.description,
        quantityMilli: item.quantityMilli,
        unitPriceCents: item.unitPriceCents,
        lineTotalCents: item.lineTotalCents,
        position: item.position,
      })
      .run();
  }
  if (spec.paidCents && spec.paidCents > 0) {
    db.insert(payments)
      .values({
        id: newId(),
        businessId: businessIdGlobal,
        invoiceId: id,
        amountCents: spec.paidCents,
        paidAt: spec.paidOn ?? spec.issueDate,
        method: 'Bank transfer',
        reference: `DEMO-${spec.number}`,
        createdBy: actorId,
        createdAt: nowIso(),
      })
      .run();
  }
  db.insert(auditLogs)
    .values({
      id: newId(),
      businessId: businessIdGlobal,
      userId: actorId,
      action: 'invoice.created',
      entityType: 'invoice',
      entityId: id,
      metadataJson: JSON.stringify({ number: spec.number, seed: true }),
      createdAt: nowIso(),
    })
    .run();
  return id;
}

let businessIdGlobal = '';

async function main(): Promise<void> {
  const existing = db.select().from(businesses).where(eq(businesses.isDemo, true)).get();
  if (existing && process.env.SEED_RESET !== '1') {
    console.log('Demo workspace already exists. Set SEED_RESET=1 to rebuild it.');
    return;
  }
  if (existing) {
    db.delete(businesses).where(eq(businesses.id, existing.id)).run();
    console.log('Removed the previous demo workspace.');
  }
  const existingUser = db.select().from(users).where(eq(users.email, DEMO_EMAIL)).get();
  if (existingUser) db.delete(users).where(eq(users.id, existingUser.id)).run();

  const userId = newId();
  const businessId = newId();
  businessIdGlobal = businessId;
  db.insert(users)
    .values({
      id: userId,
      email: DEMO_EMAIL,
      name: 'Alex Rivera',
      passwordHash: await hashPassword(DEMO_PASSWORD),
      createdAt: nowIso(),
    })
    .run();
  db.insert(businesses)
    .values({
      id: businessId,
      name: 'Northline Studio',
      currency: 'USD',
      isDemo: true,
      createdBy: userId,
      createdAt: nowIso(),
    })
    .run();
  db.insert(memberships)
    .values({
      id: newId(),
      businessId,
      userId,
      role: 'owner',
      createdAt: nowIso(),
    })
    .run();

  const customerIds: Record<string, string> = {};
  const vendorIds: Record<string, string> = {};
  for (const [key, name, email] of [
    ['harbor', 'Harbor & Co.', 'ap@harborco.example'],
    ['meridian', 'Meridian Health', 'finance@meridian.example'],
    ['northgate', 'Northgate Realty', 'ops@northgate.example'],
    ['solace', 'Solace Coffee', 'hello@solace.example'],
    ['fieldwork', 'Fieldwork Labs', 'accounts@fieldwork.example'],
    ['brightpath', 'Brightpath Education', 'billing@brightpath.example'],
  ] as const) {
    const id = newId();
    customerIds[key] = id;
    db.insert(customers)
      .values({
        id,
        businessId,
        name,
        email,
        archived: false,
        createdAt: nowIso(),
      })
      .run();
  }
  for (const [key, name, email] of [
    ['brightline', 'Brightline Hosting', 'billing@brightline.example'],
    ['atlas', 'Atlas Freight', 'invoices@atlasfreight.example'],
    ['meridianprint', 'Meridian Print Co.', 'ar@meridianprint.example'],
    ['cascade', 'Cascade Supply', 'orders@cascadesupply.example'],
    ['raekim', 'Rae Kim Studio', 'rae@raekim.example'],
    ['figframe', 'Fig & Frame', 'studio@figframe.example'],
    ['cloudworks', 'Cloudworks', 'billing@cloudworks.example'],
    ['kiln', 'Kiln & Co. Properties', 'rent@kilnproperties.example'],
    ['rivernorth', 'River North Insurance', 'policy@rivernorth.example'],
  ] as const) {
    const id = newId();
    vendorIds[key] = id;
    db.insert(vendors)
      .values({
        id,
        businessId,
        name,
        email,
        archived: false,
        createdAt: nowIso(),
      })
      .run();
  }

  const recv = (monthsAgo: number, number: string, customerKey: string, items: SeedItem[], payment: number, issueDay = 4) => {
    const issue = isoInMonth(monthsAgo, issueDay);
    const due = addDays(issue, 14);
    const total = priceInvoice(items, 0).totalCents;
    let paid = payment;
    let paidOn: string | undefined;
    if (payment > 0) {
      paidOn = [addDays(issue, 6), today].sort()[0];
      paid = Math.min(payment, total);
    }
    createInvoice(
      {
        direction: 'receivable',
        number,
        customerId: customerIds[customerKey],
        issueDate: issue,
        dueDate: due,
        items,
        paidCents: paid,
        paidOn,
      },
      userId,
      userId,
    );
  };

  // Six months of customer invoices. Some are paid, some are partial, some overdue.
  recv(5, 'NS-2507-101', 'harbor', [{ description: 'Brand retainer — July', quantityMilli: 1000, unitPriceCents: 650_000 }], 650_000, 3);
  recv(5, 'NS-2507-102', 'meridian', [{ description: 'Website design — phase 1', quantityMilli: 1000, unitPriceCents: 850_000 }], 850_000, 6);
  recv(5, 'NS-2507-103', 'northgate', [{ description: 'Listing launch campaign', quantityMilli: 1000, unitPriceCents: 380_000 }], 380_000, 10);
  recv(5, 'NS-2507-104', 'solace', [{ description: 'Packaging design sprint', quantityMilli: 1000, unitPriceCents: 185_000 }], 185_000, 14);

  recv(4, 'NS-2508-111', 'harbor', [{ description: 'Brand retainer — August', quantityMilli: 1000, unitPriceCents: 650_000 }], 650_000, 3);
  recv(4, 'NS-2508-112', 'meridian', [{ description: 'Patient portal design', quantityMilli: 1000, unitPriceCents: 620_000 }], 620_000, 8);
  recv(4, 'NS-2508-113', 'fieldwork', [{ description: 'Research site build', quantityMilli: 1000, unitPriceCents: 480_000 }], 480_000, 12);
  recv(4, 'NS-2508-114', 'brightpath', [{ description: 'Admissions page redesign', quantityMilli: 1000, unitPriceCents: 240_000 }], 240_000, 16);

  recv(3, 'NS-2509-121', 'harbor', [{ description: 'Brand retainer — September', quantityMilli: 1000, unitPriceCents: 650_000 }], 650_000, 2);
  recv(3, 'NS-2509-122', 'northgate', [{ description: 'Neighbourhood microsite', quantityMilli: 1000, unitPriceCents: 560_000 }], 560_000, 5);
  recv(3, 'NS-2509-123', 'solace', [{ description: 'Menu system and photography', quantityMilli: 1000, unitPriceCents: 210_000 }], 100_000, 9);
  recv(3, 'NS-2509-124', 'meridian', [{ description: 'Design system extension', quantityMilli: 1000, unitPriceCents: 780_000 }], 780_000, 13);

  recv(2, 'NS-2510-131', 'harbor', [{ description: 'Brand retainer — October', quantityMilli: 1000, unitPriceCents: 650_000 }], 650_000, 3);
  recv(2, 'NS-2510-132', 'fieldwork', [{ description: 'Field report template', quantityMilli: 1000, unitPriceCents: 480_000 }], 0, 7);
  recv(2, 'NS-2510-133', 'brightpath', [{ description: 'Campaign landing pages', quantityMilli: 1000, unitPriceCents: 240_000 }], 120_000, 11);
  recv(2, 'NS-2510-134', 'meridian', [{ description: 'App onboarding flow', quantityMilli: 1000, unitPriceCents: 910_000 }], 910_000, 15);

  recv(1, 'NS-2511-141', 'harbor', [{ description: 'Brand retainer — November', quantityMilli: 1000, unitPriceCents: 650_000 }], 650_000, 3);
  recv(1, 'NS-2511-142', 'northgate', [{ description: 'Property video direction', quantityMilli: 1000, unitPriceCents: 560_000 }], 0, 6);
  recv(1, 'NS-2511-143', 'solace', [{ description: 'Seasonal campaign assets', quantityMilli: 1000, unitPriceCents: 185_000 }], 185_000, 10);
  recv(1, 'NS-2511-144', 'fieldwork', [{ description: 'Survey dashboard design', quantityMilli: 1000, unitPriceCents: 320_000 }], 320_000, 14);

  recv(0, 'NS-2512-151', 'harbor', [{ description: 'Brand retainer — December', quantityMilli: 1000, unitPriceCents: 650_000 }], 300_000, 2);
  recv(0, 'NS-2512-152', 'meridian', [{ description: 'Care portal — sprint 2', quantityMilli: 1000, unitPriceCents: 850_000 }], 0, 4);
  recv(0, 'NS-2512-153', 'northgate', [{ description: 'Year-end listing refresh', quantityMilli: 1000, unitPriceCents: 380_000 }], 380_000, 6);
  recv(0, 'NS-2512-154', 'solace', [{ description: 'Holiday campaign — print and social', quantityMilli: 1000, unitPriceCents: 520_000 }], 520_000, 8);

  // Normal payable with a matching purchase order.
  const cloudPoId = newId();
  const cloudPoDate = isoInMonth(1, 10);
  db.insert(purchaseOrders)
    .values({
      id: cloudPoId,
      businessId,
      number: 'PO-CW-29',
      vendorId: vendorIds.cloudworks!,
      issueDate: cloudPoDate,
      status: 'approved',
      totalCents: 24_900,
      notes: 'Annual team workspace plan, billed monthly.',
      createdBy: userId,
      createdAt: nowIso(),
    })
    .run();
  db.insert(purchaseOrderItems)
    .values({
      id: newId(),
      businessId,
      purchaseOrderId: cloudPoId,
      description: 'Cloudworks workspace — monthly',
      quantityMilli: 1000,
      unitPriceCents: 24_900,
      lineTotalCents: 24_900,
    })
    .run();
  for (const monthsAgo of [2, 1, 0]) {
    const issue = isoInMonth(monthsAgo, 10);
    createInvoice(
      {
        direction: 'payable',
        number: `CW-${330 + (2 - monthsAgo)}`,
        vendorId: vendorIds.cloudworks!,
        issueDate: issue,
        dueDate: addDays(issue, 20),
        items: [{ description: 'Cloudworks workspace — monthly', quantityMilli: 1000, unitPriceCents: 24_900 }],
        paidCents: monthsAgo === 0 ? 0 : 24_900,
        paidOn: monthsAgo === 0 ? undefined : addDays(issue, 8),
      },
      userId,
      userId,
    );
  }

  // Contract + invoice with a confirmed price difference.
  const brightlineContractId = newId();
  db.insert(contracts)
    .values({
      id: brightlineContractId,
      businessId,
      vendorId: vendorIds.brightline!,
      title: 'Managed hosting agreement',
      startDate: isoInMonth(12, 1),
      endDate: isoInMonth(-6, 28),
      status: 'active',
      notes: 'Growth plan at a fixed monthly rate.',
      createdBy: userId,
      createdAt: nowIso(),
    })
    .run();
  db.insert(contractItems)
    .values({
      id: newId(),
      businessId,
      contractId: brightlineContractId,
      description: 'Managed hosting — Growth',
      unitPriceCents: 50_000,
      unit: 'month',
      maxQuantityMilli: 1000,
    })
    .run();
  for (const monthsAgo of [2, 1]) {
    const issue = isoInMonth(monthsAgo, 2);
    createInvoice(
      {
        direction: 'payable',
        number: `BH-${1020 + (2 - monthsAgo)}`,
        vendorId: vendorIds.brightline!,
        issueDate: issue,
        dueDate: addDays(issue, 15),
        items: [{ description: 'Managed hosting — Growth', quantityMilli: 1000, unitPriceCents: 50_000 }],
        paidCents: 50_000,
        paidOn: addDays(issue, 6),
      },
      userId,
      userId,
    );
  }
  const brightlineIssue = isoInMonth(0, 2);
  createInvoice(
    {
      direction: 'payable',
      number: 'BH-1026',
      vendorId: vendorIds.brightline!,
      issueDate: brightlineIssue,
      dueDate: addDays(brightlineIssue, 12),
      items: [{ description: 'Managed hosting — Growth', quantityMilli: 1000, unitPriceCents: 65_000 }],
      notes: 'December hosting. The rate rose without a signed change.',
    },
    userId,
    userId,
  );

  // Contract, purchase order, approved work record. Invoice overstates hours.
  const atlasContractId = newId();
  db.insert(contracts)
    .values({
      id: atlasContractId,
      businessId,
      vendorId: vendorIds.atlas!,
      title: 'Courier services agreement',
      startDate: isoInMonth(10, 1),
      endDate: isoInMonth(-3, 28),
      status: 'active',
      notes: null,
      createdBy: userId,
      createdAt: nowIso(),
    })
    .run();
  db.insert(contractItems)
    .values({
      id: newId(),
      businessId,
      contractId: atlasContractId,
      description: 'Courier services',
      unitPriceCents: 8_500,
      unit: 'hour',
      maxQuantityMilli: 15_000,
    })
    .run();
  const atlasPoId = newId();
  const atlasPoDate = isoInMonth(2, 20);
  db.insert(purchaseOrders)
    .values({
      id: atlasPoId,
      businessId,
      number: 'PO-ATL-115',
      vendorId: vendorIds.atlas!,
      issueDate: atlasPoDate,
      status: 'approved',
      totalCents: 127_500,
      notes: 'Approved expedited courier hours for the Meridian launch.',
      createdBy: userId,
      createdAt: nowIso(),
    })
    .run();
  db.insert(purchaseOrderItems)
    .values({
      id: newId(),
      businessId,
      purchaseOrderId: atlasPoId,
      description: 'Courier services — expedited',
      quantityMilli: 15_000,
      unitPriceCents: 8_500,
      lineTotalCents: 127_500,
    })
    .run();
  const atlasInvoiceDate = isoInMonth(1, 18);
  db.insert(workRecords)
    .values({
      id: newId(),
      businessId,
      vendorId: vendorIds.atlas!,
      purchaseOrderId: atlasPoId,
      contractId: atlasContractId,
      workedOn: atlasInvoiceDate,
      description: 'Courier services — expedited',
      quantityMilli: 15_000,
      unit: 'hour',
      approvedBy: 'Alex Rivera',
      status: 'approved',
      notes: 'Approved for 15 hours only.',
      createdBy: userId,
      createdAt: nowIso(),
    })
    .run();
  createInvoice(
    {
      direction: 'payable',
      number: 'AF-2204',
      vendorId: vendorIds.atlas!,
      issueDate: atlasInvoiceDate,
      dueDate: addDays(atlasInvoiceDate, 8),
      items: [{ description: 'Courier services — expedited', quantityMilli: 22_000, unitPriceCents: 8_500 }],
      notes: 'Approval shows 15 hours. The invoice bills 22.',
    },
    userId,
    userId,
  );

  // Two invoices with the same vendor, number and total.
  const printIssue = isoInMonth(1, 8);
  for (const suffix of ['A', 'B']) {
    createInvoice(
      {
        direction: 'payable',
        number: 'MP-4482',
        vendorId: vendorIds.meridianprint!,
        issueDate: printIssue,
        dueDate: addDays(printIssue, 20),
        items: [{ description: 'Event signage — 24 panels', quantityMilli: 24_000, unitPriceCents: 5_000 }],
        taxCents: 4_000,
        notes: `Entered from the vendor submission (${suffix}).`,
      },
      userId,
      userId,
    );
  }

  // Invoice with no supporting approval.
  const cascadeIssue = isoInMonth(0, 4);
  createInvoice(
    {
      direction: 'payable',
      number: 'CS-7719',
      vendorId: vendorIds.cascade!,
      issueDate: cascadeIssue,
      dueDate: addDays(cascadeIssue, 18),
      items: [{ description: 'Studio supplies — assorted', quantityMilli: 1000, unitPriceCents: 185_000 }],
      notes: 'No purchase order on file.',
    },
    userId,
    userId,
  );

  // Invoice whose stored total does not reconcile with its lines.
  const figIssue = isoInMonth(1, 15);
  createInvoice(
    {
      direction: 'payable',
      number: 'FF-88',
      vendorId: vendorIds.figframe!,
      issueDate: figIssue,
      dueDate: addDays(figIssue, 14),
      items: [{ description: 'Product photography — half day', quantityMilli: 1000, unitPriceCents: 80_000 }],
      totalOverrideCents: 90_000,
      notes: 'Stored total is $900 while the line items total $800.',
    },
    userId,
    userId,
  );

  // Clean payable supported by a contract and approved work.
  const raeContractId = newId();
  db.insert(contracts)
    .values({
      id: raeContractId,
      businessId,
      vendorId: vendorIds.raekim!,
      title: 'Design support retainer',
      startDate: isoInMonth(8, 1),
      endDate: isoInMonth(-6, 28),
      status: 'active',
      notes: null,
      createdBy: userId,
      createdAt: nowIso(),
    })
    .run();
  db.insert(contractItems)
    .values({
      id: newId(),
      businessId,
      contractId: raeContractId,
      description: 'Design support',
      unitPriceCents: 10_000,
      unit: 'hour',
      maxQuantityMilli: 60_000,
    })
    .run();
  const raeIssue = isoInMonth(0, 8);
  db.insert(workRecords)
    .values({
      id: newId(),
      businessId,
      vendorId: vendorIds.raekim!,
      purchaseOrderId: null,
      contractId: raeContractId,
      workedOn: raeIssue,
      description: 'Design support',
      quantityMilli: 40_000,
      unit: 'hour',
      approvedBy: 'Alex Rivera',
      status: 'approved',
      notes: 'December design support.',
      createdBy: userId,
      createdAt: nowIso(),
    })
    .run();
  createInvoice(
    {
      direction: 'payable',
      number: 'RK-121',
      vendorId: vendorIds.raekim!,
      issueDate: raeIssue,
      dueDate: addDays(raeIssue, 14),
      items: [{ description: 'Design support', quantityMilli: 40_000, unitPriceCents: 10_000 }],
    },
    userId,
    userId,
  );

  // Small pending work record for the work-record list.
  db.insert(workRecords)
    .values({
      id: newId(),
      businessId,
      vendorId: vendorIds.figframe!,
      purchaseOrderId: null,
      contractId: null,
      workedOn: isoInMonth(0, 5),
      description: 'Holiday product shoot',
      quantityMilli: 6_000,
      unit: 'hour',
      approvedBy: 'Jordan Lee',
      status: 'pending',
      notes: 'Awaiting approval from the studio lead.',
      createdBy: userId,
      createdAt: nowIso(),
    })
    .run();

  // Expenses across six months.
  const expenseSpecs: Array<{
    monthsAgo: number;
    day: number;
    vendor: string;
    category: string;
    description: string;
    amountCents: number;
    recurring?: boolean;
  }> = [];
  for (let monthsAgo = 5; monthsAgo >= 0; monthsAgo -= 1) {
    expenseSpecs.push(
      { monthsAgo, day: 3, vendor: 'kiln', category: 'office', description: 'Studio rent', amountCents: 240_000, recurring: true },
      { monthsAgo, day: 5, vendor: 'cloudworks', category: 'software', description: 'Cloudworks team workspace', amountCents: 24_900, recurring: true },
      { monthsAgo, day: 7, vendor: 'rivernorth', category: 'utilities', description: 'Business insurance', amountCents: 38_000, recurring: true },
      { monthsAgo, day: 9, vendor: 'solace', category: 'meals', description: 'Client coffee and lunch', amountCents: 8_500 + monthsAgo * 300 },
      { monthsAgo, day: 12, vendor: 'raekim', category: 'contractors', description: 'Freelance design support', amountCents: 200_000, recurring: true },
      { monthsAgo, day: 17, vendor: 'figframe', category: 'marketing', description: 'Campaign photography', amountCents: 90_000 + monthsAgo * 2_000 },
      { monthsAgo, day: 20, vendor: 'cascade', category: 'office', description: 'Print supplies and packaging', amountCents: 32_000 + monthsAgo * 1_000 },
    );
  }
  expenseSpecs.push(
    { monthsAgo: 4, day: 21, vendor: 'figframe', category: 'equipment', description: 'Backup camera body', amountCents: 35_000 },
    { monthsAgo: 3, day: 18, vendor: 'figframe', category: 'equipment', description: 'Lighting stand', amountCents: 22_000 },
    { monthsAgo: 2, day: 22, vendor: 'cascade', category: 'equipment', description: 'Sample display shelves', amountCents: 45_000 },
    { monthsAgo: 1, day: 19, vendor: 'figframe', category: 'equipment', description: 'Reflector kit', amountCents: 18_000 },
    { monthsAgo: 0, day: 9, vendor: 'figframe', category: 'equipment', description: 'Wide-angle production lens', amountCents: 240_000 },
    { monthsAgo: 0, day: 11, vendor: 'solace', category: 'meals', description: 'Client event catering', amountCents: 120_000 },
    { monthsAgo: 0, day: 11, vendor: 'solace', category: 'meals', description: 'Client event catering', amountCents: 120_000 },
  );
  for (const expense of expenseSpecs) {
    const date = isoInMonth(expense.monthsAgo, expense.day);
    db.insert(expenses)
      .values({
        id: newId(),
        businessId,
        vendorId: vendorIds[expense.vendor]!,
        category: expense.category as typeof expenses.$inferInsert.category,
        description: expense.description,
        amountCents: expense.amountCents,
        spentOn: date,
        isRecurring: expense.recurring ?? false,
        createdBy: userId,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      })
      .run();
  }

  // Inventory with an opening balance and a few movements.
  const inventorySpecs = [
    { sku: 'PAP-250', name: 'Studio print paper 250gsm', unit: 'sheet', quantityMilli: 40_000, unitCostCents: 120, reorder: 100_000, supplier: 'cascade' },
    { sku: 'PKG-BOX', name: 'Branded packaging boxes', unit: 'item', quantityMilli: 250_000, unitCostCents: 85, reorder: 100_000, supplier: 'cascade' },
    { sku: 'KIT-SAMP', name: 'Sample material kit', unit: 'kit', quantityMilli: 8_000, unitCostCents: 3_500, reorder: 10_000, supplier: 'cascade' },
    { sku: 'USB-64', name: 'USB delivery drives (64GB)', unit: 'item', quantityMilli: 60_000, unitCostCents: 850, reorder: 20_000, supplier: 'cloudworks' },
    { sku: 'BAN-RET', name: 'Retractable banner stand', unit: 'item', quantityMilli: 12_000, unitCostCents: 4_200, reorder: 5_000, supplier: 'meridianprint' },
  ];
  for (const [index, item] of inventorySpecs.entries()) {
    const itemId = newId();
    const openingDate = isoInMonth(4, 2 + index);
    db.insert(inventoryItems)
      .values({
        id: itemId,
        businessId,
        sku: item.sku,
        name: item.name,
        unit: item.unit,
        quantityMilli: item.quantityMilli,
        unitCostCents: item.unitCostCents,
        reorderLevelMilli: item.reorder,
        supplierId: vendorIds[item.supplier]!,
        archived: false,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      })
      .run();
    db.insert(inventoryMovements)
      .values({
        id: newId(),
        businessId,
        itemId,
        type: 'in',
        quantityMilli: item.quantityMilli + 20_000,
        unitCostCents: item.unitCostCents,
        occurredOn: openingDate,
        reference: 'Opening count',
        note: 'Initial demo stock.',
        createdBy: userId,
        createdAt: nowIso(),
      })
      .run();
    db.insert(inventoryMovements)
      .values({
        id: newId(),
        businessId,
        itemId,
        type: 'out',
        quantityMilli: 20_000,
        unitCostCents: item.unitCostCents,
        occurredOn: isoInMonth(1, 12 + index),
        reference: 'Production use',
        note: 'Used on a client project.',
        createdBy: userId,
        createdAt: nowIso(),
      })
      .run();
  }

  const summary = runAudit(businessId, userId);
  refreshNotifications(businessId);

  console.log('');
  console.log('Demo workspace ready.');
  console.log(`  Business: Northline Studio (flagged as demo data)`);
  console.log(`  Email:    ${DEMO_EMAIL}`);
  console.log(`  Password: ${DEMO_PASSWORD}`);
  console.log(`  Invoices: ${db.select({ id: invoices.id }).from(invoices).where(eq(invoices.businessId, businessId)).all().length}`);
  console.log(`  Expenses: ${db.select({ id: expenses.id }).from(expenses).where(eq(expenses.businessId, businessId)).all().length}`);
  console.log(`  Leader:   ${monthStart(today)} to ${today}`);
  console.log(
    `  Audit:    ${summary.summary.findingsCreated} findings created, ${summary.summary.findingsUpdated} updated`,
  );
  void and;
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Seed failed', error);
    process.exit(1);
  });
