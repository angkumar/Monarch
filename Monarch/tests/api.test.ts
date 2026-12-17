import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = ':memory:';
process.env.ALLOW_DEMO_LOGIN = 'false';
process.env.DISABLE_JOBS = 'true';
process.env.AI_API_KEY = '';
process.env.SESSION_DAYS = '1';

const { default: app } = await import('../server/app');
const { runMigrations } = await import('../server/db/migrate');
const { db, sqlite } = await import('../server/db');
const { businesses } = await import('../server/db/schema');
const { eq } = await import('drizzle-orm');

interface JsonBody {
  data?: any;
  error?: { code: string; message: string };
}

interface Session {
  cookie: string;
  userId: string;
  businessId?: string;
}

function isoDaysFromNow(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function call(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    cookie?: string;
    businessId?: string;
  } = {},
): Promise<{ status: number; body: JsonBody; headers: Headers }> {
  const headers: Record<string, string> = {};
  if (options.cookie) headers.cookie = options.cookie;
  if (options.businessId) headers['x-business-id'] = options.businessId;
  if (options.body !== undefined) headers['content-type'] = 'application/json';
  const response = await app.request(path, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const body = (await response.json().catch(() => ({}))) as JsonBody;
  return { status: response.status, body, headers: response.headers };
}

async function signup(name: string, email: string): Promise<Session> {
  const response = await call('/api/auth/signup', {
    method: 'POST',
    body: { name, email, password: 'MonarchTest!2026' },
  });
  expect(response.status).toBe(201);
  const setCookie = response.headers.get('set-cookie') ?? '';
  const cookie = setCookie.split(';')[0] ?? '';
  expect(cookie).toContain('monarch_session=');
  return { cookie, userId: response.body.data.user.id };
}

async function createBusiness(session: Session, name = 'Test Studio'): Promise<string> {
  const response = await call('/api/businesses', {
    method: 'POST',
    cookie: session.cookie,
    body: { name, currency: 'USD' },
  });
  expect(response.status).toBe(201);
  const id = response.body.data.id as string;
  session.businessId = id;
  return id;
}

let owner: Session;
let outsider: Session;
let customerId: string;
let vendorId: string;
let invoiceId: string;

beforeAll(() => {
  runMigrations();
});

afterAll(() => {
  sqlite.close();
});

describe('MONARCH API', () => {
  test('health and public config work without a session', async () => {
    const health = await call('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.data.ok).toBe(true);

    const config = await call('/api/config');
    expect(config.status).toBe(200);
    expect(config.body.data.demoAvailable).toBe(false);
  });

  test('signup creates a session and blocks anonymous access', async () => {
    owner = await signup('Ada Owner', 'ada@example.com');
    const me = await call('/api/auth/me', { cookie: owner.cookie });
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe('ada@example.com');
    expect(me.body.data.businesses).toEqual([]);

    const anonymous = await call('/api/auth/me');
    expect(anonymous.status).toBe(401);
  });

  test('a business is created with the owner role', async () => {
    await createBusiness(owner);
    const current = await call('/api/businesses/current', {
      cookie: owner.cookie,
      businessId: owner.businessId,
    });
    expect(current.status).toBe(200);
    expect(current.body.data.role).toBe('owner');
    expect(current.body.data.name).toBe('Test Studio');
  });

  test('customer and vendor records are created inside the business', async () => {
    const customer = await call('/api/customers', {
      method: 'POST',
      cookie: owner.cookie,
      businessId: owner.businessId,
      body: { name: 'Harbor & Co.' },
    });
    expect(customer.status).toBe(201);
    customerId = customer.body.data.id;

    const vendor = await call('/api/vendors', {
      method: 'POST',
      cookie: owner.cookie,
      businessId: owner.businessId,
      body: { name: 'Atlas Freight' },
    });
    expect(vendor.status).toBe(201);
    vendorId = vendor.body.data.id;
  });

  test('invoice totals are calculated on the server in integer cents', async () => {
    const created = await call('/api/invoices', {
      method: 'POST',
      cookie: owner.cookie,
      businessId: owner.businessId,
      body: {
        direction: 'receivable',
        number: 'INV-1001',
        customerId,
        issueDate: isoDaysFromNow(-10),
        dueDate: isoDaysFromNow(4),
        taxCents: 1000,
        items: [
          { description: 'Design retainer', quantityMilli: 3000, unitPriceCents: 12_550 },
          { description: 'Print production', quantityMilli: 2000, unitPriceCents: 5_000 },
        ],
      },
    });
    expect(created.status).toBe(201);
    invoiceId = created.body.data.invoice.id;
    expect(created.body.data.invoice.subtotalCents).toBe(47_650);
    expect(created.body.data.invoice.taxCents).toBe(1_000);
    expect(created.body.data.invoice.totalCents).toBe(48_650);
    expect(created.body.data.invoice.paymentStatus).toBe('open');
  });

  test('payment cannot exceed the invoice balance', async () => {
    const overpay = await call(`/api/invoices/${invoiceId}/payments`, {
      method: 'POST',
      cookie: owner.cookie,
      businessId: owner.businessId,
      body: { amountCents: 999_999, paidAt: isoDaysFromNow(0) },
    });
    expect(overpay.status).toBe(400);
    expect(overpay.body.error?.code).toBe('overpayment');

    const partial = await call(`/api/invoices/${invoiceId}/payments`, {
      method: 'POST',
      cookie: owner.cookie,
      businessId: owner.businessId,
      body: { amountCents: 10_000, paidAt: isoDaysFromNow(0) },
    });
    expect(partial.status).toBe(201);
    expect(partial.body.data.invoice.paymentStatus).toBe('partial');
    expect(partial.body.data.invoice.balanceCents).toBe(38_650);
  });

  test('another user cannot read the first business', async () => {
    outsider = await signup('Owen Outsider', 'owen@example.com');
    await createBusiness(outsider, 'Other Studio');

    const stolen = await call('/api/invoices', {
      cookie: outsider.cookie,
      businessId: owner.businessId,
    });
    expect(stolen.status).toBe(404);
    expect(stolen.body.error?.code).toBe('business_not_found');

    const ownList = await call('/api/invoices', {
      cookie: outsider.cookie,
      businessId: outsider.businessId,
    });
    expect(ownList.status).toBe(200);
    expect(ownList.body.data.invoices).toEqual([]);
  });

  test('expenses are written and read with exact cents', async () => {
    const created = await call('/api/expenses', {
      method: 'POST',
      cookie: owner.cookie,
      businessId: owner.businessId,
      body: {
        vendorId,
        category: 'contractors',
        description: 'Courier delivery',
        amountCents: 18_500,
        spentOn: isoDaysFromNow(-2),
      },
    });
    expect(created.status).toBe(201);

    const listed = await call(
      `/api/expenses?from=${isoDaysFromNow(-14)}&to=${isoDaysFromNow(0)}`,
      { cookie: owner.cookie, businessId: owner.businessId },
    );
    expect(listed.status).toBe(200);
    expect(listed.body.data.expenses.some((row: { description: string }) => row.description === 'Courier delivery')).toBe(true);
    expect(listed.body.data.metrics.totalCents).toBe(18_500);
  });

  test('a scoped audit finds a duplicate from either invoice record', async () => {
    const ids: string[] = [];
    for (const suffix of ['A', 'B']) {
      const response = await call('/api/invoices', {
        method: 'POST',
        cookie: owner.cookie,
        businessId: owner.businessId,
        body: {
          direction: 'payable',
          number: 'DUP-77',
          vendorId,
          issueDate: isoDaysFromNow(-5),
          dueDate: isoDaysFromNow(10),
          items: [{ description: `Freight leg ${suffix}`, quantityMilli: 1000, unitPriceCents: 12_000 }],
        },
      });
      expect(response.status).toBe(201);
      ids.push(response.body.data.invoice.id);
    }

    // Audit only the invoice with the higher id. This is the case that used to be skipped.
    const target = [...ids].sort().at(-1) ?? '';
    const run = await call('/api/audit/run', {
      method: 'POST',
      cookie: owner.cookie,
      businessId: owner.businessId,
      body: { invoiceId: target },
    });
    expect(run.status).toBe(201);

    const findings = await call(`/api/audit/findings?invoiceId=${target}`, {
      cookie: owner.cookie,
      businessId: owner.businessId,
    });
    expect(findings.status).toBe(200);
    const duplicates = findings.body.data.findings.filter(
      (finding: { ruleId: string }) => finding.ruleId === 'duplicate_invoice',
    );
    expect(duplicates).toHaveLength(1);
    expect(duplicates[0].invoiceId).toBe(target);
    expect(duplicates[0].classification).toBe('confirmed');
    expect(duplicates[0].explanation).not.toMatch(/fraud/i);
  });

  test('the assistant answers from records and cites them', async () => {
    const conversation = await call('/api/assistant/conversations', {
      method: 'POST',
      cookie: owner.cookie,
      businessId: owner.businessId,
      body: {},
    });
    expect(conversation.status).toBe(201);
    const conversationId = conversation.body.data.id;

    const answer = await call(`/api/assistant/conversations/${conversationId}/messages`, {
      method: 'POST',
      cookie: owner.cookie,
      businessId: owner.businessId,
      body: { content: 'Which customer invoices are overdue?' },
    });
    expect(answer.status).toBe(201);
    const messages = answer.body.data.messages as Array<{
      role: string;
      content: string;
      citations: unknown[];
      meta: { mode: string } | null;
    }>;
    const assistant = [...messages].reverse().find((message) => message.role === 'assistant');
    expect(assistant).toBeDefined();
    expect(assistant?.content.length).toBeGreaterThan(20);
    expect(assistant?.meta?.mode).toBe('computed');
    expect(Array.isArray(assistant?.citations)).toBe(true);
  });

  test('reports and CSV exports use the same business period', async () => {
    const from = isoDaysFromNow(-30);
    const to = isoDaysFromNow(0);
    const report = await call(`/api/reports/pl?from=${from}&to=${to}`, {
      cookie: owner.cookie,
      businessId: owner.businessId,
    });
    expect(report.status).toBe(200);
    expect(report.body.data.kind).toBe('pl');
    expect(report.body.data.period).toEqual({ from, to });

    const csv = await app.request(`/api/reports/pl/export?from=${from}&to=${to}`, {
      headers: { cookie: owner.cookie, 'x-business-id': owner.businessId ?? '' },
    });
    expect(csv.status).toBe(200);
    expect(csv.headers.get('content-type')).toContain('text/csv');
    const text = await csv.text();
    expect(text.toLowerCase()).toContain('month');
  });

  test('demo login starts a session for the demo business', async () => {
    process.env.ALLOW_DEMO_LOGIN = 'true';
    db.update(businesses).set({ isDemo: true }).where(eq(businesses.id, owner.businessId ?? '')).run();
    try {
      const response = await call('/api/auth/demo', { method: 'POST' });
      expect(response.status).toBe(200);
      const cookie = (response.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
      expect(cookie).toContain('monarch_session=');

      const me = await call('/api/auth/me', { cookie });
      expect(me.status).toBe(200);
      expect(me.body.data.businesses[0].isDemo).toBe(true);
    } finally {
      process.env.ALLOW_DEMO_LOGIN = 'false';
      db.update(businesses).set({ isDemo: false }).where(eq(businesses.id, owner.businessId ?? '')).run();
    }
  });

  test('an outsider still cannot read the audit log of another business', async () => {
    const log = await call('/api/businesses/audit-log', {
      cookie: outsider.cookie,
      businessId: owner.businessId,
    });
    expect(log.status).toBe(404);
  });
});
