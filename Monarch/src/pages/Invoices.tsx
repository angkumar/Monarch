import { useQuery } from '@tanstack/react-query';
import { FileText, Plus, Search, Upload, X } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { usePeriod } from '@/lib/period';
import { useSession } from '@/lib/session';
import { formatMoney, formatShortDate } from '@/lib/format';
import type { Invoice } from '@/lib/types';
import { PeriodPicker } from '@/components/PeriodPicker';
import { InvoiceForm } from '@/components/invoice/InvoiceForm';
import { UploadInvoice, type UploadReadyPayload } from '@/components/invoice/UploadInvoice';
import {
  Button,
  Chip,
  EmptyState,
  ErrorState,
  InvoiceStatusBadge,
  PageHeader,
  Panel,
  Segmented,
  Select,
} from '@/components/ui';

interface InvoiceListResponse {
  invoices: Invoice[];
  total: number;
  page: number;
  limit: number;
  totals: { receivable: number; payable: number; outstanding: number };
}

type DirectionFilter = 'all' | 'receivable' | 'payable';
type Density = 'comfortable' | 'compact';

const STATUS_OPTIONS = [
  { value: 'all', label: 'Any status' },
  { value: 'open', label: 'Open' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'partial', label: 'Partly paid' },
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'paid', label: 'Paid' },
  { value: 'void', label: 'Void' },
];

function statusLabel(value: string): string {
  return STATUS_OPTIONS.find((option) => option.value === value)?.label ?? value;
}

