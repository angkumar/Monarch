import { Hono } from 'hono';
import { and, desc, eq } from 'drizzle-orm';
import { requireAuth, requireBusiness, requireRole, type AppEnv } from '../auth';
import { db, newId, nowIso } from '../db';
import {
  auditFindings,
  contracts,
  contractItems,
  findingEvents,
  invoices,
  purchaseOrderItems,
  purchaseOrders,
  vendors,
  workRecords,
} from '../db/schema';
import { AppError, parse, readJson, safeJson } from '../lib/http';
import { enforceRateLimit } from '../lib/rate-limit';
import { writeAuditLog } from '../lib/audit-log';
import { computeLineTotalCents } from '@shared/money';
import {
  contractSchema,
  findingUpdateSchema,
  purchaseOrderSchema,
  workRecordSchema,
} from '@shared/schemas';
import { listAuditRuns, runAudit } from '../services/audit-engine';
import { loadInvoiceViews } from '../services/financials';

const auditRoutes = new Hono<AppEnv>();
auditRoutes.use('*', requireAuth, requireBusiness);

function invoiceContext(businessId: string) {
  return new Map(
    loadInvoiceViews(businessId).map((invoice) => [
      invoice.id,
      {
        id: invoice.id,
        number: invoice.number,
        issueDate: invoice.issueDate,
        dueDate: invoice.dueDate,
        totalCents: invoice.totalCents,
        currency: invoice.currency,
        counterparty: invoice.counterpartyName,
        direction: invoice.direction,
        paymentStatus: invoice.paymentStatus,
      },
    ]),
  );
}

auditRoutes.get('/findings', (c) => {
  const businessId = c.get('businessId');
  const context = invoiceContext(businessId);
  const status = c.req.query('status');
  const severity = c.req.query('severity');
  const classification = c.req.query('classification');
  const invoiceId = c.req.query('invoiceId');
  const rows = db
    .select()
    .from(auditFindings)
    .where(eq(auditFindings.businessId, businessId))
    .orderBy(desc(auditFindings.createdAt))
    .all()
    .filter((finding) => {
      if (status && finding.status !== status) return false;
      if (severity && finding.severity !== severity) return false;
      if (classification && finding.classification !== classification) return false;
      if (invoiceId && finding.invoiceId !== invoiceId) return false;
      return true;
    })
    .map((finding) => ({
      ...finding,
      evidence: safeJson<Record<string, unknown>>(finding.evidenceJson, {}),
      invoice: context.get(finding.invoiceId) ?? null,
    }));
  const counts = {
    open: rows.filter((finding) => finding.status === 'open').length,
    investigating: rows.filter((finding) => finding.status === 'investigating').length,
    resolved: rows.filter((finding) => finding.status === 'resolved').length,
    dismissed: rows.filter((finding) => finding.status === 'dismissed').length,
    high: rows.filter((finding) => finding.severity === 'high' && (finding.status === 'open' || finding.status === 'investigating')).length,
  };
  return c.json({ data: { findings: rows, counts } });
});

auditRoutes.get('/findings/:id', (c) => {
  const businessId = c.get('businessId');
  const row = db
    .select()
    .from(auditFindings)
    .where(and(eq(auditFindings.id, c.req.param('id')), eq(auditFindings.businessId, businessId)))
    .get();
  if (!row) throw new AppError(404, 'finding_not_found', 'Finding not found.');
  const events = db
    .select()
    .from(findingEvents)
    .where(eq(findingEvents.findingId, row.id))
    .orderBy(desc(findingEvents.createdAt))
    .all();
  const context = invoiceContext(businessId);
  return c.json({
    data: {
      ...row,
      evidence: safeJson<Record<string, unknown>>(row.evidenceJson, {}),
      invoice: context.get(row.invoiceId) ?? null,
      events,
    },
  });
});

