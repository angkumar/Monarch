import { useQuery } from '@tanstack/react-query';
import { ArrowDownRight, ArrowRight, ArrowUpRight, Banknote, Clock, FileText, Plus, Receipt } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { usePeriod } from '@/lib/period';
import { useSession } from '@/lib/session';
import { cn, formatMoney, formatRelativeDay, formatShortDate, percentChange } from '@/lib/format';
import { PeriodPicker } from '@/components/PeriodPicker';
import { RevenueChart } from '@/components/charts';
import { PaymentForm } from '@/components/invoice/PaymentForm';
import {
  Button,
  EmptyState,
  ErrorState,
  InvoiceStatusBadge,
  Money,
  PageHeader,
  Panel,
  PanelHeader,
  SectionHead,
  Skeleton,
} from '@/components/ui';

interface Receivable {
  id: string;
  number: string;
  customerName: string;
  customerId: string | null;
  issueDate: string;
  dueDate: string;
  totalCents: number;
  paidCents: number;
  balanceCents: number;
  status: string;
  daysOverdue: number;
}

interface RevenueData {
  period: { from: string; to: string; previousFrom: string; previousTo: string };
  metrics: {
    collectedCents: number;
    collectedPreviousCents: number;
    invoicedCents: number;
    outstandingCents: number;
    overdueCents: number;
    openInvoiceCount: number;
  };
  trend: Array<{ month: string; label: string; collectedCents: number; invoicedCents: number }>;
  customers: Array<{
    id: string;
    name: string;
    billedCents: number;
    collectedCents: number;
    outstandingCents: number;
    lastPaymentDate: string | null;
    averageDaysToPay: number | null;
    invoiceCount: number;
  }>;
  receivables: Receivable[];
  recentPayments: Array<{
    id: string;
    invoiceId: string;
    invoiceNumber: string;
    customerName: string;
    amountCents: number;
    paidAt: string;
    method: string | null;
  }>;
}

