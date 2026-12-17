# MONARCH

MONARCH is a financial intelligence workspace for small businesses. It brings customer invoices, vendor bills, expenses, revenue, inventory and audit findings into one place, then checks vendor bills against the evidence that approved the spend.

It is a working single-instance MVP. It is not an accounting system, a bank feed or a payment service.

## What works

- Email and password accounts with database sessions and HttpOnly cookies.
- Multiple businesses per account, with a strict data boundary on every API request.
- Roles: owner, admin and member. Only the owner changes roles.
- Customer invoices and vendor bills with line items, tax, payments, balances and statuses.
- Document upload for PDF, JPEG and PNG. PDF text extraction fills invoice fields for review before saving. Images are stored for reference and the fields are entered by hand (no OCR).
- A deterministic audit engine that compares bills with purchase orders, contracts and approved work records.
- Findings classified as confirmed disagreement, potential issue, missing documentation or informational. No finding calls an invoice fraudulent.
- Expense ledger with CSV import, categories, recurring detection and unusual-charge suggestions.
- Revenue view with collections, billings, receivables aging and recent payments.
- Inventory with weighted unit cost, stock movements and low-stock levels.
- Grounded assistant. Answers are computed from records, cite the records and say when data is not found. A model can rewrite answers only when configured, and its numbers are checked.
- Reports: profit and loss, expense categories, receivables aging, vendor spend and invoice summary, each with CSV export.
- In-app notifications and per-user preferences. No email delivery.
- Business settings, members, invitations, notification preferences, account settings and an audit log.

Demo records are seeded with `bun run seed`, are marked as demo data in the interface, and belong to a business flagged `isDemo`.

## Stack

| Layer | Choice |
| --- | --- |
| Runtime | Bun 1.4 |
| API | Hono 5 |
| Database | SQLite through `bun:sqlite` and Drizzle ORM |
| Web | React 19, Vite 8, TypeScript 7 |
| Styling | Tailwind CSS 4 |
| Data fetching | TanStack Query 5 |
| Routing | React Router 7 |
| Charts | Recharts 3 |
| Validation | Zod 4 |

Money is stored and computed as integer cents. Quantities are stored as thousandths (`quantityMilli`).

## Run it locally

Requirements: Bun 1.4 or newer. No Node server is needed.

```bash
bun install
cp .env.example .env
bun run migrate
bun run seed
bun run dev
```

Open http://127.0.0.1:5173. The API listens on http://127.0.0.1:8787 and Vite proxies `/api` to it.

Demo account:

- Email: `demo@monarch.demo`
- Password: `MonarchDemo!2026`

The login page also has a demo button. It is shown only when the demo business exists and `ALLOW_DEMO_LOGIN` is not `false`.

To reset the demo workspace:

```bash
SEED_RESET=1 bun run seed
```

`bun run seed` does not overwrite an existing demo workspace unless `SEED_RESET=1` is set.

## Scripts

| Command | Purpose |
| --- | --- |
| `bun run dev` | API and web app together |
| `bun run dev:api` | API with file watch |
| `bun run dev:web` | Vite web server |
| `bun run build` | Production frontend build to `dist/` |
| `bun run start` | Production API that also serves `dist/` |
| `bun run typecheck` | TypeScript check |
| `bun test` | API integration tests |
| `bun run migrate` | Apply SQLite migrations |
| `bun run seed` | Create the demo workspace and records |
| `bun run db:generate` | Generate a new Drizzle migration |

## Environment

Copy `.env.example` to `.env`. Bun loads it automatically.

