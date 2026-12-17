import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, ArrowDownRight, ArrowUpRight, Banknote, Clock, FileText, Package, PlayCircle, Receipt, ScanSearch } from 'lucide-react';
import { Link } from 'react-router-dom';
import { usePeriod } from '@/lib/period';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { useChartPalette } from '@/lib/theme';
import { cn, formatMoney, formatRelativeDay, formatShortDate, percentChange } from '@/lib/format';
import { PeriodPicker } from '@/components/PeriodPicker';
import { CashFlowChart, Legend } from '@/components/charts';
import {
  Button,
  ClassificationBadge,
  Delta,
  EmptyState,
  ErrorState,
  LoadingPanel,
  PageHeader,
  Panel,
  PanelHeader,
  Skeleton,
  useToast,
} from '@/components/ui';

interface OverviewData {
  period: { from: string; to: string; previousFrom: string; previousTo: string };
  today: string;
  metrics: {
    revenueCents: number;
    revenuePreviousCents: number;
    expensesCents: number;
    expensesPreviousCents: number;
    netCents: number;
    netPreviousCents: number;
    outstandingCents: number;
    overdueCents: number;
    overdueCount: number;
    overdueInvoices: Array<{
      id: string;
      number: string;
      counterparty: string;
      dueDate: string;
      balanceCents: number;
      daysOverdue: number;
    }>;
    openFindings: number;
    highFindings: number;
    billsDueCents: number;
    lowStockCount: number;
    invoiceCount: number;
    unpaidInvoiceCount: number;
  };
  trend: Array<{ month: string; label: string; revenueCents: number; expensesCents: number; netCents: number }>;
  recentTransactions: Array<{
    id: string;
    type: string;
    description: string;
    party: string;
    date: string;
    amountCents: number;
    direction: 'in' | 'out';
    link: string;
  }>;
  upcoming: Array<{
    id: string;
    number: string;
    counterparty: string;
    dueDate: string;
    balanceCents: number;
    daysUntil: number;
    isOverdue: boolean;
  }>;
  topFindings: Array<{
    id: string;
    ruleId: string;
    title: string;
    severity: 'high' | 'medium' | 'low' | 'info';
    classification: string;
    status: string;
    differenceCents: number;
    invoiceId: string;
    invoiceNumber: string | null;
    counterparty: string | null;
  }>;
}

