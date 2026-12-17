import { Hono } from 'hono';
import { requireAuth, requireBusiness, type AppEnv } from '../auth';
import { validPeriod } from '../lib/http';
import { getOverview, getReport, getRevenue } from '../services/financials';
import { toCsv } from '../lib/csv';

const insightRoutes = new Hono<AppEnv>();
insightRoutes.use('*', requireAuth, requireBusiness);

insightRoutes.get('/overview', (c) => {
  const period = validPeriod(c.req.query('from'), c.req.query('to'));
  return c.json({ data: getOverview(c.get('businessId'), period.from, period.to) });
});

insightRoutes.get('/revenue', (c) => {
  const period = validPeriod(c.req.query('from'), c.req.query('to'));
  return c.json({ data: getRevenue(c.get('businessId'), period.from, period.to) });
});

insightRoutes.get('/reports/:kind', (c) => {
  const kind = c.req.param('kind');
  if (!['pl', 'categories', 'aging', 'vendors', 'invoices'].includes(kind)) {
    return c.json({ error: { code: 'unknown_report', message: 'Unknown report.' } }, 404);
  }
  const period = validPeriod(c.req.query('from'), c.req.query('to'));
  return c.json({ data: getReport(c.get('businessId'), kind, period.from, period.to) });
});

insightRoutes.get('/reports/:kind/export', (c) => {
  const kind = c.req.param('kind');
  if (!['pl', 'categories', 'aging', 'vendors', 'invoices'].includes(kind)) {
    return c.json({ error: { code: 'unknown_report', message: 'Unknown report.' } }, 404);
  }
  const period = validPeriod(c.req.query('from'), c.req.query('to'));
  const report = getReport(c.get('businessId'), kind, period.from, period.to);
  let csv = '';
  if (report.kind === 'pl') {
    csv = toCsv(
      ['Month', 'Revenue', 'Expenses', 'Net'],
      report.rows.map((row) => [
        row.month,
        (row.revenueCents / 100).toFixed(2),
        (row.expensesCents / 100).toFixed(2),
        (row.netCents / 100).toFixed(2),
      ]),
    );
  } else if (report.kind === 'categories') {
    csv = toCsv(
      ['Category', 'Amount', 'Count', 'Percent'],
      report.rows.map((row) => [row.category, (row.amountCents / 100).toFixed(2), row.count, row.percent]),
    );
  } else if (report.kind === 'aging') {
    csv = toCsv(
      ['Invoice', 'Customer', 'Due date', 'Days overdue', 'Balance'],
      report.rows.map((row) => [
        row.number,
        row.customerName,
        row.dueDate,
        row.daysOverdue,
        (row.balanceCents / 100).toFixed(2),
      ]),
    );
  } else if (report.kind === 'vendors') {
    csv = toCsv(
      ['Vendor', 'Expenses', 'Expense count', 'Payable invoiced'],
      report.rows.map((row) => [
        row.name,
        (row.spentCents / 100).toFixed(2),
        row.expenseCount,
        (row.invoicedCents / 100).toFixed(2),
      ]),
    );
  } else {
    csv = toCsv(
      ['Status', 'Count', 'Total', 'Balance'],
      report.rows.map((row) => [
        row.label,
        row.count,
        (row.totalCents / 100).toFixed(2),
        (row.balanceCents / 100).toFixed(2),
      ]),
    );
  }
  return c.body(csv, 200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="monarch-${kind}-${period.from}-to-${period.to}.csv"`,
    'Cache-Control': 'no-store',
  });
});

export default insightRoutes;
