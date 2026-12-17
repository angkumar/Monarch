import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Download, FileBarChart } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, downloadCsv } from '@/lib/api';
import { usePeriod } from '@/lib/period';
import { useSession } from '@/lib/session';
import { cn, formatMoney, formatShortDate } from '@/lib/format';
import { expenseCategoryLabel } from '@/lib/categories';
import { PeriodPicker } from '@/components/PeriodPicker';
import { CashFlowChart, CategoryDonut } from '@/components/charts';
import {
  Button,
  EmptyState,
  ErrorState,
  Money,
  PageHeader,
  Panel,
  SectionHead,
  Skeleton,
  useToast,
} from '@/components/ui';

type ReportKind = 'pl' | 'categories' | 'aging' | 'vendors' | 'invoices';

interface ReportBase {
  kind: ReportKind;
  period: { from: string; to: string };
}

interface ProfitLossReport extends ReportBase {
  kind: 'pl';
  rows: Array<{ month: string; label: string; revenueCents: number; expensesCents: number; netCents: number }>;
  totals: { revenueCents: number; expensesCents: number; netCents: number };
}

interface CategoriesReport extends ReportBase {
  kind: 'categories';
  rows: Array<{ category: string; amountCents: number; count: number; percent: number }>;
  totalCents: number;
}

interface AgingReport extends ReportBase {
  kind: 'aging';
  asOf: string;
  rows: Array<{ id: string; number: string; customerName: string; dueDate: string; balanceCents: number; daysOverdue: number }>;
  summary: Array<{ key: string; label: string; amountCents: number }>;
  totalCents: number;
}

interface VendorsReport extends ReportBase {
  kind: 'vendors';
  rows: Array<{ id: string; name: string; spentCents: number; expenseCount: number; invoicedCents: number; totalCents: number }>;
}

interface InvoicesReport extends ReportBase {
  kind: 'invoices';
  rows: Array<{ status: string; label: string; count: number; totalCents: number; balanceCents: number }>;
  totals: { count: number; totalCents: number; receivedCents: number };
}

type ReportData = ProfitLossReport | CategoriesReport | AgingReport | VendorsReport | InvoicesReport;

const REPORT_TABS: Array<{ id: ReportKind; label: string; question: string }> = [
  { id: 'pl', label: 'Profit and loss', question: 'Did the business make money in this period?' },
  { id: 'categories', label: 'Expense categories', question: 'Where did spending go?' },
  { id: 'aging', label: 'Receivables aging', question: 'Which customer invoices are late, and by how much?' },
  { id: 'vendors', label: 'Vendor spend', question: 'Who was paid, and how much?' },
  { id: 'invoices', label: 'Invoice summary', question: 'What is issued, paid, and still open?' },
];

