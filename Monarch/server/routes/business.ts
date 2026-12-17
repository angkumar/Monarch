import { Hono } from 'hono';
import { and, desc, eq } from 'drizzle-orm';
import { requireAuth, requireBusiness, requireRole, type AppEnv } from '../auth';
import { db, newId, nowIso } from '../db';
import {
  auditLogs,
  businesses,
  expenses,
  invitations,
  invoices,
  memberships,
  notificationPreferences,
  users,
} from '../db/schema';
import { AppError, parse, readJson, safeJson } from '../lib/http';
import { enforceRateLimit } from '../lib/rate-limit';
import { writeAuditLog } from '../lib/audit-log';
import {
  businessCreateSchema,
  businessUpdateSchema,
  inviteSchema,
  memberRoleSchema,
  notificationPreferenceSchema,
} from '@shared/schemas';
import { getPreferences } from '../services/notifications';

const businessRoutes = new Hono<AppEnv>();

businessRoutes.use('*', requireAuth);

businessRoutes.post('/', async (c) => {
  enforceRateLimit(c, 'business-create', 10, 24 * 60 * 60 * 1000);
  const user = c.get('user');
  const input = parse(businessCreateSchema, await readJson(c));
  const businessId = newId();
  db.transaction((tx) => {
    tx.insert(businesses)
      .values({
        id: businessId,
        name: input.name,
        currency: input.currency,
        isDemo: false,
        createdBy: user.id,
        createdAt: nowIso(),
      })
      .run();
    tx.insert(memberships)
      .values({
        id: newId(),
        businessId,
        userId: user.id,
        role: 'owner',
        createdAt: nowIso(),
      })
      .run();
  });
  return c.json({ data: { id: businessId, name: input.name, currency: input.currency, isDemo: false, role: 'owner' } }, 201);
});

businessRoutes.get('/current', requireBusiness, (c) => {
  const business = c.get('business');
  const role = c.get('role');
  return c.json({ data: { ...business, role } });
});

businessRoutes.patch('/current', requireBusiness, requireRole('owner', 'admin'), async (c) => {
  const business = c.get('business');
  const input = parse(businessUpdateSchema, await readJson(c));
  if (input.currency !== business.currency) {
    const invoiceCount = db.select({ id: invoices.id }).from(invoices).where(eq(invoices.businessId, business.id)).all();
    const expenseCount = db.select({ id: expenses.id }).from(expenses).where(eq(expenses.businessId, business.id)).all();
    if (invoiceCount.length > 0 || expenseCount.length > 0) {
      throw new AppError(
        400,
        'currency_locked',
        'The currency cannot change after financial records exist. Create a new business for a different currency.',
      );
    }
  }
  db.update(businesses)
    .set({ name: input.name, currency: input.currency })
    .where(eq(businesses.id, business.id))
    .run();
  writeAuditLog(c, 'business.updated', 'business', business.id, {
    previousName: business.name,
    newName: input.name,
    currency: input.currency,
  });
  return c.json({ data: { ...business, name: input.name, currency: input.currency, role: c.get('role') } });
});

businessRoutes.get('/members', requireBusiness, (c) => {
  const businessId = c.get('businessId');
  const rows = db
    .select({
      id: memberships.id,
      userId: users.id,
      name: users.name,
      email: users.email,
      role: memberships.role,
      createdAt: memberships.createdAt,
    })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(eq(memberships.businessId, businessId))
    .all();
  return c.json({ data: rows });
});

businessRoutes.patch('/members/:id', requireBusiness, requireRole('owner'), async (c) => {
  const businessId = c.get('businessId');
  const membershipId = c.req.param('id');
  const input = parse(memberRoleSchema, await readJson(c));
  const target = db
    .select()
    .from(memberships)
    .where(and(eq(memberships.id, membershipId), eq(memberships.businessId, businessId)))
    .get();
  if (!target) throw new AppError(404, 'member_not_found', 'Member not found.');
  if (target.role === 'owner') throw new AppError(400, 'owner_locked', 'The owner role cannot be changed here.');
  db.update(memberships).set({ role: input.role }).where(eq(memberships.id, target.id)).run();
  writeAuditLog(c, 'member.role_changed', 'membership', target.id, { role: input.role });
  return c.json({ data: { ok: true } });
});