auditRoutes.patch('/findings/:id', async (c) => {
  const businessId = c.get('businessId');
  const user = c.get('user');
  const input = parse(findingUpdateSchema, await readJson(c));
  const row = db
    .select()
    .from(auditFindings)
    .where(and(eq(auditFindings.id, c.req.param('id')), eq(auditFindings.businessId, businessId)))
    .get();
  if (!row) throw new AppError(404, 'finding_not_found', 'Finding not found.');
  if ((input.status === 'resolved' || input.status === 'dismissed') && !input.note) {
    throw new AppError(400, 'note_required', 'Add a short note that explains this decision.');
  }
  if (input.status === row.status && input.status !== 'investigating') {
    return c.json({ data: row });
  }
  const terminal = input.status === 'resolved' || input.status === 'dismissed';
  db.transaction((tx) => {
    tx.update(auditFindings)
      .set({
        status: input.status,
        resolutionNote: input.note ?? (terminal ? row.resolutionNote : null),
        resolvedBy: terminal ? user.id : null,
        resolvedAt: terminal ? nowIso() : null,
        updatedAt: nowIso(),
      })
      .where(eq(auditFindings.id, row.id))
      .run();
    tx.insert(findingEvents)
      .values({
        id: newId(),
        businessId,
        findingId: row.id,
        actorId: user.id,
        action: `status:${input.status}`,
        note: input.note ?? null,
        createdAt: nowIso(),
      })
      .run();
  });
  writeAuditLog(c, 'finding.status_changed', 'audit_finding', row.id, {
    previousStatus: row.status,
    status: input.status,
    note: input.note ?? null,
  });
  const updated = db.select().from(auditFindings).where(eq(auditFindings.id, row.id)).get();
  return c.json({ data: updated });
});

auditRoutes.post('/run', async (c) => {
  const businessId = c.get('businessId');
  const user = c.get('user');
  enforceRateLimit(c, 'audit-run', 30, 60 * 60 * 1000, user.id);
  const body = (await readJson(c).catch(() => ({}))) as { invoiceId?: unknown };
  const invoiceId = typeof body.invoiceId === 'string' && body.invoiceId.length > 0 ? body.invoiceId : undefined;
  if (invoiceId) {
    const invoice = db
      .select({ id: invoices.id, direction: invoices.direction })
      .from(invoices)
      .where(and(eq(invoices.id, invoiceId), eq(invoices.businessId, businessId)))
      .get();
    if (!invoice) throw new AppError(404, 'invoice_not_found', 'Invoice not found.');
    if (invoice.direction !== 'payable') {
      throw new AppError(400, 'not_payable', 'Only vendor invoices can be audited against purchase evidence.');
    }
  }
  const result = runAudit(businessId, user.id, invoiceId);
  writeAuditLog(c, 'audit.run', 'audit_run', result.summary.runId, {
    invoiceId: invoiceId ?? null,
    created: result.summary.findingsCreated,
    updated: result.summary.findingsUpdated,
  });
  return c.json({ data: result.summary }, 201);
});

auditRoutes.get('/runs', (c) => {
  return c.json({ data: listAuditRuns(c.get('businessId')) });
});

// ---------------------------------------------------------------------------
// Supporting evidence
// ---------------------------------------------------------------------------

function assertVendor(businessId: string, vendorId: string): void {
  const row = db
    .select({ id: vendors.id })
    .from(vendors)
    .where(and(eq(vendors.id, vendorId), eq(vendors.businessId, businessId)))
    .get();
  if (!row) throw new AppError(400, 'vendor_not_found', 'Vendor not found in this business.');
}

function vendorNameMap(businessId: string): Map<string, string> {
  return new Map(
    db
      .select({ id: vendors.id, name: vendors.name })
      .from(vendors)
      .where(eq(vendors.businessId, businessId))
      .all()
      .map((row) => [row.id, row.name]),
  );
}

