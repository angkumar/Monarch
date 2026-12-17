import { Hono } from 'hono';
import { and, eq } from 'drizzle-orm';
import { requireAuth, requireBusiness, requireRole, type AppEnv } from '../auth';
import { db, newId, nowIso } from '../db';
import {
  customers,
  documents,
  invoices,
  invoiceItems,
  payments,
  vendors,
} from '../db/schema';
import { AppError, parse, readJson, todayIso } from '../lib/http';
import { writeAuditLog } from '../lib/audit-log';
import { priceInvoice } from '../lib/invoice-math';
import {
  invoiceCreateSchema,
  paymentSchema,
  type InvoiceCreateInput,
} from '@shared/schemas';
import { getInvoiceDetail, listInvoiceViews } from '../services/financials';

const invoiceRoutes = new Hono<AppEnv>();
invoiceRoutes.use('*', requireAuth, requireBusiness);

const invoiceStatuses = new Set(['unpaid', 'partial', 'paid', 'overdue', 'open', 'draft', 'void']);

function assertParty(
  businessId: string,
  kind: 'customer' | 'vendor',
  id: string | null | undefined,
): void {
  if (!id) return;
  const table = kind === 'customer' ? customers : vendors;
  const row = db
    .select({ id: table.id })
    .from(table)
    .where(and(eq(table.id, id), eq(table.businessId, businessId)))
    .get();
  if (!row) throw new AppError(400, 'party_not_found', `${kind === 'customer' ? 'Customer' : 'Vendor'} not found in this business.`);
}

function validateInvoiceInput(businessId: string, input: InvoiceCreateInput): void {
  if (input.dueDate < input.issueDate) {
    throw new AppError(400, 'invalid_dates', 'The due date cannot be before the issue date.');
  }
  if (input.direction === 'receivable') {
    if (!input.customerId) throw new AppError(400, 'customer_required', 'Choose a customer.');
    if (input.vendorId) throw new AppError(400, 'vendor_not_allowed', 'A customer invoice cannot have a vendor.');
    assertParty(businessId, 'customer', input.customerId);
  } else {
    if (!input.vendorId) throw new AppError(400, 'vendor_required', 'Choose a vendor.');
    if (input.customerId) throw new AppError(400, 'customer_not_allowed', 'A vendor bill cannot have a customer.');
    assertParty(businessId, 'vendor', input.vendorId);
  }
  if (input.items.some((item) => item.quantityMilli <= 0)) {
    throw new AppError(400, 'invalid_quantity', 'Every line item needs a quantity above zero.');
  }
}

invoiceRoutes.get('/', (c) => {
  const businessId = c.get('businessId');
  const directionRaw = c.req.query('direction');
  const direction = directionRaw === 'receivable' || directionRaw === 'payable' ? directionRaw : undefined;
  const statusRaw = c.req.query('status');
  const status = statusRaw && invoiceStatuses.has(statusRaw) ? statusRaw : undefined;
  const views = listInvoiceViews(businessId, {
    direction,
    status,
    search: c.req.query('search'),
    from: c.req.query('from'),
    to: c.req.query('to'),
    counterpartyId: c.req.query('counterpartyId'),
  });
  const page = Math.max(1, Number(c.req.query('page') ?? 1));
  const limit = Math.min(100, Math.max(5, Number(c.req.query('limit') ?? 50)));
  const start = (page - 1) * limit;
  return c.json({
    data: {
      invoices: views.slice(start, start + limit),
      total: views.length,
      page,
      limit,
      totals: {
        receivable: views
          .filter((view) => view.direction === 'receivable' && view.status !== 'void')
          .reduce((sum, view) => sum + view.totalCents, 0),
        payable: views
          .filter((view) => view.direction === 'payable' && view.status !== 'void')
          .reduce((sum, view) => sum + view.totalCents, 0),
        outstanding: views
          .filter((view) => view.status !== 'void' && view.status !== 'draft')
          .reduce((sum, view) => sum + view.balanceCents, 0),
      },
    },
  });
});

invoiceRoutes.get('/:id', (c) => {
  const businessId = c.get('businessId');
  const detail = getInvoiceDetail(businessId, c.req.param('id'));
  if (!detail) throw new AppError(404, 'invoice_not_found', 'Invoice not found.');
  return c.json({ data: detail });
});

