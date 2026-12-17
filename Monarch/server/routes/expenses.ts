import { Hono } from 'hono';
import { and, eq } from 'drizzle-orm';
import { requireAuth, requireBusiness, requireRole, type AppEnv } from '../auth';
import { db, newId, nowIso } from '../db';
import { expenses, vendors } from '../db/schema';
import { AppError, parse, readJson, validPeriod } from '../lib/http';
import { enforceRateLimit } from '../lib/rate-limit';
import { writeAuditLog } from '../lib/audit-log';
import { dollarsToCents } from '@shared/money';
import {
  EXPENSE_CATEGORIES,
  expenseSchema,
  type ExpenseCategory,
} from '@shared/schemas';
import { getExpensesView } from '../services/financials';
import { parseCsv } from '../lib/csv';

const expenseRoutes = new Hono<AppEnv>();
expenseRoutes.use('*', requireAuth, requireBusiness);

function assertVendor(businessId: string, vendorId: string | null | undefined): void {
  if (!vendorId) return;
  const row = db
    .select({ id: vendors.id })
    .from(vendors)
    .where(and(eq(vendors.id, vendorId), eq(vendors.businessId, businessId)))
    .get();
  if (!row) throw new AppError(400, 'vendor_not_found', 'Vendor not found in this business.');
}

expenseRoutes.get('/', (c) => {
  const period = validPeriod(c.req.query('from'), c.req.query('to'));
  const view = getExpensesView(c.get('businessId'), period.from, period.to);
  const search = (c.req.query('search') ?? '').toLowerCase().trim();
  const category = c.req.query('category');
  const filtered = view.expenses.filter((expense) => {
    if (category && expense.category !== category) return false;
    if (search && !`${expense.description} ${expense.vendorName ?? ''}`.toLowerCase().includes(search)) return false;
    return true;
  });
  return c.json({
    data: {
      ...view,
      expenses: filtered,
    },
  });
});

expenseRoutes.post('/', async (c) => {
  const businessId = c.get('businessId');
  const user = c.get('user');
  const input = parse(expenseSchema, await readJson(c));
  assertVendor(businessId, input.vendorId);
  if (input.amountCents <= 0) throw new AppError(400, 'invalid_amount', 'The amount must be above zero.');
  const id = newId();
  db.insert(expenses)
    .values({
      id,
      businessId,
      vendorId: input.vendorId ?? null,
      category: input.category,
      description: input.description,
      amountCents: input.amountCents,
      spentOn: input.spentOn,
      isRecurring: input.isRecurring,
      notes: input.notes ?? null,
      createdBy: user.id,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    })
    .run();
  writeAuditLog(c, 'expense.created', 'expense', id, {
    description: input.description,
    amountCents: input.amountCents,
  });
  return c.json({ data: { id } }, 201);
});

expenseRoutes.patch('/:id', async (c) => {
  const businessId = c.get('businessId');
  const id = c.req.param('id');
  const input = parse(expenseSchema, await readJson(c));
  const existing = db
    .select()
    .from(expenses)
    .where(and(eq(expenses.id, id), eq(expenses.businessId, businessId)))
    .get();
  if (!existing) throw new AppError(404, 'expense_not_found', 'Expense not found.');
  assertVendor(businessId, input.vendorId);
  db.update(expenses)
    .set({
      vendorId: input.vendorId ?? null,
      category: input.category,
      description: input.description,
      amountCents: input.amountCents,
      spentOn: input.spentOn,
      isRecurring: input.isRecurring,
      notes: input.notes ?? null,
      updatedAt: nowIso(),
    })
    .where(eq(expenses.id, id))
    .run();
  writeAuditLog(c, 'expense.updated', 'expense', id, {
    amountCents: input.amountCents,
    previousAmountCents: existing.amountCents,
  });
  return c.json({ data: { ok: true } });
});

expenseRoutes.delete('/:id', requireRole('owner', 'admin'), (c) => {
  const businessId = c.get('businessId');
  const id = c.req.param('id');
  const existing = db
    .select()
    .from(expenses)
    .where(and(eq(expenses.id, id), eq(expenses.businessId, businessId)))
    .get();
  if (!existing) throw new AppError(404, 'expense_not_found', 'Expense not found.');
  db.delete(expenses).where(eq(expenses.id, id)).run();
  writeAuditLog(c, 'expense.deleted', 'expense', id, {
    description: existing.description,
    amountCents: existing.amountCents,
  });
  return c.json({ data: { ok: true } });
});

interface ImportRowResult {
  row: number;
  valid: boolean;
  errors: string[];
  data?: {
    description: string;
    amountCents: number;
    spentOn: string;
    category: ExpenseCategory;
    vendorName: string | null;
    isRecurring: boolean;
  };
}

function normalizeDate(value: string): string | null {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(trimmed);
  if (match) {
    const month = Number(match[1]);
    const day = Number(match[2]);
    let year = Number(match[3]);
    if (year < 100) year += 2000;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }
  return null;
}