auditRoutes.get('/purchase-orders', (c) => {
  const businessId = c.get('businessId');
  const names = vendorNameMap(businessId);
  const orders = db
    .select()
    .from(purchaseOrders)
    .where(eq(purchaseOrders.businessId, businessId))
    .orderBy(desc(purchaseOrders.issueDate))
    .all();
  const items = db
    .select()
    .from(purchaseOrderItems)
    .where(eq(purchaseOrderItems.businessId, businessId))
    .all();
  return c.json({
    data: orders.map((order) => ({
      ...order,
      vendorName: names.get(order.vendorId) ?? 'Unknown vendor',
      items: items.filter((item) => item.purchaseOrderId === order.id),
    })),
  });
});

auditRoutes.post('/purchase-orders', async (c) => {
  const businessId = c.get('businessId');
  const user = c.get('user');
  const input = parse(purchaseOrderSchema, await readJson(c));
  assertVendor(businessId, input.vendorId);
  if (input.items.some((item) => item.quantityMilli <= 0)) {
    throw new AppError(400, 'invalid_quantity', 'Every line needs a quantity above zero.');
  }
  const id = newId();
  const priced = input.items.map((item) => ({
    ...item,
    lineTotalCents: computeLineTotalCents(item.quantityMilli, item.unitPriceCents),
  }));
  const totalCents = priced.reduce((sum, item) => sum + item.lineTotalCents, 0);
  db.transaction((tx) => {
    tx.insert(purchaseOrders)
      .values({
        id,
        businessId,
        number: input.number,
        vendorId: input.vendorId,
        issueDate: input.issueDate,
        status: input.status,
        totalCents,
        notes: input.notes ?? null,
        createdBy: user.id,
        createdAt: nowIso(),
      })
      .run();
    for (const item of priced) {
      tx.insert(purchaseOrderItems)
        .values({
          id: newId(),
          businessId,
          purchaseOrderId: id,
          description: item.description,
          quantityMilli: item.quantityMilli,
          unitPriceCents: item.unitPriceCents,
          lineTotalCents: item.lineTotalCents,
        })
        .run();
    }
  });
  writeAuditLog(c, 'purchase_order.created', 'purchase_order', id, { number: input.number, totalCents });
  return c.json({ data: { id } }, 201);
});

auditRoutes.patch('/purchase-orders/:id', async (c) => {
  const businessId = c.get('businessId');
  const id = c.req.param('id');
  const input = parse(purchaseOrderSchema, await readJson(c));
  const existing = db
    .select()
    .from(purchaseOrders)
    .where(and(eq(purchaseOrders.id, id), eq(purchaseOrders.businessId, businessId)))
    .get();
  if (!existing) throw new AppError(404, 'purchase_order_not_found', 'Purchase order not found.');
  assertVendor(businessId, input.vendorId);
  const priced = input.items.map((item) => ({
    ...item,
    lineTotalCents: computeLineTotalCents(item.quantityMilli, item.unitPriceCents),
  }));
  const totalCents = priced.reduce((sum, item) => sum + item.lineTotalCents, 0);
  db.transaction((tx) => {
    tx.update(purchaseOrders)
      .set({
        number: input.number,
        vendorId: input.vendorId,
        issueDate: input.issueDate,
        status: input.status,
        totalCents,
        notes: input.notes ?? null,
      })
      .where(eq(purchaseOrders.id, id))
      .run();
    tx.delete(purchaseOrderItems).where(eq(purchaseOrderItems.purchaseOrderId, id)).run();
    for (const item of priced) {
      tx.insert(purchaseOrderItems)
        .values({
          id: newId(),
          businessId,
          purchaseOrderId: id,
          description: item.description,
          quantityMilli: item.quantityMilli,
          unitPriceCents: item.unitPriceCents,
          lineTotalCents: item.lineTotalCents,
        })
        .run();
    }
  });
  writeAuditLog(c, 'purchase_order.updated', 'purchase_order', id);
  return c.json({ data: { ok: true } });
});