export default function Reports() {
  const { activeBusiness, activeBusinessId } = useSession();
  const currency = activeBusiness?.currency ?? 'USD';
  const period = usePeriod('quarter');
  const [params, setParams] = useSearchParams();
  const initial = REPORT_TABS.find((tab) => tab.id === params.get('report'))?.id ?? 'pl';
  const [kind, setKind] = useState<ReportKind>(initial);
  const [exporting, setExporting] = useState<ReportKind | 'all' | null>(null);
  const { addToast } = useToast();

  const query = useQuery({
    queryKey: ['app', activeBusinessId, 'report', kind, period.from, period.to],
    queryFn: () => api<ReportData>(`/reports/${kind}?from=${period.from}&to=${period.to}`),
    enabled: Boolean(activeBusinessId),
  });

  function changeKind(next: ReportKind) {
    setKind(next);
    const updated = new URLSearchParams(params);
    updated.set('report', next);
    setParams(updated, { replace: true });
  }

  async function exportReport(target: ReportKind = kind) {
    setExporting(target);
    try {
      await downloadCsv(
        `/reports/${target}/export?from=${period.from}&to=${period.to}`,
        `monarch-${target}-${period.from}-to-${period.to}.csv`,
      );
      addToast('CSV exported', {
        description: `${REPORT_TABS.find((tab) => tab.id === target)?.label ?? 'Report'} downloaded from this business's records.`,
      });
    } catch (error) {
      addToast('Export failed', { tone: 'error', description: error instanceof Error ? error.message : undefined });
    } finally {
      setExporting(null);
    }
  }

  const data = query.data;
  const reportMeta = REPORT_TABS.find((tab) => tab.id === kind);
  const periodLabel = `${formatShortDate(period.from)} – ${formatShortDate(period.to)}`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Reports"
        description="Statements computed from recorded payments and expenses. Choose a period, read the lines, export the exact rows."
        actions={
          <>
            <PeriodPicker period={period} />
            <Button variant="primary" onClick={() => void exportReport()} loading={exporting === kind}>
              <Download size={16} /> Export CSV
            </Button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[276px_minmax(0,1fr)]">
        {/* Index ---------------------------------------------------------- */}
        <nav aria-label="Report index" className="flex flex-col gap-3">
          <SectionHead title="Available reports" description={`Cash basis · ${periodLabel}`} />
          <ul className="flex flex-col">
            {REPORT_TABS.map((tab) => {
              const active = tab.id === kind;
              return (
                <li key={tab.id} className="border-b border-line first:border-t">
                  <div
                    className={cn(
                      'group flex items-start gap-1 border-l-2 transition',
                      active ? 'border-l-brand bg-brand-soft' : 'border-l-transparent hover:bg-surface-2',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => changeKind(tab.id)}
                      aria-current={active ? 'true' : undefined}
                      className="flex min-w-0 flex-1 flex-col items-start px-2.5 py-2.5 text-left"
                    >
                      <span className={cn('text-[14px]', active ? 'font-semibold text-ink' : 'font-medium text-body')}>{tab.label}</span>
                      <span className="mt-1 text-[13px] leading-snug text-muted">{tab.question}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void exportReport(tab.id)}
                      aria-label={`Export ${tab.label} as CSV`}
                      title={`Export ${tab.label} as CSV`}
                      className="icon-btn mr-1 mt-1.5 text-muted hover:text-ink"
                    >
                      {exporting === tab.id ? <span className="spinner" aria-hidden="true" /> : <Download size={15} />}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="text-[13px] leading-relaxed text-muted">
            Each export contains the same rows shown here. Reports are management views, not tax or accounting statements.
          </p>
        </nav>

        {/* Statement ------------------------------------------------------ */}
        <Panel className="min-w-0 overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
            <div className="min-w-0">
              <div className="text-[12.5px] font-semibold text-brand">{activeBusiness?.name ?? 'This business'}</div>
              <h2 className="mt-1 text-[20px] font-semibold tracking-[-0.015em] text-ink">{reportMeta?.label ?? 'Report'}</h2>
              <p className="mt-1.5 text-[13px] text-muted">
                {kind === 'aging' && data?.kind === 'aging' ? `As of ${formatShortDate(data.asOf)}` : periodLabel}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1 text-[12.5px] font-medium text-muted">
              <span>Cash basis</span>
              <span>Amounts in {currency}</span>
            </div>
          </div>

          {query.isLoading ? (
            <div className="flex flex-col gap-3 p-5">
              <Skeleton className="h-3 w-40" />
              <Skeleton className="h-[240px] w-full" />
            </div>
          ) : query.error || !data ? (
            <div className="p-5">
              <ErrorState message={query.error instanceof Error ? query.error.message : undefined} onRetry={() => void query.refetch()} />
            </div>
          ) : (
            <>
              {data.kind === 'pl' ? (
                <SummaryStrip
                  items={[
                    { label: 'Revenue collected', value: formatMoney(data.totals.revenueCents, currency, { showCents: false }) },
                    { label: 'Expenses', value: formatMoney(data.totals.expensesCents, currency, { showCents: false }) },
                    {
                      label: 'Net income',
                      value: formatMoney(data.totals.netCents, currency, { showCents: false }),
                      tone: data.totals.netCents >= 0 ? 'good' : 'bad',
                    },
                    { label: 'Months in range', value: String(data.rows.length) },
                  ]}
                />
              ) : data.kind === 'categories' ? (
                <SummaryStrip
                  items={[
                    { label: 'Total expenses', value: formatMoney(data.totalCents, currency, { showCents: false }) },
                    { label: 'Categories used', value: String(data.rows.length) },
                    { label: 'Largest category', value: data.rows[0] ? expenseCategoryLabel(data.rows[0].category) : '—' },
                    { label: 'Share of largest', value: data.rows[0] ? `${data.rows[0].percent}%` : '—' },
                  ]}
                />
              ) : data.kind === 'aging' ? (
                <SummaryStrip
                  items={[
                    { label: 'Outstanding', value: formatMoney(data.totalCents, currency, { showCents: false }) },
                    { label: 'Invoices open', value: String(data.rows.length) },
                    {
                      label: 'Past due',
                      value: formatMoney(
                        data.summary.filter((row) => row.key !== 'current').reduce((sum, row) => sum + row.amountCents, 0),
                        currency,
                        { showCents: false },
                      ),
                      tone: 'bad',
                    },
                    { label: 'As of', value: formatShortDate(data.asOf) },
                  ]}
                />
              ) : data.kind === 'vendors' ? (
                <SummaryStrip
                  items={[
                    { label: 'Vendors in range', value: String(data.rows.length) },
                    {
                      label: 'Expense spend',
                      value: formatMoney(data.rows.reduce((sum, row) => sum + row.spentCents, 0), currency, { showCents: false }),
                    },
                    {
                      label: 'Payable invoiced',
                      value: formatMoney(data.rows.reduce((sum, row) => sum + row.invoicedCents, 0), currency, { showCents: false }),
                    },
                    { label: 'Top vendor', value: data.rows[0]?.name ?? '—' },
                  ]}
                />
              ) : (
                <SummaryStrip
                  items={[
                    { label: 'Invoices issued', value: String(data.totals.count) },
                    { label: 'Invoice value', value: formatMoney(data.totals.totalCents, currency, { showCents: false }) },
                    { label: 'Collected', value: formatMoney(data.totals.receivedCents, currency, { showCents: false }), tone: 'good' },
                    {
                      label: 'Open balance',
                      value: formatMoney(data.rows.reduce((sum, row) => sum + row.balanceCents, 0), currency, { showCents: false }),
                    },
                  ]}
                />
              )}

              {data.kind === 'pl' ? (
                <div>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th scope="col">Month</th>
                          <th scope="col" className="num">
                            Revenue
                          </th>
                          <th scope="col" className="num">
                            Expenses
                          </th>
                          <th scope="col" className="num">
                            Net
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.rows.length === 0 ? (
                          <tr>
                            <td colSpan={4}>
                              <EmptyState
                                compact
                                icon={FileBarChart}
                                title="No activity in this range"
                                description="Record a payment or an expense to populate the statement."
                              />
                            </td>
                          </tr>
                        ) : (
                          data.rows.map((row) => (
                            <tr key={row.month}>
                              <td className="text-[13.5px] font-semibold text-ink">{row.label}</td>
                              <td className="num">
                                <span>{formatMoney(row.revenueCents, currency)}</span>
                              </td>
                              <td className="num">{formatMoney(row.expensesCents, currency)}</td>
                              <td className="num">
                                <span className={row.netCents < 0 ? 'text-bad' : 'text-ink'}>{formatMoney(row.netCents, currency)}</span>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      {data.rows.length > 0 ? (
                        <tfoot className="[&>tr>*]:px-4 [&>tr>*]:py-2.5">
                          <tr>
                            <td className="border-t-2 border-line-strong bg-surface-2 text-[13.5px] font-semibold text-ink">Total</td>
                            <td className="num border-t-2 border-line-strong bg-surface-2">
                              <span>{formatMoney(data.totals.revenueCents, currency)}</span>
                            </td>
                            <td className="num border-t-2 border-line-strong bg-surface-2">
                              {formatMoney(data.totals.expensesCents, currency)}
                            </td>
                            <td className="num border-t-2 border-line-strong bg-surface-2">
                              <span className={data.totals.netCents < 0 ? 'text-bad' : 'text-ink'}>
                                {formatMoney(data.totals.netCents, currency)}
                              </span>
                            </td>
                          </tr>
                        </tfoot>
                      ) : null}
                    </table>
                  </div>
                  {data.rows.length > 0 ? (
                    <figure className="m-0 border-t border-line px-2 pb-3 pt-4">
                      <figcaption className="px-3 pb-3 text-[12.5px] font-medium text-muted">Monthly movement for {periodLabel}</figcaption>
                      <CashFlowChart
                        data={data.rows}
                        currency={currency}
                        height={230}
                        label={`Revenue, expenses and net cash by month, ${periodLabel}`}
                      />
                    </figure>
                  ) : null}
                </div>
              ) : data.kind === 'categories' ? (
                <div className="grid gap-6 p-5 lg:grid-cols-[240px_minmax(0,1fr)]">
                  <div>
                    {data.rows.length === 0 ? (
                      <EmptyState compact title="No categorised spend" description="Expenses with a category appear here." />
                    ) : (
                      <CategoryDonut
                        data={data.rows.map((row) => ({ name: expenseCategoryLabel(row.category), value: row.amountCents }))}
                        currency={currency}
                        height={210}
                        label="Share of spend by category"
                      />
                    )}
                  </div>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th scope="col">Category</th>
                          <th scope="col" className="num">
                            Amount
                          </th>
                          <th scope="col" className="num">
                            Share
                          </th>
                          <th scope="col" className="num">
                            Rows
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.rows.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="table-empty">
                              No expenses in this range.
                            </td>
                          </tr>
                        ) : (
                          data.rows.map((row) => (
                            <tr key={row.category}>
                              <td className="text-[13.5px] font-medium text-ink">{expenseCategoryLabel(row.category)}</td>
                              <td className="num">{formatMoney(row.amountCents, currency)}</td>
                              <td className="num text-[13px] text-body">{row.percent}%</td>
                              <td className="num text-[13px] text-body">{row.count}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      {data.rows.length > 0 ? (
                        <tfoot className="[&>tr>*]:px-4 [&>tr>*]:py-2.5">
                          <tr>
                            <td className="border-t-2 border-line-strong bg-surface-2 text-[13.5px] font-semibold text-ink">Total</td>
                            <td className="num border-t-2 border-line-strong bg-surface-2">{formatMoney(data.totalCents, currency)}</td>
                            <td className="num border-t-2 border-line-strong bg-surface-2">100%</td>
                            <td className="num border-t-2 border-line-strong bg-surface-2">
                              {data.rows.reduce((sum, row) => sum + row.count, 0)}
                            </td>
                          </tr>
                        </tfoot>
                      ) : null}
                    </table>
                  </div>
                </div>
              ) : data.kind === 'aging' ? (
                <div>
                  <div className="grid gap-px border-b border-line bg-line sm:grid-cols-2 lg:grid-cols-5">
                    {data.summary.map((bucket) => (
                      <div key={bucket.key} className="bg-surface px-5 py-3.5">
                        <div className="flex items-center gap-2 text-[12.5px] font-semibold text-muted">
                          <span
                            className={cn(
                              'size-2 rounded-full',
                              bucket.key === 'current' ? 'bg-good' : bucket.key === '1-30' ? 'bg-warn' : 'bg-bad',
                            )}
                            aria-hidden="true"
                          />
                          {bucket.label}
                        </div>
                        <div className="money mt-1.5 text-[16px] font-semibold text-ink">
                          {formatMoney(bucket.amountCents, currency, { showCents: false })}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th scope="col">Invoice</th>
                          <th scope="col">Customer</th>
                          <th scope="col">Due date</th>
                          <th scope="col" className="num">
                            Days overdue
                          </th>
                          <th scope="col" className="num">
                            Balance
                          </th>
                          <th scope="col" className="w-10">
                            <span className="sr-only">Open</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.rows.length === 0 ? (
                          <tr>
                            <td colSpan={6}>
                              <EmptyState compact icon={FileBarChart} title="No open receivables" description="Every customer invoice in this ledger is paid." />
                            </td>
                          </tr>
                        ) : (
                          data.rows.map((row) => (
                            <tr key={row.id} className="clickable">
                              <td>
                                <Link to={`/app/invoices/${row.id}`} className="mono text-[12.5px] font-semibold text-ink hover:underline">
                                  {row.number}
                                </Link>
                              </td>
                              <td className="text-[13.5px] font-medium text-ink">{row.customerName}</td>
                              <td className="whitespace-nowrap text-[13px] text-muted">{formatShortDate(row.dueDate)}</td>
                              <td className="num">
                                <span className={row.daysOverdue > 0 ? 'text-bad' : 'text-body'}>
                                  {row.daysOverdue > 0 ? row.daysOverdue : '—'}
                                </span>
                              </td>
                              <td className="num">{formatMoney(row.balanceCents, currency)}</td>
                              <td className="actions">
                                <Link to={`/app/invoices/${row.id}`} className="text-muted hover:text-ink" aria-label={`Open invoice ${row.number}`}>
                                  <ArrowRight size={15} />
                                </Link>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      {data.rows.length > 0 ? (
                        <tfoot className="[&>tr>*]:px-4 [&>tr>*]:py-2.5">
                          <tr>
                            <td colSpan={4} className="border-t-2 border-line-strong bg-surface-2 text-[13.5px] font-semibold text-ink">
                              Total outstanding
                            </td>
                            <td className="num border-t-2 border-line-strong bg-surface-2">{formatMoney(data.totalCents, currency)}</td>
                            <td className="border-t-2 border-line-strong bg-surface-2" />
                          </tr>
                        </tfoot>
                      ) : null}
                    </table>
                  </div>
                </div>
              ) : data.kind === 'vendors' ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th scope="col">Vendor</th>
                        <th scope="col" className="num">
                          Expenses
                        </th>
                        <th scope="col" className="num">
                          Expense rows
                        </th>
                        <th scope="col" className="num">
                          Payable invoiced
                        </th>
                        <th scope="col" className="num">
                          Total spend
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.rows.length === 0 ? (
                        <tr>
                          <td colSpan={5}>
                            <EmptyState compact icon={FileBarChart} title="No vendor activity" description="Vendor expenses and bills in this range appear here." />
                          </td>
                        </tr>
                      ) : (
                        data.rows.map((row) => (
                          <tr key={row.id}>
                            <td className="text-[13.5px] font-semibold text-ink">{row.name}</td>
                            <td className="num">{formatMoney(row.spentCents, currency)}</td>
                            <td className="num text-[13px] text-body">{row.expenseCount}</td>
                            <td className="num text-[13px] text-body">{formatMoney(row.invoicedCents, currency)}</td>
                            <td className="num">{formatMoney(row.spentCents + row.invoicedCents, currency)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    {data.rows.length > 0 ? (
                      <tfoot className="[&>tr>*]:px-4 [&>tr>*]:py-2.5">
                        <tr>
                          <td className="border-t-2 border-line-strong bg-surface-2 text-[13.5px] font-semibold text-ink">Total</td>
                          <td className="num border-t-2 border-line-strong bg-surface-2">
                            {formatMoney(data.rows.reduce((sum, row) => sum + row.spentCents, 0), currency)}
                          </td>
                          <td className="num border-t-2 border-line-strong bg-surface-2">
                            {data.rows.reduce((sum, row) => sum + row.expenseCount, 0)}
                          </td>
                          <td className="num border-t-2 border-line-strong bg-surface-2">
                            {formatMoney(data.rows.reduce((sum, row) => sum + row.invoicedCents, 0), currency)}
                          </td>
                          <td className="num border-t-2 border-line-strong bg-surface-2">
                            {formatMoney(data.rows.reduce((sum, row) => sum + row.spentCents + row.invoicedCents, 0), currency)}
                          </td>
                        </tr>
                      </tfoot>
                    ) : null}
                  </table>
                </div>
              ) : (
                <div>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th scope="col">Status</th>
                          <th scope="col" className="num">
                            Invoices
                          </th>
                          <th scope="col" className="num">
                            Total value
                          </th>
                          <th scope="col" className="num">
                            Balance
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.rows.map((row) => (
                          <tr key={row.status}>
                            <td className="text-[13.5px] font-medium text-ink">{row.label}</td>
                            <td className="num text-[13px] text-body">{row.count}</td>
                            <td className="num">{formatMoney(row.totalCents, currency)}</td>
                            <td className="num text-[13px] text-body">{formatMoney(row.balanceCents, currency)}</td>
                          </tr>
                        ))}
                      </tbody>
                      {data.rows.length > 0 ? (
                        <tfoot className="[&>tr>*]:px-4 [&>tr>*]:py-2.5">
                          <tr>
                            <td className="border-t-2 border-line-strong bg-surface-2 text-[13.5px] font-semibold text-ink">Total</td>
                            <td className="num border-t-2 border-line-strong bg-surface-2">{data.totals.count}</td>
                            <td className="num border-t-2 border-line-strong bg-surface-2">{formatMoney(data.totals.totalCents, currency)}</td>
                            <td className="num border-t-2 border-line-strong bg-surface-2">
                              {formatMoney(data.rows.reduce((sum, row) => sum + row.balanceCents, 0), currency)}
                            </td>
                          </tr>
                        </tfoot>
                      ) : null}
                    </table>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-8 gap-y-2 border-t border-line px-5 py-3.5 text-[13px]">
                    <span className="text-muted">
                      Collected on receivable invoices:{' '}
                      <Money cents={data.totals.receivedCents} currency={currency} className="ml-1 font-semibold text-good" />
                    </span>
                    <span className="ml-auto text-muted">Period {periodLabel}</span>
                  </div>
                </div>
              )}
            </>
          )}
        </Panel>
      </div>
    </div>
  );
}

function SummaryStrip({
  items,
}: {
  items: Array<{ label: string; value: string; tone?: 'good' | 'bad' }>;
}) {
  return (
    <div className="grid gap-px border-b border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="min-w-0 bg-surface px-5 py-4">
          <div className="text-[12.5px] font-semibold text-muted">{item.label}</div>
          <div
            className={cn(
              'mt-1.5 text-[18px] font-semibold leading-snug tabular-nums',
              item.tone === 'good' ? 'text-good' : item.tone === 'bad' ? 'text-bad' : 'text-ink',
            )}
          >
            {item.value}
          </div>
        </div>
      ))}
    </div>
  );
}
