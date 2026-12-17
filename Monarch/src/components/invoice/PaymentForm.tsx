import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { centsToInput, dollarsToCents, formatMoney } from '@/lib/format';
import type { Invoice } from '@/lib/types';
import { Button, Field, Input, Modal, Select, useToast } from '@/components/ui';

export function PaymentForm({
  open,
  onOpenChange,
  invoice,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: Pick<Invoice, 'id' | 'number' | 'totalCents' | 'paidCents' | 'balanceCents' | 'currency'> | null;
  onSaved?: () => void;
}) {
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const [amount, setAmount] = useState('0.00');
  const [paidAt, setPaidAt] = useState(new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState('Bank transfer');
  const [reference, setReference] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !invoice) return;
    setAmount(centsToInput(invoice.balanceCents));
    setPaidAt(new Date().toISOString().slice(0, 10));
    setReference('');
    setError(null);
  }, [open, invoice]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!invoice) return;
    const cents = dollarsToCents(amount);
    if (cents === null || cents <= 0) return setError('Enter a payment amount above zero.');
    if (cents > invoice.balanceCents) return setError('The payment is above the remaining balance.');
    setSaving(true);
    setError(null);
    try {
      await api(`/invoices/${invoice.id}/payments`, {
        method: 'POST',
        body: {
          amountCents: cents,
          paidAt,
          method: method || undefined,
          reference: reference.trim() || undefined,
        },
      });
      addToast('Payment recorded', {
        description: `${formatMoney(cents, invoice.currency)} against ${invoice.number}.`,
      });
      void queryClient.invalidateQueries({ queryKey: ['app'] });
      onOpenChange(false);
      onSaved?.();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The payment could not be recorded.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={`Record a payment${invoice ? ` · ${invoice.number}` : ''}`}
      description="The payment updates revenue and the remaining balance immediately. It is recorded in the audit log."
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="primary" onClick={(event) => void submit(event)} loading={saving}>
            Record payment
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        {invoice ? (
          <div className="inset flex items-baseline justify-between gap-4 px-4 py-3.5">
            <div>
              <div className="text-[13px] font-semibold text-muted">Remaining balance</div>
              <div className="money mt-1 text-[24px] font-semibold leading-tight tracking-[-0.02em] text-ink">
                {formatMoney(invoice.balanceCents, invoice.currency)}
              </div>
            </div>
            <div className="text-right text-[13px] text-muted">
              <div>
                Total <span className="money font-medium text-body">{formatMoney(invoice.totalCents, invoice.currency)}</span>
              </div>
              <div className="mt-0.5">
                Paid <span className="money font-medium text-body">{formatMoney(invoice.paidCents, invoice.currency)}</span>
              </div>
            </div>
          </div>
        ) : null}

        {error ? (
          <div className="rounded border border-bad/40 bg-bad/[0.06] px-3.5 py-3 text-[13.5px] font-medium leading-relaxed text-bad">
            <span role="alert">{error}</span>
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`Amount (${invoice?.currency ?? 'USD'})`} htmlFor="payment-amount">
            <Input
              id="payment-amount"
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className="money"
              required
            />
          </Field>
          <Field label="Payment date" htmlFor="payment-date">
            <Input
              id="payment-date"
              type="date"
              value={paidAt}
              max={new Date().toISOString().slice(0, 10)}
              onChange={(event) => setPaidAt(event.target.value)}
              required
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Method" htmlFor="payment-method">
            <Select id="payment-method" value={method} onChange={(event) => setMethod(event.target.value)}>
              <option>Bank transfer</option>
              <option>Card</option>
              <option>Cash</option>
              <option>Check</option>
              <option>Other</option>
            </Select>
          </Field>
          <Field label="Reference" hint="Optional bank or receipt reference." htmlFor="payment-reference">
            <Input id="payment-reference" value={reference} onChange={(event) => setReference(event.target.value)} placeholder="ACH-8841" />
          </Field>
        </div>
      </form>
    </Modal>
  );
}
