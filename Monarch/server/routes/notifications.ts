import { Hono } from 'hono';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { requireAuth, requireBusiness, type AppEnv } from '../auth';
import { db, nowIso } from '../db';
import { notifications } from '../db/schema';
import { AppError } from '../lib/http';
import { refreshNotifications } from '../services/notifications';

const notificationRoutes = new Hono<AppEnv>();
notificationRoutes.use('*', requireAuth, requireBusiness);

notificationRoutes.get('/', (c) => {
  const businessId = c.get('businessId');
  const user = c.get('user');
  refreshNotifications(businessId);
  const rows = db
    .select()
    .from(notifications)
    .where(
      and(
        eq(notifications.businessId, businessId),
        eq(notifications.userId, user.id),
        isNull(notifications.dismissedAt),
      ),
    )
    .orderBy(desc(notifications.createdAt))
    .limit(120)
    .all();
  return c.json({
    data: {
      notifications: rows,
      unreadCount: rows.filter((row) => !row.readAt).length,
    },
  });
});

notificationRoutes.post('/refresh', (c) => {
  const created = refreshNotifications(c.get('businessId'));
  return c.json({ data: { created } });
});

notificationRoutes.post('/read-all', (c) => {
  const businessId = c.get('businessId');
  const user = c.get('user');
  db.update(notifications)
    .set({ readAt: nowIso() })
    .where(
      and(
        eq(notifications.businessId, businessId),
        eq(notifications.userId, user.id),
        isNull(notifications.readAt),
      ),
    )
    .run();
  return c.json({ data: { ok: true } });
});

notificationRoutes.patch('/:id/read', (c) => {
  const businessId = c.get('businessId');
  const user = c.get('user');
  const row = db
    .select()
    .from(notifications)
    .where(
      and(
        eq(notifications.id, c.req.param('id')),
        eq(notifications.businessId, businessId),
        eq(notifications.userId, user.id),
      ),
    )
    .get();
  if (!row) throw new AppError(404, 'notification_not_found', 'Notification not found.');
  if (!row.readAt) {
    db.update(notifications).set({ readAt: nowIso() }).where(eq(notifications.id, row.id)).run();
  }
  return c.json({ data: { ok: true } });
});

notificationRoutes.patch('/:id/dismiss', (c) => {
  const businessId = c.get('businessId');
  const user = c.get('user');
  const row = db
    .select()
    .from(notifications)
    .where(
      and(
        eq(notifications.id, c.req.param('id')),
        eq(notifications.businessId, businessId),
        eq(notifications.userId, user.id),
      ),
    )
    .get();
  if (!row) throw new AppError(404, 'notification_not_found', 'Notification not found.');
  db.update(notifications)
    .set({ dismissedAt: nowIso(), readAt: row.readAt ?? nowIso() })
    .where(eq(notifications.id, row.id))
    .run();
  return c.json({ data: { ok: true } });
});

export default notificationRoutes;
