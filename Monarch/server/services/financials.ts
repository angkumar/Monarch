import { and, desc, eq } from 'drizzle-orm';
import type { InvoiceDirection } from '@shared/schemas';
import { formatMoney, formatQuantity } from '@shared/money';
import { db } from '../db';
import {
  auditFindings,
  auditLogs,
  businesses,
  customers,
  documents,
  expenses,
  inventoryItems,
  invoices,
  invoiceItems,
  payments,
  vendors,
} from '../db/schema';
import {
  addDays,
  addMonths,
  diffDays,
  lastMonths,
  monthKey,
  monthLabel,
  monthStart,
  safeJson,
  todayIso,
} from '../lib/http';

export type InvoiceRecord = typeof invoices.$inferSelect;
export type PaymentRecord = typeof payments.$inferSelect;
export type ExpenseRecord = typeof expenses.$inferSelect;

export type DerivedInvoiceStatus = 'draft' | 'void' | 'paid' | 'partial' | 'overdue' | 'open';

export interface InvoiceView extends InvoiceRecord {
  customerName: string | null;
  vendorName: string | null;
  counterpartyName: string;
  paidCents: number;
  balanceCents: number;
  paymentStatus: DerivedInvoiceStatus;
  isOverdue: boolean;
  daysOverdue: number;
  lastPaymentDate: string | null;
  openFindingCount: number;
}

export interface PartyNames {
  customers: Map<string, string>;
  vendors: Map<string, string>;
}

export function loadPartyNames(businessId: string): PartyNames {
  const customerRows = db
    .select({ id: customers.id, name: customers.name })
    .from(customers)
    .where(eq(customers.businessId, businessId))
    .all();
  const vendorRows = db
    .select({ id: vendors.id, name: vendors.name })
    .from(vendors)
    .where(eq(vendors.businessId, businessId))
    .all();
  return {
    customers: new Map(customerRows.map((row) => [row.id, row.name])),
    vendors: new Map(vendorRows.map((row) => [row.id, row.name])),
  };
}

function deriveStatus(invoice: InvoiceRecord, paidCents: number, today: string): DerivedInvoiceStatus {
  if (invoice.status === 'draft') return 'draft';
  if (invoice.status === 'void') return 'void';
  const balance = invoice.totalCents - paidCents;
  if (balance <= 0) return 'paid';
  if (invoice.dueDate < today) return 'overdue';
  if (paidCents > 0) return 'partial';
  return 'open';
}

export function loadInvoiceViews(businessId: string): InvoiceView[] {
  const today = todayIso();
  const invoiceRows = db
    .select()
    .from(invoices)
    .where(eq(invoices.businessId, businessId))
    .orderBy(desc(invoices.issueDate), desc(invoices.createdAt))
    .all();
  const paymentRows = db
    .select()
    .from(payments)
    .where(eq(payments.businessId, businessId))
    .all();
  const findingRows = db
    .select({ invoiceId: auditFindings.invoiceId, status: auditFindings.status })
    .from(auditFindings)
    .where(eq(auditFindings.businessId, businessId))
    .all();
  const parties = loadPartyNames(businessId);

  const paidByInvoice = new Map<string, number>();
  const lastPaymentByInvoice = new Map<string, string>();
  for (const payment of paymentRows) {
    paidByInvoice.set(payment.invoiceId, (paidByInvoice.get(payment.invoiceId) ?? 0) + payment.amountCents);
    const previous = lastPaymentByInvoice.get(payment.invoiceId);
    if (!previous || payment.paidAt > previous) lastPaymentByInvoice.set(payment.invoiceId, payment.paidAt);
  }

  const openFindingsByInvoice = new Map<string, number>();
  for (const finding of findingRows) {
    if (finding.status === 'open' || finding.status === 'investigating') {
      openFindingsByInvoice.set(finding.invoiceId, (openFindingsByInvoice.get(finding.invoiceId) ?? 0) + 1);
    }
  }

  return invoiceRows.map((invoice) => {
    const paidCents = paidByInvoice.get(invoice.id) ?? 0;
    const balanceCents = Math.max(0, invoice.totalCents - paidCents);
    const customerName = invoice.customerId ? parties.customers.get(invoice.customerId) ?? null : null;
    const vendorName = invoice.vendorId ? parties.vendors.get(invoice.vendorId) ?? null : null;
    const paymentStatus = deriveStatus(invoice, paidCents, today);
    const isOverdue = paymentStatus === 'overdue';
    return {
      ...invoice,
      customerName,
      vendorName,
      counterpartyName: customerName ?? vendorName ?? 'Unassigned',
      paidCents,
      balanceCents,
      paymentStatus,
      isOverdue,
      daysOverdue: isOverdue ? Math.max(1, diffDays(invoice.dueDate, today)) : 0,
      lastPaymentDate: lastPaymentByInvoice.get(invoice.id) ?? null,
      openFindingCount: openFindingsByInvoice.get(invoice.id) ?? 0,
    };
  });
}