export default function Revenue() {
  const { activeBusiness, activeBusinessId } = useSession();
  const currency = activeBusiness?.currency ?? 'USD';
  const period = usePeriod();
  const navigate = useNavigate();
  const [paymentInvoice, setPaymentInvoice] = useState<Receivable | null>(null);

  const query = useQuery({
    queryKey: ['app', activeBusinessId, 'revenue', period.from, period.to],
    queryFn: () => api<RevenueData>(`/revenue?from=${period.from}&to=${period.to}`),
    enabled: Boolean(activeBusinessId),
  });

  const periodLabel = `${formatShortDate(period.from)} – ${formatShortDate(period.to)}`;

  if (query.isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Revenue" description="Loading collections and receivables." />
        <Skeleton className="h-[168px] w-full" />
        <Skeleton className="h-[300px] w-full" />
      </div>
    );
  }

  if (query.error || !query.data) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Revenue" />
        <ErrorState message={query.error instanceof Error ? query.error.message : undefined} onRetry={() => void query.refetch()} />
      </div>
    );
  }

  const { metrics, trend, customers, receivables, recentPayments } = query.data;
  const collectedChange = percentChange(metrics.collectedCents, metrics.collectedPreviousCents);
  const collectRate = metrics.invoicedCents > 0 ? Math.min(100, Math.round((metrics.collectedCents / metrics.invoicedCents) * 100)) : null;
  const overdueShare = metrics.outstandingCents > 0 ? Math.min(100, (metrics.overdueCents / metrics.outstandingCents) * 100) : 0;
  const collectedLabel =
    collectedChange === null
      ? 'No prior period to compare'
      : Math.abs(collectedChange) < 0.5
        ? 'Level with the prior period'
        : `${Math.abs(collectedChange).toFixed(1)}% ${collectedChange > 0 ? 'more' : 'less'} than the prior period`;
  const customerTotals = customers.reduce(
    (sum, customer) => ({
      billed: sum.billed + customer.billedCents,
      collected: sum.collected + customer.collectedCents,
      outstanding: sum.outstanding + customer.outstandingCents,
    }),
    { billed: 0, collected: 0, outstanding: 0 },
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Revenue"
        description="Cash received from customers, invoices billed, and what is still owed. Revenue is recognised from recorded payments only."
        actions={
          <>
            <PeriodPicker period={period} />
            <Link to="/app/invoices" className="btn btn-primary">
              <Plus size={16} aria-hidden="true" /> New invoice
            </Link>
          </>
        }
      />

      {/* Statement ------------------------------------------------------- */}
      <Panel className="overflow-hidden">
        <div className="grid lg:grid-cols-[1.1fr_1fr]">
          <div className="px-5 py-5">
            <div className="text-[13px] font-semibold text-muted">Collected, {periodLabel}</div>
            <div className="figure mt-2">{formatMoney(metrics.collectedCents, currency, { showCents: false })}</div>
            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
              {collectedChange !== null && Math.abs(collectedChange) >= 0.5 ? (
                collectedChange > 0 ? (
                  <ArrowUpRight size={15} className="text-good" aria-hidden="true" />
                ) : (
                  <ArrowDownRight size={15} className="text-bad" aria-hidden="true" />
                )
              ) : null}
              <span
                className={cn(
                  collectedChange !== null && Math.abs(collectedChange) >= 0.5
                    ? collectedChange > 0
                      ? 'text-good'
                      : 'text-bad'
                    : 'text-muted',
                )}
              >
                {collectedLabel}
              </span>
              <span className="text-muted" aria-hidden="true">·</span>
              <span className="text-muted">Recorded customer payments</span>
            </div>
          </div>

          <div className="grid sm:grid-cols-3">
            <div className="border-t border-line px-5 py-4 lg:border-l lg:border-t-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-semibold text-muted">Invoiced</span>
                <FileText size={15} className="text-muted" aria-hidden="true" />
              </div>
              <Money cents={metrics.invoicedCents} currency={currency} showCents={false} className="mt-1.5 block text-[18px] font-semibold text-ink" />
              <div className="mt-1 text-[12.5px] text-muted">
                {collectRate === null ? 'No invoices issued' : `${collectRate}% collected on period invoices`}
              </div>
            </div>
            <div className="border-t border-line px-5 py-4 sm:border-l lg:border-t-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-semibold text-muted">Outstanding</span>
                <Banknote size={15} className="text-muted" aria-hidden="true" />
              </div>
              <Money cents={metrics.outstandingCents} currency={currency} showCents={false} className="mt-1.5 block text-[18px] font-semibold text-ink" />
              <div className="mt-1 text-[12.5px] text-muted">
                {metrics.openInvoiceCount} open customer {metrics.openInvoiceCount === 1 ? 'invoice' : 'invoices'}
              </div>
            </div>
            <div className="border-t border-line px-5 py-4 sm:border-l lg:border-t-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-semibold text-muted">Overdue</span>
                <Clock size={15} className={metrics.overdueCents > 0 ? 'text-bad' : 'text-muted'} aria-hidden="true" />
              </div>
              <Money
                cents={metrics.overdueCents}
                currency={currency}
                showCents={false}
                className={cn('mt-1.5 block text-[18px] font-semibold', metrics.overdueCents > 0 ? 'text-bad' : 'text-ink')}
              />
              <div className="mt-1 text-[12.5px] text-muted">Past the due date</div>
            </div>
          </div>
        </div>
      </Panel>

      {/* Chart and collection health -------------------------------------- */}
      <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <Panel className="flex flex-col overflow-hidden">
          <PanelHeader
            title="Collected against billed"
            description="Customer payments and invoices issued, by month."
            action={
              <span className="flex flex-wrap items-center gap-4 text-[12.5px] font-medium text-muted">
                <span className="flex items-center gap-2">
                  <span className="inline-block h-[3px] w-4 rounded-[1px] bg-brand" aria-hidden="true" /> Collected
                </span>
                <span className="flex items-center gap-2">
                  <span className="inline-block h-[3px] w-4 rounded-[1px] bg-dim" aria-hidden="true" /> Invoiced
                </span>
              </span>
            }
          />
          <div className="flex flex-1 flex-col px-2 pb-3 pt-4">
            {trend.length > 0 ? (
              <RevenueChart data={trend} currency={currency} height={250} fill label="Invoiced and collected revenue by month" />
            ) : (
              <EmptyState compact icon={Banknote} title="No billing activity yet" description="Issue a customer invoice or record a payment." />
            )}
          </div>
        </Panel>

        <div className="flex flex-col gap-4">
          <section className="flex flex-col gap-3">
            <SectionHead title="Collection health" description="Share of outstanding money that is late." />
            <div className="flex items-end justify-between gap-4">
              <div>
                <div className="kpi-value">{metrics.outstandingCents > 0 ? `${Math.round(overdueShare)}%` : '0%'}</div>
                <div className="mt-1.5 text-[12.5px] text-muted">of {formatMoney(metrics.outstandingCents, currency, { showCents: false })} outstanding</div>
              </div>
              <div className="text-right">
                <div className="text-[20px] font-semibold tabular-nums text-ink">{metrics.openInvoiceCount}</div>
                <div className="mt-0.5 text-[12.5px] text-muted">open invoices</div>
              </div>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-[2px] bg-surface-3" role="presentation">
              <div
                className={cn('h-full rounded-[2px]', metrics.overdueCents > 0 ? 'bg-bad' : 'bg-good')}
                style={{ width: `${Math.max(overdueShare, metrics.overdueCents > 0 ? 2 : 100)}%` }}
              />
            </div>
            <p className="text-[13px] leading-relaxed text-muted">
              {metrics.overdueCents > 0
                ? `${formatMoney(metrics.overdueCents, currency, { showCents: false })} is past its due date and needs a follow-up.`
                : 'No customer invoice is past its due date.'}
            </p>
          </section>

          <section className="flex flex-col gap-3">
            <SectionHead title="Next follow-ups" description="Oldest open invoices first." />
            {receivables.length === 0 ? (
              <p className="text-[13px] text-muted">Nothing outstanding. Collections are clear.</p>
            ) : (
              <ul className="flex flex-col">
                {receivables.slice(0, 4).map((invoice) => (
                  <li key={invoice.id} className="border-b border-line last:border-b-0">
                    <Link
                      to={`/app/invoices/${invoice.id}`}
                      className="flex items-baseline justify-between gap-3 py-3 transition hover:text-ink"
                    >
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate text-[13.5px] font-medium text-ink">{invoice.customerName}</span>
                        <span className="mono mt-0.5 text-[12px] text-muted">{invoice.number}</span>
                      </span>
                      <span className="flex shrink-0 items-baseline gap-3">
                        <span className={cn('text-[12.5px] font-medium', invoice.daysOverdue > 0 ? 'text-bad' : 'text-muted')}>
                          {invoice.daysOverdue > 0 ? `${invoice.daysOverdue}d late` : formatRelativeDay(invoice.dueDate)}
                        </span>
                        <Money cents={invoice.balanceCents} currency={currency} showCents={false} className="text-[13.5px] font-semibold text-ink" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Receivables ------------------------------------------------------ */}
      <section className="flex flex-col gap-3">
        <SectionHead
          title="Receivables ledger"
          description="Open customer invoices, oldest first. Record a payment without leaving the page."
          action={<span className="text-[12.5px] font-medium text-muted">{receivables.length} open</span>}
        />
        <Panel className="overflow-hidden">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Invoice</th>
                  <th scope="col">Customer</th>
                  <th scope="col">Issued</th>
                  <th scope="col">Due</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="num">
                    Total
                  </th>
                  <th scope="col" className="num">
                    Balance
                  </th>
                  <th scope="col" className="w-20">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {receivables.length === 0 ? (
                  <tr>
                    <td colSpan={8}>
                      <EmptyState
                        icon={FileText}
                        title="No open receivables"
                        description="Every customer invoice in this ledger is paid, or no invoice has been issued yet."
                        action={
                          <Link to="/app/invoices" className="btn btn-secondary btn-sm">
                            <Plus size={14} aria-hidden="true" /> New invoice
                          </Link>
                        }
                      />
                    </td>
                  </tr>
                ) : (
                  receivables.map((invoice) => (
                    <tr
                      key={invoice.id}
                      className="clickable"
                      tabIndex={0}
                      onClick={() => navigate(`/app/invoices/${invoice.id}`)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          if (event.target === event.currentTarget) {
                            event.preventDefault();
                            navigate(`/app/invoices/${invoice.id}`);
                          }
                        }
                      }}
                    >
                      <td>
                        <Link
                          to={`/app/invoices/${invoice.id}`}
                          onClick={(event) => event.stopPropagation()}
                          className="mono text-[12.5px] font-semibold text-ink hover:underline"
                        >
                          {invoice.number}
                        </Link>
                      </td>
                      <td className="text-[13.5px] font-medium text-ink">{invoice.customerName}</td>
                      <td className="whitespace-nowrap text-[13px] text-muted">{formatShortDate(invoice.issueDate)}</td>
                      <td className="whitespace-nowrap text-[13px]">
                        <span className={invoice.daysOverdue > 0 ? 'font-medium text-bad' : 'text-muted'}>{formatShortDate(invoice.dueDate)}</span>
                        {invoice.daysOverdue > 0 ? <span className="block text-[12px] font-medium text-bad">{invoice.daysOverdue}d late</span> : null}
                      </td>
                      <td>
                        <InvoiceStatusBadge status={invoice.status} />
                      </td>
                      <td className="text-right text-[13px] tabular-nums text-muted">
                        {formatMoney(invoice.totalCents, currency)}
                      </td>
                      <td className="num">
                        <Money cents={invoice.balanceCents} currency={currency} className="text-[14px]" />
                      </td>
                      <td className="actions">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(event) => {
                            event.stopPropagation();
                            setPaymentInvoice(invoice);
                          }}
                        >
                          <Receipt size={14} /> Pay
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Panel>
      </section>

      {/* Customer ledger and payments ------------------------------------- */}
      <div className="grid items-start gap-5 xl:grid-cols-[1.55fr_1fr]">
        <section className="flex flex-col gap-3">
          <SectionHead
            title="Customer ledger"
            description={`Billed, collected and outstanding for each customer, ${periodLabel}.`}
            action={
              <Link to="/app/reports?report=aging" className="flex items-center gap-1.5 text-[13px] font-medium text-brand hover:underline">
                Aging report <ArrowRight size={14} aria-hidden="true" />
              </Link>
            }
          />
          <Panel className="overflow-hidden">
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Customer</th>
                    <th scope="col" className="num">
                      Billed
                    </th>
                    <th scope="col" className="num">
                      Collected
                    </th>
                    <th scope="col" className="num">
                      Outstanding
                    </th>
                    <th scope="col" className="num">
                      Avg. days
                    </th>
                    <th scope="col">Last payment</th>
                    <th scope="col" className="num">
                      Invoices
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {customers.length === 0 ? (
                    <tr>
                      <td colSpan={7}>
                        <EmptyState icon={Banknote} title="No customer activity" description="Customer invoices and payments create this ledger." />
                      </td>
                    </tr>
                  ) : (
                    customers.map((customer) => (
                      <tr key={customer.id}>
                        <td className="text-[13.5px] font-semibold text-ink">{customer.name}</td>
                        <td className="num text-[13px] text-body">
                          {formatMoney(customer.billedCents, currency, { showCents: false })}
                        </td>
                        <td className="num">
                          <span className="text-good">{formatMoney(customer.collectedCents, currency, { showCents: false })}</span>
                        </td>
                        <td className="num">{formatMoney(customer.outstandingCents, currency, { showCents: false })}</td>
                        <td className="num text-[13px] text-body">
                          {customer.averageDaysToPay === null ? '—' : customer.averageDaysToPay}
                        </td>
                        <td className="text-[13px] text-muted">
                          {customer.lastPaymentDate ? formatShortDate(customer.lastPaymentDate) : 'No payment'}
                        </td>
                        <td className="num text-[13px] text-body">{customer.invoiceCount}</td>
                      </tr>
                    ))
                  )}
                </tbody>
                {customers.length > 0 ? (
                  <tfoot className="[&>tr>*]:px-4 [&>tr>*]:py-2.5">
                    <tr>
                      <td className="border-t-2 border-line-strong bg-surface-2 text-[13px] font-semibold text-ink">Total</td>
                      <td className="num border-t-2 border-line-strong bg-surface-2">
                        {formatMoney(customerTotals.billed, currency, { showCents: false })}
                      </td>
                      <td className="num border-t-2 border-line-strong bg-surface-2">
                        <span className="text-good">{formatMoney(customerTotals.collected, currency, { showCents: false })}</span>
                      </td>
                      <td className="num border-t-2 border-line-strong bg-surface-2">
                        {formatMoney(customerTotals.outstanding, currency, { showCents: false })}
                      </td>
                      <td colSpan={3} className="border-t-2 border-line-strong bg-surface-2" />
                    </tr>
                  </tfoot>
                ) : null}
              </table>
            </div>
            <div className="border-t border-line px-4 py-3 text-[12.5px] text-muted">
              Payments are the source of revenue. An invoice total is not counted until cash is recorded.
            </div>
          </Panel>
        </section>

        <section className="flex flex-col gap-3">
          <SectionHead title="Recent payments" description={`Cash received, ${periodLabel}.`} />
          <Panel className="overflow-hidden">
            {recentPayments.length === 0 ? (
              <EmptyState compact icon={Receipt} title="No payments in this period" description="Record a customer payment to update collections." />
            ) : (
              <ul>
                {recentPayments.slice(0, 8).map((payment) => (
                  <li key={payment.id} className="flex items-baseline justify-between gap-3 border-b border-line px-4 py-3 last:border-b-0">
                    <div className="min-w-0">
                      <Link to={`/app/invoices/${payment.invoiceId}`} className="block truncate text-[13.5px] font-medium text-ink hover:underline">
                        {payment.customerName}
                      </Link>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px] text-muted">
                        <span className="mono">{payment.invoiceNumber}</span>
                        <span>·</span>
                        <span>{formatShortDate(payment.paidAt)}</span>
                        {payment.method ? (
                          <>
                            <span>·</span>
                            <span>{payment.method}</span>
                          </>
                        ) : null}
                      </div>
                    </div>
                    <Money
                      cents={payment.amountCents}
                      currency={currency}
                      showCents={false}
                      className="shrink-0 text-[13.5px] font-semibold text-good"
                    />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </section>
      </div>

      <PaymentForm
        open={Boolean(paymentInvoice)}
        onOpenChange={(open) => !open && setPaymentInvoice(null)}
        invoice={
          paymentInvoice
            ? {
                id: paymentInvoice.id,
                number: paymentInvoice.number,
                totalCents: paymentInvoice.totalCents,
                paidCents: paymentInvoice.paidCents,
                balanceCents: paymentInvoice.balanceCents,
                currency,
              }
            : null
        }
      />
    </div>
  );
}
