import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { EXPENSE_CATEGORIES, EXPENSE_CATEGORY_LABELS } from '@/lib/categories';
import { centsToInput, dollarsToCents } from '@/lib/format';
import type { Expense, Party } from '@/lib/types';
import { Button, Field, Input, Modal, Select, Textarea, Toggle, useToast } from '@/components/ui';

export function ExpenseForm({
  open,
  onOpenChange,
  expense,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  expense?: Expense | null;
}) {
  const { activeBusinessId } = useSession();
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [spentOn, setSpentOn] = useState(new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState<string>('other');
  const [vendorId, setVendorId] = useState('');
  const [newVendorName, setNewVendorName] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const vendorsQuery = useQuery({
    queryKey: ['app', activeBusinessId, 'vendors'],
    queryFn: () => api<Party[]>('/vendors'),
    enabled: open && Boolean(activeBusinessId),
  });

  useEffect(() => {
    if (!open) return;
    setDescription(expense?.description ?? '');
    setAmount(expense ? centsToInput(expense.amountCents) : '');
    setSpentOn(expense?.spentOn ?? new Date().toISOString().slice(0, 10));
    setCategory(expense?.category ?? 'other');
    setVendorId(expense?.vendorId ?? '');
    setNewVendorName('');
    setIsRecurring(expense?.isRecurring ?? false);
    setNotes(expense?.notes ?? '');
    setError(null);
  }, [open, expense]);

  async function submit() {
    setError(null);
    const cents = dollarsToCents(amount);
    if (!description.trim()) return setError('Add a short description.');
    if (cents === null || cents <= 0) return setError('Enter an amount above zero, such as 129.50.');
    if (vendorId === '__new' && !newVendorName.trim()) return setError('Enter the new vendor name.');
    setSaving(true);
    try {
      let resolvedVendorId: string | null = vendorId && vendorId !== '__new' ? vendorId : null;
      if (vendorId === '__new') {
        const vendor = await api<Party>('/vendors', { method: 'POST', body: { name: newVendorName.trim() } });
        resolvedVendorId = vendor.id;
      }
      await api(expense ? `/expenses/${expense.id}` : '/expenses', {
        method: expense ? 'PATCH' : 'POST',
        body: {
          description: description.trim(),
          amountCents: cents,
          spentOn,
          category,
          vendorId: resolvedVendorId,
          isRecurring,
          notes: notes.trim() || undefined,
        },
      });
      addToast(expense ? 'Expense updated' : 'Expense recorded', {
        description: `${description.trim()} · ${(cents / 100).toFixed(2)}`,
      });
      void queryClient.invalidateQueries({ queryKey: ['app'] });
      onOpenChange(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The expense could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={expense ? 'Edit expense' : 'Record an expense'}
      description="Expenses are part of cash flow, reports and unusual-spend checks. Amounts are stored in integer cents."
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => void submit()} loading={saving}>{expense ? 'Save changes' : 'Record expense'}</Button>
        </>
      }
    >
      <form onSubmit={(event) => { event.preventDefault(); void submit(); }} className="space-y-4">
        {error ? <div role="alert" className="rounded border border-bad/40 bg-bad/[0.06] px-3.5 py-3 text-[13.5px] font-medium leading-relaxed text-bad">{error}</div> : null}
        <Field label="Description" htmlFor="expense-description">
          <Input id="expense-description" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Figma team plan" required autoFocus />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount" hint="Use a decimal amount." htmlFor="expense-amount">
            <Input id="expense-amount" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" required />
          </Field>
          <Field label="Date" htmlFor="expense-date">
            <Input id="expense-date" type="date" value={spentOn} max={new Date().toISOString().slice(0, 10)} onChange={(event) => setSpentOn(event.target.value)} required />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category" htmlFor="expense-category">
            <Select id="expense-category" value={category} onChange={(event) => setCategory(event.target.value)}>
              {EXPENSE_CATEGORIES.map((value) => <option key={value} value={value}>{EXPENSE_CATEGORY_LABELS[value]}</option>)}
            </Select>
          </Field>
          <Field label="Vendor" htmlFor="expense-vendor">
            <Select id="expense-vendor" value={vendorId} onChange={(event) => setVendorId(event.target.value)}>
              <option value="">No vendor</option>
              {(vendorsQuery.data ?? []).map((vendor) => <option key={vendor.id} value={vendor.id}>{vendor.name}</option>)}
              <option value="__new">＋ New vendor…</option>
            </Select>
          </Field>
        </div>
        {vendorId === '__new' ? (
          <Field label="New vendor name" htmlFor="expense-new-vendor">
            <Input id="expense-new-vendor" value={newVendorName} onChange={(event) => setNewVendorName(event.target.value)} placeholder="Vendor or merchant name" />
          </Field>
        ) : null}
        <div className="inset flex items-center justify-between gap-4 px-4 py-3.5">
          <div>
            <div className="text-[13.5px] font-semibold text-ink">Recurring cost</div>
            <div className="mt-1 text-[12.5px] leading-relaxed text-muted">Mark this if it repeats on a regular schedule. The app also detects patterns.</div>
          </div>
          <Toggle checked={isRecurring} onChange={setIsRecurring} label="Mark as recurring" />
        </div>
        <Field label="Notes" hint="Optional context for your team." htmlFor="expense-notes">
          <Textarea id="expense-notes" value={notes} onChange={(event) => setNotes(event.target.value)} className="min-h-[84px] text-[14px]" maxLength={1000} />
        </Field>
      </form>
    </Modal>
  );
}