export default function Invoices() {
  const { activeBusinessId, activeBusiness } = useSession();
  const currency = activeBusiness?.currency ?? 'USD';
  const period = usePeriod('year');
  const navigate = useNavigate();
  const [direction, setDirection] = useState<DirectionFilter>('all');
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [density, setDensity] = useState<Density>('comfortable');
  const [formOpen, setFormOpen] = useState(false);
  const [formDirection, setFormDirection] = useState<'payable' | 'receivable'>('payable');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [prefill, setPrefill] = useState<UploadReadyPayload | null>(null);

  const query = useQuery({
    queryKey: ['app', activeBusinessId, 'invoices', direction, status, deferredSearch, period.from, period.to],
    queryFn: () => {
      const params = new URLSearchParams();
      if (direction !== 'all') params.set('direction', direction);
      if (status !== 'all') params.set('status', status);
      if (deferredSearch.trim()) params.set('search', deferredSearch.trim());
      params.set('from', period.from);
      params.set('to', period.to);
      params.set('limit', '100');
      return api<InvoiceListResponse>(`/invoices?${params.toString()}`);
    },
    enabled: Boolean(activeBusinessId),
  });

  const data = query.data;
  const invoices = data?.invoices ?? [];
  const hasFilters = direction !== 'all' || status !== 'all' || deferredSearch.trim().length > 0;

  function openNew() {
    setPrefill(null);
    setFormDirection(direction === 'receivable' ? 'receivable' : 'payable');
    setFormOpen(true);
  }

  function clearFilters() {
    setDirection('all');
    setStatus('all');
    setSearch('');
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Invoices"
        description="Customer invoices and vendor bills, with the payments and records behind every balance. Nothing here is estimated."
        actions={
          <>
            <Button variant="secondary" onClick={() => setUploadOpen(true)}>
              <Upload size={16} aria-hidden="true" /> Upload document
            </Button>
            <Button variant="primary" onClick={openNew}>
              <Plus size={16} aria-hidden="true" /> New invoice
            </Button>
          </>
        }
      />

      <Panel className="grid grid-cols-2 gap-px overflow-hidden bg-line md:grid-cols-4">
        <div className="bg-surface px-4 py-4">
          <div className="text-[12.5px] font-semibold text-muted">Customer invoices</div>
          <div className="money mt-1.5 text-[20px] font-semibold text-ink">
            {data ? formatMoney(data.totals.receivable, currency, { showCents: false }) : '—'}
          </div>
          <div className="mt-1 text-[12.5px] text-muted">Billed to customers</div>
        </div>
        <div className="bg-surface px-4 py-4">
          <div className="text-[12.5px] font-semibold text-muted">Vendor bills</div>
          <div className="money mt-1.5 text-[20px] font-semibold text-ink">
            {data ? formatMoney(data.totals.payable, currency, { showCents: false }) : '—'}
          </div>
          <div className="mt-1 text-[12.5px] text-muted">Owed to vendors</div>
        </div>
        <div className="bg-surface px-4 py-4">
          <div className="text-[12.5px] font-semibold text-muted">Outstanding</div>
          <div className="money mt-1.5 text-[20px] font-semibold text-ink">
            {data ? formatMoney(data.totals.outstanding, currency, { showCents: false }) : '—'}
          </div>
          <div className="mt-1 text-[12.5px] text-muted">Unpaid across both sides</div>
        </div>
        <div className="bg-surface px-4 py-4">
          <div className="text-[12.5px] font-semibold text-muted">Records in view</div>
          <div className="money mt-1.5 text-[20px] font-semibold text-ink">{data ? data.total : '—'}</div>
          <div className="mt-1 text-[12.5px] text-muted">{period.label}</div>
        </div>
      </Panel>

      <Panel className="overflow-hidden">
        <div className="flex flex-col gap-3 px-4 py-3.5 xl:flex-row xl:items-center xl:justify-between">
          <Segmented
            label="Invoice direction"
            items={[
              { id: 'all', label: 'All' },
              { id: 'receivable', label: 'Customer' },
              { id: 'payable', label: 'Vendor' },
            ]}
            value={direction}
            onChange={(value) => setDirection(value as DirectionFilter)}
          />
          <div className="flex flex-wrap items-center gap-2">
            <div className="search min-w-[210px] flex-1 sm:flex-none">
              <Search size={15} aria-hidden="true" />
              <input
                aria-label="Search invoices by number or party"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search number or party"
                className="input h-10 text-[13.5px]"
              />
            </div>
            <div className="w-[160px] shrink-0">
              <Select aria-label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value)} className="h-10 text-[13.5px]">
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
            <PeriodPicker period={period} />
            <div className="hidden items-center gap-1 border-l border-line pl-2 sm:flex" role="group" aria-label="Row density">
              <button
                type="button"
                className="chip"
                data-active={density === 'comfortable' ? 'true' : undefined}
                onClick={() => setDensity('comfortable')}
                aria-pressed={density === 'comfortable'}
              >
                Comfortable
              </button>
              <button
                type="button"
                className="chip"
                data-active={density === 'compact' ? 'true' : undefined}
                onClick={() => setDensity('compact')}
                aria-pressed={density === 'compact'}
              >
                Compact
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-y border-line bg-surface-2 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {direction !== 'all' ? (
              <Chip onRemove={() => setDirection('all')}>
                {direction === 'receivable' ? 'Customer invoices' : 'Vendor bills'}
              </Chip>
            ) : null}
            {status !== 'all' ? <Chip onRemove={() => setStatus('all')}>{statusLabel(status)}</Chip> : null}
            {deferredSearch.trim() ? <Chip onRemove={() => setSearch('')}>“{deferredSearch.trim()}”</Chip> : null}
            {hasFilters ? (
              <button type="button" onClick={clearFilters} className="ml-1 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink">
                <X size={14} aria-hidden="true" /> Clear filters
              </button>
            ) : (
              <span className="text-[13px] text-muted">
                Showing every invoice recorded between {formatShortDate(period.from)} and {formatShortDate(period.to)}.
              </span>
            )}
          </div>
          <span className="text-[13px] font-medium tabular-nums text-muted">
            {query.isLoading ? 'Loading records' : `${invoices.length} of ${data?.total ?? 0} shown`}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className={`data-table${density === 'compact' ? ' compact' : ''}`}>
            <caption className="sr-only">Invoices recorded in this workspace, with due dates, payment status and balances</caption>
            <thead>
              <tr>
                <th scope="col">Invoice</th>
                <th scope="col">Party</th>
                <th scope="col">Issued</th>
                <th scope="col">Due</th>
                <th scope="col">Status</th>
                <th scope="col">Findings</th>
                <th scope="col" className="num">
                  Total
                </th>
                <th scope="col" className="num">
                  Balance
                </th>
              </tr>
            </thead>
            <tbody>
              {query.isLoading ? (
                Array.from({ length: 6 }).map((_, index) => (
                  <tr key={index}>
                    <td colSpan={8}>
                      <div className="skeleton h-6 w-full" />
                    </td>
                  </tr>
                ))
              ) : query.error ? (
                <tr>
                  <td colSpan={8}>
                    <ErrorState
                      message={query.error instanceof Error ? query.error.message : undefined}
                      onRetry={() => void query.refetch()}
                    />
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState
                      icon={FileText}
                      title={data?.total === 0 ? 'No invoices recorded yet' : 'No invoice matches these filters'}
                      description={
                        data?.total === 0
                          ? 'Create an invoice, or upload a vendor document and review the extracted fields before saving.'
                          : 'Clear the filters or widen the period to see the rest of the ledger.'
                      }
                      action={
                        data?.total === 0 ? (
                          <Button size="sm" variant="primary" onClick={openNew}>
                            <Plus size={14} aria-hidden="true" /> Create invoice
                          </Button>
                        ) : (
                          <Button size="sm" variant="secondary" onClick={clearFilters}>
                            Clear filters
                          </Button>
                        )
                      }
                    />
                  </td>
                </tr>
              ) : (
                invoices.map((invoice) => (
                  <tr
                    key={invoice.id}
                    className="clickable"
                    tabIndex={0}
                    onClick={() => navigate(`/app/invoices/${invoice.id}`)}
                    onKeyDown={(event) => {
                      if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
                        event.preventDefault();
                        navigate(`/app/invoices/${invoice.id}`);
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
                      <div className="mt-1 text-[12.5px] text-muted">
                        {invoice.direction === 'receivable' ? 'Customer invoice' : 'Vendor bill'}
                      </div>
                    </td>
                    <td>
                      <div className="text-[13.5px] font-medium text-ink">{invoice.counterpartyName}</div>
                    </td>
                    <td className="whitespace-nowrap text-[13px] text-muted">{formatShortDate(invoice.issueDate)}</td>
                    <td className="whitespace-nowrap text-[13px]">
                      <span className={invoice.isOverdue ? 'font-medium text-bad' : 'text-muted'}>
                        {formatShortDate(invoice.dueDate)}
                      </span>
                      {invoice.isOverdue ? (
                        <div className="text-[12px] font-medium text-bad">{invoice.daysOverdue} {invoice.daysOverdue === 1 ? 'day' : 'days'} overdue</div>
                      ) : null}
                    </td>
                    <td>
                      <InvoiceStatusBadge status={invoice.paymentStatus} />
                    </td>
                    <td className="whitespace-nowrap">
                      {invoice.openFindingCount > 0 ? (
                        <Link
                          to={`/app/audit?invoice=${invoice.id}`}
                          onClick={(event) => event.stopPropagation()}
                          className="text-[13px] font-medium text-warn hover:underline"
                          aria-label={`${invoice.openFindingCount} open findings for invoice ${invoice.number}`}
                        >
                          {invoice.openFindingCount} open
                        </Link>
                      ) : (
                        <span className="text-[13px] text-muted">—</span>
                      )}
                    </td>
                    <td className="num whitespace-nowrap">{formatMoney(invoice.totalCents, currency)}</td>
                    <td className="num whitespace-nowrap">
                      <span className={invoice.balanceCents > 0 ? 'money text-ink' : 'money text-muted'}>
                        {formatMoney(invoice.balanceCents, currency)}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      <InvoiceForm
        key={prefill?.sourceDocumentId ?? (formOpen ? 'new' : 'closed')}
        open={formOpen}
        onOpenChange={(next) => {
          setFormOpen(next);
          if (!next) setPrefill(null);
        }}
        prefill={prefill}
        initialDirection={formDirection}
        onSaved={(id) => {
          setPrefill(null);
          navigate(`/app/invoices/${id}`);
        }}
      />
      <UploadInvoice
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        onReady={(payload) => {
          setPrefill(payload);
          setFormOpen(true);
        }}
      />
    </div>
  );
}
