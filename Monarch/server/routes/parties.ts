import { Hono } from 'hono';
import { and, eq } from 'drizzle-orm';
import { requireAuth, requireBusiness, requireRole, type AppEnv } from '../auth';
import { db, newId, nowIso } from '../db';
import { customers, vendors } from '../db/schema';
import { AppError, parse, readJson } from '../lib/http';
import { writeAuditLog } from '../lib/audit-log';
import { partySchema } from '@shared/schemas';
import { listCustomersWithStats, listVendorsWithStats } from '../services/financials';

const partyRoutes = new Hono<AppEnv>();
partyRoutes.use('*', requireAuth, requireBusiness);

for (const kind of ['customers', 'vendors'] as const) {
  const table = kind === 'customers' ? customers : vendors;
  const entity = kind === 'customers' ? 'customer' : 'vendor';

  partyRoutes.get(`/${kind}`, (c) => {
    const businessId = c.get('businessId');
    const search = (c.req.query('search') ?? '').toLowerCase().trim();
    const includeArchived = c.req.query('includeArchived') === 'true';
    const rows =
      kind === 'customers' ? listCustomersWithStats(businessId) : listVendorsWithStats(businessId);
    return c.json({
      data: rows.filter((row) => {
        if (!includeArchived && row.archived) return false;
        if (search && !`${row.name} ${row.email ?? ''}`.toLowerCase().includes(search)) return false;
        return true;
      }),
    });
  });

  partyRoutes.post(`/${kind}`, async (c) => {
    const businessId = c.get('businessId');
    const input = parse(partySchema, await readJson(c));
    const id = newId();
    db.insert(table)
      .values({
        id,
        businessId,
        name: input.name,
        email: input.email ?? null,
        phone: input.phone ?? null,
        notes: input.notes ?? null,
        archived: false,
        createdAt: nowIso(),
      })
      .run();
    writeAuditLog(c, `${entity}.created`, entity, id, { name: input.name });
    return c.json({ data: { id, businessId, ...input, archived: false } }, 201);
  });

  partyRoutes.patch(`/${kind}/:id`, async (c) => {
    const businessId = c.get('businessId');
    const id = c.req.param('id');
    const input = parse(partySchema, await readJson(c));
    const existing = db
      .select()
      .from(table)
      .where(and(eq(table.id, id), eq(table.businessId, businessId)))
      .get();
    if (!existing) throw new AppError(404, `${entity}_not_found`, `${entity === 'customer' ? 'Customer' : 'Vendor'} not found.`);
    db.update(table)
      .set({
        name: input.name,
        email: input.email ?? null,
        phone: input.phone ?? null,
        notes: input.notes ?? null,
      })
      .where(eq(table.id, id))
      .run();
    writeAuditLog(c, `${entity}.updated`, entity, id, { name: input.name });
    return c.json({ data: { ...existing, ...input } });
  });

  partyRoutes.delete(`/${kind}/:id`, requireRole('owner', 'admin'), (c) => {
    const businessId = c.get('businessId');
    const id = c.req.param('id');
    const existing = db
      .select()
      .from(table)
      .where(and(eq(table.id, id), eq(table.businessId, businessId)))
      .get();
    if (!existing) throw new AppError(404, `${entity}_not_found`, 'Record not found.');
    db.update(table).set({ archived: true }).where(eq(table.id, id)).run();
    writeAuditLog(c, `${entity}.archived`, entity, id);
    return c.json({ data: { ok: true } });
  });
}

export default partyRoutes;
