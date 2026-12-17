import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BadgeCheck,
  ChevronRight,
  FileSearch,
  History,
  ListChecks,
  Pencil,
  PlayCircle,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { cn, evidenceStrength, formatDateTime, formatMoney, formatQuantity, formatShortDate, labelize } from '@/lib/format';
import type { Contract, Finding, PurchaseOrder, WorkRecord } from '@/lib/types';
import { FindingDrawer } from '@/components/audit/FindingDrawer';
import { ContractModal, PurchaseOrderModal, WorkRecordModal } from '@/components/audit/EvidenceModals';
import {
  Badge,
  Button,
  Chip,
  ClassificationBadge,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FindingStatusBadge,
  PageHeader,
  Panel,
  Select,
  SeverityBadge,
  Skeleton,
  Tabs,
  useToast,
} from '@/components/ui';

type TabId = 'findings' | 'purchase_orders' | 'contracts' | 'work_records' | 'runs';

interface FindingsResponse {
  findings: Finding[];
  counts: { open: number; investigating: number; resolved: number; dismissed: number; high: number };
}

interface AuditRun {
  id: string;
  invoiceId: string | null;
  status: string;
  createdAt: string;
  completedAt: string | null;
  summary: {
    invoicesChecked?: number;
    findingsCreated?: number;
    findingsUpdated?: number;
    reviewedKept?: number;
    durationMs?: number;
    bySeverity?: Record<string, number>;
  } | null;
}

const SEVERITY_RANK: Record<string, number> = { high: 0, medium: 1, low: 2, info: 3 };