businessRoutes.delete('/members/:id', requireBusiness, requireRole('owner'), (c) => {
  const businessId = c.get('businessId');
  const membershipId = c.req.param('id');
  const target = db
    .select()
    .from(memberships)
    .where(and(eq(memberships.id, membershipId), eq(memberships.businessId, businessId)))
    .get();
  if (!target) throw new AppError(404, 'member_not_found', 'Member not found.');
  if (target.role === 'owner') {
    const owners = db
      .select({ id: memberships.id })
      .from(memberships)
      .where(and(eq(memberships.businessId, businessId), eq(memberships.role, 'owner')))
      .all();
    if (owners.length <= 1) throw new AppError(400, 'last_owner', 'A business must keep at least one owner.');
  }
  db.delete(memberships).where(eq(memberships.id, target.id)).run();
  writeAuditLog(c, 'member.removed', 'membership', target.id);
  return c.json({ data: { ok: true } });
});

businessRoutes.get('/invitations', requireBusiness, requireRole('owner', 'admin'), (c) => {
  const businessId = c.get('businessId');
  const rows = db
    .select()
    .from(invitations)
    .where(eq(invitations.businessId, businessId))
    .orderBy(desc(invitations.createdAt))
    .all();
  return c.json({
    data: rows.map((row) => ({ ...row, joinUrl: `/join?code=${encodeURIComponent(row.code)}` })),
  });
});

businessRoutes.post('/invitations', requireBusiness, requireRole('owner', 'admin'), async (c) => {
  const businessId = c.get('businessId');
  const user = c.get('user');
  const input = parse(inviteSchema, await readJson(c));
  if (input.email) {
    const existingMember = db
      .select({ id: memberships.id })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(and(eq(memberships.businessId, businessId), eq(users.email, input.email)))
      .get();
    if (existingMember) throw new AppError(409, 'already_member', 'That person is already a member.');
  }
  const code = crypto.randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase();
  const id = newId();
  const expiresAt = new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10);
  db.insert(invitations)
    .values({
      id,
      businessId,
      email: input.email ?? null,
      role: input.role,
      code,
      createdBy: user.id,
      expiresAt,
      createdAt: nowIso(),
    })
    .run();
  writeAuditLog(c, 'invitation.created', 'invitation', id, { role: input.role, hasEmail: Boolean(input.email) });
  return c.json({ data: { id, code, role: input.role, email: input.email ?? null, expiresAt, joinUrl: `/join?code=${code}` } }, 201);
});

businessRoutes.delete('/invitations/:id', requireBusiness, requireRole('owner', 'admin'), (c) => {
  const businessId = c.get('businessId');
  const id = c.req.param('id');
  const row = db
    .select()
    .from(invitations)
    .where(and(eq(invitations.id, id), eq(invitations.businessId, businessId)))
    .get();
  if (!row) throw new AppError(404, 'invite_not_found', 'Invitation not found.');
  db.delete(invitations).where(eq(invitations.id, id)).run();
  writeAuditLog(c, 'invitation.revoked', 'invitation', id);
  return c.json({ data: { ok: true } });
});

businessRoutes.get('/audit-log', requireBusiness, requireRole('owner', 'admin'), (c) => {
  const businessId = c.get('businessId');
  const limit = Math.min(200, Math.max(1, Number(c.req.query('limit') ?? 100)));
  const rows = db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      entityType: auditLogs.entityType,
      entityId: auditLogs.entityId,
      metadataJson: auditLogs.metadataJson,
      createdAt: auditLogs.createdAt,
      userId: auditLogs.userId,
      userName: users.name,
    })
    .from(auditLogs)
    .leftJoin(users, eq(users.id, auditLogs.userId))
    .where(eq(auditLogs.businessId, businessId))
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit)
    .all();
  return c.json({
    data: rows.map((row) => ({
      ...row,
      metadata: safeJson<Record<string, unknown>>(row.metadataJson, {}),
    })),
  });
});

businessRoutes.get('/notification-preferences', requireBusiness, (c) => {
  const user = c.get('user');
  return c.json({ data: getPreferences(c.get('businessId'), user.id) });
});

businessRoutes.patch('/notification-preferences', requireBusiness, async (c) => {
  const user = c.get('user');
  const businessId = c.get('businessId');
  const input = parse(notificationPreferenceSchema, await readJson(c));
  db.transaction((tx) => {
    for (const preference of input.preferences) {
      tx.insert(notificationPreferences)
        .values({
          id: newId(),
          businessId,
          userId: user.id,
          type: preference.type,
          enabled: preference.enabled,
        })
        .onConflictDoUpdate({
          target: [
            notificationPreferences.businessId,
            notificationPreferences.userId,
            notificationPreferences.type,
          ],
          set: { enabled: preference.enabled },
        })
        .run();
    }
  });
  return c.json({ data: getPreferences(businessId, user.id) });
});

export default businessRoutes;