auditRoutes.delete('/purchase-orders/:id', requireRole('owner', 'admin'), (c) => {
  const businessId = c.get('businessId');
  const id = c.req.param('id');
  const existing = db
    .select()
    .from(purchaseOrders)
    .where(and(eq(purchaseOrders.id, id), eq(purchaseOrders.businessId, businessId)))
    .get();
  if (!existing) throw new AppError(404, 'purchase_order_not_found', 'Purchase order not found.');
  db.delete(purchaseOrders).where(eq(purchaseOrders.id, id)).run();
  writeAuditLog(c, 'purchase_order.deleted', 'purchase_order', id);
  return c.json({ data: { ok: true } });
});

auditRoutes.get('/contracts', (c) => {
  const businessId = c.get('businessId');
  const names = vendorNameMap(businessId);
  const rows = db
    .select()
    .from(contracts)
    .where(eq(contracts.businessId, businessId))
    .orderBy(desc(contracts.startDate))
    .all();
  const items = db
    .select()
    .from(contractItems)
    .where(eq(contractItems.businessId, businessId))
    .all();
  return c.json({
    data: rows.map((contract) => ({
      ...contract,
      vendorName: names.get(contract.vendorId) ?? 'Unknown vendor',
      items: items.filter((item) => item.contractId === contract.id),
    })),
  });
});

auditRoutes.post('/contracts', async (c) => {
  const businessId = c.get('businessId');
  const user = c.get('user');
  const input = parse(contractSchema, await readJson(c));
  assertVendor(businessId, input.vendorId);
  const id = newId();
  db.transaction((tx) => {
    tx.insert(contracts)
      .values({
        id,
        businessId,
        vendorId: input.vendorId,
        title: input.title,
        startDate: input.startDate,
        endDate: input.endDate ?? null,
        status: input.status,
        notes: input.notes ?? null,
        createdBy: user.id,
        createdAt: nowIso(),
      })
      .run();
    for (const item of input.items) {
      tx.insert(contractItems)
        .values({
          id: newId(),
          businessId,
          contractId: id,
          description: item.description,
          unitPriceCents: item.unitPriceCents,
          unit: item.unit,
          maxQuantityMilli: item.maxQuantityMilli ?? null,
        })
        .run();
    }
  });
  writeAuditLog(c, 'contract.created', 'contract', id, { title: input.title });
  return c.json({ data: { id } }, 201);
});

auditRoutes.patch('/contracts/:id', async (c) => {
  const businessId = c.get('businessId');
  const id = c.req.param('id');
  const input = parse(contractSchema, await readJson(c));
  const existing = db
    .select()
    .from(contracts)
    .where(and(eq(contracts.id, id), eq(contracts.businessId, businessId)))
    .get();
  if (!existing) throw new AppError(404, 'contract_not_found', 'Contract not found.');
  assertVendor(businessId, input.vendorId);
  db.transaction((tx) => {
    tx.update(contracts)
      .set({
        vendorId: input.vendorId,
        title: input.title,
        startDate: input.startDate,
        endDate: input.endDate ?? null,
        status: input.status,
        notes: input.notes ?? null,
      })
      .where(eq(contracts.id, id))
      .run();
    tx.delete(contractItems).where(eq(contractItems.contractId, id)).run();
    for (const item of input.items) {
      tx.insert(contractItems)
        .values({
          id: newId(),
          businessId,
          contractId: id,
          description: item.description,
          unitPriceCents: item.unitPriceCents,
          unit: item.unit,
          maxQuantityMilli: item.maxQuantityMilli ?? null,
        })
        .run();
    }
  });
  writeAuditLog(c, 'contract.updated', 'contract', id, { title: input.title });
  return c.json({ data: { ok: true } });
});

auditRoutes.delete('/contracts/:id', requireRole('owner', 'admin'), (c) => {
  const businessId = c.get('businessId');
  const id = c.req.param('id');
  const existing = db
    .select()
    .from(contracts)
    .where(and(eq(contracts.id, id), eq(contracts.businessId, businessId)))
    .get();
  if (!existing) throw new AppError(404, 'contract_not_found', 'Contract not found.');
  db.delete(contracts).where(eq(contracts.id, id)).run();
  writeAuditLog(c, 'contract.deleted', 'contract', id);
  return c.json({ data: { ok: true } });
});