export function previousPeriod(from: string, to: string): { from: string; to: string } {
  const span = Math.max(1, diffDays(from, to) + 1);
  const previousTo = addDays(from, -1);
  const previousFrom = addDays(previousTo, -(span - 1));
  return { from: previousFrom, to: previousTo };
}

function trendMonths(_from: string, to: string): string[] {
  // Always show a trailing six-month trend so one-month views keep context.
  return lastMonths(to, 6);
}

export function getOverview(businessId: string, from: string, to: string) {
  const today = todayIso();
  const views = loadInvoiceViews(businessId);
  const previous = previousPeriod(from, to);
  const expenseRows = db.select().from(expenses).where(eq(expenses.businessId, businessId)).all();
  const allPayments = db.select().from(payments).where(eq(payments.businessId, businessId)).all();
  const invoiceById = new Map(views.map((view) => [view.id, view]));
  const findingRows = db
    .select()
    .from(auditFindings)
    .where(eq(auditFindings.businessId, businessId))
    .orderBy(desc(auditFindings.createdAt))
    .all();
  const parties = loadPartyNames(businessId);

  const receivable = views.filter((view) => view.direction === 'receivable' && view.status !== 'void');
  const payable = views.filter((view) => view.direction === 'payable' && view.status !== 'void');

  const revenueIn = (start: string, end: string) =>
    allPayments.reduce((total, payment) => {
      const invoice = invoiceById.get(payment.invoiceId);
      if (!invoice || invoice.direction !== 'receivable') return total;
      if (payment.paidAt < start || payment.paidAt > end) return total;
      return total + payment.amountCents;
    }, 0);

  const expensesIn = (start: string, end: string) =>
    expenseRows.reduce(
      (total, expense) => (expense.spentOn >= start && expense.spentOn <= end ? total + expense.amountCents : total),
      0,
    );

  const revenueCents = revenueIn(from, to);
  const expensesCents = expensesIn(from, to);
  const previousRevenue = revenueIn(previous.from, previous.to);
  const previousExpenses = expensesIn(previous.from, previous.to);

  const outstandingCents = receivable.reduce(
    (total, invoice) => (invoice.status === 'draft' ? total : total + invoice.balanceCents),
    0,
  );
  const overdueInvoices = receivable.filter(
    (invoice) => invoice.status !== 'draft' && invoice.isOverdue && invoice.balanceCents > 0,
  );
  const overdueCents = overdueInvoices.reduce((total, invoice) => total + invoice.balanceCents, 0);
  const openFindings = findingRows.filter(
    (finding) => finding.status === 'open' || finding.status === 'investigating',
  );

  const months = trendMonths(from, to);
  const trend = months.map((key) => {
    const monthStartDate = `${key}-01`;
    const monthEndDate = addDays(addMonths(monthStartDate, 1), -1);
    const revenue = revenueIn(monthStartDate, monthEndDate);
    const spent = expensesIn(monthStartDate, monthEndDate);
    return {
      month: key,
      label: monthLabel(key),
      revenueCents: revenue,
      expensesCents: spent,
      netCents: revenue - spent,
    };
  });

  const recentTransactions = [
    ...allPayments
      .map((payment) => {
        const invoice = invoiceById.get(payment.invoiceId);
        if (!invoice) return null;
        return {
          id: payment.id,
          type: 'payment' as const,
          description: `Payment received · ${invoice.number}`,
          party: invoice.counterpartyName,
          date: payment.paidAt,
          amountCents: payment.amountCents,
          direction: 'in' as const,
          link: `/app/invoices/${invoice.id}`,
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item)),
    ...expenseRows.map((expense) => ({
      id: expense.id,
      type: 'expense' as const,
                description: expense.description,
          party: expense.vendorId ? parties.vendors.get(expense.vendorId) ?? 'Vendor' : 'Expense',
      date: expense.spentOn,
      amountCents: expense.amountCents,
      direction: 'out' as const,
      link: '/app/expenses',
    })),
  ]
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, 8);

  const upcoming = payable
    .filter((invoice) => invoice.status !== 'draft' && invoice.balanceCents > 0)
    .sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1))
    .slice(0, 6)
    .map((invoice) => ({
      id: invoice.id,
      number: invoice.number,
      counterparty: invoice.counterpartyName,
      dueDate: invoice.dueDate,
      balanceCents: invoice.balanceCents,
      daysUntil: diffDays(today, invoice.dueDate),
      isOverdue: invoice.isOverdue,
    }));

  const billsDueCents = payable
    .filter(
      (invoice) =>
        invoice.status !== 'draft' &&
        invoice.balanceCents > 0 &&
        invoice.dueDate <= addDays(today, 14),
    )
    .reduce((total, invoice) => total + invoice.balanceCents, 0);

  const topFindings = openFindings
    .slice()
    .sort((a, b) => {
      const rank = { high: 0, medium: 1, low: 2, info: 3 } as const;
      return rank[a.severity] - rank[b.severity];
    })
    .slice(0, 4)
    .map((finding) => {
      const invoice = invoiceById.get(finding.invoiceId);
      return {
        id: finding.id,
        ruleId: finding.ruleId,
        title: finding.title,
        severity: finding.severity,
        classification: finding.classification,
        status: finding.status,
        differenceCents: finding.differenceCents ?? 0,
        invoiceId: finding.invoiceId,
        invoiceNumber: invoice?.number ?? null,
        counterparty: invoice?.counterpartyName ?? null,
      };
    });

  const lowStock = db
    .select()
    .from(inventoryItems)
    .where(and(eq(inventoryItems.businessId, businessId), eq(inventoryItems.archived, false)))
    .all()
    .filter((item) => item.quantityMilli <= item.reorderLevelMilli);

  return {
    period: { from, to, previousFrom: previous.from, previousTo: previous.to },
    today,
    metrics: {
      revenueCents,
      revenuePreviousCents: previousRevenue,
      expensesCents,
      expensesPreviousCents: previousExpenses,
      netCents: revenueCents - expensesCents,
      netPreviousCents: previousRevenue - previousExpenses,
      outstandingCents,
      overdueCents,
      overdueCount: overdueInvoices.length,
      overdueInvoices: overdueInvoices.slice(0, 5).map((invoice) => ({
        id: invoice.id,
        number: invoice.number,
        counterparty: invoice.counterpartyName,
        dueDate: invoice.dueDate,
        balanceCents: invoice.balanceCents,
        daysOverdue: invoice.daysOverdue,
      })),
      openFindings: openFindings.length,
      highFindings: openFindings.filter((finding) => finding.severity === 'high').length,
      billsDueCents,
      lowStockCount: lowStock.length,
      invoiceCount: views.length,
      unpaidInvoiceCount: receivable.filter((invoice) => invoice.balanceCents > 0 && invoice.status !== 'draft')
        .length,
    },
    trend,
    recentTransactions,
    upcoming,
    topFindings,
  };
}

