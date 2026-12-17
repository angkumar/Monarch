import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, History, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '@/lib/api';
import { evidenceStrength, formatDateTime, formatMoney, formatQuantity, formatShortDate, labelize } from '@/lib/format';
import type { Finding } from '@/lib/types';
import {
  Badge,
  Button,
  ClassificationBadge,
  ErrorState,
  FindingStatusBadge,
  SeverityBadge,
  Sheet,
  Skeleton,
  Textarea,
  useToast,
} from '@/components/ui';

interface FindingDetail extends Omit<Finding, 'events'> {
  events: Array<{ id: string; action: string; note: string | null; createdAt: string }>;
}

function Row({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-[13px] text-muted">
        {label}
        {note ? <span className="ml-1.5 text-[12.5px] text-muted">{note}</span> : null}
      </dt>
      <dd className="money text-[13.5px] font-semibold text-ink">{value}</dd>
    </div>
  );
}

export function FindingDrawer({ findingId, onClose, currency }: { findingId: string | null; onClose: () => void; currency: string }) {
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['app', 'finding', findingId],
    queryFn: () => api<FindingDetail>(`/audit/findings/${findingId}`),
    enabled: Boolean(findingId),
  });

  useEffect(() => {
    if (findingId) {
      setNote('');
      setError(null);
    }
  }, [findingId]);

  const update = useMutation({
    mutationFn: ({ status }: { status: string }) =>
      api(`/audit/findings/${findingId}`, {
        method: 'PATCH',
        body: { status, note: note.trim() || undefined },
      }),
    onSuccess: (_, variables) => {
      addToast(`Finding ${variables.status}`, {
        description:
          variables.status === 'investigating'
            ? 'The status change is recorded in the finding trail.'
            : 'The decision and its note are saved to the finding trail.',
      });
      setNote('');
      void queryClient.invalidateQueries({ queryKey: ['app'] });
      void query.refetch();
    },
    onError: (caught: Error) => setError(caught.message),
  });

  const finding = query.data;
  const match = finding?.evidence?.match as Record<string, any> | undefined;
  const duplicate = finding?.evidence?.duplicateOf as Record<string, any> | undefined;
  const documentation = finding?.evidence?.documentation as Record<string, any> | undefined;
  const compared = (finding?.evidence?.comparedRecords ?? []) as Array<{ type: string; label: string }>;
  const isClosed = finding?.status === 'resolved' || finding?.status === 'dismissed';
  const noteReady = note.trim().length >= 3;

  const difference =
    finding?.expectedCents !== null && finding?.expectedCents !== undefined && finding?.actualCents !== null && finding?.actualCents !== undefined
      ? finding.actualCents - finding.expectedCents
      : finding?.differenceCents ?? null;
  const billedAbove = difference !== null && difference > 0;

  return (
    <Sheet
      open={Boolean(findingId)}
      onOpenChange={(open) => !open && onClose()}
      wide
      title={finding?.title ?? 'Reading the finding'}
      description={
        finding ? (
          <span className="flex flex-wrap items-center gap-1.5">
            <SeverityBadge severity={finding.severity} />
            <ClassificationBadge classification={finding.classification} />
            <FindingStatusBadge status={finding.status} />
            <span
              className="text-[12.5px] font-medium text-muted"
              title="How directly the records support this finding. Not a likelihood of fraud."
            >
              Evidence strength: {evidenceStrength(finding.confidence)}
            </span>
          </span>
        ) : (
          'The evidence is loading.'
        )
      }
      footer={
        finding ? (
          isClosed ? (
            <>
              <Button variant="ghost" onClick={onClose}>
                Close
              </Button>
              <Button variant="secondary" onClick={() => update.mutate({ status: 'open' })} loading={update.isPending}>
                Reopen finding
              </Button>
            </>
          ) : (
            <>
              {finding.status === 'open' ? (
                <Button variant="ghost" onClick={() => update.mutate({ status: 'investigating' })} loading={update.isPending}>
                  Mark as investigating
                </Button>
              ) : null}
              <Button
                variant="danger"
                onClick={() => update.mutate({ status: 'dismissed' })}
                disabled={!noteReady}
                title={noteReady ? 'Dismiss with this note' : 'Add a note first'}
                loading={update.isPending}
              >
                Dismiss
              </Button>
              <Button
                variant="primary"
                onClick={() => update.mutate({ status: 'resolved' })}
                disabled={!noteReady}
                title={noteReady ? 'Resolve with this note' : 'Add a note first'}
                loading={update.isPending}
              >
                Resolve
              </Button>
            </>
          )
        ) : null
      }
    >
      {query.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : query.error || !finding ? (
        <ErrorState message={query.error instanceof Error ? query.error.message : 'Finding not found.'} onRetry={() => void query.refetch()} />
      ) : (
        <div className="flex flex-col gap-6">
          {error ? (
            <div className="rounded border border-bad/40 bg-bad/[0.06] px-3.5 py-3 text-[13.5px] font-medium leading-relaxed text-bad" role="alert">
              {error}
            </div>
          ) : null}

          {/* The difference: approved against billed. */}
          <section aria-labelledby="difference-heading">
            <div className="flex items-baseline justify-between gap-3 border-b border-line-strong pb-2.5">
              <h3 id="difference-heading" className="text-[13px] font-semibold text-muted">
                Difference
              </h3>
              {finding.invoice ? (
                <Link to={`/app/invoices/${finding.invoice.id}`} className="flex items-center gap-1.5 text-[13px] font-semibold text-brand hover:underline">
                  Invoice {finding.invoice.number} <ArrowUpRight size={14} aria-hidden="true" />
                </Link>
              ) : null}
            </div>

            <div className="mt-3.5 grid grid-cols-2 divide-x divide-line border border-line sm:grid-cols-3">
              <div className="px-3.5 py-3.5">
                <div className="text-[12.5px] font-semibold text-muted">Approved or expected</div>
                <div className="money mt-1.5 text-[17px] font-semibold text-ink">
                  {finding.expectedCents === null ? '—' : formatMoney(finding.expectedCents, currency)}
                </div>
              </div>
              <div className="px-3.5 py-3.5">
                <div className="text-[12.5px] font-semibold text-muted">Billed</div>
                <div className="money mt-1.5 text-[17px] font-semibold text-ink">
                  {finding.actualCents === null ? '—' : formatMoney(finding.actualCents, currency)}
                </div>
              </div>
              <div className="col-span-2 border-t border-line bg-bad/[0.04] px-3.5 py-3.5 sm:col-span-1 sm:border-t-0">
                <div className="text-[12.5px] font-semibold text-muted">{finding.expectedCents === null ? 'Amount in question' : 'Variance'}</div>
                <div className="money mt-1.5 text-[18px] font-semibold text-bad">
                  {difference === null
                    ? '—'
                    : finding.expectedCents === null
                      ? formatMoney(Math.abs(difference), currency)
                      : `${billedAbove ? '+' : ''}${formatMoney(difference, currency)}`}
                </div>
                <div className="mt-1 text-[12.5px] font-medium text-muted">
                  {difference === null
                    ? 'Not quantified'
                    : finding.expectedCents === null
                      ? 'no approved amount to compare'
                      : billedAbove
                        ? 'billed above approved'
                        : 'billed below approved'}
                </div>
              </div>
            </div>

            {finding.invoice ? (
              <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-muted">
                <span>{finding.invoice.counterparty}</span>
                <span aria-hidden="true">·</span>
                <span>issued {formatShortDate(finding.invoice.issueDate)}</span>
                <span aria-hidden="true">·</span>
                <span className="money">total {formatMoney(finding.invoice.totalCents, currency)}</span>
              </p>
            ) : (
              <p className="mt-3 text-[13px] text-muted">The invoice on this finding was removed.</p>
            )}
          </section>

          <section aria-labelledby="reason-heading">
            <h3 id="reason-heading" className="border-b border-line-strong pb-2.5 text-[13px] font-semibold text-muted">
              Why this was flagged
            </h3>
            <p className="mt-3.5 text-[14.5px] leading-[1.65] text-body">{finding.explanation}</p>
          </section>

          {match ? (
            <section aria-labelledby="compared-heading">
              <h3 id="compared-heading" className="border-b border-line-strong pb-2.5 text-[13px] font-semibold text-muted">
                What was compared
              </h3>
              <div className="mt-3 border border-line">
                <div className="grid grid-cols-[1.4fr_1fr_1fr] gap-2 bg-surface-2 px-3.5 py-2.5 text-[12px] font-semibold text-muted">
                  <span>Line</span>
                  <span className="text-right">Approved</span>
                  <span className="text-right">Billed</span>
                </div>
                <div className="grid grid-cols-[1.4fr_1fr_1fr] items-baseline gap-2 px-3.5 py-3 text-[13.5px]">
                  <span className="min-w-0 truncate font-medium text-body">{match.description}</span>
                  <span className="money text-right text-muted">
                    {match.approvedQuantityMilli !== undefined
                      ? `${formatQuantity(match.approvedQuantityMilli)} units`
                      : match.agreedUnitPriceCents !== undefined
                        ? formatMoney(match.agreedUnitPriceCents, currency)
                        : match.benchmarkUnitPriceCents !== undefined
                          ? formatMoney(match.benchmarkUnitPriceCents, currency)
                          : '—'}
                  </span>
                  <span className="money text-right font-medium text-ink">
                    {match.quantityMilli !== undefined
                      ? `${formatQuantity(match.quantityMilli)} units`
                      : match.actualUnitPriceCents !== undefined
                        ? formatMoney(match.actualUnitPriceCents, currency)
                        : '—'}
                  </span>
                </div>
                {match.evidenceLabel || match.comparison ? (
                  <div className="border-t border-line bg-surface-2 px-3.5 py-2.5 text-[12.5px] text-muted">
                    Compared with {match.evidenceLabel ?? match.comparison}
                    {match.similarity !== undefined ? ` · description match ${Math.round(match.similarity * 100)}%` : ''}
                  </div>
                ) : null}
              </div>
            </section>
          ) : null}

          <section aria-labelledby="next-heading">
            <div className="rounded border border-line border-l-2 border-l-brass bg-brass-soft/60 px-4 py-3.5">
              <h3 id="next-heading" className="text-[13px] font-semibold text-brass">
                Suggested next step
              </h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-body">{finding.recommendation}</p>
            </div>
          </section>

          {duplicate ? (
            <section aria-labelledby="duplicate-heading">
              <h3 id="duplicate-heading" className="border-b border-line-strong pb-2.5 text-[13px] font-semibold text-muted">
                Possible duplicate
              </h3>
              <div className="mt-3 rounded border border-line bg-surface-2 px-4 py-3.5 text-[13.5px] leading-relaxed text-body">
                The other record is <span className="mono">{duplicate.number}</span>, issued {formatShortDate(duplicate.issueDate)}, total{' '}
                {formatMoney(duplicate.totalCents, currency)}.
              </div>
            </section>
          ) : null}

          {documentation ? (
            <section aria-labelledby="docs-heading">
              <h3 id="docs-heading" className="border-b border-line-strong pb-2.5 text-[13px] font-semibold text-muted">
                Documentation checked
              </h3>
              <dl className="mt-1 grid grid-cols-2 gap-x-6">
                {[
                  ['Purchase orders', documentation.purchaseOrdersChecked],
                  ['Contracts', documentation.contractsChecked],
                  ['Work records', documentation.workRecordsChecked],
                  ['Invoice files', documentation.uploadedInvoiceFiles],
                ].map(([label, value]) => (
                  <Row key={String(label)} label={String(label)} value={String(value ?? 0)} />
                ))}
              </dl>
            </section>
          ) : null}

          {compared.length > 0 ? (
            <section aria-labelledby="records-heading">
              <h3 id="records-heading" className="border-b border-line-strong pb-2.5 text-[13px] font-semibold text-muted">
                Records behind this finding
              </h3>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {compared.map((record, index) => (
                  <Badge key={`${record.type}-${index}`} tone="neutral">
                    {record.label || labelize(record.type)}
                  </Badge>
                ))}
              </div>
            </section>
          ) : null}

          <section aria-labelledby="decision-heading">
            <h3 id="decision-heading" className="border-b border-line-strong pb-2.5 text-[13px] font-semibold text-muted">
              Your decision
            </h3>
            {isClosed ? (
              <div className="mt-3.5">
                <div className="flex items-center gap-2.5">
                  <FindingStatusBadge status={finding.status} />
                  <span className="text-[12.5px] text-muted">{formatDateTime(finding.resolvedAt)}</span>
                </div>
                <p className="mt-2.5 text-[13.5px] leading-relaxed text-body">{finding.resolutionNote ?? 'No note was saved.'}</p>
              </div>
            ) : (
              <>
                <p className="mt-2.5 text-[13px] leading-relaxed text-muted">
                  A note is required to resolve or dismiss. This is a reconciliation decision, not a determination of fraud — record what you verified.
                </p>
                <Textarea
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="For example: Confirmed with the vendor by phone. A credit note for $595 will be issued against INV-2041."
                  className="mt-3 min-h-[104px] text-[14px]"
                  maxLength={1000}
                  aria-label="Decision note"
                />
                <div className="mt-1.5 flex items-center justify-between text-[12.5px] text-muted">
                  <span>{noteReady ? 'Ready to resolve or dismiss.' : 'Enter at least 3 characters.'}</span>
                  <span className="money">{note.length}/1000</span>
                </div>
              </>
            )}
          </section>

          <section aria-labelledby="trail-heading">
            <h3 id="trail-heading" className="flex items-center gap-2 border-b border-line-strong pb-2.5 text-[13px] font-semibold text-muted">
              <History size={15} aria-hidden="true" /> Finding trail
            </h3>
            <div className="mt-3.5">
              {finding.events.length === 0 ? (
                <p className="text-[13px] text-muted">No events recorded yet.</p>
              ) : (
                <ol className="border-l border-line pl-3.5">
                  {finding.events.map((event) => (
                    <li key={event.id} className="relative pb-4 last:pb-0">
                      <span className="absolute -left-[17px] top-2 size-1.5 rounded-full bg-line-strong" aria-hidden="true" />
                      <div className="text-[13.5px] font-medium text-ink">{labelize(event.action.replace(':', ' · '))}</div>
                      <div className="mt-0.5 text-[12.5px] text-muted">{formatDateTime(event.createdAt)}</div>
                      {event.note ? <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{event.note}</p> : null}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </section>

          <p className="flex items-start gap-2 border-t border-line pt-3.5 text-[12.5px] leading-relaxed text-muted">
            <ShieldAlert size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
            Evidence strength shows how directly the records support a finding, not a likelihood of fraud. A finding compares records; it does not accuse a vendor or a person.
          </p>
        </div>
      )}
    </Sheet>
  );
}
