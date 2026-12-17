import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDownRight,
  ArrowUpRight,
  Lightbulb,
  Pencil,
  Plus,
  Receipt,
  RefreshCcw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { api } from '@/lib/api';
import { usePeriod } from '@/lib/period';
import { useSession } from '@/lib/session';
import { cn, formatMoney, formatShortDate, percentChange } from '@/lib/format';
import { EXPENSE_CATEGORIES, EXPENSE_CATEGORY_LABELS, expenseCategoryLabel } from '@/lib/categories';
import type { Expense, Insight } from '@/lib/types';
import { PeriodPicker } from '@/components/PeriodPicker';
import { MiniBars } from '@/components/charts';
import { CsvImport } from '@/components/expense/CsvImport';
import { ExpenseForm } from '@/components/expense/ExpenseForm';
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Money,
  PageHeader,
  Panel,
  PanelHeader,
  SectionHead,
  Select,
  Skeleton,
  Status,
  useToast,
} from '@/components/ui';

interface ExpensesData {
  period: { from: string; to: string; previousFrom: string; previousTo: string };
  metrics: {
    totalCents: number;
    previousCents: number;
    averageCents: number;
    recurringCount: number;
    unusualCount: number;
  };
  categories: Array<{ category: string; amountCents: number }>;
  trend: Array<{ month: string; label: string; amountCents: number }>;
  expenses: Expense[];
  recurring: Array<{
    key: string;
    label: string;
    averageCents: number;
    months: string[];
    lastDate: string;
    isMarked: boolean;
  }>;
  insights: Insight[];
}

const INSIGHT_TONE: Record<string, 'info' | 'warn' | 'bad' | 'neutral'> = {
  recurring: 'info',
  unusual: 'warn',
  possible_duplicate: 'bad',
  summary: 'neutral',
};