export function getInvoiceDetail(businessId: string, invoiceId: string) {
  const view = loadInvoiceViews(businessId).find((invoice) => invoice.id === invoiceId);
  if (!view) return null;

  const items = db
    .select()
    .from(invoiceItems)
    .where(and(eq(invoiceItems.businessId, businessId), eq(invoiceItems.invoiceId, invoiceId)))
    .orderBy(invoiceItems.position)
    .all();
  const paymentRows = db
    .select()
    .from(payments)
    .where(and(eq(payments.businessId, businessId), eq(payments.invoiceId, invoiceId)))
    .orderBy(desc(payments.paidAt))
    .all();
  const findingRows = db
    .select()
    .from(auditFindings)
    .where(and(eq(auditFindings.businessId, businessId), eq(auditFindings.invoiceId, invoiceId)))
    .orderBy(desc(auditFindings.createdAt))
    .all();
  const documentRows = db
    .select()
    .from(documents)
    .where(and(eq(documents.businessId, businessId), eq(documents.invoiceId, invoiceId)))
    .orderBy(desc(documents.createdAt))
    .all();
  const history = db
    .select()
    .from(auditLogs)
    .where(and(eq(auditLogs.businessId, businessId), eq(auditLogs.entityType, 'invoice'), eq(auditLogs.entityId, invoiceId)))
    .orderBy(desc(auditLogs.createdAt))
    .limit(50)
    .all();

  return {
    invoice: view,
    items,
    payments: paymentRows,
    findings: findingRows.map((finding) => ({ ...finding, evidence: safeJson<Record<string, unknown>>(finding.evidenceJson, {}) })),
    documents: documentRows.map(({ storagePath: _storagePath, ...document }) => document),
    history,
  };
}

