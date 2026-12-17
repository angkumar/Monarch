import { Hono } from 'hono';
import { and, eq } from 'drizzle-orm';
import {
  endSession,
  hashPassword,
  requireAuth,
  startSession,
  verifyPassword,
  type AppEnv,
} from '../auth';
import { db, newId, nowIso } from '../db';
import { businesses, invitations, memberships, sessions, users } from '../db/schema';
import { AppError, parse, readJson } from '../lib/http';
import { enforceRateLimit } from '../lib/rate-limit';
import {
  joinBusinessSchema,
  loginSchema,
  passwordChangeSchema,
  profileSchema,
  signupSchema,
} from '@shared/schemas';

const authRoutes = new Hono<AppEnv>();

function businessesForUser(userId: string) {
  return db
    .select({
      id: businesses.id,
      name: businesses.name,
      currency: businesses.currency,
      isDemo: businesses.isDemo,
      role: memberships.role,
    })
    .from(memberships)
    .innerJoin(businesses, eq(businesses.id, memberships.businessId))
    .where(eq(memberships.userId, userId))
    .all()
    .sort((a, b) => a.name.localeCompare(b.name));
}

authRoutes.post('/signup', async (c) => {
  enforceRateLimit(c, 'signup', 5, 60 * 60 * 1000);
  const input = parse(signupSchema, await readJson(c));
  const existing = db.select({ id: users.id }).from(users).where(eq(users.email, input.email)).get();
  if (existing) {
    throw new AppError(409, 'email_in_use', 'An account with this email already exists.');
  }
  const userId = newId();
  db.insert(users)
    .values({
      id: userId,
      email: input.email,
      name: input.name,
      passwordHash: await hashPassword(input.password),
      createdAt: nowIso(),
    })
    .run();
  startSession(c, userId);
  return c.json(
    {
      data: {
        user: { id: userId, email: input.email, name: input.name },
        businesses: [],
      },
    },
    201,
  );
});

authRoutes.post('/login', async (c) => {
  enforceRateLimit(c, 'login', 12, 15 * 60 * 1000);
  const input = parse(loginSchema, await readJson(c));
  const user = db.select().from(users).where(eq(users.email, input.email)).get();
  const valid = user ? await verifyPassword(input.password, user.passwordHash) : false;
  if (!user || !valid) {
    throw new AppError(401, 'invalid_credentials', 'Email or password is incorrect.');
  }
  db.update(users).set({ lastLoginAt: nowIso() }).where(eq(users.id, user.id)).run();
  startSession(c, user.id);
  return c.json({
    data: {
      user: { id: user.id, email: user.email, name: user.name },
      businesses: businessesForUser(user.id),
    },
  });
});

authRoutes.post('/demo', async (c) => {
  enforceRateLimit(c, 'demo', 20, 15 * 60 * 1000);
  if (process.env.ALLOW_DEMO_LOGIN === 'false') {
    throw new AppError(404, 'demo_disabled', 'The demo account is not available.');
  }
  const demoBusiness = db
    .select()
    .from(businesses)
    .where(and(eq(businesses.isDemo, true)))
    .get();
  if (!demoBusiness) {
    throw new AppError(404, 'demo_missing', 'The demo workspace has not been seeded yet. Run "bun run seed".');
  }
  const owner = db
    .select({ userId: memberships.userId })
    .from(memberships)
    .where(and(eq(memberships.businessId, demoBusiness.id), eq(memberships.role, 'owner')))
    .get();
  if (!owner) throw new AppError(404, 'demo_missing', 'The demo workspace has no owner.');
  startSession(c, owner.userId);
  return c.json({ data: { ok: true } });
});

authRoutes.post('/logout', (c) => {
  endSession(c);
  return c.json({ data: { ok: true } });
});

authRoutes.get('/me', requireAuth, (c) => {
  const user = c.get('user');
  return c.json({
    data: {
      user,
      businesses: businessesForUser(user.id),
      demoLoginAllowed: process.env.ALLOW_DEMO_LOGIN !== 'false',
    },
  });
});

authRoutes.patch('/profile', requireAuth, async (c) => {
  const user = c.get('user');
  const input = parse(profileSchema, await readJson(c));
  const emailOwner = db.select({ id: users.id }).from(users).where(eq(users.email, input.email)).get();
  if (emailOwner && emailOwner.id !== user.id) {
    throw new AppError(409, 'email_in_use', 'Another account already uses this email.');
  }
  db.update(users)
    .set({ name: input.name, email: input.email })
    .where(eq(users.id, user.id))
    .run();
  return c.json({ data: { user: { ...user, name: input.name, email: input.email } } });
});

authRoutes.post('/change-password', requireAuth, async (c) => {
  enforceRateLimit(c, 'password', 5, 60 * 60 * 1000);
  const user = c.get('user');
  const input = parse(passwordChangeSchema, await readJson(c));
  const row = db.select().from(users).where(eq(users.id, user.id)).get();
  if (!row) throw new AppError(404, 'user_not_found', 'Account not found.');
  if (!(await verifyPassword(input.currentPassword, row.passwordHash))) {
    throw new AppError(400, 'wrong_password', 'The current password is incorrect.');
  }
  db.update(users).set({ passwordHash: await hashPassword(input.newPassword) }).where(eq(users.id, user.id)).run();
  // Invalidate all sessions, then start a fresh one for this browser.
  db.delete(sessions).where(eq(sessions.userId, user.id)).run();
  startSession(c, user.id);
  return c.json({ data: { ok: true } });
});

authRoutes.post('/join', requireAuth, async (c) => {
  enforceRateLimit(c, 'join', 10, 60 * 60 * 1000);
  const user = c.get('user');
  const input = parse(joinBusinessSchema, await readJson(c));
  const invitation = db
    .select()
    .from(invitations)
    .where(eq(invitations.code, input.code.toUpperCase()))
    .get();
  if (!invitation) throw new AppError(404, 'invite_not_found', 'That invite code is not valid.');
  if (invitation.acceptedAt) throw new AppError(409, 'invite_used', 'That invite code has already been used.');
  if (invitation.expiresAt < nowIso().slice(0, 10)) {
    throw new AppError(409, 'invite_expired', 'That invite code has expired. Ask an admin for a new one.');
  }
  if (invitation.email && invitation.email !== user.email.toLowerCase()) {
    throw new AppError(403, 'invite_email_mismatch', 'This invite was created for a different email address.');
  }
  const existing = db
    .select({ id: memberships.id })
    .from(memberships)
    .where(and(eq(memberships.businessId, invitation.businessId), eq(memberships.userId, user.id)))
    .get();
  if (existing) throw new AppError(409, 'already_member', 'You are already a member of this business.');
  const business = db.select().from(businesses).where(eq(businesses.id, invitation.businessId)).get();
  if (!business) throw new AppError(404, 'business_not_found', 'Business not found.');

  db.transaction((tx) => {
    tx.insert(memberships)
      .values({
        id: newId(),
        businessId: invitation.businessId,
        userId: user.id,
        role: invitation.role,
        createdAt: nowIso(),
      })
      .run();
    tx.update(invitations)
      .set({ acceptedAt: nowIso(), acceptedBy: user.id })
      .where(eq(invitations.id, invitation.id))
      .run();
  });

  return c.json({
    data: {
      business: {
        id: business.id,
        name: business.name,
        currency: business.currency,
        isDemo: business.isDemo,
        role: invitation.role,
      },
    },
  });
});

export default authRoutes;