invoiceRoutes.post('/', async (c) => {
  const businessId = c.get('businessId');
  const user = c.get('user');
  const business = c.get('business');
  const input = parse(invoiceCreateSchema, await readJson(c));
  validateInvoiceInput(businessId, input);
  const totals = priceInvoice(input.items, input.taxCents);
  if (totals.totalCents <= 0) throw new AppError(400, 'zero_invoice', 'The invoice total must be above zero.');

  if (input.sourceDocumentId) {
    const document = db
      .select()
      .from(documents)
      .where(and(eq(documents.id, input.sourceDocumentId), eq(documents.businessId, businessId)))
      .get();
    if (!document) throw new AppError(400, 'document_not_found', 'The uploaded document was not found.');
    if (document.invoiceId) throw new AppError(409, 'document_attached', 'That document is already attached to another invoice.');
  }

  const id = newId();
  const timestamp = nowIso();
  db.transaction((tx) => {
    tx.insert(invoices)
      .values({
        id,
        businessId,
        direction: input.direction,
        number: input.number,
        customerId: input.direction === 'receivable' ? input.customerId ?? null : null,
        vendorId: input.direction === 'payable' ? input.vendorId ?? null : null,
        issueDate: input.issueDate,
        dueDate: input.dueDate,
        currency: business.currency,
        subtotalCents: totals.subtotalCents,
        taxCents: totals.taxCents,
        totalCents: totals.totalCents,
        notes: input.notes ?? null,
        status: 'sent',
        sourceDocumentId: input.sourceDocumentId ?? null,
        createdBy: user.id,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .run();
    for (const item of totals.items) {
      tx.insert(invoiceItems)
        .values({
          id: newId(),
          businessId,
          invoiceId: id,
          description: item.description,
          quantityMilli: item.quantityMilli,
          unitPriceCents: item.unitPriceCents,
          lineTotalCents: item.lineTotalCents,
          position: item.position,
        })
        .run();
    }
    if (input.sourceDocumentId) {
      tx.update(documents)
        .set({ invoiceId: id })
        .where(eq(documents.id, input.sourceDocumentId))
        .run();
    }
  });
  writeAuditLog(c, 'invoice.created', 'invoice', id, {
    number: input.number,
    direction: input.direction,
    totalCents: totals.totalCents,
  });
  return c.json({ data: getInvoiceDetail(businessId, id) }, 201);
});

invoiceRoutes.patch('/:id', async (c) => {
  const businessId = c.get('businessId');
  const id = c.req.param('id');
  const input = parse(invoiceCreateSchema, await readJson(c));
  const existing = db
    .select()
    .from(invoices)
    .where(and(eq(invoices.id, id), eq(invoices.businessId, businessId)))
    .get();
  if (!existing) throw new AppError(404, 'invoice_not_found', 'Invoice not found.');
  if (existing.status === 'void') throw new AppError(400, 'invoice_void', 'A void invoice cannot be edited.');
  validateInvoiceInput(businessId, input);
  const totals = priceInvoice(input.items, input.taxCents);
  const paid = db
    .select()
    .from(payments)
    .where(and(eq(payments.businessId, businessId), eq(payments.invoiceId, id)))
    .all()
    .reduce((sum, payment) => sum + payment.amountCents, 0);
  if (totals.totalCents <= 0) throw new AppError(400, 'zero_invoice', 'The invoice total must be above zero.');
  if (totals.totalCents < paid) {
    throw new AppError(400, 'below_paid', 'The new total is below the amount already paid. Remove or correct payments first.');
  }

  db.transaction((tx) => {
    tx.update(invoices)
      .set({
        direction: input.direction,
        number: input.number,
        customerId: input.direction === 'receivable' ? input.customerId ?? null : null,
        vendorId: input.direction === 'payable' ? input.vendorId ?? null : null,
        issueDate: input.issueDate,
        dueDate: input.dueDate,
        subtotalCents: totals.subtotalCents,
        taxCents: totals.taxCents,
        totalCents: totals.totalCents,
        notes: input.notes ?? null,
        updatedAt: nowIso(),
      })
      .where(eq(invoices.id, id))
      .run();
    tx.delete(invoiceItems).where(eq(invoiceItems.invoiceId, id)).run();
    for (const item of totals.items) {
      tx.insert(invoiceItems)
        .values({
          id: newId(),
          businessId,
          invoiceId: id,
          description: item.description,
          quantityMilli: item.quantityMilli,
          unitPriceCents: item.unitPriceCents,
          lineTotalCents: item.lineTotalCents,
          position: item.position,
        })
        .run();
    }
  });
  writeAuditLog(c, 'invoice.updated', 'invoice', id, {
    number: input.number,
    previousTotalCents: existing.totalCents,
    newTotalCents: totals.totalCents,
  });
  return c.json({ data: getInvoiceDetail(businessId, id) });
});

invoiceRoutes.post('/:id/payments', async (c) => {
  const businessId = c.get('businessId');
  const user = c.get('user');
  const id = c.req.param('id');
  const input = parse(paymentSchema, await readJson(c));
  const invoice = db
    .select()
    .from(invoices)
    .where(and(eq(invoices.id, id), eq(invoices.businessId, businessId)))
    .get();
  if (!invoice) throw new AppError(404, 'invoice_not_found', 'Invoice not found.');
  if (invoice.status === 'void') throw new AppError(400, 'invoice_void', 'A void invoice cannot receive payments.');
  const paid = db
    .select()
    .from(payments)
    .where(and(eq(payments.businessId, businessId), eq(payments.invoiceId, id)))
    .all()
    .reduce((sum, payment) => sum + payment.amountCents, 0);
  const balance = invoice.totalCents - paid;
  if (input.amountCents > balance) {
    throw new AppError(400, 'overpayment', `The payment is above the remaining balance of ${(balance / 100).toFixed(2)}.`);
  }
  if (input.paidAt > todayIso()) throw new AppError(400, 'future_payment', 'The payment date cannot be in the future.');
  const paymentId = newId();
  db.insert(payments)
    .values({
      id: paymentId,
      businessId,
      invoiceId: id,
      amountCents: input.amountCents,
      paidAt: input.paidAt,
      method: input.method ?? null,
      reference: input.reference ?? null,
      createdBy: user.id,
      createdAt: nowIso(),
    })
    .run();
  writeAuditLog(c, 'payment.recorded', 'invoice', id, {
    paymentId,
    amountCents: input.amountCents,
    paidAt: input.paidAt,
  });
  return c.json({ data: getInvoiceDetail(businessId, id) }, 201);
});

invoiceRoutes.delete('/:id/payments/:paymentId', requireRole('owner', 'admin'), (c) => {
  const businessId = c.get('businessId');
  const invoiceId = c.req.param('id');
  const paymentId = c.req.param('paymentId');
  const payment = db
    .select()
    .from(payments)
    .where(and(eq(payments.id, paymentId), eq(payments.businessId, businessId), eq(payments.invoiceId, invoiceId)))
    .get();
  if (!payment) throw new AppError(404, 'payment_not_found', 'Payment not found.');
  db.delete(payments).where(eq(payments.id, paymentId)).run();
  writeAuditLog(c, 'payment.deleted', 'invoice', invoiceId, {
    paymentId,
    amountCents: payment.amountCents,
  });
  return c.json({ data: getInvoiceDetail(businessId, invoiceId) });
});

invoiceRoutes.post('/:id/void', requireRole('owner', 'admin'), (c) => {
  const businessId = c.get('businessId');
  const id = c.req.param('id');
  const invoice = db
    .select()
    .from(invoices)
    .where(and(eq(invoices.id, id), eq(invoices.businessId, businessId)))
    .get();
  if (!invoice) throw new AppError(404, 'invoice_not_found', 'Invoice not found.');
  if (invoice.status === 'void') return c.json({ data: getInvoiceDetail(businessId, id) });
  const paymentCount = db
    .select({ id: payments.id })
    .from(payments)
    .where(eq(payments.invoiceId, id))
    .all();
  if (paymentCount.length > 0) {
    throw new AppError(400, 'invoice_has_payments', 'Remove or reassign the payments before you void this invoice.');
  }
  db.update(invoices).set({ status: 'void', updatedAt: nowIso() }).where(eq(invoices.id, id)).run();
  writeAuditLog(c, 'invoice.voided', 'invoice', id, { number: invoice.number });
  return c.json({ data: getInvoiceDetail(businessId, id) });
});

export default invoiceRoutes;
