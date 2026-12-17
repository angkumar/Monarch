import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import type { InvoiceDetail, InvoiceDirection, Party } from '@/lib/types';
import { centsToInput, dollarsToCents, formatMoney, formatQuantity, quantityToMilli } from '@/lib/format';
import { Button, Field, Input, Modal, Segmented, Select, Textarea, useToast } from '@/components/ui';

interface ExtractedPrefill {
  vendorName?: string | null;
  invoiceNumber?: string | null;
  issueDate?: string | null;
  dueDate?: string | null;
  taxCents?: number | null;
  lineItems?: Array<{ description: string; quantityMilli: number; unitPriceCents: number }>;
  sourceDocumentId?: string;
  filename?: string;
  direction?: InvoiceDirection;
  warnings?: string[];
}

interface InvoiceFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice?: InvoiceDetail | null;
  prefill?: ExtractedPrefill | null;
  initialDirection?: InvoiceDirection;
  onSaved: (invoiceId: string) => void;
}

interface ItemDraft {
  key: string;
  description: string;
  quantity: string;
  unitPrice: string;
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function blankItem(): ItemDraft {
  return { key: crypto.randomUUID(), description: '', quantity: '1', unitPrice: '' };
}

export function InvoiceForm({ open, onOpenChange, invoice, prefill, initialDirection = 'payable', onSaved }: InvoiceFormProps) {
  const { activeBusinessId, activeBusiness } = useSession();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const [direction, setDirection] = useState<InvoiceDirection>(initialDirection);
  const [number, setNumber] = useState('');
  const [partyId, setPartyId] = useState('');
  const [newPartyName, setNewPartyName] = useState('');
  const [issueDate, setIssueDate] = useState(today());
  const [dueDate, setDueDate] = useState(addDays(today(), 14));
  const [items, setItems] = useState<ItemDraft[]>([blankItem()]);
  const [tax, setTax] = useState('0.00');
  const [notes, setNotes] = useState('');
  const [sourceDocumentId, setSourceDocumentId] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const partiesQuery = useQuery({
    queryKey: ['app', activeBusinessId, 'parties', direction],
    queryFn: () => api<Party[]>(direction === 'receivable' ? '/customers' : '/vendors'),
    enabled: open && Boolean(activeBusinessId),
  });

  const parties = partiesQuery.data ?? [];
  const isEditing = Boolean(invoice);
  const currency = activeBusiness?.currency ?? 'USD';
  const partyLabel = direction === 'payable' ? 'Vendor' : 'Customer';

  useEffect(() => {
    if (!open) return;
    const editing = invoice?.invoice;
    const nextDirection = editing?.direction ?? prefill?.direction ?? initialDirection;
    setDirection(nextDirection);
    setNumber(editing?.number ?? prefill?.invoiceNumber ?? '');
    setPartyId(
      editing
        ? (nextDirection === 'receivable' ? editing.customerId : editing.vendorId) ?? ''
        : '',
    );
    setNewPartyName('');
    const issue = editing?.issueDate ?? prefill?.issueDate ?? today();
    setIssueDate(issue);
    setDueDate(editing?.dueDate ?? prefill?.dueDate ?? addDays(issue, 14));
    setItems(
      editing && invoice
        ? invoice.items.map((item) => ({
            key: item.id,
            description: item.description,
            quantity: formatQuantity(item.quantityMilli),
            unitPrice: centsToInput(item.unitPriceCents),
          }))
        : prefill?.lineItems && prefill.lineItems.length > 0
          ? prefill.lineItems.map((item) => ({
              key: crypto.randomUUID(),
              description: item.description,
              quantity: formatQuantity(item.quantityMilli),
              unitPrice: centsToInput(item.unitPriceCents),
            }))
          : [blankItem()],
    );
    setTax(centsToInput(editing?.taxCents ?? prefill?.taxCents ?? 0));
    setNotes(editing?.notes ?? '');
    setSourceDocumentId(editing?.sourceDocumentId ?? prefill?.sourceDocumentId);
    setError(null);
  }, [open, invoice, prefill, initialDirection]);

  useEffect(() => {
    if (!open || !prefill?.vendorName || invoice) return;
    const matched = parties.find((party) => party.name.toLowerCase() === prefill.vendorName?.toLowerCase());
    if (matched) {
      setPartyId(matched.id);
    } else if (!partyId) {
      setPartyId('__new');
      setNewPartyName(prefill.vendorName);
    }
  }, [open, parties, prefill, invoice, partyId]);

  const totals = useMemo(() => {
    let subtotal = 0;
    for (const item of items) {
      const quantity = quantityToMilli(item.quantity) ?? 0;
      const price = dollarsToCents(item.unitPrice) ?? 0;
      subtotal += Math.round((quantity * price) / 1000);
    }
    const taxCents = dollarsToCents(tax) ?? 0;
    return { subtotal, taxCents, total: subtotal + taxCents };
  }, [items, tax]);

  function updateItem(key: string, patch: Partial<ItemDraft>) {
    setItems((current) => current.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  }

  function handleDirection(next: InvoiceDirection) {
    setDirection(next);
    setPartyId('');
    setNewPartyName('');
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!number.trim()) return setError('Add the invoice number.');
    if (!partyId) return setError(`Choose a ${direction === 'receivable' ? 'customer' : 'vendor'}.`);
    if (partyId === '__new' && !newPartyName.trim()) return setError('Enter the new contact name.');
    if (dueDate < issueDate) return setError('The due date cannot be before the issue date.');
    if (items.length === 0) return setError('Add at least one line item.');
    for (const item of items) {
      if (!item.description.trim()) return setError('Every line item needs a description.');
      if ((quantityToMilli(item.quantity) ?? 0) <= 0) return setError('Every line item needs a quantity above zero.');
      if (dollarsToCents(item.unitPrice) === null) return setError('Enter a valid unit price for every line.');
    }
    if (totals.total <= 0) return setError('The invoice total must be above zero.');

    setSaving(true);
    try {
      let resolvedPartyId = partyId;
      if (partyId === '__new') {
        const created = await api<Party>(direction === 'receivable' ? '/customers' : '/vendors', {
          method: 'POST',
          body: { name: newPartyName.trim() },
        });
        resolvedPartyId = created.id;
      }
      const payload = {
        direction,
        number: number.trim(),
        customerId: direction === 'receivable' ? resolvedPartyId : null,
        vendorId: direction === 'payable' ? resolvedPartyId : null,
        issueDate,
        dueDate,
        taxCents: dollarsToCents(tax) ?? 0,
        notes: notes.trim() || undefined,
        sourceDocumentId: sourceDocumentId ?? null,
        items: items.map((item) => ({
          description: item.description.trim(),
          quantityMilli: quantityToMilli(item.quantity) ?? 0,
          unitPriceCents: dollarsToCents(item.unitPrice) ?? 0,
        })),
      };
      const saved = isEditing
        ? await api<InvoiceDetail>(`/invoices/${invoice?.invoice.id}`, { method: 'PATCH', body: payload })
        : await api<InvoiceDetail>('/invoices', { method: 'POST', body: payload });
      addToast(isEditing ? 'Invoice updated' : 'Invoice created', {
        description: `${saved.invoice.number} · ${formatMoney(saved.invoice.totalCents, activeBusiness?.currency ?? 'USD')}`,
      });
      void queryClient.invalidateQueries({ queryKey: ['app'] });
      onOpenChange(false);
      onSaved(saved.invoice.id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The invoice could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={isEditing ? `Edit invoice ${invoice?.invoice.number}` : 'New invoice'}
      description={
        isEditing
          ? 'Changes recalculate totals and are written to the invoice history.'
          : 'Record a customer invoice or a vendor bill. Totals are recalculated on the server.'
      }
      size="xl"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="primary" onClick={(event) => void submit(event)} loading={saving}>
            {isEditing ? 'Save changes' : 'Create invoice'}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-5">
        {error ? (
          <div className="flex items-start gap-2.5 rounded border border-bad/40 bg-bad/[0.06] px-3.5 py-3 text-[13.5px] font-medium leading-relaxed text-bad">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span role="alert">{error}</span>
          </div>
        ) : null}

        {prefill ? (
          <div className="rounded border border-brass/30 bg-brass-soft px-4 py-3.5">
            <div className="flex items-center gap-2 text-[13.5px] font-semibold text-brass">
              <Sparkles size={15} aria-hidden="true" /> Review extracted fields
            </div>
            <p className="mt-1.5 text-[13px] leading-relaxed text-body">
              {prefill.filename ? `Prepared from ${prefill.filename}. ` : ''}
              Nothing is saved yet. Correct any field against the document before you create the invoice.
            </p>
            {prefill.warnings && prefill.warnings.length > 0 ? (
              <ul className="mt-2 flex flex-col gap-1">
                {prefill.warnings.slice(0, 3).map((warning) => (
                  <li key={warning} className="text-[13px] leading-relaxed text-muted">
                    — {warning}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        <Segmented
          label="Document type"
          items={[
            { id: 'payable', label: 'Vendor bill' },
            { id: 'receivable', label: 'Customer invoice' },
          ]}
          value={direction}
          onChange={(value) => handleDirection(value as InvoiceDirection)}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={partyLabel} htmlFor="invoice-party">
            <Select
              id="invoice-party"
              value={partyId}
              onChange={(event) => {
                setPartyId(event.target.value);
                if (event.target.value !== '__new') setNewPartyName('');
              }}
              required
            >
              <option value="">Select a {direction === 'payable' ? 'vendor' : 'customer'}</option>
              {parties.map((party) => (
                <option key={party.id} value={party.id}>
                  {party.name}
                </option>
              ))}
              <option value="__new">+ Add a new {direction === 'payable' ? 'vendor' : 'customer'}</option>
            </Select>
          </Field>
          {partyId === '__new' ? (
            <Field label="New contact name" htmlFor="invoice-new-party">
              <Input
                id="invoice-new-party"
                value={newPartyName}
                onChange={(event) => setNewPartyName(event.target.value)}
                placeholder={direction === 'payable' ? 'Vendor name' : 'Customer name'}
                required
              />
            </Field>
          ) : (
            <Field label="Invoice number" htmlFor="invoice-number" hint="Use the number printed on the document.">
              <Input
                id="invoice-number"
                value={number}
                onChange={(event) => setNumber(event.target.value)}
                placeholder="INV-1042"
                required
              />
            </Field>
          )}
        </div>

        {partyId === '__new' ? (
          <Field label="Invoice number" htmlFor="invoice-number-new" hint="Use the number printed on the document.">
            <Input
              id="invoice-number-new"
              value={number}
              onChange={(event) => setNumber(event.target.value)}
              placeholder="INV-1042"
              required
            />
          </Field>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Issue date" htmlFor="issue-date">
            <Input id="issue-date" type="date" value={issueDate} onChange={(event) => setIssueDate(event.target.value)} required />
          </Field>
          <Field label="Due date" htmlFor="due-date">
            <Input id="due-date" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} required />
          </Field>
          <Field label={`Tax (${currency})`} htmlFor="tax" optional>
            <Input id="tax" inputMode="decimal" value={tax} onChange={(event) => setTax(event.target.value)} placeholder="0.00" />
          </Field>
        </div>

        <div>
          <div className="mb-1.5 flex items-baseline justify-between">
            <span className="field-label">Line items</span>
            <span className="text-[12.5px] font-medium text-muted">Quantity × unit price</span>
          </div>
          <div className="overflow-hidden rounded border border-line">
            <div className="hidden grid-cols-[minmax(0,1fr)_90px_120px_116px_36px] items-center gap-2.5 border-b border-line bg-surface-2 px-3.5 py-2.5 text-[12px] font-semibold text-muted sm:grid">
              <span>Description</span>
              <span className="text-right">Quantity</span>
              <span className="text-right">Unit price</span>
              <span className="text-right">Amount</span>
              <span />
            </div>
            {items.map((item, index) => {
              const quantity = quantityToMilli(item.quantity) ?? 0;
              const price = dollarsToCents(item.unitPrice) ?? 0;
              const lineTotal = Math.round((quantity * price) / 1000);
              return (
                <div
                  key={item.key}
                  className="grid grid-cols-2 gap-2.5 border-b border-line px-3.5 py-2.5 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_90px_120px_116px_36px] sm:items-center"
                >
                  <Input
                    aria-label={`Description for line ${index + 1}`}
                    value={item.description}
                    onChange={(event) => updateItem(item.key, { description: event.target.value })}
                    placeholder="What was billed?"
                    className="col-span-2 sm:col-span-1"
                    required
                  />
                  <Input
                    aria-label={`Quantity for line ${index + 1}`}
                    inputMode="decimal"
                    value={item.quantity}
                    onChange={(event) => updateItem(item.key, { quantity: event.target.value })}
                    className="text-right"
                    required
                  />
                  <Input
                    aria-label={`Unit price for line ${index + 1}`}
                    inputMode="decimal"
                    value={item.unitPrice}
                    onChange={(event) => updateItem(item.key, { unitPrice: event.target.value })}
                    placeholder="0.00"
                    className="text-right"
                    required
                  />
                  <span className="money self-center text-right text-[13.5px] font-semibold text-ink">{formatMoney(lineTotal, currency)}</span>
                  <button
                    type="button"
                    aria-label={`Remove line ${index + 1}`}
                    className="icon-btn size-9 justify-self-end hover:text-bad"
                    onClick={() => setItems((current) => (current.length === 1 ? current : current.filter((entry) => entry.key !== item.key)))}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => setItems((current) => [...current, blankItem()])}
              className="flex w-full items-center gap-2 bg-surface-2 px-3.5 py-3 text-[13.5px] font-semibold text-muted transition hover:text-ink"
            >
              <Plus size={15} aria-hidden="true" /> Add line item
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_268px] sm:items-start">
          <Field label="Notes" htmlFor="invoice-notes" optional>
            <Textarea
              id="invoice-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Context for the approver, payment terms or a reference."
            />
          </Field>
          <div className="inset px-4 py-4">
            <div className="flex justify-between py-0.5 text-[13.5px]">
              <span className="text-muted">Subtotal</span>
              <span className="money font-medium text-body">{formatMoney(totals.subtotal, currency)}</span>
            </div>
            <div className="mt-1 flex justify-between py-0.5 text-[13.5px]">
              <span className="text-muted">Tax</span>
              <span className="money font-medium text-body">{formatMoney(totals.taxCents, currency)}</span>
            </div>
            <div className="mt-3 flex items-baseline justify-between border-t border-line-strong pt-3">
              <span className="text-[14px] font-semibold text-ink">Total</span>
              <span className="money text-[18px] font-semibold text-ink">{formatMoney(totals.total, currency)}</span>
            </div>
          </div>
        </div>
      </form>
    </Modal>
  );
}