export default function Audit() {
  const { activeBusinessId, activeBusiness, role } = useSession();
  const currency = activeBusiness?.currency ?? 'USD';
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const [params, setParams] = useSearchParams();
  const invoiceFilter = params.get('invoice');
  const findingId = params.get('finding');
  const [tab, setTab] = useState<TabId>('findings');
  const [statusFilter, setStatusFilter] = useState('active');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [poModal, setPoModal] = useState<{ open: boolean; order?: PurchaseOrder | null }>({ open: false });
  const [contractModal, setContractModal] = useState<{ open: boolean; contract?: Contract | null }>({ open: false });
  const [workModal, setWorkModal] = useState<{ open: boolean; record?: WorkRecord | null }>({ open: false });
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'purchase_order' | 'contract' | 'work_record'; id: string; label: string } | null>(null);

  const findingsQuery = useQuery({
    queryKey: ['app', activeBusinessId, 'audit', 'findings'],
    queryFn: () => api<FindingsResponse>('/audit/findings'),
    enabled: Boolean(activeBusinessId),
  });
  const ordersQuery = useQuery({
    queryKey: ['app', activeBusinessId, 'audit', 'purchase-orders'],
    queryFn: () => api<PurchaseOrder[]>('/audit/purchase-orders'),
    enabled: Boolean(activeBusinessId),
  });
  const contractsQuery = useQuery({
    queryKey: ['app', activeBusinessId, 'audit', 'contracts'],
    queryFn: () => api<Contract[]>('/audit/contracts'),
    enabled: Boolean(activeBusinessId),
  });
  const workQuery = useQuery({
    queryKey: ['app', activeBusinessId, 'audit', 'work-records'],
    queryFn: () => api<WorkRecord[]>('/audit/work-records'),
    enabled: Boolean(activeBusinessId),
  });
  const runsQuery = useQuery({
    queryKey: ['app', activeBusinessId, 'audit', 'runs'],
    queryFn: () => api<AuditRun[]>('/audit/runs'),
    enabled: Boolean(activeBusinessId),
  });

  const runAudit = useMutation({
    mutationFn: () =>
      api<{ findingsCreated: number; findingsUpdated: number; totalFindings: number; bySeverity: Record<string, number>; invoicesChecked: number }>(
        '/audit/run',
        { method: 'POST', body: {} },
      ),
    onSuccess: (summary) => {
      addToast('Reconciliation complete', {
        description: `${summary.invoicesChecked} bills checked · ${summary.findingsCreated} new findings · ${summary.bySeverity.high ?? 0} high severity.`,
      });
      setTab('findings');
      void queryClient.invalidateQueries({ queryKey: ['app'] });
    },
    onError: (error: Error) => addToast('The audit did not run', { tone: 'error', description: error.message }),
  });

  const deleteMutation = useMutation({
    mutationFn: (target: NonNullable<typeof deleteTarget>) =>
      api(
        `/audit/${target.kind === 'purchase_order' ? 'purchase-orders' : target.kind === 'contract' ? 'contracts' : 'work-records'}/${target.id}`,
        { method: 'DELETE' },
      ),
    onSuccess: () => {
      addToast('Evidence removed');
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['app'] });
    },
    onError: (error: Error) => addToast('Could not remove the record', { tone: 'error', description: error.message }),
  });

  const findingData = findingsQuery.data?.findings ?? [];
  const counts = findingsQuery.data?.counts;

  const filteredFindings = useMemo(() => {
    const term = search.toLowerCase().trim();
    return findingData
      .filter((finding) => {
        if (invoiceFilter && finding.invoiceId !== invoiceFilter) return false;
        if (statusFilter === 'active' && !['open', 'investigating'].includes(finding.status)) return false;
        if (statusFilter !== 'active' && statusFilter !== 'all' && finding.status !== statusFilter) return false;
        if (severityFilter !== 'all' && finding.severity !== severityFilter) return false;
        if (term) {
          const haystack = `${finding.title} ${finding.invoice?.number ?? ''} ${finding.invoice?.counterparty ?? ''}`.toLowerCase();
          if (!haystack.includes(term)) return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          (SEVERITY_RANK[a.severity] ?? 9) - (SEVERITY_RANK[b.severity] ?? 9) ||
          Math.abs(b.differenceCents ?? 0) - Math.abs(a.differenceCents ?? 0),
      );
  }, [findingData, invoiceFilter, statusFilter, severityFilter, search]);

  const underReview = findingData
    .filter((finding) => ['open', 'investigating'].includes(finding.status))
    .reduce((sum, finding) => sum + Math.abs(finding.differenceCents ?? 0), 0);

  function openFinding(id: string) {
    const next = new URLSearchParams(params);
    next.set('finding', id);
    setParams(next, { replace: true });
  }

  function closeFinding() {
    const next = new URLSearchParams(params);
    next.delete('finding');
    setParams(next, { replace: true });
  }

  function clearInvoiceFilter() {
    const next = new URLSearchParams(params);
    next.delete('invoice');
    setParams(next, { replace: true });
  }

  const filtersActive = statusFilter !== 'active' || severityFilter !== 'all' || search.trim().length > 0 || Boolean(invoiceFilter);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Reconciliation"
        description="Every vendor bill is compared with purchase orders, contracts and approved work records. A difference is a question with evidence attached — never a conclusion about a vendor or a person."
        actions={
          <Button variant="primary" onClick={() => runAudit.mutate()} loading={runAudit.isPending}>
            <PlayCircle size={16} aria-hidden="true" /> Run reconciliation
          </Button>
        }
      />

      <section className="panel overflow-hidden" aria-labelledby="review-heading">
        <div className="grid lg:grid-cols-[1.1fr_2fr]">
          <div className="px-5 py-5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="review-heading" className="text-[13px] font-semibold text-muted">
                Value under review
              </h2>
            </div>
            <p className={cn('figure mt-3', underReview > 0 && 'text-ink')}>{formatMoney(underReview, currency, { showCents: false })}</p>
            <p className="mt-3 max-w-[58ch] text-[13px] leading-relaxed text-muted">
              The absolute difference across every open finding. Not a loss, and not a recovery — an amount that needs a decision.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-px border-t border-line bg-line lg:grid-cols-4 lg:border-l lg:border-t-0">
            {[
              { label: 'Open', value: counts ? counts.open + counts.investigating : '—', note: 'awaiting a decision' },
              { label: 'High severity', value: counts?.high ?? '—', note: 'most evidence', bad: (counts?.high ?? 0) > 0 },
              { label: 'Resolved', value: counts?.resolved ?? '—', note: 'with note' },
              { label: 'Dismissed', value: counts?.dismissed ?? '—', note: 'with reason' },
            ].map((cell) => (
              <div key={cell.label} className="bg-surface px-4 py-4">
                <div className="text-[12.5px] font-semibold text-muted">{cell.label}</div>
                <div className={cn('money mt-1.5 text-[22px] font-semibold', cell.bad ? 'text-bad' : 'text-ink')}>{cell.value}</div>
                <div className="mt-1 text-[12.5px] text-muted">{cell.note}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <p className="flex max-w-[104ch] items-start gap-2.5 text-[13px] leading-relaxed text-muted">
        <ShieldCheck size={15} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
        <span>
          Checks run on recorded evidence: duplicate references, quantity against approved work, unit rates against contracts and purchase orders,
          invoice arithmetic, and missing documentation. Numeric checks are deterministic and can be replayed from the run history. Evidence strength
          shows how directly the records support a finding. It is not a likelihood of fraud.
        </span>
      </p>

      <Panel className="overflow-hidden">
        <div className="px-4">
          <Tabs
            value={tab}
            onChange={(value) => setTab(value as TabId)}
            items={[
              { id: 'findings' as TabId, label: 'Findings', count: counts ? counts.open + counts.investigating : undefined },
              { id: 'purchase_orders' as TabId, label: 'Purchase orders', count: ordersQuery.data?.length },
              { id: 'contracts' as TabId, label: 'Contracts', count: contractsQuery.data?.length },
              { id: 'work_records' as TabId, label: 'Work records', count: workQuery.data?.length },
              { id: 'runs' as TabId, label: 'Run history' },
            ]}
          />
        </div>

        {tab === 'findings' ? (
          <>
            <div className="flex flex-col gap-3 border-b border-line px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <div className="search w-full sm:w-[240px]">
                  <Search size={15} aria-hidden="true" />
                  <input
                    aria-label="Search findings"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Finding, invoice or vendor"
                    className="input h-10 text-[13.5px]"
                  />
                </div>
                <Select
                  aria-label="Finding status"
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  className="h-10 w-auto text-[13.5px]"
                >
                  <option value="active">Open and investigating</option>
                  <option value="open">Open only</option>
                  <option value="investigating">Investigating only</option>
                  <option value="resolved">Resolved</option>
                  <option value="dismissed">Dismissed</option>
                  <option value="all">All statuses</option>
                </Select>
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by severity">
                  {[
                    ['all', 'Any severity'],
                    ['high', 'High'],
                    ['medium', 'Medium'],
                    ['low', 'Low'],
                  ].map(([value, label]) => (
                    <Chip key={value} active={severityFilter === value} onClick={() => setSeverityFilter(value)}>
                      {label}
                    </Chip>
                  ))}
                </div>
                {invoiceFilter ? (
                  <Chip active onRemove={clearInvoiceFilter} title="Showing findings for one invoice">
                    One invoice
                  </Chip>
                ) : null}
                {filtersActive ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setStatusFilter('active');
                      setSeverityFilter('all');
                      if (invoiceFilter) clearInvoiceFilter();
                    }}
                    className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink"
                  >
                    <X size={14} aria-hidden="true" /> Clear
                  </button>
                ) : null}
              </div>
              <span className="shrink-0 text-[13px] font-medium text-muted">
                {filteredFindings.length} of {findingData.length} findings
              </span>
            </div>

            {findingsQuery.isLoading ? (
              <div className="flex flex-col gap-2 p-4">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="h-16 w-full" />
                ))}
              </div>
            ) : findingsQuery.error ? (
              <div className="p-4">
                <ErrorState onRetry={() => void findingsQuery.refetch()} />
              </div>
            ) : filteredFindings.length === 0 ? (
              <EmptyState
                icon={BadgeCheck}
                title={filtersActive ? 'No findings match this view' : 'No findings yet'}
                description={
                  filtersActive
                    ? 'Change the status, severity or search term to see other findings.'
                    : 'Add purchase orders, contracts or approved work records, then run a reconciliation. The engine compares each vendor bill with that evidence.'
                }
                action={
                  filtersActive ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setSearch('');
                        setStatusFilter('active');
                        setSeverityFilter('all');
                        if (invoiceFilter) clearInvoiceFilter();
                      }}
                    >
                      Clear filters
                    </Button>
                  ) : (
                    <Button variant="primary" size="sm" onClick={() => runAudit.mutate()} loading={runAudit.isPending}>
                      <PlayCircle size={14} aria-hidden="true" /> Run reconciliation
                    </Button>
                  )
                }
              />
            ) : (
              <ul className="divide-y divide-line">
                {filteredFindings.map((finding) => (
                  <li key={finding.id}>
                    <button
                      onClick={() => openFinding(finding.id)}
                      className="group flex w-full items-stretch gap-0 text-left transition hover:bg-surface-2"
                      aria-label={`Open finding: ${finding.title}`}
                    >
                      <span
                        className={cn(
                          'w-[2px] shrink-0',
                          finding.severity === 'high'
                            ? 'bg-bad'
                            : finding.severity === 'medium'
                              ? 'bg-warn'
                              : finding.severity === 'low'
                                ? 'bg-info'
                                : 'bg-line-strong',
                        )}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1 px-4 py-3.5">
                        <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                          <span className="min-w-0 text-[14px] font-semibold leading-snug text-ink">{finding.title}</span>
                          {finding.differenceCents ? (
                            <span className="money shrink-0 text-[14px] font-semibold text-bad">
                              {formatMoney(Math.abs(finding.differenceCents), currency)}
                            </span>
                          ) : (
                            <span className="shrink-0 text-[12.5px] text-muted">No amount</span>
                          )}
                        </span>
                        <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-muted">
                          {finding.invoice ? (
                            <>
                              <span className="mono text-[12.5px] text-body">{finding.invoice.number}</span>
                              <span>{finding.invoice.counterparty}</span>
                              <span aria-hidden="true">·</span>
                              <span>issued {formatShortDate(finding.invoice.issueDate)}</span>
                            </>
                          ) : (
                            <span>Invoice removed</span>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>raised {formatShortDate(finding.createdAt)}</span>
                        </span>
                        <span className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          <SeverityBadge severity={finding.severity} />
                          <ClassificationBadge classification={finding.classification} />
                          <FindingStatusBadge status={finding.status} />
                          <span
                            className="text-[12.5px] font-medium text-muted"
                            title="How directly the records support this finding. Not a likelihood of fraud."
                          >
                            Evidence strength: {evidenceStrength(finding.confidence)}
                          </span>
                          <span className="ml-auto inline-flex items-center gap-0.5 pl-2 text-[13px] font-semibold text-brand group-hover:underline">
                            Review <ChevronRight size={15} aria-hidden="true" />
                          </span>
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : null}

        {tab === 'purchase_orders' ? (
          <EvidenceTab
            title="Purchase orders"
            description="Approved quantities and rates for vendor purchases."
            onAdd={() => setPoModal({ open: true, order: null })}
            addLabel="New purchase order"
            loading={ordersQuery.isLoading}
            empty={ordersQuery.data?.length === 0}
            emptyTitle="No purchase orders"
            emptyDescription="A purchase order gives the engine an approved quantity and rate to compare with a vendor bill."
            columns={['PO number', 'Vendor', 'Issued', 'Status', 'Lines', 'Total', '']}
            rows={(ordersQuery.data ?? []).map((order) => ({
              key: order.id,
              cells: [
                <span key="number" className="mono text-[12.5px] font-semibold text-ink">
                  {order.number}
                </span>,
                order.vendorName,
                formatShortDate(order.issueDate),
                <Badge key="status" tone={order.status === 'approved' ? 'good' : order.status === 'cancelled' ? 'bad' : 'neutral'}>
                  {labelize(order.status)}
                </Badge>,
                String(order.items.length),
                formatMoney(order.totalCents, currency),
              ],
              actions: (
                <>
                  <button className="icon-btn" onClick={() => setPoModal({ open: true, order })} aria-label="Edit purchase order">
                    <Pencil size={15} />
                  </button>
                  {role !== 'member' ? (
                    <button
                      className="icon-btn hover:text-bad"
                      onClick={() => setDeleteTarget({ kind: 'purchase_order', id: order.id, label: order.number })}
                      aria-label="Delete purchase order"
                    >
                      <Trash2 size={15} />
                    </button>
                  ) : null}
                </>
              ),
            }))}
          />
        ) : null}

        {tab === 'contracts' ? (
          <EvidenceTab
            title="Contracts"
            description="Agreed rates that apply to invoices issued during the contract period."
            onAdd={() => setContractModal({ open: true, contract: null })}
            addLabel="New contract"
            loading={contractsQuery.isLoading}
            empty={contractsQuery.data?.length === 0}
            emptyTitle="No contracts"
            emptyDescription="Add a contract to check vendor rates against a written agreement."
            columns={['Contract', 'Vendor', 'Period', 'Status', 'Rates', '']}
            rows={(contractsQuery.data ?? []).map((contract) => ({
              key: contract.id,
              cells: [
                <span key="title" className="text-[13.5px] font-semibold text-ink">
                  {contract.title}
                </span>,
                contract.vendorName,
                `${formatShortDate(contract.startDate)} – ${contract.endDate ? formatShortDate(contract.endDate) : 'open'}`,
                <Badge key="status" tone={contract.status === 'active' ? 'good' : contract.status === 'expired' ? 'neutral' : 'warn'}>
                  {labelize(contract.status)}
                </Badge>,
                String(contract.items.length),
              ],
              actions: (
                <>
                  <button className="icon-btn" onClick={() => setContractModal({ open: true, contract })} aria-label="Edit contract">
                    <Pencil size={15} />
                  </button>
                  {role !== 'member' ? (
                    <button
                      className="icon-btn hover:text-bad"
                      onClick={() => setDeleteTarget({ kind: 'contract', id: contract.id, label: contract.title })}
                      aria-label="Delete contract"
                    >
                      <Trash2 size={15} />
                    </button>
                  ) : null}
                </>
              ),
            }))}
          />
        ) : null}

        {tab === 'work_records' ? (
          <EvidenceTab
            title="Work records"
            description="Approved delivery records. Only approved records count as quantity evidence."
            onAdd={() => setWorkModal({ open: true, record: null })}
            addLabel="New work record"
            loading={workQuery.isLoading}
            empty={workQuery.data?.length === 0}
            emptyTitle="No work records"
            emptyDescription="Record approved hours or items delivered. The engine compares invoice quantities with this record."
            columns={['Date', 'Vendor', 'Delivered', 'Quantity', 'Approved by', 'Status', '']}
            rows={(workQuery.data ?? []).map((record) => ({
              key: record.id,
              cells: [
                formatShortDate(record.workedOn),
                record.vendorName,
                record.description,
                `${formatQuantity(record.quantityMilli)} ${record.unit}`,
                record.approvedBy,
                <Badge key="status" tone={record.status === 'approved' ? 'good' : record.status === 'rejected' ? 'bad' : 'warn'}>
                  {labelize(record.status)}
                </Badge>,
              ],
              actions: (
                <>
                  <button className="icon-btn" onClick={() => setWorkModal({ open: true, record })} aria-label="Edit work record">
                    <Pencil size={15} />
                  </button>
                  {role !== 'member' ? (
                    <button
                      className="icon-btn hover:text-bad"
                      onClick={() => setDeleteTarget({ kind: 'work_record', id: record.id, label: record.description })}
                      aria-label="Delete work record"
                    >
                      <Trash2 size={15} />
                    </button>
                  ) : null}
                </>
              ),
            }))}
          />
        ) : null}

        {tab === 'runs' ? (
          <div>
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3.5">
              <div>
                <h3 className="text-[15px] font-semibold text-ink">Run history</h3>
                <p className="mt-1 text-[13px] text-muted">Each run is recorded with the checks it performed and what it found.</p>
              </div>
              <History size={17} className="text-muted" aria-hidden="true" />
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Run</th>
                    <th scope="col" className="num">
                      Bills checked
                    </th>
                    <th scope="col" className="num">
                      Created
                    </th>
                    <th scope="col" className="num">
                      Updated
                    </th>
                    <th scope="col" className="num">
                      Decisions kept
                    </th>
                    <th scope="col" className="num">
                      High
                    </th>
                    <th scope="col" className="num">
                      Duration
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {runsQuery.isLoading ? (
                    <tr>
                      <td colSpan={7} className="p-4">
                        <Skeleton className="h-16 w-full" />
                      </td>
                    </tr>
                  ) : (runsQuery.data ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={7}>
                        <EmptyState compact icon={ListChecks} title="No runs yet" description="Run a reconciliation to create the first review." />
                      </td>
                    </tr>
                  ) : (
                    (runsQuery.data ?? []).map((run) => (
                      <tr key={run.id}>
                        <td>
                          <div className="text-[13.5px] font-medium text-ink">{formatDateTime(run.createdAt)}</div>
                          <div className="text-[12.5px] text-muted">
                            {labelize(run.status)}
                            {run.invoiceId ? ' · single invoice' : ''}
                          </div>
                        </td>
                        <td className="num">{run.summary?.invoicesChecked ?? '—'}</td>
                        <td className="num">{run.summary?.findingsCreated ?? '—'}</td>
                        <td className="num">{run.summary?.findingsUpdated ?? '—'}</td>
                        <td className="num">{run.summary?.reviewedKept ?? 0}</td>
                        <td className="num">{run.summary?.bySeverity?.high ?? 0}</td>
                        <td className="num">{run.summary?.durationMs !== undefined ? `${run.summary.durationMs} ms` : '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </Panel>

      <p className="text-[13px] leading-relaxed text-muted">
        Findings are stored with the evidence they were based on. Resolving or dismissing requires a note, and every change is appended to the
        finding trail. <Link to="/app/invoices" className="text-brand hover:underline">Review the source invoices</Link>.
      </p>

      <FindingDrawer findingId={findingId} onClose={closeFinding} currency={currency} />

      <PurchaseOrderModal open={poModal.open} onClose={() => setPoModal({ open: false })} order={poModal.order} />
      <ContractModal open={contractModal.open} onClose={() => setContractModal({ open: false })} contract={contractModal.contract} />
      <WorkRecordModal
        open={workModal.open}
        onClose={() => setWorkModal({ open: false })}
        record={workModal.record}
        purchaseOrders={ordersQuery.data ?? []}
        contracts={contractsQuery.data ?? []}
      />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={`Remove ${deleteTarget?.label ?? 'this evidence'}?`}
        description="Removing evidence changes what future audits can verify. Existing findings stay in the finding trail."
        confirmLabel="Remove evidence"
        destructive
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget)}
        loading={deleteMutation.isPending}
      />
    </div>
  );
}

function EvidenceTab({
  title,
  description,
  onAdd,
  addLabel,
  loading,
  empty,
  emptyTitle,
  emptyDescription,
  columns,
  rows,
}: {
  title: string;
  description: string;
  onAdd: () => void;
  addLabel: string;
  loading: boolean;
  empty: boolean | undefined;
  emptyTitle: string;
  emptyDescription: string;
  columns: string[];
  rows: Array<{ key: string; cells: React.ReactNode[]; actions?: React.ReactNode }>;
}) {
  return (
    <div>
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div>
          <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
          <p className="mt-1 text-[13px] text-muted">{description}</p>
        </div>
        <Button variant="secondary" size="sm" onClick={onAdd}>
          <Plus size={14} aria-hidden="true" /> {addLabel}
        </Button>
      </div>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              {columns.map((column, index) => (
                <th key={column || index} scope="col" className={index === columns.length - 2 ? 'num' : undefined}>
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={columns.length} className="p-4">
                  <Skeleton className="h-16 w-full" />
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length}>
                  <EmptyState
                    icon={empty ? FileSearch : ListChecks}
                    title={empty ? emptyTitle : 'No records'}
                    description={emptyDescription}
                    action={
                      <Button size="sm" variant="secondary" onClick={onAdd}>
                        <Plus size={14} aria-hidden="true" /> {addLabel}
                      </Button>
                    }
                  />
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.key}>
                  {row.cells.map((cell, index) => (
                    <td key={index} className={cn('text-[13px]', index === row.cells.length - 2 && 'num')}>
                      {cell}
                    </td>
                  ))}
                  <td className="actions w-20">
                    <div className="row-actions justify-end">{row.actions}</div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