auditRoutes.get('/work-records', (c) => {
  const businessId = c.get('businessId');
  const names = vendorNameMap(businessId);
  const records = db
    .select()
    .from(workRecords)
    .where(eq(workRecords.businessId, businessId))
    .orderBy(desc(workRecords.workedOn))
    .all();
  return c.json({
    data: records.map((record) => ({
      ...record,
      vendorName: names.get(record.vendorId) ?? 'Unknown vendor',
    })),
  });
});

auditRoutes.post('/work-records', async (c) => {
  const businessId = c.get('businessId');
  const user = c.get('user');
  const input = parse(workRecordSchema, await readJson(c));
  assertVendor(businessId, input.vendorId);
  if (input.quantityMilli <= 0) throw new AppError(400, 'invalid_quantity', 'Quantity must be above zero.');
  if (input.purchaseOrderId) {
    const po = db
      .select({ id: purchaseOrders.id })
      .from(purchaseOrders)
      .where(and(eq(purchaseOrders.id, input.purchaseOrderId), eq(purchaseOrders.businessId, businessId)))
      .get();
    if (!po) throw new AppError(400, 'purchase_order_not_found', 'Purchase order not found.');
  }
  if (input.contractId) {
    const contract = db
      .select({ id: contracts.id })
      .from(contracts)
      .where(and(eq(contracts.id, input.contractId), eq(contracts.businessId, businessId)))
      .get();
    if (!contract) throw new AppError(400, 'contract_not_found', 'Contract not found.');
  }
  const id = newId();
  db.insert(workRecords)
    .values({
      id,
      businessId,
      vendorId: input.vendorId,
      purchaseOrderId: input.purchaseOrderId ?? null,
      contractId: input.contractId ?? null,
      workedOn: input.workedOn,
      description: input.description,
      quantityMilli: input.quantityMilli,
      unit: input.unit,
      approvedBy: input.approvedBy,
      status: input.status,
      notes: input.notes ?? null,
      createdBy: user.id,
      createdAt: nowIso(),
    })
    .run();
  writeAuditLog(c, 'work_record.created', 'work_record', id, {
    description: input.description,
    quantityMilli: input.quantityMilli,
  });
  return c.json({ data: { id } }, 201);
});

auditRoutes.patch('/work-records/:id', async (c) => {
  const businessId = c.get('businessId');
  const id = c.req.param('id');
  const input = parse(workRecordSchema, await readJson(c));
  const existing = db
    .select()
    .from(workRecords)
    .where(and(eq(workRecords.id, id), eq(workRecords.businessId, businessId)))
    .get();
  if (!existing) throw new AppError(404, 'work_record_not_found', 'Work record not found.');
  assertVendor(businessId, input.vendorId);
  db.update(workRecords)
    .set({
      vendorId: input.vendorId,
      purchaseOrderId: input.purchaseOrderId ?? null,
      contractId: input.contractId ?? null,
      workedOn: input.workedOn,
      description: input.description,
      quantityMilli: input.quantityMilli,
      unit: input.unit,
      approvedBy: input.approvedBy,
      status: input.status,
      notes: input.notes ?? null,
    })
    .where(eq(workRecords.id, id))
    .run();
  writeAuditLog(c, 'work_record.updated', 'work_record', id);
  return c.json({ data: { ok: true } });
});

auditRoutes.delete('/work-records/:id', requireRole('owner', 'admin'), (c) => {
  const businessId = c.get('businessId');
  const id = c.req.param('id');
  const existing = db
    .select()
    .from(workRecords)
    .where(and(eq(workRecords.id, id), eq(workRecords.businessId, businessId)))
    .get();
  if (!existing) throw new AppError(404, 'work_record_not_found', 'Work record not found.');
  db.delete(workRecords).where(eq(workRecords.id, id)).run();
  writeAuditLog(c, 'work_record.deleted', 'work_record', id);
  return c.json({ data: { ok: true } });
});

export default auditRoutes;