export function listInvoiceViews(
  businessId: string,
  filters: {
    direction?: InvoiceDirection;
    status?: string;
    search?: string;
    from?: string;
    to?: string;
    counterpartyId?: string;
  },
): InvoiceView[] {
  const views = loadInvoiceViews(businessId);
  const search = filters.search?.trim().toLowerCase();
  return views.filter((invoice) => {
    if (filters.direction && invoice.direction !== filters.direction) return false;
    if (filters.from && invoice.issueDate < filters.from) return false;
    if (filters.to && invoice.issueDate > filters.to) return false;
    if (filters.counterpartyId) {
      if (invoice.customerId !== filters.counterpartyId && invoice.vendorId !== filters.counterpartyId) return false;
    }
    if (filters.status) {
      if (filters.status === 'unpaid' && !(invoice.paidCents === 0 && invoice.balanceCents > 0)) return false;
      if (filters.status === 'partial' && !(invoice.paidCents > 0 && invoice.balanceCents > 0)) return false;
      if (filters.status === 'paid' && invoice.paymentStatus !== 'paid') return false;
      if (filters.status === 'overdue' && !invoice.isOverdue) return false;
      if (filters.status === 'open' && invoice.paymentStatus !== 'open') return false;
      if (filters.status === 'draft' && invoice.paymentStatus !== 'draft') return false;
      if (filters.status === 'void' && invoice.paymentStatus !== 'void') return false;
    }
    if (search) {
      const haystack = `${invoice.number} ${invoice.counterpartyName} ${invoice.notes ?? ''}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });
}

// ---------------------------------------------------------------------------
// Revenue
// ---------------------------------------------------------------------------

export function getRevenue(businessId: string, from: string, to: string) {
  const today = todayIso();
  const views = loadInvoiceViews(businessId);
  const paymentRows = db
    .select()
    .from(payments)
    .where(eq(payments.businessId, businessId))
    .orderBy(desc(payments.paidAt))
    .all();
  const customerRows = db
    .select()
    .from(customers)
    .where(eq(customers.businessId, businessId))
    .all();
  const invoiceById = new Map(views.map((view) => [view.id, view]));
  const receivable = views.filter((view) => view.direction === 'receivable' && view.status !== 'void');
  const previous = previousPeriod(from, to);

  const paymentsIn = (start: string, end: string) =>
    paymentRows.filter((payment) => {
      const invoice = invoiceById.get(payment.invoiceId);
      return invoice?.direction === 'receivable' && payment.paidAt >= start && payment.paidAt <= end;
    });

  const currentPayments = paymentsIn(from, to);
  const previousPayments = paymentsIn(previous.from, previous.to);
  const collectedCents = currentPayments.reduce((total, payment) => total + payment.amountCents, 0);
  const previousCollectedCents = previousPayments.reduce((total, payment) => total + payment.amountCents, 0);
  const invoicedCents = receivable
    .filter((invoice) => invoice.issueDate >= from && invoice.issueDate <= to && invoice.status !== 'draft')
    .reduce((total, invoice) => total + invoice.totalCents, 0);
  const outstandingCents = receivable
    .filter((invoice) => invoice.status !== 'draft')
    .reduce((total, invoice) => total + invoice.balanceCents, 0);
  const overdueCents = receivable
    .filter((invoice) => invoice.status !== 'draft' && invoice.isOverdue)
    .reduce((total, invoice) => total + invoice.balanceCents, 0);

  const months = trendMonths(from, to);
  const trend = months.map((key) => {
    const start = `${key}-01`;
    const end = addDays(addMonths(start, 1), -1);
    const collected = paymentsIn(start, end).reduce((total, payment) => total + payment.amountCents, 0);
    const billed = receivable
      .filter((invoice) => invoice.issueDate >= start && invoice.issueDate <= end && invoice.status !== 'draft')
      .reduce((total, invoice) => total + invoice.totalCents, 0);
    return { month: key, label: monthLabel(key), collectedCents: collected, invoicedCents: billed };
  });

  const customerBreakdown = customerRows
    .map((customer) => {
      const customerInvoices = receivable.filter((invoice) => invoice.customerId === customer.id);
      const billedCents = customerInvoices
        .filter((invoice) => invoice.issueDate >= from && invoice.issueDate <= to && invoice.status !== 'draft')
        .reduce((total, invoice) => total + invoice.totalCents, 0);
      const collectedCentsForCustomer = paymentRows
        .filter((payment) => {
          const invoice = invoiceById.get(payment.invoiceId);
          return (
            invoice?.customerId === customer.id &&
            invoice.direction === 'receivable' &&
            payment.paidAt >= from &&
            payment.paidAt <= to
          );
        })
        .reduce((total, payment) => total + payment.amountCents, 0);
      const outstanding = customerInvoices
        .filter((invoice) => invoice.status !== 'draft')
        .reduce((total, invoice) => total + invoice.balanceCents, 0);
      const paidInvoices = customerInvoices.filter((invoice) => invoice.paymentStatus === 'paid' && invoice.lastPaymentDate);
      const averageDays =
        paidInvoices.length > 0
          ? Math.round(
              paidInvoices.reduce(
                (total, invoice) => total + diffDays(invoice.issueDate, invoice.lastPaymentDate ?? invoice.issueDate),
                0,
              ) / paidInvoices.length,
            )
          : null;
      const lastPayment = paymentRows
        .filter((payment) => invoiceById.get(payment.invoiceId)?.customerId === customer.id)
        .map((payment) => payment.paidAt)
        .sort()
        .at(-1);
      return {
        id: customer.id,
        name: customer.name,
        billedCents,
        collectedCents: collectedCentsForCustomer,
        outstandingCents: outstanding,
        lastPaymentDate: lastPayment ?? null,
        averageDaysToPay: averageDays,
        invoiceCount: customerInvoices.length,
      };
    })
    .filter((customer) => customer.billedCents > 0 || customer.collectedCents > 0 || customer.outstandingCents > 0)
    .sort((a, b) => b.billedCents - a.billedCents);

  const receivables = receivable
    .filter((invoice) => invoice.balanceCents > 0 && invoice.status !== 'draft')
    .sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1))
    .map((invoice) => ({
      id: invoice.id,
      number: invoice.number,
      customerName: invoice.counterpartyName,
      customerId: invoice.customerId,
      issueDate: invoice.issueDate,
      dueDate: invoice.dueDate,
      totalCents: invoice.totalCents,
      paidCents: invoice.paidCents,
      balanceCents: invoice.balanceCents,
      status: invoice.paymentStatus,
      daysOverdue: invoice.daysOverdue,
    }));

  return {
    period: { from, to, previousFrom: previous.from, previousTo: previous.to },
    metrics: {
      collectedCents,
      collectedPreviousCents: previousCollectedCents,
      invoicedCents,
      outstandingCents,
      overdueCents,
      openInvoiceCount: receivables.length,
    },
    trend,
    customers: customerBreakdown,
    receivables,
    recentPayments: currentPayments.slice(0, 12).map((payment) => {
      const invoice = invoiceById.get(payment.invoiceId);
      return {
        id: payment.id,
        invoiceId: payment.invoiceId,
        invoiceNumber: invoice?.number ?? '',
        customerName: invoice?.counterpartyName ?? '',
        amountCents: payment.amountCents,
        paidAt: payment.paidAt,
        method: payment.method,
      };
    }),
  };
}

// ---------------------------------------------------------------------------
// Expenses
// ---------------------------------------------------------------------------

export interface ExpenseInsight {
  id: string;
  kind: 'recurring' | 'unusual' | 'possible_duplicate' | 'summary';
  title: string;
  body: string;
  severity: 'info' | 'low' | 'medium';
  amountCents?: number;
  expenseIds?: string[];
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return Math.round(((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2);
  }
  return sorted[middle] ?? 0;
}

export function getExpensesView(businessId: string, from: string, to: string) {
  const currency =
    db.select({ currency: businesses.currency }).from(businesses).where(eq(businesses.id, businessId)).get()?.currency ?? 'USD';
  const money = (cents: number) => formatMoney(cents, currency);
  const expenseRows = db
    .select()
    .from(expenses)
    .where(eq(expenses.businessId, businessId))
    .orderBy(desc(expenses.spentOn))
    .all();
  const parties = loadPartyNames(businessId);
  const previous = previousPeriod(from, to);
  const periodExpenses = expenseRows.filter((expense) => expense.spentOn >= from && expense.spentOn <= to);
  const previousExpenses = expenseRows.filter(
    (expense) => expense.spentOn >= previous.from && expense.spentOn <= previous.to,
  );
  const totalCents = periodExpenses.reduce((total, expense) => total + expense.amountCents, 0);
  const previousCents = previousExpenses.reduce((total, expense) => total + expense.amountCents, 0);

  const categoryMap = new Map<string, number>();
  for (const expense of periodExpenses) {
    categoryMap.set(expense.category, (categoryMap.get(expense.category) ?? 0) + expense.amountCents);
  }
  const categories = [...categoryMap.entries()]
    .map(([category, amountCents]) => ({ category, amountCents }))
    .sort((a, b) => b.amountCents - a.amountCents);

  const months = trendMonths(from, to);
  const trend = months.map((key) => {
    const total = expenseRows
      .filter((expense) => monthKey(expense.spentOn) === key)
      .reduce((sum, expense) => sum + expense.amountCents, 0);
    return { month: key, label: monthLabel(key), amountCents: total };
  });

  const lookbackStart = addMonths(from, -6);
  const lookback = expenseRows.filter((expense) => expense.spentOn >= lookbackStart && expense.spentOn <= to);

  // Recurrence: three or more months in the last six, similar amount.
  const groups = new Map<string, ExpenseRecord[]>();
  for (const expense of lookback) {
    const key = expense.vendorId
      ? `vendor:${expense.vendorId}`
      : `text:${expense.category}:${expense.description.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim()}`;
    const group = groups.get(key) ?? [];
    group.push(expense);
    groups.set(key, group);
  }

  const recurring: Array<{
    key: string;
    label: string;
    averageCents: number;
    months: string[];
    lastDate: string;
    isMarked: boolean;
  }> = [];
  for (const [key, group] of groups) {
    const monthsPresent = [...new Set(group.map((expense) => monthKey(expense.spentOn)))].sort();
    if (monthsPresent.length < 3) continue;
    const amounts = group.map((expense) => expense.amountCents);
    const avg = Math.round(amounts.reduce((sum, amount) => sum + amount, 0) / amounts.length);
    if (avg <= 0) continue;
    const spread = Math.max(...amounts) - Math.min(...amounts);
    if (spread / avg > 0.25) continue;
    const lastDate = group.map((expense) => expense.spentOn).sort().at(-1) ?? to;
    const first = group[0];
    recurring.push({
      key,
      label: first?.vendorId ? parties.vendors.get(first.vendorId) ?? 'Recurring cost' : first?.description ?? 'Recurring cost',
      averageCents: avg,
      months: monthsPresent,
      lastDate,
      isMarked: group.some((expense) => expense.isRecurring),
    });
  }
  recurring.sort((a, b) => b.averageCents - a.averageCents);

  const insights: ExpenseInsight[] = [];
  for (const item of recurring.slice(0, 3)) {
    insights.push({
      id: `recurring:${item.key}`,
      kind: 'recurring',
      title: `Possible recurring cost: ${item.label}`,
      body: `${item.months.length} similar charges since ${item.months[0]}. Average ${money(item.averageCents)} per charge. Review whether the service is still needed.`,
      severity: 'info',
      amountCents: item.averageCents,
    });
  }

  const categoryHistory = new Map<string, number[]>();
  for (const expense of lookback) {
    const list = categoryHistory.get(expense.category) ?? [];
    list.push(expense.amountCents);
    categoryHistory.set(expense.category, list);
  }
  const unusual = periodExpenses
    .map((expense) => {
      const benchmarks = (categoryHistory.get(expense.category) ?? []).filter(
        (amount) => amount !== expense.amountCents,
      );
      if (benchmarks.length < 4) return null;
      const categoryMedian = median(benchmarks);
      if (expense.amountCents > Math.max(categoryMedian * 2.5, 15_000)) {
        return { expense, categoryMedian };
      }
      return null;
    })
    .filter((value): value is { expense: ExpenseRecord; categoryMedian: number } => Boolean(value));

  for (const item of unusual.slice(0, 3)) {
    const vendorName = item.expense.vendorId ? parties.vendors.get(item.expense.vendorId) : null;
    insights.push({
      id: `unusual:${item.expense.id}`,
      kind: 'unusual',
      title: `Unusually high expense: ${item.expense.description}`,
      body: `This charge is above the typical amount for ${item.expense.category.replace(/_/g, ' ')}. Typical charge: ${money(item.categoryMedian)}. It may be legitimate — review the receipt${vendorName ? ` from ${vendorName}` : ''}.`,
      severity: 'low',
      amountCents: item.expense.amountCents,
      expenseIds: [item.expense.id],
    });
  }

  const duplicateMap = new Map<string, ExpenseRecord[]>();
  for (const expense of periodExpenses) {
    const key = `${expense.vendorId ?? 'none'}:${expense.amountCents}:${expense.spentOn}`;
    const list = duplicateMap.get(key) ?? [];
    list.push(expense);
    duplicateMap.set(key, list);
  }
  for (const [, group] of duplicateMap) {
    if (group.length < 2) continue;
    const first = group[0];
    if (!first) continue;
    insights.push({
      id: `duplicate:${first.id}`,
      kind: 'possible_duplicate',
      title: 'Possible duplicate expense',
      body: `${group.length} expenses share the same vendor, amount and date. Confirm that each charge is real before you keep them both.`,
      severity: 'medium',
      amountCents: first.amountCents,
      expenseIds: group.map((expense) => expense.id),
    });
  }

  const rows = periodExpenses.map((expense) => ({
    ...expense,
    vendorName: expense.vendorId ? parties.vendors.get(expense.vendorId) ?? null : null,
  }));

  return {
    period: { from, to, previousFrom: previous.from, previousTo: previous.to },
    metrics: {
      totalCents,
      previousCents,
      averageCents: periodExpenses.length > 0 ? Math.round(totalCents / periodExpenses.length) : 0,
      recurringCount: recurring.length,
      unusualCount: unusual.length,
    },
    categories,
    trend,
    expenses: rows,
    recurring,
    insights,
  };
}

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------

export function getReport(businessId: string, kind: string, from: string, to: string) {
  const today = todayIso();
  const views = loadInvoiceViews(businessId);
  const expenseRows = db
    .select()
    .from(expenses)
    .where(eq(expenses.businessId, businessId))
    .all();
  const paymentRows = db.select().from(payments).where(eq(payments.businessId, businessId)).all();
  const invoiceById = new Map(views.map((view) => [view.id, view]));
  const periodExpenses = expenseRows.filter((expense) => expense.spentOn >= from && expense.spentOn <= to);
  const partyNames = loadPartyNames(businessId);

  if (kind === 'pl') {
    const keys = [...new Set([
      ...paymentMonths(paymentRows, invoiceById, from, to),
      ...periodExpenses.map((expense) => monthKey(expense.spentOn)),
    ])].sort();
    const rows = keys.map((key) => {
      const start = `${key}-01`;
      const end = addDays(addMonths(start, 1), -1);
      const revenue = paymentRows
        .filter((payment) => {
          const invoice = invoiceById.get(payment.invoiceId);
          return invoice?.direction === 'receivable' && payment.paidAt >= start && payment.paidAt <= end;
        })
        .reduce((sum, payment) => sum + payment.amountCents, 0);
      const spent = periodExpenses
        .filter((expense) => monthKey(expense.spentOn) === key)
        .reduce((sum, expense) => sum + expense.amountCents, 0);
      return {
        month: key,
        label: monthLabel(key),
        revenueCents: revenue,
        expensesCents: spent,
        netCents: revenue - spent,
      };
    });
    const totals = rows.reduce(
      (acc, row) => ({
        revenueCents: acc.revenueCents + row.revenueCents,
        expensesCents: acc.expensesCents + row.expensesCents,
        netCents: acc.netCents + row.netCents,
      }),
      { revenueCents: 0, expensesCents: 0, netCents: 0 },
    );
    return { kind: 'pl' as const, period: { from, to }, rows, totals };
  }

  if (kind === 'categories') {
    const map = new Map<string, { amountCents: number; count: number }>();
    for (const expense of periodExpenses) {
      const entry = map.get(expense.category) ?? { amountCents: 0, count: 0 };
      entry.amountCents += expense.amountCents;
      entry.count += 1;
      map.set(expense.category, entry);
    }
    const total = [...map.values()].reduce((sum, entry) => sum + entry.amountCents, 0);
    const rows = [...map.entries()]
      .map(([category, entry]) => ({
        category,
        amountCents: entry.amountCents,
        count: entry.count,
        percent: total > 0 ? Math.round((entry.amountCents / total) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.amountCents - a.amountCents);
    return { kind: 'categories' as const, period: { from, to }, rows, totalCents: total };
  }

  if (kind === 'aging') {
    const buckets = [
      { key: 'current', label: 'Not yet due', min: -1_000_000, max: 0 },
      { key: '1-30', label: '1–30 days', min: 1, max: 30 },
      { key: '31-60', label: '31–60 days', min: 31, max: 60 },
      { key: '61-90', label: '61–90 days', min: 61, max: 90 },
      { key: '90+', label: '90+ days', min: 91, max: 1_000_000 },
    ];
    const receivables = views.filter(
      (invoice) =>
        invoice.direction === 'receivable' &&
        invoice.status !== 'draft' &&
        invoice.status !== 'void' &&
        invoice.balanceCents > 0,
    );
    const rows = receivables
      .map((invoice) => ({
        id: invoice.id,
        number: invoice.number,
        customerName: invoice.counterpartyName,
        dueDate: invoice.dueDate,
        balanceCents: invoice.balanceCents,
        daysOverdue: invoice.dueDate < today ? diffDays(invoice.dueDate, today) : 0,
      }))
      .sort((a, b) => b.daysOverdue - a.daysOverdue);
    const summary = buckets.map((bucket) => ({
      key: bucket.key,
      label: bucket.label,
      amountCents: rows
        .filter((row) => row.daysOverdue >= bucket.min && row.daysOverdue <= bucket.max)
        .reduce((sum, row) => sum + row.balanceCents, 0),
    }));
    return { kind: 'aging' as const, period: { from, to }, asOf: today, rows, summary, totalCents: rows.reduce((sum, row) => sum + row.balanceCents, 0) };
  }

  if (kind === 'vendors') {
    const map = new Map<string, { name: string; spentCents: number; expenseCount: number; invoicedCents: number }>();
    for (const expense of periodExpenses) {
      const name = expense.vendorId ? partyNames.vendors.get(expense.vendorId) ?? 'Unassigned vendor' : 'Unassigned vendor';
      const key = expense.vendorId ?? 'unassigned';
      const entry = map.get(key) ?? { name, spentCents: 0, expenseCount: 0, invoicedCents: 0 };
      entry.spentCents += expense.amountCents;
      entry.expenseCount += 1;
      map.set(key, entry);
    }
    for (const invoice of views) {
      if (invoice.direction !== 'payable' || invoice.status === 'void' || invoice.status === 'draft') continue;
      if (invoice.issueDate < from || invoice.issueDate > to) continue;
      const key = invoice.vendorId ?? 'unassigned';
      const entry = map.get(key) ?? {
        name: invoice.vendorId ? partyNames.vendors.get(invoice.vendorId) ?? 'Unassigned vendor' : 'Unassigned vendor',
        spentCents: 0,
        expenseCount: 0,
        invoicedCents: 0,
      };
      entry.invoicedCents += invoice.totalCents;
      map.set(key, entry);
    }
    const rows = [...map.entries()]
      .map(([id, entry]) => ({ id, ...entry, totalCents: entry.spentCents }))
      .sort((a, b) => b.spentCents + b.invoicedCents - (a.spentCents + a.invoicedCents));
    return { kind: 'vendors' as const, period: { from, to }, rows };
  }

  if (kind === 'invoices') {
    const inRange = views.filter((invoice) => invoice.issueDate >= from && invoice.issueDate <= to);
    const groups = [
      { key: 'paid', label: 'Paid' },
      { key: 'open', label: 'Open' },
      { key: 'partial', label: 'Partially paid' },
      { key: 'overdue', label: 'Overdue' },
      { key: 'draft', label: 'Draft' },
      { key: 'void', label: 'Void' },
    ];
    const rows = groups.map((group) => {
      const list = inRange.filter((invoice) => invoice.paymentStatus === group.key);
      return {
        status: group.key,
        label: group.label,
        count: list.length,
        totalCents: list.reduce((sum, invoice) => sum + invoice.totalCents, 0),
        balanceCents: list.reduce((sum, invoice) => sum + invoice.balanceCents, 0),
      };
    });
    return {
      kind: 'invoices' as const,
      period: { from, to },
      rows,
      totals: {
        count: inRange.length,
        totalCents: inRange.reduce((sum, invoice) => sum + invoice.totalCents, 0),
        receivedCents: inRange.filter((invoice) => invoice.direction === 'receivable').reduce((sum, invoice) => sum + invoice.paidCents, 0),
      },
    };
  }

  throw new Error('Unknown report');
}

function paymentMonths(
  paymentRows: PaymentRecord[],
  invoiceById: Map<string, InvoiceView>,
  from: string,
  to: string,
): string[] {
  return [
    ...new Set(
      paymentRows
        .filter((payment) => {
          const invoice = invoiceById.get(payment.invoiceId);
          return invoice?.direction === 'receivable' && payment.paidAt >= from && payment.paidAt <= to;
        })
        .map((payment) => monthKey(payment.paidAt)),
    ),
  ];
}

// ---------------------------------------------------------------------------
// Supporting records
// ---------------------------------------------------------------------------

export function listCustomersWithStats(businessId: string) {
  const views = loadInvoiceViews(businessId);
  return db
    .select()
    .from(customers)
    .where(eq(customers.businessId, businessId))
    .all()
    .map((customer) => {
      const list = views.filter((invoice) => invoice.customerId === customer.id && invoice.status !== 'void');
      return {
        ...customer,
        openBalanceCents: list.reduce((sum, invoice) => sum + invoice.balanceCents, 0),
        invoiceCount: list.length,
      };
    });
}

export function listVendorsWithStats(businessId: string) {
  const views = loadInvoiceViews(businessId);
  const expenseRows = db.select().from(expenses).where(eq(expenses.businessId, businessId)).all();
  return db
    .select()
    .from(vendors)
    .where(eq(vendors.businessId, businessId))
    .all()
    .map((vendor) => {
      const list = views.filter((invoice) => invoice.vendorId === vendor.id);
      return {
        ...vendor,
        payableCents: list
          .filter((invoice) => invoice.direction === 'payable' && invoice.status !== 'void')
          .reduce((sum, invoice) => sum + invoice.totalCents, 0),
        expenseCents: expenseRows
          .filter((expense) => expense.vendorId === vendor.id)
          .reduce((sum, expense) => sum + expense.amountCents, 0),
        invoiceCount: list.length,
      };
    });
}

export function getLowStock(businessId: string) {
  return db
    .select()
    .from(inventoryItems)
    .where(and(eq(inventoryItems.businessId, businessId), eq(inventoryItems.archived, false)))
    .all()
    .filter((item) => item.quantityMilli <= item.reorderLevelMilli);
}

export function unpaidReceivables(businessId: string) {
  const today = todayIso();
  return loadInvoiceViews(businessId).filter(
    (invoice) =>
      invoice.direction === 'receivable' &&
      invoice.status !== 'draft' &&
      invoice.status !== 'void' &&
      invoice.balanceCents > 0 &&
      invoice.dueDate < today,
  );
}

