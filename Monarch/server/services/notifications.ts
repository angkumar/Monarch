import { and, eq } from 'drizzle-orm';
import type { NotificationType } from '@shared/schemas';
import { NOTIFICATION_TYPES } from '@shared/schemas';
import { db, newId, sqlite } from '../db';
import {
  auditFindings,
  businesses,
  expenses,
  inventoryItems,
  memberships,
  notificationPreferences,
  notifications,
} from '../db/schema';
import { addDays, addMonths, todayIso } from '../lib/http';
import { formatMoney } from '@shared/money';
import { loadInvoiceViews } from './financials';

export interface NotificationPreferenceView {
  type: NotificationType;
  enabled: boolean;
}

export function getPreferences(businessId: string, userId: string): NotificationPreferenceView[] {
  const rows = db
    .select()
    .from(notificationPreferences)
    .where(
      and(
        eq(notificationPreferences.businessId, businessId),
        eq(notificationPreferences.userId, userId),
      ),
    )
    .all();
  const map = new Map(rows.map((row) => [row.type, row.enabled]));
  return NOTIFICATION_TYPES.map((type) => ({ type, enabled: map.get(type) ?? true }));
}

export function refreshNotifications(businessId: string): number {
  const today = todayIso();
  const windowsEnd = addDays(today, 7);
  const currency =
    db.select({ currency: businesses.currency }).from(businesses).where(eq(businesses.id, businessId)).get()?.currency ?? 'USD';
  const money = (cents: number) => formatMoney(cents, currency);
  const memberRows = db
    .select({ userId: memberships.userId })
    .from(memberships)
    .where(eq(memberships.businessId, businessId))
    .all();
  if (memberRows.length === 0) return 0;

  const views = loadInvoiceViews(businessId);
  const findings = db
    .select()
    .from(auditFindings)
    .where(eq(auditFindings.businessId, businessId))
    .all()
    .filter(
      (finding) =>
        (finding.status === 'open' || finding.status === 'investigating') &&
        (finding.severity === 'high' || finding.severity === 'medium'),
    );
  const stock = db
    .select()
    .from(inventoryItems)
    .where(and(eq(inventoryItems.businessId, businessId), eq(inventoryItems.archived, false)))
    .all()
    .filter((item) => item.quantityMilli <= item.reorderLevelMilli);
  const recurring = db
    .select()
    .from(expenses)
    .where(and(eq(expenses.businessId, businessId), eq(expenses.isRecurring, true)))
    .all();

  interface Candidate {
    type: NotificationType;
    title: string;
    body: string;
    link: string;
    dueAt?: string;
    dedupeKey: string;
  }

  const candidates: Candidate[] = [];
  for (const invoice of views) {
    if (invoice.status === 'draft' || invoice.status === 'void' || invoice.balanceCents <= 0) continue;
    const isReceivable = invoice.direction === 'receivable';
    if (invoice.dueDate < today) {
      candidates.push({
        type: isReceivable ? 'invoice_overdue' : 'bill_due_soon',
        title: isReceivable ? `Invoice ${invoice.number} is overdue` : `Bill ${invoice.number} is overdue`,
        body: `${invoice.counterpartyName} · ${money(invoice.balanceCents)} outstanding · due ${invoice.dueDate}.`,
        link: `/app/invoices/${invoice.id}`,
        dueAt: invoice.dueDate,
        dedupeKey: `overdue:${invoice.id}`,
      });
    } else if (invoice.dueDate <= windowsEnd) {
      candidates.push({
        type: isReceivable ? 'invoice_due_soon' : 'bill_due_soon',
        title: `${isReceivable ? 'Invoice' : 'Bill'} ${invoice.number} is due ${invoice.dueDate}`,
        body: `${invoice.counterpartyName} · ${money(invoice.balanceCents)} outstanding.`,
        link: `/app/invoices/${invoice.id}`,
        dueAt: invoice.dueDate,
        dedupeKey: `due:${invoice.id}:${invoice.dueDate}`,
      });
    }
  }

  for (const finding of findings) {
    const invoice = views.find((view) => view.id === finding.invoiceId);
    candidates.push({
      type: 'finding_open',
      title: finding.title,
      body: `${invoice ? `Invoice ${invoice.number} · ` : ''}${finding.classification === 'confirmed' ? 'Confirmed discrepancy' : finding.classification === 'potential' ? 'Potential discrepancy' : 'Needs review'}. Review the finding and record a decision.`,
      link: `/app/audit?finding=${finding.id}`,
      dedupeKey: `finding:${finding.id}`,
    });
  }

  for (const item of stock) {
    candidates.push({
      type: 'low_stock',
      title: `Low stock: ${item.name}`,
      body: `${(item.quantityMilli / 1000).toFixed(2)} ${item.unit} on hand. Reorder level is ${(item.reorderLevelMilli / 1000).toFixed(2)}.`,
      link: '/app/inventory',
      dedupeKey: `stock:${item.id}`,
    });
  }

  for (const expense of recurring) {
    const nextDate = addMonths(expense.spentOn, 1);
    if (nextDate < addDays(today, -14) || nextDate > windowsEnd) continue;
    candidates.push({
      type: 'recurring_expense',
      title: `Recurring cost expected: ${expense.description}`,
      body: `Last charge ${expense.spentOn} for ${money(expense.amountCents)}. The next monthly charge may be due around ${nextDate}. This is an estimate from the last charge, not a scheduled bill.`,
      link: '/app/expenses',
      dueAt: nextDate,
      dedupeKey: `recurring:${expense.id}:${nextDate}`,
    });
  }

  let created = 0;
  for (const member of memberRows) {
    const prefs = new Map(getPreferences(businessId, member.userId).map((pref) => [pref.type, pref.enabled]));
    for (const candidate of candidates) {
      if (prefs.get(candidate.type) === false) continue;
      db.insert(notifications)
        .values({
          id: newId(),
          businessId,
          userId: member.userId,
          type: candidate.type,
          title: candidate.title,
          body: candidate.body,
          link: candidate.link,
          dueAt: candidate.dueAt ?? null,
          dedupeKey: candidate.dedupeKey,
        })
        .onConflictDoNothing()
        .run();
      const change = sqlite.query('SELECT changes() AS count').get() as { count: number } | null;
      if ((change?.count ?? 0) > 0) created += 1;
    }
  }
  return created;
}

export function refreshAllBusinesses(): void {
  const rows = db.select({ id: businesses.id }).from(businesses).all();
  for (const business of rows) {
    try {
      refreshNotifications(business.id);
    } catch (error) {
      console.error(`Notification refresh failed for ${business.id}`, error);
    }
  }
}