export default function Overview() {
  const { activeBusiness, activeBusinessId, user } = useSession();
  const period = usePeriod();
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const palette = useChartPalette();
  const currency = activeBusiness?.currency ?? 'USD';

  const query = useQuery({
    queryKey: ['app', activeBusinessId, 'overview', period.from, period.to],
    queryFn: () => api<OverviewData>(`/overview?from=${encodeURIComponent(period.from)}&to=${encodeURIComponent(period.to)}`),
    enabled: Boolean(activeBusinessId),
  });

  const audit = useMutation({
    mutationFn: () =>
      api<{ totalFindings: number; findingsCreated: number; bySeverity: Record<string, number> }>('/audit/run', {
        method: 'POST',
        body: {},
      }),
    onSuccess: (summary) => {
      addToast('Reconciliation complete', {
        description: `${summary.findingsCreated} new findings. ${summary.bySeverity.high ?? 0} high-severity items need attention.`,
      });
      void queryClient.invalidateQueries({ queryKey: ['app'] });
    },
    onError: (error: Error) => addToast('The audit did not run', { tone: 'error', description: error.message }),
  });

  if (query.isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Overview" description="Reading the latest records." />
        <div className="panel grid gap-0 lg:grid-cols-[1.1fr_1.6fr]">
          <div className="px-5 py-5">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="mt-4 h-10 w-48" />
            <Skeleton className="mt-3 h-3 w-32" />
          </div>
          <div className="grid grid-cols-2 gap-px border-t border-line bg-line lg:border-l lg:border-t-0">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="bg-surface px-5 py-4">
                <Skeleton className="h-2.5 w-20" />
                <Skeleton className="mt-3 h-5 w-24" />
              </div>
            ))}
          </div>
        </div>
        <LoadingPanel rows={5} />
      </div>
    );
  }

  if (query.error || !query.data) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Overview" />
        <ErrorState message={query.error instanceof Error ? query.error.message : undefined} onRetry={() => void query.refetch()} />
      </div>
    );
  }

  const { metrics, trend, recentTransactions, upcoming, topFindings } = query.data;
  const firstName = user?.name.split(' ')[0] ?? 'there';
  const isNew = metrics.invoiceCount === 0 && metrics.expensesCents === 0;
  const revenueChange = percentChange(metrics.revenueCents, metrics.revenuePreviousCents);
  const expenseChange = percentChange(metrics.expensesCents, metrics.expensesPreviousCents);
  const netChange = percentChange(metrics.netCents, metrics.netPreviousCents);
  // Counts come from the server aggregates, not the four findings shown in the
  // list, so the headline cannot disagree with the footer.
  const attentionCount = metrics.openFindings + metrics.overdueCount + metrics.lowStockCount;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`Where the money stands, ${firstName}.`}
        description={`Recorded activity from ${formatShortDate(period.from)} to ${formatShortDate(period.to)}. Every figure is computed from this business's records, not estimated.`}
        actions={
          <>
            <PeriodPicker period={period} />
            <Button variant="primary" onClick={() => audit.mutate()} loading={audit.isPending}>
              <PlayCircle size={16} aria-hidden="true" /> Run reconciliation
            </Button>
          </>
        }
      />

      {isNew ? (
        <Panel className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div>
            <div className="text-[13.5px] font-semibold text-ink">This workspace has no records yet.</div>
            <p className="mt-1 max-w-[64ch] text-[12.5px] leading-relaxed text-muted">
              Add a customer invoice, record an expense, or upload a vendor bill. The metrics stay at zero until real records exist — MONARCH never
              fills a dashboard with placeholder numbers.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Link to="/app/expenses" className="btn btn-secondary btn-sm">
              Add expense
            </Link>
            <Link to="/app/invoices" className="btn btn-primary btn-sm">
              Create invoice
            </Link>
          </div>
        </Panel>
      ) : null}

      {/* Statement: the one number, then the four facts behind it. */}
      <section className="panel overflow-hidden" aria-labelledby="position-heading">
        <div className="grid lg:grid-cols-[1.05fr_1.6fr]">
          <div className="px-5 py-5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="position-heading" className="text-[13px] font-semibold text-muted">
                Net cash movement
              </h2>
              <span className="text-[12.5px] font-medium text-muted">Collected less spent</span>
            </div>
            <p className={cn('figure mt-3', metrics.netCents < 0 && 'text-bad')}>
              {formatMoney(metrics.netCents, currency, { showCents: false })}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
              <Delta value={netChange} label="vs prior period" />
              <span className="text-[13px] font-medium text-muted">
                {formatShortDate(period.from)} – {formatShortDate(period.to)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 border-t border-line bg-line lg:border-l lg:border-t-0">
            {[
              {
                label: 'Collected',
                value: metrics.revenueCents,
                change: revenueChange,
                invert: false,
                note: 'payments received',
              },
              {
                label: 'Spent',
                value: metrics.expensesCents,
                change: expenseChange,
                invert: true,
                note: 'expenses recorded',
              },
              {
                label: 'Outstanding',
                value: metrics.outstandingCents,
                note: `${metrics.unpaidInvoiceCount} unpaid ${metrics.unpaidInvoiceCount === 1 ? 'invoice' : 'invoices'}`,
              },
              {
                label: 'Overdue',
                value: metrics.overdueCents,
                note: `${metrics.overdueCount} past due`,
                bad: metrics.overdueCents > 0,
              },
            ].map((item) => (
              <div key={item.label} className="bg-surface px-5 py-4">
                <div className="text-[12.5px] font-semibold text-muted">{item.label}</div>
                <div className={cn('money mt-1.5 text-[18px] font-semibold', item.bad ? 'text-bad' : 'text-ink')}>
                  {formatMoney(item.value, currency, { showCents: false })}
                </div>
                <div className="mt-1 text-[13px] text-muted">
                  {item.change !== undefined ? (
                    <Delta value={item.change} label="vs prior" invert={item.invert} />
                  ) : (
                    item.note
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <Panel className="flex flex-col overflow-hidden">
          <PanelHeader
            title="Cash movement"
            description="Payments collected against recorded spend, by month."
            action={
              <Legend
                items={[
                  { label: 'Collected', color: palette.brand },
                  { label: 'Spent', color: palette.muted },
                  { label: 'Net', color: palette.ink },
                ]}
              />
            }
          />
          <div className="flex flex-1 flex-col px-3 pb-1 pt-4">
            {trend.length > 0 ? (
              <CashFlowChart
                data={trend}
                currency={currency}
                height={244}
                fill
                label={`Monthly collected revenue and expenses from ${formatShortDate(period.from)} to ${formatShortDate(period.to)}`}
              />
            ) : (
              <EmptyState compact icon={Banknote} title="No monthly activity yet" description="The chart appears after the first payment or expense is recorded." />
            )}
          </div>
          <div className="stat-strip">
            {[
              ['Collected', metrics.revenueCents],
              ['Spent', metrics.expensesCents],
              ['Net cash', metrics.netCents],
            ].map(([label, value]) => (
              <div key={String(label)}>
                <div className="text-[12.5px] font-medium text-muted">{label}</div>
                <div className={cn('money mt-1 text-[14px] font-semibold', Number(value) < 0 ? 'text-bad' : 'text-ink')}>
                  {formatMoney(Number(value), currency, { showCents: false })}
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel className="flex flex-col overflow-hidden">
          <PanelHeader
            title="Needs a decision"
            description={
              attentionCount === 0
                ? 'Nothing is waiting.'
                : `${attentionCount} ${attentionCount === 1 ? 'item needs' : 'items need'} review.`
            }
            action={
              <Link to="/app/audit" className="flex items-center gap-1.5 text-[13px] font-semibold text-brand hover:underline">
                Reconciliation <ArrowRight size={14} aria-hidden="true" />
              </Link>
            }
          />
          {topFindings.length === 0 && metrics.overdueCount === 0 && metrics.lowStockCount === 0 ? (
            <EmptyState
              compact
              icon={ScanSearch}
              title="Nothing needs a decision"
              description="No open findings, overdue customer invoices, or low-stock items in this period."
            />
          ) : (
            <div className="flex-1">
              {topFindings.map((finding) => (
                <Link
                  key={finding.id}
                  to={`/app/audit?finding=${finding.id}`}
                  className="flex items-start gap-3 border-b border-line px-4 py-3 transition hover:bg-surface-2"
                >
                  <span
                    className={cn(
                      'mt-1.5 size-1.5 shrink-0 rounded-full',
                      finding.severity === 'high' ? 'bg-bad' : finding.severity === 'medium' ? 'bg-warn' : 'bg-info',
                    )}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13.5px] font-semibold leading-snug text-ink">{finding.title}</span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-muted">
                      {finding.invoiceNumber ? <span className="mono">Invoice {finding.invoiceNumber}</span> : null}
                      {finding.counterparty ? <span>{finding.counterparty}</span> : null}
                      <ClassificationBadge classification={finding.classification} />
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    {finding.differenceCents ? (
                      <span className="money block text-[13.5px] font-semibold text-bad">
                        {formatMoney(Math.abs(finding.differenceCents), currency, { showCents: false })}
                      </span>
                    ) : null}
                    <span className="mt-1 block text-[12px] capitalize text-muted">{finding.status}</span>
                  </span>
                </Link>
              ))}

              {metrics.overdueCount > 0 ? (
                <Link to="/app/revenue" className="flex items-start gap-3 border-b border-line px-4 py-3 transition hover:bg-surface-2">
                  <Clock size={13} className="mt-0.5 shrink-0 text-bad" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13.5px] font-medium text-ink">
                      {metrics.overdueCount} customer {metrics.overdueCount === 1 ? 'invoice is' : 'invoices are'} past due
                    </span>
                    <span className="mt-1 block text-[12.5px] text-muted">Follow up on receivables in Revenue.</span>
                  </span>
                  <span className="money shrink-0 text-[13.5px] font-semibold text-bad">
                    {formatMoney(metrics.overdueCents, currency, { showCents: false })}
                  </span>
                </Link>
              ) : null}

              {metrics.lowStockCount > 0 ? (
                <Link to="/app/inventory" className="flex items-start gap-3 px-4 py-3 transition hover:bg-surface-2">
                  <Package size={13} className="mt-0.5 shrink-0 text-warn" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13.5px] font-medium text-ink">
                      {metrics.lowStockCount} {metrics.lowStockCount === 1 ? 'item is' : 'items are'} at or below reorder level
                    </span>
                    <span className="mt-1 block text-[12.5px] text-muted">Check stock in Inventory.</span>
                  </span>
                </Link>
              ) : null}
            </div>
          )}
          <div className="mt-auto border-t border-line bg-surface-2 px-4 py-3 text-[12.5px] text-muted">
            {metrics.openFindings} open {metrics.openFindings === 1 ? 'finding' : 'findings'} · {metrics.highFindings} high severity
          </div>
        </Panel>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[1.55fr_1fr]">
        <Panel className="overflow-hidden">
          <PanelHeader
            title="Recent activity"
            description="Payments received and expenses recorded, most recent first."
            action={
              <Link to="/app/expenses" className="flex items-center gap-1.5 text-[13px] font-semibold text-brand hover:underline">
                All activity <ArrowRight size={14} aria-hidden="true" />
              </Link>
            }
          />
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col" className="w-[92px]">
                    Date
                  </th>
                  <th scope="col">Record</th>
                  <th scope="col" className="hidden sm:table-cell">
                    Party
                  </th>
                  <th scope="col" className="num">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody>
                {recentTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={4}>
                      <EmptyState compact icon={Receipt} title="No activity in this period" description="Payments and expenses appear here as they are recorded." />
                    </td>
                  </tr>
                ) : (
                  recentTransactions.map((item) => (
                    <tr key={item.id}>
                      <td className="whitespace-nowrap text-[13px] text-muted">{formatShortDate(item.date)}</td>
                      <td>
                        <Link to={item.link} className="flex items-center gap-2 text-[13.5px] font-medium text-ink hover:text-brand">
                          {item.direction === 'in' ? (
                            <ArrowDownRight size={15} className="text-good" aria-hidden="true" />
                          ) : (
                            <ArrowUpRight size={15} className="text-muted" aria-hidden="true" />
                          )}
                          <span className="truncate">{item.description}</span>
                        </Link>
                      </td>
                      <td className="hidden truncate text-[13px] text-muted sm:table-cell">{item.party}</td>
                      <td className={cn('num whitespace-nowrap', item.direction === 'in' ? 'text-good' : 'text-ink')}>
                        {item.direction === 'in' ? '+' : '−'}
                        {formatMoney(item.amountCents, currency)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Panel>

        <div className="flex flex-col gap-6">
          <Panel className="overflow-hidden">
            <PanelHeader
              title="Due to vendors"
              description="Vendor bills due in the next 30 days."
              action={<span className="money text-[13.5px] font-semibold text-ink">{formatMoney(metrics.billsDueCents, currency, { showCents: false })}</span>}
            />
            <div className="px-4 py-2">
              {upcoming.length === 0 ? (
                <p className="py-3 text-[13px] text-muted">No vendor bills are due in the next 30 days.</p>
              ) : (
                upcoming.slice(0, 5).map((bill) => (
                  <Link
                    key={bill.id}
                    to={`/app/invoices/${bill.id}`}
                    className="flex items-center gap-3 border-b border-line py-3 text-[13px] last:border-b-0 hover:text-brand"
                  >
                    <span
                      className={cn('size-1.5 shrink-0 rounded-full', bill.isOverdue ? 'bg-bad' : 'bg-warn')}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-ink">{bill.counterparty}</span>
                    <span className={cn('shrink-0 text-[12.5px]', bill.isOverdue ? 'font-semibold text-bad' : 'text-muted')}>
                      {bill.isOverdue ? `Overdue` : formatRelativeDay(bill.dueDate)}
                    </span>
                    <span className="money w-[84px] shrink-0 text-right text-[13.5px] font-semibold text-ink">
                      {formatMoney(bill.balanceCents, currency, { showCents: false })}
                    </span>
                  </Link>
                ))
              )}
            </div>
          </Panel>

          <Panel className="overflow-hidden">
            <PanelHeader title="What the figures rest on" description="The record behind this period." />
            <dl className="divide-y divide-line">
              {[
                ['Invoices on record', String(metrics.invoiceCount), 'customer and vendor'],
                ['Open findings', String(metrics.openFindings), `${metrics.highFindings} high severity`],
                ['Low-stock items', String(metrics.lowStockCount), 'at reorder level'],
              ].map(([label, value, note]) => (
                <div key={label} className="flex items-baseline justify-between gap-3 px-4 py-2.5">
                  <dt className="text-[13px] text-muted">
                    {label} <span className="text-[12.5px] text-muted">({note})</span>
                  </dt>
                  <dd className="money text-[13.5px] font-semibold text-ink">{value}</dd>
                </div>
              ))}
            </dl>
            <Link
              to="/app/audit"
              className="flex items-center justify-between border-t border-line px-4 py-3 text-[13px] font-semibold text-brand hover:bg-surface-2"
            >
              Open the reconciliation desk <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </Panel>
        </div>
      </div>

      <div className="flex items-center gap-2 text-[12.5px] text-muted">
        <FileText size={14} aria-hidden="true" />
        Amounts are in {currency}. Past-due figures use the invoice due date; empty values mean no record exists.
      </div>
    </div>
  );
}