expenseRoutes.post('/import', async (c) => {
  const businessId = c.get('businessId');
  const user = c.get('user');
  enforceRateLimit(c, 'expense-import', 20, 60 * 60 * 1000);
  const body = (await readJson(c)) as { csv?: unknown; dryRun?: unknown };
  const csv = typeof body.csv === 'string' ? body.csv : '';
  if (!csv.trim()) throw new AppError(400, 'csv_required', 'Upload a CSV file with expense rows.');
  if (csv.length > 1_000_000) throw new AppError(413, 'csv_too_large', 'The CSV file must be 1 MB or smaller.');
  const dryRun = body.dryRun !== false;

  const rows = parseCsv(csv);
  if (rows.length < 2) throw new AppError(400, 'csv_empty', 'The CSV needs a header row and at least one expense row.');
  if (rows.length > 501) throw new AppError(400, 'csv_too_many', 'Import at most 500 expenses at a time.');

  const header = (rows[0] ?? []).map((cell) => cell.trim().toLowerCase());
  const findColumn = (...names: string[]) => header.findIndex((cell) => names.includes(cell));
  const dateIndex = findColumn('date', 'spent_on', 'spent on');
  const descriptionIndex = findColumn('description', 'memo', 'name');
  const amountIndex = findColumn('amount', 'amount_cents', 'total');
  const vendorIndex = findColumn('vendor', 'vendor_name', 'merchant');
  const categoryIndex = findColumn('category');
  const recurringIndex = findColumn('recurring', 'is_recurring');
  const missing = [
    dateIndex < 0 ? 'date' : null,
    descriptionIndex < 0 ? 'description' : null,
    amountIndex < 0 ? 'amount' : null,
  ].filter(Boolean);
  if (missing.length > 0) {
    throw new AppError(400, 'csv_headers', `The CSV is missing these columns: ${missing.join(', ')}.`);
  }

  const results: ImportRowResult[] = [];
  for (let index = 1; index < rows.length; index += 1) {
    const row = rows[index] ?? [];
    const errors: string[] = [];
    const date = normalizeDate(row[dateIndex] ?? '');
    const description = (row[descriptionIndex] ?? '').trim();
    const amountRaw = (row[amountIndex] ?? '').trim();
    const amountCents = dollarsToCents(amountRaw);
    const vendorName = vendorIndex >= 0 ? (row[vendorIndex] ?? '').trim() || null : null;
    const categoryRaw = categoryIndex >= 0 ? (row[categoryIndex] ?? '').trim().toLowerCase().replace(/\s+/g, '_') : 'other';
    const category = (EXPENSE_CATEGORIES as readonly string[]).includes(categoryRaw)
      ? (categoryRaw as ExpenseCategory)
      : 'other';
    const recurringRaw = recurringIndex >= 0 ? (row[recurringIndex] ?? '').trim().toLowerCase() : '';

    if (!date) errors.push('Date must be YYYY-MM-DD or MM/DD/YYYY.');
    if (!description) errors.push('Description is required.');
    if (amountCents === null || amountCents <= 0) errors.push('Amount must be a positive number such as 120.50.');
    if (categoryRaw !== 'other' && category === 'other' && categoryIndex >= 0) {
      errors.push(`Unknown category "${categoryRaw}". Use one of the supported categories.`);
    }
    results.push({
      row: index + 1,
      valid: errors.length === 0,
      errors,
      data:
        errors.length === 0 && date && amountCents !== null
          ? {
              description,
              amountCents,
              spentOn: date,
              category,
              vendorName,
              isRecurring: ['true', 'yes', '1'].includes(recurringRaw),
            }
          : undefined,
    });
  }

  const validRows = results.filter((row) => row.valid && row.data);
  if (dryRun) {
    return c.json({
      data: {
        dryRun: true,
        rows: results,
        validCount: validRows.length,
        invalidCount: results.length - validRows.length,
      },
    });
  }

  const vendorCache = new Map(
    db
      .select({ id: vendors.id, name: vendors.name })
      .from(vendors)
      .where(eq(vendors.businessId, businessId))
      .all()
      .map((vendor) => [vendor.name.toLowerCase(), vendor.id]),
  );

  let imported = 0;
  db.transaction((tx) => {
    for (const row of validRows) {
      if (!row.data) continue;
      let vendorId: string | null = null;
      if (row.data.vendorName) {
        const key = row.data.vendorName.toLowerCase();
        vendorId = vendorCache.get(key) ?? null;
        if (!vendorId) {
          vendorId = newId();
          tx.insert(vendors)
            .values({
              id: vendorId,
              businessId,
              name: row.data.vendorName,
              archived: false,
              createdAt: nowIso(),
            })
            .run();
          vendorCache.set(key, vendorId);
        }
      }
      tx.insert(expenses)
        .values({
          id: newId(),
          businessId,
          vendorId,
          category: row.data.category,
          description: row.data.description,
          amountCents: row.data.amountCents,
          spentOn: row.data.spentOn,
          isRecurring: row.data.isRecurring,
          createdBy: user.id,
          createdAt: nowIso(),
          updatedAt: nowIso(),
        })
        .run();
      imported += 1;
    }
  });
  writeAuditLog(c, 'expense.imported', 'expense', null, {
    imported,
    skipped: results.length - imported,
  });
  return c.json({
    data: {
      dryRun: false,
      rows: results,
      validCount: validRows.length,
      invalidCount: results.length - validRows.length,
      imported,
    },
  });
});

export default expenseRoutes;
