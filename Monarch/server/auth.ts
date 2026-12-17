import type { Context, MiddlewareHandler } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { and, eq, gt } from 'drizzle-orm';
import { db, sha256 } from './db';
import { businesses, memberships, sessions, users } from './db/schema';
import type { Role } from '@shared/schemas';
import { AppError } from './lib/http';

export type AuthUser = { id: string; email: string; name: string };
export type ActiveBusiness = typeof businesses.$inferSelect;

export type AppEnv = {
  Variables: {
    user: AuthUser;
    business: ActiveBusiness;
    businessId: string;
    role: Role;
  };
};

export const SESSION_COOKIE = process.env.SESSION_COOKIE_NAME ?? 'monarch_session';

export function sessionCookieOptions(): {
  httpOnly: boolean;
  sameSite: 'Lax';
  secure: boolean;
  path: string;
  maxAge: number;
} {
  const days = Number(process.env.SESSION_DAYS ?? 7);
  return {
    httpOnly: true,
    sameSite: 'Lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: Math.max(1, days) * 86_400,
  };
}

export async function hashPassword(password: string): Promise<string> {
  return Bun.password.hash(password, { algorithm: 'argon2id', memoryCost: 19_456, timeCost: 2 });
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  try {
    return await Bun.password.verify(password, hash);
  } catch {
    return false;
  }
}

export function tokenHash(token: string): string {
  return sha256(`monarch-session:${token}`);
}

export function newSessionToken(): string {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('hex');
}

export function createSession(
  userId: string,
  context: { userAgent?: string | null; ip?: string | null },
): { token: string; expiresAt: string } {
  const days = Number(process.env.SESSION_DAYS ?? 7);
  const token = newSessionToken();
  const expiresAt = new Date(Date.now() + Math.max(1, days) * 86_400_000).toISOString();
  db.insert(sessions)
    .values({
      id: crypto.randomUUID(),
      userId,
      tokenHash: tokenHash(token),
      expiresAt,
      userAgent: context.userAgent ?? null,
      ip: context.ip ?? null,
    })
    .run();
  return { token, expiresAt };
}

export function deleteSessionByToken(token: string): void {
  db.delete(sessions).where(eq(sessions.tokenHash, tokenHash(token))).run();
}

export function sessionUser(token: string): AuthUser | null {
  const row = db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      sessionExpires: sessions.expiresAt,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, tokenHash(token)), gt(sessions.expiresAt, new Date().toISOString())))
    .get();
  if (!row) return null;
  return { id: row.id, email: row.email, name: row.name };
}

export function membershipFor(userId: string, businessId: string): { role: Role } | null {
  const row = db
    .select({ role: memberships.role })
    .from(memberships)
    .where(and(eq(memberships.userId, userId), eq(memberships.businessId, businessId)))
    .get();
  return row ?? null;
}

export function startSession(c: Context, userId: string): void {
  const { token } = createSession(userId, {
    userAgent: c.req.header('user-agent'),
    ip: c.req.header('x-forwarded-for') ?? c.req.header('x-real-ip') ?? null,
  });
  setCookie(c, SESSION_COOKIE, token, sessionCookieOptions());
}

export function endSession(c: Context): void {
  const token = getCookie(c, SESSION_COOKIE);
  if (token) deleteSessionByToken(token);
  deleteCookie(c, SESSION_COOKIE, { path: '/' });
}

export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const token = getCookie(c, SESSION_COOKIE);
  if (!token) throw new AppError(401, 'unauthorized', 'Sign in to continue.');
  const user = sessionUser(token);
  if (!user) throw new AppError(401, 'unauthorized', 'Your session has ended. Sign in again.');
  c.set('user', user);
  await next();
};

export const requireBusiness: MiddlewareHandler<AppEnv> = async (c, next) => {
  const businessId = c.req.header('x-business-id') ?? c.req.query('businessId');
  if (!businessId) throw new AppError(400, 'business_required', 'Select a business first.');
  const user = c.get('user');
  if (!user) throw new AppError(401, 'unauthorized', 'Sign in to continue.');
  const membership = membershipFor(user.id, businessId);
  if (!membership) throw new AppError(404, 'business_not_found', 'Business not found.');

  const business = db.select().from(businesses).where(eq(businesses.id, businessId)).get();
  if (!business) throw new AppError(404, 'business_not_found', 'Business not found.');

  c.set('business', business);
  c.set('businessId', business.id);
  c.set('role', membership.role);
  await next();
};

export function requireRole(...allowed: Role[]): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const role = c.get('role');
    if (!role || !allowed.includes(role)) {
      throw new AppError(403, 'forbidden', 'You do not have permission to do that.');
    }
    await next();
  };
}

export function canManage(role: Role): boolean {
  return role === 'owner' || role === 'admin';
}
