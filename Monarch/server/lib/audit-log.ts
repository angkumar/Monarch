import type { Context } from 'hono';
import { db, newId, nowIso } from '../db';
import { auditLogs } from '../db/schema';
import { clientIp } from './http';

export function writeAuditLog(
  c: Context,
  action: string,
  entityType: string,
  entityId?: string | null,
  metadata?: unknown,
): void {
  try {
    const user = c.get('user') as { id?: string } | undefined;
    const businessId = c.get('businessId') as string | undefined;
    if (!businessId) return;
    db.insert(auditLogs)
      .values({
        id: newId(),
        businessId,
        userId: user?.id ?? null,
        action,
        entityType,
        entityId: entityId ?? null,
        metadataJson: metadata ? JSON.stringify(metadata) : null,
        ip: clientIp(c),
        createdAt: nowIso(),
      })
      .run();
  } catch (error) {
    console.error('Failed to write audit log', error);
  }
}