| Variable | Default | Notes |
| --- | --- | --- |
| `NODE_ENV` | `development` | Use `production` to serve `dist/`, set secure cookies and enable strict CSP |
| `MONARCH_PORT` | `8787` | API port in development. In production `PORT` is used when `MONARCH_PORT` is not set |
| `DATABASE_URL` | `./data/monarch.db` | SQLite file path, or `:memory:` in tests |
| `UPLOAD_DIR` | `./data/uploads` | Local document store |
| `MAX_UPLOAD_MB` | `10` | Upload limit |
| `APP_ORIGIN` | empty | Comma-separated allowed browser origins for writes |
| `SESSION_COOKIE_NAME` | `monarch_session` | Session cookie name |
| `SESSION_DAYS` | `7` | Session lifetime in days |
| `ALLOW_DEMO_LOGIN` | `true` | Set to `false` to hide and disable the demo button |
| `DISABLE_JOBS` | empty | Set to `true` to stop the notification refresh interval |
| `AI_API_KEY` | empty | Optional OpenAI-compatible key |
| `AI_BASE_URL` | `https://api.groq.com/openai/v1` | Optional provider base URL |
| `AI_MODEL` | `llama-3.3-70b-versatile` | Optional model name |

Never put API keys in frontend code. The key is read only by the API process.

## Security decisions

- Passwords use Argon2id through `Bun.password`.
- Session tokens are random 32-byte values. Only a SHA-256 hash is stored in the database.
- Cookies are `HttpOnly`, `SameSite=Lax`, and `Secure` in production.
- Every protected request resolves the user, then checks membership in the selected business. A business id alone gives no access.
- Writes check `Origin` when the browser sends one. `APP_ORIGIN` must list every public origin in production.
- Money math, invoice totals, permissions and document access are enforced on the server.
- Uploads are limited by type and size. Stored files are served only through an authenticated route.
- Financial and membership changes write an audit log entry.

## Deliberate limits

- No email or SMS delivery. Notifications are in-app only.
- No bank feeds and no payment execution.
- No OCR for images. PDF text extraction depends on the file's text layer.
- SQLite and in-process rate limits mean one API instance. Do not run several instances against one file.
- No background job queue. Notification refresh runs in the API process.
- Reports are management views, not tax or statutory statements.
- The assistant does not give financial advice and does not invent numbers.

## Project layout

```text
server/            Hono API
  db/              Drizzle schema, migrations, seed
  lib/             HTTP helpers, invoice math, rate limits
  routes/          Auth, business, invoice, expense, audit, inventory, assistant
  services/        Financial views, audit engine, assistant, notifications
shared/            Shared Zod schemas and money helpers
src/               React app
  components/      UI kit, forms, charts, audit views
  lib/             API client, session, types, formatting
  pages/           Landing, auth, onboarding and the 10 app pages
tests/             API integration tests against an in-memory database
drizzle/           Generated SQL migrations
```

## API overview

All API paths start with `/api`. Responses use `{ "data": ... }` on success and `{ "error": { "code", "message" } }` on failure. Protected business routes take the business id in the `x-business-id` header or a `businessId` query parameter.

| Area | Main routes |
| --- | --- |
| Auth | `POST /auth/signup`, `POST /auth/login`, `POST /auth/demo`, `POST /auth/logout`, `GET /auth/me` |
| Businesses | `POST /businesses`, `GET/PATCH /businesses/current`, members, invitations, audit log, notification preferences |
| Invoices | `GET/POST /invoices`, `GET/PATCH /invoices/:id`, payments, void |
| Documents | `POST /documents`, `GET /documents/:id/file` |
| Expenses | `GET/POST /expenses`, `PATCH/DELETE /expenses/:id`, CSV import |
| Audit | `GET /audit/findings`, `PATCH /audit/findings/:id`, `POST /audit/run`, purchase orders, contracts, work records |
| Inventory | `GET/POST /inventory`, item updates, movements |
| Assistant | `GET /assistant/status`, conversations and messages |
| Reports | `GET /reports/:kind`, `GET /reports/:kind/export` |

## Tests

```bash
bun test
```

The tests use an in-memory SQLite database and the real Hono app. They cover signup and sessions, business isolation, server-side invoice totals, overpayment rejection, expenses, duplicate audit findings, grounded assistant answers and CSV reports.

## Production

```bash
bun run migrate
bun run build
NODE_ENV=production bun run start
```

The production API serves `dist/` and the API from one port. Set `APP_ORIGIN` to the public URL, keep `data/` on persistent storage, and back up the SQLite file. Do not expose the raw data directory through the web server.

Deployment is not part of this MVP.
