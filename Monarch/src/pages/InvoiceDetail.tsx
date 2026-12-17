import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  Paperclip,
  PlayCircle,
  Plus,
  Receipt,
  ScanSearch,
  Trash2,
  Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, uploadDocument } from '@/lib/api';
import { useSession } from '@/lib/session';
import { formatDate, formatDateTime, formatMoney, formatQuantity, labelize } from '@/lib/format';
import type { InvoiceDetail as InvoiceDetailType } from '@/lib/types';
import { InvoiceForm } from '@/components/invoice/InvoiceForm';
import { PaymentForm } from '@/components/invoice/PaymentForm';
import {
  Badge,
  Button,
  ClassificationBadge,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FindingStatusBadge,
  IconButton,
  InvoiceStatusBadge,
  PageHeader,
  Panel,
  PanelHeader,
  ProgressBar,
  SeverityBadge,
  Skeleton,
  useToast,
} from '@/components/ui';

function termDays(issueDate: string, dueDate: string): number {
  const days = Math.round((Date.parse(`${dueDate}T00:00:00Z`) - Date.parse(`${issueDate}T00:00:00Z`)) / 86_400_000);
  return Number.isFinite(days) ? days : 0;
}

export default function InvoiceDetail() {
  const { invoiceId: id } = useParams<{ invoiceId: string }>();
  const { activeBusinessId, activeBusiness, role } = useSession();
  const currency = activeBusiness?.currency ?? 'USD';
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [voidOpen, setVoidOpen] = useState(false);
  const [paymentToDelete, setPaymentToDelete] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const query = useQuery({
    queryKey: ['app', activeBusinessId, 'invoice', id],
    queryFn: () => api<InvoiceDetailType>(`/invoices/${id}`),
    enabled: Boolean(activeBusinessId && id),
  });

  const audit = useMutation({
    mutationFn: () => api('/audit/run', { method: 'POST', body: { invoiceId: id } }),
    onSuccess: () => {
      addToast('Audit complete', { description: 'The invoice was compared with its supporting records.' });
      void queryClient.invalidateQueries({ queryKey: ['app'] });
    },
    onError: (error: Error) => addToast('Audit did not run', { tone: 'error', description: error.message }),
  });

  const voidInvoice = useMutation({
    mutationFn: () => api(`/invoices/${id}/void`, { method: 'POST' }),
    onSuccess: () => {
      setVoidOpen(false);
      addToast('Invoice voided');
      void queryClient.invalidateQueries({ queryKey: ['app'] });
    },
    onError: (error: Error) => addToast('Could not void the invoice', { tone: 'error', description: error.message }),
  });

  const deletePayment = useMutation({
    mutationFn: (paymentId: string) => api(`/invoices/${id}/payments/${paymentId}`, { method: 'DELETE' }),
    onSuccess: () => {
      setPaymentToDelete(null);
      addToast('Payment removed');
      void queryClient.invalidateQueries({ queryKey: ['app'] });
    },
    onError: (error: Error) => addToast('Could not remove the payment', { tone: 'error', description: error.message }),
  });

  async function attachFile(file: File | undefined) {
    if (!file || !id) return;
    setUploading(true);
    try {
      await uploadDocument(file, { kind: 'invoice', invoiceId: id });
      addToast('Document attached', { description: file.name });
      void queryClient.invalidateQueries({ queryKey: ['app'] });
    } catch (error) {
      addToast('Upload failed', { tone: 'error', description: error instanceof Error ? error.message : undefined });
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  if (query.isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-4 w-28" />
        <Panel className="p-6">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="mt-3 h-3 w-64" />
        </Panel>
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
          <Panel className="p-6">
            <Skeleton className="h-40 w-full" />
          </Panel>
          <Panel className="p-6">
            <Skeleton className="h-52 w-full" />
          </Panel>
        </div>
      </div>
    );
  }

  if (query.error || !query.data) {
    return (
      <div className="flex flex-col gap-6">
        <Link to="/app/invoices" className="flex w-fit items-center gap-2 text-[13px] font-medium text-muted hover:text-ink">
          <ArrowLeft size={13} aria-hidden="true" /> Invoices
        </Link>
        <ErrorState
          message={query.error instanceof Error ? query.error.message : 'Invoice not found.'}
          onRetry={() => void query.refetch()}
        />
      </div>
    );
  }

  const { invoice, items, payments, findings, documents, history } = query.data;
  const canManage = role === 'owner' || role === 'admin';
  const editable = invoice.status !== 'void';
  const terms = termDays(invoice.issueDate, invoice.dueDate);
  const paidShare = invoice.totalCents > 0 ? (invoice.paidCents / invoice.totalCents) * 100 : 0;
  const sourceDocument = documents.find((document) => document.id === invoice.sourceDocumentId) ?? null;
  const openFindings = findings.filter((finding) => finding.status === 'open' || finding.status === 'investigating').length;

  return (
    <div className="flex flex-col gap-6">
      <Link to="/app/invoices" className="flex w-fit items-center gap-2 text-[13px] font-medium text-muted transition hover:text-ink">
        <ArrowLeft size={15} aria-hidden="true" /> Invoices
      </Link>

      <PageHeader
        title={invoice.number}
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <span className="text-body">{invoice.counterpartyName}</span>
            <span className="text-dim">·</span>
            <span>{invoice.direction === 'receivable' ? 'Customer invoice' : 'Vendor bill'}</span>
            <span className="text-dim">·</span>
            <InvoiceStatusBadge status={invoice.paymentStatus} />
            {invoice.isOverdue ? <span className="text-bad">{invoice.daysOverdue} {invoice.daysOverdue === 1 ? 'day' : 'days'} overdue</span> : null}
            {invoice.status === 'void' ? <Badge>Void</Badge> : null}
          </span>
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => setEditOpen(true)} disabled={!editable}>
              Edit
            </Button>
            {invoice.balanceCents > 0 && invoice.status !== 'void' ? (
              <Button variant="secondary" onClick={() => setPaymentOpen(true)}>
                <Receipt size={16} aria-hidden="true" /> Record payment
              </Button>
            ) : null}
            {invoice.direction === 'payable' ? (
              <Button variant="secondary" onClick={() => audit.mutate()} loading={audit.isPending}>
                <PlayCircle size={16} aria-hidden="true" /> Run audit
              </Button>
            ) : null}
            <Button variant="primary" onClick={() => fileInput.current?.click()} loading={uploading}>
              <Upload size={16} aria-hidden="true" /> Attach file
            </Button>
            <input
              ref={fileInput}
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              className="sr-only"
              aria-label="Attach a document to this invoice"
              onChange={(event) => void attachFile(event.target.files?.[0])}
            />
          </>
        }
      />

      {invoice.openFindingCount > 0 ? (
        <div className="flex flex-wrap items-start gap-3 rounded border border-warn/35 bg-warn/[0.06] px-4 py-3.5 text-[13.5px] font-medium leading-relaxed text-body">
          <ScanSearch size={17} className="mt-0.5 shrink-0 text-warn" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            {invoice.openFindingCount} open audit {invoice.openFindingCount === 1 ? 'finding is' : 'findings are'} linked to this
            invoice. Review the difference before you pay or close it.
          </span>
          <Link to={`/app/audit?invoice=${invoice.id}`} className="shrink-0 font-semibold text-warn hover:underline">
            Review findings
          </Link>
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <Panel className="overflow-hidden">
            <PanelHeader
              title="Line items"
              description={`${items.length} ${items.length === 1 ? 'line' : 'lines'} · quantities and prices are stored exactly as entered`}
            />
            <div className="overflow-x-auto">
              <table className="data-table">
                <caption className="sr-only">Line items on invoice {invoice.number}</caption>
                <thead>
                  <tr>
                    <th scope="col">Description</th>
                    <th scope="col" className="num">
                      Quantity
                    </th>
                    <th scope="col" className="num">
                      Unit price
                    </th>
                    <th scope="col" className="num">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="text-body">{item.description}</td>
                      <td className="num">
                        <span className="mono text-[13px] text-muted">{formatQuantity(item.quantityMilli)}</span>
                      </td>
                      <td className="num">
                        <span className="text-muted">{formatMoney(item.unitPriceCents, currency)}</span>
                      </td>
                      <td className="num">{formatMoney(item.lineTotalCents, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end border-t border-line bg-surface-2 px-4 py-3">
              <div className="w-full max-w-[300px]">
                <div className="flex justify-between py-1 text-[13.5px]">
                  <span className="text-muted">Subtotal</span>
                  <span className="money font-medium text-body">{formatMoney(invoice.subtotalCents, currency)}</span>
                </div>
                <div className="flex justify-between py-1 text-[13.5px]">
                  <span className="text-muted">Tax</span>
                  <span className="money font-medium text-body">{formatMoney(invoice.taxCents, currency)}</span>
                </div>
                <div className="mt-2 flex items-baseline justify-between border-t border-line-strong pt-3">
                  <span className="text-[14px] font-semibold text-ink">Total</span>
                  <span className="money text-[19px] font-semibold text-ink">{formatMoney(invoice.totalCents, currency)}</span>
                </div>
              </div>
            </div>
          </Panel>

          <Panel className="overflow-hidden">
            <PanelHeader
              title="Payments"
              description="Recorded against this invoice. Payments drive revenue and the remaining balance."
              action={
                invoice.balanceCents > 0 && invoice.status !== 'void' ? (
                  <Button variant="secondary" size="sm" onClick={() => setPaymentOpen(true)}>
                    <Plus size={14} aria-hidden="true" /> Record
                  </Button>
                ) : null
              }
            />
            {payments.length === 0 ? (
              <EmptyState
                compact
                icon={Receipt}
                title="No payments recorded"
                description="Record a payment when money arrives. The balance updates immediately."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">Date</th>
                      <th scope="col">Method</th>
                      <th scope="col">Reference</th>
                      <th scope="col" className="num">
                        Amount
                      </th>
                      <th scope="col">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((payment) => (
                      <tr key={payment.id}>
                        <td className="whitespace-nowrap">
                          <span className="text-[13.5px] font-medium text-ink">{formatDate(payment.paidAt)}</span>
                        </td>
                        <td>
                          <span className="text-[13.5px] text-body">{payment.method ?? '—'}</span>
                        </td>
                        <td>
                          <span className="text-[13px] text-muted">{payment.reference ?? '—'}</span>
                        </td>
                        <td className="num">
                          <span className="money text-good">{formatMoney(payment.amountCents, currency)}</span>
                        </td>
                        <td className="actions">
                          {canManage ? (
                            <span className="row-actions">
                              <IconButton
                                label={`Remove payment from ${formatDate(payment.paidAt)}`}
                                className="hover:text-bad"
                                onClick={() => setPaymentToDelete(payment.id)}
                              >
                                <Trash2 size={15} />
                              </IconButton>
                            </span>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5">
              <span className="text-[12.5px] text-muted">
                {payments.length} {payments.length === 1 ? 'payment' : 'payments'} recorded
              </span>
              <span className="text-[13px] text-muted">
                Paid <span className="money font-medium text-ink">{formatMoney(invoice.paidCents, currency)}</span>
                <span className="px-1.5 text-dim">of</span>
                <span className="money text-ink">{formatMoney(invoice.totalCents, currency)}</span>
              </span>
            </div>
          </Panel>

          <Panel className="overflow-hidden">
            <PanelHeader
              title="Reconciliation"
              description="Differences between this invoice and the records that approved the work."
              action={
                invoice.direction === 'payable' ? (
                  <Button variant="ghost" size="sm" onClick={() => audit.mutate()} loading={audit.isPending}>
                    <PlayCircle size={14} aria-hidden="true" /> Run audit
                  </Button>
                ) : null
              }
            />
            {findings.length === 0 ? (
              <EmptyState
                compact
                icon={ScanSearch}
                title={invoice.direction === 'receivable' ? 'No audit applies' : 'No findings on this bill'}
                description={
                  invoice.direction === 'receivable'
                    ? 'Customer invoices are not matched against vendor evidence.'
                    : 'Run the audit after you add a purchase order, contract or approved work record.'
                }
              />
            ) : (
              <div>
                {findings.map((finding) => (
                  <Link
                    key={finding.id}
                    to={`/app/audit?finding=${finding.id}`}
                    className="flex items-start justify-between gap-4 border-b border-line px-4 py-3 transition last:border-b-0 hover:bg-surface-2"
                  >
                    <span className="min-w-0">
                      <span className="block text-[13.5px] font-semibold leading-snug text-ink">{finding.title}</span>
                      <span className="mt-2 flex flex-wrap gap-1.5">
                        <SeverityBadge severity={finding.severity} />
                        <ClassificationBadge classification={finding.classification} />
                        <FindingStatusBadge status={finding.status} />
                      </span>
                    </span>
                    {finding.differenceCents ? (
                      <span className="money shrink-0 text-[14px] font-semibold text-bad">
                        {formatMoney(Math.abs(finding.differenceCents), currency, { showCents: false })}
                      </span>
                    ) : null}
                  </Link>
                ))}
              </div>
            )}
          </Panel>

          <div className="grid gap-4 md:grid-cols-2">
            <Panel className="overflow-hidden">
              <PanelHeader
                title="Documents"
                description="Stored files linked to this invoice."
                action={
                  <Button variant="ghost" size="sm" onClick={() => fileInput.current?.click()} loading={uploading}>
                    <Upload size={14} aria-hidden="true" /> Attach
                  </Button>
                }
              />
              {documents.length === 0 ? (
                <EmptyState
                  compact
                  icon={Paperclip}
                  title="No files attached"
                  description="Attach the original PDF or image so the invoice can be checked later."
                />
              ) : (
                <div>
                  {documents.map((document) => (
                    <div key={document.id} className="flex items-center gap-2.5 border-b border-line px-4 py-2.5 last:border-b-0">
                      <FileText size={16} className="shrink-0 text-muted" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <a
                          href={`${document.downloadUrl}?businessId=${encodeURIComponent(activeBusinessId ?? '')}`}
                          target="_blank"
                          rel="noreferrer"
                          className="block truncate text-[13.5px] font-medium text-ink hover:underline"
                        >
                          {document.filename}
                        </a>
                        <span className="text-[12.5px] text-muted">
                          {(document.sizeBytes / 1024).toFixed(0)} KB · {labelize(document.extractionStatus)}
                        </span>
                      </div>
                      {document.id === invoice.sourceDocumentId ? <Badge tone="gold">Source</Badge> : null}
                    </div>
                  ))}
                </div>
              )}
            </Panel>

            <Panel className="flex flex-col">
              <PanelHeader title="Notes" description="Context that does not fit in a field." />
              <div className="px-4 py-3">
                {invoice.notes ? (
                  <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-body">{invoice.notes}</p>
                ) : (
                  <p className="text-[13px] text-muted">No notes on this invoice. Use Edit to add context for the approver.</p>
                )}
              </div>
            </Panel>
          </div>

          <Panel className="overflow-hidden">
            <PanelHeader title="History" description="Durable actions recorded for this invoice." />
            {history.length === 0 ? (
              <p className="px-4 py-4 text-[13px] text-muted">No history events recorded.</p>
            ) : (
              <div className="max-h-[300px] overflow-y-auto px-4 py-3">
                <div className="border-l border-line pl-3.5">
                  {history.map((event) => (
                    <div key={event.id} className="relative pb-3.5 last:pb-0">
                      <span className="absolute -left-[17px] top-[5px] size-1.5 rounded-full border border-surface bg-line-strong" />
                      <div className="text-[13.5px] font-medium text-body">{labelize(event.action.replace(/[._]/g, ' '))}</div>
                      <div className="text-[12.5px] text-muted">{formatDateTime(event.createdAt)}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Panel>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <Panel className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[13px] font-semibold text-muted">Balance due</span>
              <InvoiceStatusBadge status={invoice.paymentStatus} />
            </div>
            <div className="money mt-3 text-[28px] font-semibold leading-none tracking-[-0.02em] text-ink">
              {formatMoney(invoice.balanceCents, currency)}
            </div>
            <div className="mt-3.5">
              <ProgressBar value={paidShare} tone={invoice.balanceCents === 0 ? 'good' : 'gold'} />
              <div className="mt-2 flex justify-between text-[12.5px] text-muted">
                <span>
                  Paid <span className="money text-muted">{formatMoney(invoice.paidCents, currency)}</span>
                </span>
                <span>
                  Total <span className="money text-muted">{formatMoney(invoice.totalCents, currency)}</span>
                </span>
              </div>
            </div>
            {invoice.balanceCents > 0 && invoice.status !== 'void' ? (
              <Button className="mt-4 w-full" variant="secondary" onClick={() => setPaymentOpen(true)}>
                <Receipt size={16} aria-hidden="true" /> Record payment
              </Button>
            ) : invoice.balanceCents === 0 ? (
              <div className="mt-4 flex items-center gap-2 rounded border border-good/30 bg-good/[0.06] px-3 py-2.5 text-[13px] font-medium text-good">
                <CheckCircle2 size={15} aria-hidden="true" /> Fully paid. Nothing is outstanding.
              </div>
            ) : null}
            {canManage && invoice.status !== 'void' ? (
              <button
                type="button"
                className="mt-3.5 w-full rounded py-1.5 text-center text-[13px] font-medium text-muted transition hover:text-bad"
                onClick={() => setVoidOpen(true)}
              >
                Void this invoice
              </button>
            ) : null}
          </Panel>

          <Panel className="overflow-hidden">
            <PanelHeader title="Dates and terms" />
            <dl className="divide-y divide-line px-4 text-[13.5px]">
              <div className="flex items-baseline justify-between gap-3 py-2.5">
                <dt className="font-medium text-muted">Issued</dt>
                <dd className="money text-body">{formatDate(invoice.issueDate)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 py-2.5">
                <dt className="font-medium text-muted">Due</dt>
                <dd className={invoice.isOverdue ? 'money text-bad' : 'money text-body'}>{formatDate(invoice.dueDate)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 py-2.5">
                <dt className="font-medium text-muted">Terms</dt>
                <dd className="text-body">
                  {terms > 0 ? `Net ${terms} days` : 'Due on issue'}
                  {invoice.isOverdue ? <span className="ml-1.5 text-[12.5px] font-medium text-bad">({invoice.daysOverdue}d late)</span> : null}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 py-2.5">
                <dt className="font-medium text-muted">Currency</dt>
                <dd className="money text-body">{invoice.currency}</dd>
              </div>
            </dl>
          </Panel>

          <Panel className="overflow-hidden">
            <PanelHeader title="Source document" />
            <div className="px-4 py-3">
              {sourceDocument ? (
                <div className="flex items-start gap-2.5">
                  <FileText size={16} className="mt-0.5 shrink-0 text-brass" aria-hidden="true" />
                  <div className="min-w-0">
                    <a
                      href={`${sourceDocument.downloadUrl}?businessId=${encodeURIComponent(activeBusinessId ?? '')}`}
                      target="_blank"
                      rel="noreferrer"
                      className="block truncate text-[13.5px] font-medium text-ink hover:underline"
                    >
                      {sourceDocument.filename}
                    </a>
                    <p className="mt-1 text-[12.5px] text-muted">
                      {(sourceDocument.sizeBytes / 1024).toFixed(0)} KB · {labelize(sourceDocument.extractionStatus)}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-[13px] leading-relaxed text-muted">
                  No source document is attached. Attach the original so a later reviewer can compare it with these fields.
                </p>
              )}
            </div>
          </Panel>

          <Panel className="overflow-hidden">
            <PanelHeader title="Reconciliation" />
            <div className="px-4 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[13.5px] font-medium text-muted">Open findings</span>
                <span className={openFindings > 0 ? 'money text-[17px] font-semibold text-warn' : 'money text-[17px] font-semibold text-ink'}>
                  {openFindings}
                </span>
              </div>
              <p className="mt-2 text-[12.5px] leading-relaxed text-muted">
                {invoice.direction === 'receivable'
                  ? 'Customer invoices are not checked against vendor evidence.'
                  : openFindings > 0
                    ? 'A difference is a question, not a conclusion. Review the evidence before deciding.'
                    : 'No open differences between this bill and its supporting records.'}
              </p>
              {findings.length > 0 ? (
                <Link
                  to={`/app/audit?invoice=${invoice.id}`}
                  className="mt-2.5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand hover:underline"
                >
                  Review all findings
                </Link>
              ) : null}
            </div>
          </Panel>
        </div>
      </div>

      <InvoiceForm
        open={editOpen}
        onOpenChange={setEditOpen}
        invoice={query.data}
        onSaved={() => {
          setEditOpen(false);
          void queryClient.invalidateQueries({ queryKey: ['app'] });
        }}
      />
      <PaymentForm
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
        invoice={invoice}
        onSaved={() => void queryClient.invalidateQueries({ queryKey: ['app'] })}
      />
      <ConfirmDialog
        open={voidOpen}
        onOpenChange={setVoidOpen}
        title={`Void invoice ${invoice.number}?`}
        description="The invoice stays in the audit trail but no longer counts toward outstanding balances. Remove payments first."
        confirmLabel="Void invoice"
        destructive
        onConfirm={() => voidInvoice.mutate()}
        loading={voidInvoice.isPending}
      />
      <ConfirmDialog
        open={Boolean(paymentToDelete)}
        onOpenChange={(open) => !open && setPaymentToDelete(null)}
        title="Remove this payment?"
        description="Revenue and the invoice balance will be recalculated. The removal is recorded in the audit log."
        confirmLabel="Remove payment"
        destructive
        onConfirm={() => paymentToDelete && deletePayment.mutate(paymentToDelete)}
        loading={deletePayment.isPending}
      />
    </div>
  );
}
