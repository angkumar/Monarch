import { Hono } from 'hono';
import type { AppEnv } from './auth';
import { AppError, clientIp } from './lib/http';
import authRoutes from './routes/auth';
import businessRoutes from './routes/business';
import partyRoutes from './routes/parties';
import invoiceRoutes from './routes/invoices';
import documentRoutes from './routes/documents';
import expenseRoutes from './routes/expenses';
import auditRoutes from './routes/audit';
import inventoryRoutes from './routes/inventory';
import insightRoutes from './routes/insights';
import notificationRoutes from './routes/notifications';
import assistantRoutes from './routes/assistant';
import { db } from './db';
import { businesses } from './db/schema';
import { eq } from 'drizzle-orm';
import { aiConfig } from './services/ai';

const app = new Hono<AppEnv>();
const isProduction = process.env.NODE_ENV === 'production';

app.use('*', async (c, next) => {
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  c.header('Cross-Origin-Opener-Policy', 'same-origin');
  if (isProduction) {
    c.header(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
    );
  }
  await next();
});

app.use('/api/*', async (c, next) => {
  const method = c.req.method.toUpperCase();
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const origin = c.req.header('origin');
    if (origin) {
      const allowed = new Set(
        (process.env.APP_ORIGIN ?? '')
          .split(',')
          .map((value) => value.trim())
          .filter(Boolean),
      );
      const requestUrl = new URL(c.req.url);
      allowed.add(`${requestUrl.protocol}//${requestUrl.host}`);
      if (!isProduction) {
        allowed.add('http://localhost:5173');
        allowed.add('http://127.0.0.1:5173');
      }
      if (!allowed.has(origin)) {
        throw new AppError(403, 'origin_rejected', 'The request came from an unapproved origin.');
      }
    }
  }
  await next();
});

app.use('/api/*', async (c, next) => {
  const started = Date.now();
  await next();
  if (!isProduction && !c.req.path.startsWith('/api/health')) {
    console.log(`${c.req.method} ${c.req.path} ${c.res.status} ${Date.now() - started}ms ip=${clientIp(c)}`);
  }
});

app.get('/api/health', (c) =>
  c.json({
    data: {
      ok: true,
      service: 'monarch',
      time: new Date().toISOString(),
    },
  }),
);

app.get('/api/config', (c) => {
  const demoBusiness = db
    .select({ id: businesses.id, name: businesses.name })
    .from(businesses)
    .where(eq(businesses.isDemo, true))
    .get();
  const config = aiConfig();
  return c.json({
    data: {
      aiEnabled: config.enabled,
      aiModel: config.enabled ? config.model : null,
      demoAvailable: Boolean(demoBusiness) && process.env.ALLOW_DEMO_LOGIN !== 'false',
      demoBusinessName: demoBusiness?.name ?? null,
      maxUploadMb: Number(process.env.MAX_UPLOAD_MB ?? 10),
    },
  });
});

app.route('/api/auth', authRoutes);
app.route('/api/businesses', businessRoutes);
app.route('/api/invoices', invoiceRoutes);
app.route('/api/documents', documentRoutes);
app.route('/api/expenses', expenseRoutes);
app.route('/api/audit', auditRoutes);
app.route('/api/inventory', inventoryRoutes);
app.route('/api/notifications', notificationRoutes);
app.route('/api/assistant', assistantRoutes);
app.route('/api', partyRoutes);
app.route('/api', insightRoutes);

app.notFound((c) => {
  if (c.req.path.startsWith('/api/')) {
    return c.json({ error: { code: 'not_found', message: 'API route not found.' } }, 404);
  }
  return c.text('Not found', 404);
});

app.onError((error, c) => {
  if (error instanceof AppError) {
    return c.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
      },
      error.status as 400,
    );
  }
  console.error(`${c.req.method} ${c.req.path} failed:`, error);
  return c.json(
    {
      error: {
        code: 'internal_error',
        message: isProduction ? 'Something went wrong. Try again.' : error instanceof Error ? error.message : 'Unknown error',
      },
    },
    500,
  );
});

if (isProduction) {
  app.get('/assets/*', async (c) => {
    const pathname = new URL(c.req.url).pathname.replace(/^\//, '');
    if (pathname.includes('..')) return c.notFound();
    const file = Bun.file(`./dist/${pathname}`);
    if (!(await file.exists())) return c.notFound();
    return new Response(file, {
      headers: { 'Cache-Control': 'public, max-age=31536000, immutable' },
    });
  });
  app.get('*', async (c) => {
    const file = Bun.file('./dist/index.html');
    if (!(await file.exists())) {
      return c.text('The frontend build is missing. Run "bun run build" first.', 500);
    }
    return c.html(await file.text());
  });
} else {
  app.get('/', (c) =>
    c.text('MONARCH API is running. Start the web app with "bun run dev:web" (usually http://localhost:5173).'),
  );
}

export default app;