export default function Expenses() {
  const { activeBusiness, activeBusinessId, role } = useSession();
  const currency = activeBusiness?.currency ?? 'USD';
  const period = usePeriod();
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [category, setCategory] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);

  const query = useQuery({
    queryKey: ['app', activeBusinessId, 'expenses', period.from, period.to, deferredSearch, category],
    queryFn: () => {
      const params = new URLSearchParams({ from: period.from, to: period.to });
      if (deferredSearch.trim()) params.set('search', deferredSearch.trim());
      if (category !== 'all') params.set('category', category);
      return api<ExpensesData>(`/expenses?${params.toString()}`);
    },
    enabled: Boolean(activeBusinessId),
  });

  const remove = useMutation({
    mutationFn: (expense: Expense) => api(`/expenses/${expense.id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setDeleteTarget(null);
      addToast('Expense removed');
      void queryClient.invalidateQueries({ queryKey: ['app'] });
    },
    onError: (error: Error) => addToast('Could not remove the expense', { tone: 'error', description: error.message }),
  });

  const data = query.data;
  const metrics = data?.metrics;
  const change = metrics ? percentChange(metrics.totalCents, metrics.previousCents) : null;
  const categoryTotal = data?.categories.reduce((sum, row) => sum + row.amountCents, 0) ?? 0;
  const periodLabel = `${formatShortDate(period.from)} – ${formatShortDate(period.to)}`;
  const changeLabel =
    change === null
      ? 'No prior period to compare'
      : Math.abs(change) < 0.5
        ? 'Level with the prior period'
        : `${Math.abs(change).toFixed(1)}% ${change > 0 ? 'more' : 'less'} than the prior period`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Expenses"
        description="Every recorded cost for the selected period, classified and checked against its own history."
        actions={
          <>
            <Button variant="secondary" onClick={() => setImportOpen(true)}>
              <Upload size={16} /> Import CSV
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus size={16} /> Add expense
            </Button>
          </>
        }
      />

      {/* Statement ------------------------------------------------------- */}
      <Panel className="overflow-hidden">
        <div className="grid lg:grid-cols-[1.1fr_1fr]">
          <div className="px-5 py-5">
            <div className="text-[13px] font-semibold text-muted">Spend, {periodLabel}</div>
            <div className="figure mt-2">{formatMoney(metrics?.totalCents ?? 0, currency, { showCents: false })}</div>
            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
              {change !== null && Math.abs(change) >= 0.5 ? (
                change > 0 ? (
                  <ArrowUpRight size={15} className={cn('shrink-0', 'text-muted')} aria-hidden="true" />
                ) : (
                  <ArrowDownRight size={15} className="shrink-0 text-muted" aria-hidden="true" />
                )
              ) : null}
              <span className="font-medium text-body">{changeLabel}</span>
              <span className="text-muted" aria-hidden="true">·</span>
              <span className="text-muted">Cash basis, from recorded expenses only</span>
            </div>
          </div>

          <div className="grid sm:grid-cols-3">
            <div className="border-t border-line px-5 py-4 sm:pl-5 lg:border-l lg:border-t-0">
              <div className="text-[12.5px] font-semibold text-muted">Average expense</div>
              <Money cents={metrics?.averageCents ?? 0} currency={currency} className="mt-1.5 block text-[18px] font-semibold text-ink" />
              <div className="mt-1 text-[12.5px] text-muted">{data?.expenses.length ?? 0} rows in view</div>
            </div>
            <div className="border-t border-line px-5 py-4 sm:border-l lg:border-t-0">
              <div className="text-[12.5px] font-semibold text-muted">Recurring patterns</div>
              <div className="money mt-1.5 text-[18px] font-semibold text-ink">{metrics?.recurringCount ?? 0}</div>
              <div className="mt-1 text-[12.5px] text-muted">Similar charges, last seven months</div>
            </div>
            <div className="border-t border-line px-5 py-4 sm:border-l lg:border-t-0">
              <div className="text-[12.5px] font-semibold text-muted">Unusual charges</div>
              <div className={cn('money mt-1.5 text-[18px] font-semibold', (metrics?.unusualCount ?? 0) > 0 ? 'text-warn' : 'text-ink')}>
                {metrics?.unusualCount ?? 0}
              </div>
              <div className="mt-1 text-[12.5px] text-muted">Above 2.5× the category median</div>
            </div>
          </div>
        </div>
      </Panel>

      {/* Trend and categories -------------------------------------------- */}
      <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <Panel className="flex flex-col overflow-hidden">
          <PanelHeader
            title="Spend by month"
            description="Recorded expenses in the selected range, by month."
            action={<PeriodPicker period={period} />}
          />
          <div className="flex flex-1 flex-col px-2 pb-3 pt-4">
            {query.isLoading ? (
              <Skeleton className="min-h-[190px] w-full flex-1" />
            ) : (data?.trend.length ?? 0) > 0 ? (
              <MiniBars
                data={(data?.trend ?? []).map((row) => ({ label: row.label, amountCents: row.amountCents }))}
                currency={currency}
                height={190}
                fill
                label={`Recorded expenses by month, ${periodLabel}`}
              />
            ) : (
              <EmptyState
                compact
                icon={Receipt}
                title="No spend in this period"
                description="Record an expense or import a CSV to start the trend."
              />
            )}
          </div>
        </Panel>

        <Panel className="overflow-hidden">
          <PanelHeader title="Where the money went" description={`Share of spend, ${periodLabel}.`} />
          {query.isLoading ? (
            <div className="flex flex-col gap-2 p-4">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-8 w-full" />
              ))}
            </div>
          ) : (data?.categories.length ?? 0) === 0 ? (
            <EmptyState compact title="No categories yet" description="A category is assigned on each expense." />
          ) : (
            <>
              <ol>
                {data?.categories.slice(0, 7).map((row) => {
                  const share = categoryTotal > 0 ? (row.amountCents / categoryTotal) * 100 : 0;
                  return (
                    <li key={row.category} className="group px-4 py-2.5">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="truncate text-[13.5px] font-medium text-body">{expenseCategoryLabel(row.category)}</span>
                        <span className="flex shrink-0 items-baseline gap-2.5">
                          <span className="money text-[13.5px] font-semibold text-ink">
                            {formatMoney(row.amountCents, currency, { showCents: false })}
                          </span>
                          <span className="w-9 text-right text-[12px] font-medium tabular-nums text-muted">
                            {share >= 1 ? `${share.toFixed(0)}%` : share > 0 ? '<1%' : '0%'}
                          </span>
                        </span>
                      </div>
                      <div className="mt-2 h-1 w-full bg-surface-3" aria-hidden="true">
                        <div className="h-full bg-brand" style={{ width: `${Math.min(100, share)}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ol>
              <div className="flex items-center justify-between border-t border-line px-4 py-3 text-[12.5px]">
                <span className="text-muted">Classified spend</span>
                <span className="money font-semibold text-ink">{formatMoney(categoryTotal, currency, { showCents: false })}</span>
              </div>
            </>
          )}
        </Panel>
      </div>

      {/* Ledger and intelligence ------------------------------------------ */}
      <div className="grid items-start gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Panel className="overflow-hidden">
          <div className="flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <h2 className="section-title">Expense ledger</h2>
              <p className="mt-1 text-[13px] text-muted">
                {data?.expenses.length ?? 0} {data?.expenses.length === 1 ? 'record' : 'records'} for {periodLabel}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="search min-w-[236px] flex-1 sm:flex-none">
                <Search size={15} />
                <input
                  aria-label="Search expenses"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search expense or vendor"
                  className="input h-10 text-[13px]"
                />
              </div>
              <Select
                aria-label="Filter by category"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className="h-10 w-auto text-[13px]"
              >
                <option value="all">All categories</option>
                {EXPENSE_CATEGORIES.map((value) => (
                  <option key={value} value={value}>
                    {EXPENSE_CATEGORY_LABELS[value]}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Expense</th>
                  <th scope="col">Category</th>
                  <th scope="col">Vendor</th>
                  <th scope="col" className="num">
                    Amount
                  </th>
                  <th scope="col" className="w-16">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {query.isLoading ? (
                  Array.from({ length: 6 }).map((_, index) => (
                    <tr key={index}>
                      <td colSpan={6}>
                        <Skeleton className="h-6 w-full" />
                      </td>
                    </tr>
                  ))
                ) : (data?.expenses.length ?? 0) === 0 ? (
                  <tr>
                    <td colSpan={6}>
                      <EmptyState
                        icon={Receipt}
                        title={data?.metrics.totalCents ? 'No expenses match these filters' : 'No expenses in this period'}
                        description={
                          data?.metrics.totalCents
                            ? 'Clear the search or choose a different category.'
                            : 'Add a cost or import a CSV. Every row becomes a record you can edit and audit.'
                        }
                        action={
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setEditing(null);
                              setFormOpen(true);
                            }}
                          >
                            <Plus size={14} /> Add expense
                          </Button>
                        }
                      />
                    </td>
                  </tr>
                ) : (
                  data?.expenses.map((expense) => (
                    <tr key={expense.id}>
                      <td className="whitespace-nowrap text-[13px] text-muted">{formatShortDate(expense.spentOn)}</td>
                      <td className="min-w-[200px]">
                        <span className="block text-[13.5px] font-medium text-ink">{expense.description}</span>
                        {expense.isRecurring ? (
                          <Status tone="info">
                            <RefreshCcw size={12} aria-hidden="true" /> Recurring
                          </Status>
                        ) : null}
                      </td>
                      <td>
                        <Badge tone="neutral">{expenseCategoryLabel(expense.category)}</Badge>
                      </td>
                      <td className="text-[13px] text-muted">{expense.vendorName ?? '—'}</td>
                      <td className="num">
                        <Money cents={expense.amountCents} currency={currency} className="text-[14px]" />
                      </td>
                      <td className="actions">
                        <span className="row-actions">
                          <button
                            className="icon-btn"
                            aria-label={`Edit ${expense.description}`}
                            onClick={() => {
                              setEditing(expense);
                              setFormOpen(true);
                            }}
                          >
                            <Pencil size={15} />
                          </button>
                          {role !== 'member' ? (
                            <button
                              className="icon-btn hover:text-bad"
                              aria-label={`Delete ${expense.description}`}
                              onClick={() => setDeleteTarget(expense)}
                            >
                              <Trash2 size={15} />
                            </button>
                          ) : null}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {query.error ? (
            <div className="border-t border-line p-4">
              <ErrorState message={query.error instanceof Error ? query.error.message : undefined} onRetry={() => void query.refetch()} />
            </div>
          ) : null}
        </Panel>

        <div className="flex flex-col gap-4">
          <section className="flex flex-col gap-3">
            <SectionHead
              title="Patterns to review"
              description="Suggestions from this business's records, not conclusions."
              action={<Lightbulb size={17} className="text-brass" aria-hidden="true" />}
            />
            {(data?.insights.length ?? 0) === 0 ? (
              <p className="text-[13px] leading-relaxed text-muted">
                Recurring and unusual spend suggestions appear as records build up.
              </p>
            ) : (
              <ul className="flex flex-col">
                {data?.insights.slice(0, 5).map((insight) => (
                  <li key={insight.id} className="border-b border-line py-3 first:pt-0 last:border-b-0">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-[13.5px] font-semibold leading-snug text-ink">{insight.title}</p>
                      {insight.amountCents ? (
                        <span className="money shrink-0 text-[13px] font-medium text-body">
                          {formatMoney(insight.amountCents, currency)}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{insight.body}</p>
                    <Status tone={INSIGHT_TONE[insight.kind] ?? 'neutral'}>
                      {insight.kind === 'possible_duplicate'
                        ? 'Possible duplicate'
                        : insight.kind === 'recurring'
                          ? 'Recurring charge'
                          : insight.kind === 'unusual'
                            ? 'Unusual amount'
                            : 'Summary'}
                    </Status>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="flex flex-col gap-3">
            <SectionHead title="Recurring costs" description="Three or more similar charges in the last seven months." />
            {(data?.recurring.length ?? 0) === 0 ? (
              <p className="text-[13px] text-muted">No repeating charges detected.</p>
            ) : (
              <ul className="flex flex-col">
                {data?.recurring.slice(0, 6).map((row) => (
                  <li key={row.key} className="flex items-baseline justify-between gap-3 border-b border-line py-3 last:border-b-0">
                    <div className="min-w-0">
                      <div className="truncate text-[13.5px] font-medium text-ink">{row.label}</div>
                      <div className="mt-1 text-[12.5px] text-muted">
                        {row.months.length} months · last {formatShortDate(row.lastDate)}
                      </div>
                    </div>
                    <span className="money shrink-0 text-[13px] font-semibold text-ink">{formatMoney(row.averageCents, currency)}/mo</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <ExpenseForm open={formOpen} onOpenChange={setFormOpen} expense={editing} />
      <CsvImport open={importOpen} onOpenChange={setImportOpen} />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={`Delete “${deleteTarget?.description ?? 'this expense'}”?`}
        description="The expense is removed from totals and reports. The deletion is recorded in the audit log."
        confirmLabel="Delete expense"
        destructive
        onConfirm={() => deleteTarget && remove.mutate(deleteTarget)}
        loading={remove.isPending}
      />
    </div>
  );
}
