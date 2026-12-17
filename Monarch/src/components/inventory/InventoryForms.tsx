import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDownLeft, ArrowUpRight, Package, SlidersHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import {
  centsToInput,
  cn,
  dollarsToCents,
  formatDateTime,
  formatMoney,
  formatQuantity,
  formatShortDate,
  labelize,
  quantityToMilli,
} from '@/lib/format';
import type { Expense, Invoice, InventoryItem, Movement, Party } from '@/lib/types';
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  Select,
  Skeleton,
  Textarea,
  useToast,
} from '@/components/ui';

export function ItemForm({
  open,
  onOpenChange,
  item,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item?: InventoryItem | null;
}) {
  const { activeBusinessId } = useSession();
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('item');
  const [quantity, setQuantity] = useState('0');
  const [unitCost, setUnitCost] = useState('');
  const [reorderLevel, setReorderLevel] = useState('0');
  const [supplierId, setSupplierId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const vendorsQuery = useQuery({
    queryKey: ['app', activeBusinessId, 'vendors'],
    queryFn: () => api<Party[]>('/vendors'),
    enabled: open && Boolean(activeBusinessId),
  });

  useEffect(() => {
    if (!open) return;
    setSku(item?.sku ?? '');
    setName(item?.name ?? '');
    setUnit(item?.unit ?? 'item');
    setQuantity(item ? formatQuantity(item.quantityMilli) : '0');
    setUnitCost(item ? centsToInput(item.unitCostCents) : '');
    setReorderLevel(item ? formatQuantity(item.reorderLevelMilli) : '0');
    setSupplierId(item?.supplierId ?? '');
    setError(null);
  }, [open, item]);

  async function submit() {
    setError(null);
    if (!sku.trim() || !name.trim()) return setError('Add a SKU and item name.');
    const quantityMilli = quantityToMilli(quantity);
    const reorderMilli = quantityToMilli(reorderLevel);
    const costCents = dollarsToCents(unitCost);
    if (quantityMilli === null || quantityMilli < 0) return setError('Opening quantity must be zero or more.');
    if (reorderMilli === null || reorderMilli < 0) return setError('Reorder level must be zero or more.');
    if (costCents === null) return setError('Enter a unit cost such as 12.50.');
    setSaving(true);
    try {
      await api(item ? `/inventory/${item.id}` : '/inventory', {
        method: item ? 'PATCH' : 'POST',
        body: {
          sku: sku.trim(),
          name: name.trim(),
          unit,
          quantityMilli,
          unitCostCents: costCents,
          reorderLevelMilli: reorderMilli,
          supplierId: supplierId || null,
        },
      });
      addToast(item ? 'Item updated' : 'Inventory item created', {
        description: item ? 'Stock quantity changes only through movements.' : `${name.trim()} was added with an opening balance.`,
      });
      void queryClient.invalidateQueries({ queryKey: ['app'] });
      onOpenChange(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The item could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={item ? `Edit ${item.name}` : 'New inventory item'}
      description={item ? 'Quantity is locked here. Record a stock movement so the history stays complete.' : 'An opening balance movement is created automatically for the starting quantity.'}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => void submit()} loading={saving}>{item ? 'Save changes' : 'Create item'}</Button>
        </>
      }
    >
      <div className="space-y-4">
        {error ? <div role="alert" className="rounded border border-bad/40 bg-bad/[0.06] px-3.5 py-3 text-[13.5px] font-medium leading-relaxed text-bad">{error}</div> : null}
        <div className="grid gap-4 sm:grid-cols-[1fr_1.5fr]">
          <Field label="SKU" htmlFor="item-sku"><Input id="item-sku" value={sku} onChange={(event) => setSku(event.target.value)} placeholder="INK-BLK-500" /></Field>
          <Field label="Item name" htmlFor="item-name"><Input id="item-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Black ink cartridge" /></Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Unit" htmlFor="item-unit">
            <Select id="item-unit" value={unit} onChange={(event) => setUnit(event.target.value)}>
              <option value="item">Item</option><option value="kg">Kg</option><option value="hour">Hour</option><option value="day">Day</option><option value="month">Month</option>
            </Select>
          </Field>
          <Field label="Unit cost" htmlFor="item-cost"><Input id="item-cost" inputMode="decimal" value={unitCost} onChange={(event) => setUnitCost(event.target.value)} placeholder="0.00" /></Field>
          <Field label="Reorder level" htmlFor="item-reorder"><Input id="item-reorder" inputMode="decimal" value={reorderLevel} onChange={(event) => setReorderLevel(event.target.value)} /></Field>
        </div>
        {!item ? (
          <Field label="Opening quantity" htmlFor="item-quantity" hint="Use a stock movement later for any change.">
            <Input id="item-quantity" inputMode="decimal" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
          </Field>
        ) : (
          <div className="inset flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
            <div>
              <div className="text-[13px] font-semibold text-muted">Quantity on hand</div>
              <div className="money mt-1 text-[17px] font-semibold text-ink">{formatQuantity(item.quantityMilli)} {item.unit}</div>
            </div>
            <span className="text-[12.5px] font-medium text-muted">Changes require a movement</span>
          </div>
        )}
        <Field label="Supplier" htmlFor="item-supplier">
          <Select id="item-supplier" value={supplierId} onChange={(event) => setSupplierId(event.target.value)}>
            <option value="">No supplier</option>
            {(vendorsQuery.data ?? []).map((vendor) => <option key={vendor.id} value={vendor.id}>{vendor.name}</option>)}
          </Select>
        </Field>
      </div>
    </Modal>
  );
}

export function MovementForm({
  open,
  onOpenChange,
  item,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: InventoryItem | null;
}) {
  const { activeBusinessId, activeBusiness } = useSession();
  const currency = activeBusiness?.currency ?? 'USD';
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const [type, setType] = useState<'in' | 'out' | 'adjust'>('in');
  const [quantity, setQuantity] = useState('1');
  const [unitCost, setUnitCost] = useState('');
  const [occurredOn, setOccurredOn] = useState(new Date().toISOString().slice(0, 10));
  const [reference, setReference] = useState('');
  const [invoiceId, setInvoiceId] = useState('');
  const [expenseId, setExpenseId] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const invoicesQuery = useQuery({
    queryKey: ['app', activeBusinessId, 'inventory', 'payable-invoices'],
    queryFn: () => api<{ invoices: Invoice[] }>('/invoices?direction=payable&limit=50'),
    enabled: open && Boolean(activeBusinessId),
  });
  const today = new Date().toISOString().slice(0, 10);
  const expensesQuery = useQuery({
    queryKey: ['app', activeBusinessId, 'inventory', 'expenses'],
    queryFn: () => api<{ expenses: Expense[] }>(`/expenses?from=${today.slice(0, 4)}-01-01&to=${today}`),
    enabled: open && Boolean(activeBusinessId),
  });

  useEffect(() => {
    if (!open || !item) return;
    setType('in');
    setQuantity('1');
    setUnitCost(centsToInput(item.unitCostCents));
    setOccurredOn(new Date().toISOString().slice(0, 10));
    setReference('');
    setInvoiceId('');
    setExpenseId('');
    setNote('');
    setError(null);
  }, [open, item]);

  async function submit() {
    if (!item) return;
    setError(null);
    const quantityMilli = quantityToMilli(quantity);
    const costCents = unitCost ? dollarsToCents(unitCost) : 0;
    if (quantityMilli === null || quantityMilli <= 0) return setError('Enter a quantity above zero.');
    if (costCents === null) return setError('Enter a valid unit cost.');
    setSaving(true);
    try {
      await api(`/inventory/${item.id}/movements`, {
        method: 'POST',
        body: {
          type,
          quantityMilli,
          unitCostCents: costCents,
          occurredOn,
          reference: reference.trim() || undefined,
          invoiceId: invoiceId || null,
          expenseId: expenseId || null,
          note: note.trim() || undefined,
        },
      });
      addToast('Stock movement recorded', {
        description: `${type === 'adjust' ? 'Adjusted to' : type === 'in' ? 'Received' : 'Removed'} ${formatQuantity(quantityMilli)} ${item.unit}.`,
      });
      void queryClient.invalidateQueries({ queryKey: ['app'] });
      onOpenChange(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The movement could not be recorded.');
    } finally {
      setSaving(false);
    }
  }

  const newQuantity = item
    ? type === 'in'
      ? item.quantityMilli + (quantityToMilli(quantity) ?? 0)
      : type === 'out'
        ? item.quantityMilli - (quantityToMilli(quantity) ?? 0)
        : quantityToMilli(quantity) ?? 0
    : 0;

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={`Stock movement · ${item?.name ?? ''}`}
      description={item ? `On hand now: ${formatQuantity(item.quantityMilli)} ${item.unit} at ${formatMoney(item.unitCostCents, currency)} per ${item.unit}.` : undefined}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => void submit()} loading={saving}>Record movement</Button>
        </>
      }
    >
      <div className="space-y-4">
        {error ? <div role="alert" className="rounded border border-bad/40 bg-bad/[0.06] px-3.5 py-3 text-[13.5px] font-medium leading-relaxed text-bad">{error}</div> : null}
        <div className="grid grid-cols-3 gap-1.5 rounded border border-line bg-surface-2 p-1.5" role="group" aria-label="Movement type">
          {([
            ['in', 'Receive', ArrowDownLeft],
            ['out', 'Use / sell', ArrowUpRight],
            ['adjust', 'Adjust count', SlidersHorizontal],
          ] as const).map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              onClick={() => setType(value)}
              className={cn(
                'flex items-center justify-center gap-2 rounded-[3px] border px-2 py-2.5 text-[13.5px] font-semibold transition',
                type === value ? 'border-line-strong bg-surface text-ink' : 'border-transparent text-muted hover:text-ink',
              )}
            >
              <Icon size={15} /> {label}
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={type === 'adjust' ? 'Counted quantity' : 'Quantity'} htmlFor="movement-quantity">
            <Input id="movement-quantity" inputMode="decimal" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
          </Field>
          <Field label="Unit cost" hint={type === 'in' ? 'Updates the weighted average cost.' : 'Leave as the current cost for out/adjust.'} htmlFor="movement-cost">
            <Input id="movement-cost" inputMode="decimal" value={unitCost} onChange={(event) => setUnitCost(event.target.value)} placeholder="0.00" />
          </Field>
        </div>
        <div className="inset flex items-center justify-between gap-4 px-4 py-3">
          <span className="text-[13px] font-medium text-muted">Resulting quantity</span>
          <span className={cn('money text-[14px] font-semibold', newQuantity < 0 ? 'text-bad' : 'text-ink')}>
            {formatQuantity(newQuantity)} {item?.unit}
          </span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date" htmlFor="movement-date"><Input id="movement-date" type="date" value={occurredOn} max={new Date().toISOString().slice(0, 10)} onChange={(event) => setOccurredOn(event.target.value)} /></Field>
          <Field label="Reference" htmlFor="movement-reference"><Input id="movement-reference" value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Receipt or order number" /></Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Link a vendor bill" hint="Optional cost source." htmlFor="movement-invoice">
            <Select id="movement-invoice" value={invoiceId} onChange={(event) => setInvoiceId(event.target.value)}>
              <option value="">No invoice</option>
              {(invoicesQuery.data?.invoices ?? []).map((invoice) => <option key={invoice.id} value={invoice.id}>{invoice.number} · {invoice.counterpartyName}</option>)}
            </Select>
          </Field>
          <Field label="Link an expense" hint="Optional cost source." htmlFor="movement-expense">
            <Select id="movement-expense" value={expenseId} onChange={(event) => setExpenseId(event.target.value)}>
              <option value="">No expense</option>
              {(expensesQuery.data?.expenses ?? []).slice(0, 60).map((expense) => <option key={expense.id} value={expense.id}>{expense.description}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Note" htmlFor="movement-note">
          <Textarea id="movement-note" value={note} onChange={(event) => setNote(event.target.value)} className="min-h-[76px] text-[14px]" placeholder="Optional context for this movement." />
        </Field>
      </div>
    </Modal>
  );
}

export function ItemDetailModal({
  open,
  onOpenChange,
  item,
  onMove,
  onEdit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: InventoryItem | null;
  onMove: () => void;
  onEdit: () => void;
}) {
  const { activeBusinessId, activeBusiness } = useSession();
  const currency = activeBusiness?.currency ?? 'USD';
  const query = useQuery({
    queryKey: ['app', activeBusinessId, 'inventory', item?.id, 'movements'],
    queryFn: () => api<Movement[]>(`/inventory/${item?.id}/movements`),
    enabled: open && Boolean(item?.id) && Boolean(activeBusinessId),
  });

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={item?.name ?? 'Inventory item'}
      description={item ? `${item.sku} · ${formatQuantity(item.quantityMilli)} ${item.unit} on hand · ${formatMoney(item.valueCents, currency)} value` : undefined}
      size="wide"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Close</Button>
          <Button variant="secondary" onClick={onEdit} disabled={!item}>Edit item</Button>
          <Button variant="primary" onClick={onMove} disabled={!item}>Record movement</Button>
        </>
      }
    >
      {!item ? null : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ['On hand', `${formatQuantity(item.quantityMilli)} ${item.unit}`],
              ['Unit cost', formatMoney(item.unitCostCents, currency)],
              ['Value', formatMoney(item.valueCents, currency)],
              ['Reorder at', `${formatQuantity(item.reorderLevelMilli)} ${item.unit}`],
            ].map(([label, value]) => (
              <div key={label} className="rounded border border-line bg-surface-2 px-3.5 py-3">
                <div className="text-[12px] font-semibold text-muted">{label}</div>
                <div className="money mt-1.5 text-[14px] font-semibold text-ink">{value}</div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-muted">
            <span>Supplier: <span className="text-muted">{item.supplierName ?? 'None'}</span></span>
            <span>Updated: <span className="text-muted">{formatDateTime(item.updatedAt)}</span></span>
            {item.lowStock ? <Badge tone="warn">At or below reorder level</Badge> : <Badge tone="good">Stock level healthy</Badge>}
          </div>
          <div className="overflow-hidden rounded border border-line">
            <div className="flex items-center justify-between border-b border-line bg-surface-2 px-4 py-3">
              <span className="text-[13px] font-semibold text-ink">Movement history</span>
              <span className="text-[12.5px] font-medium text-muted">{query.data?.length ?? 0} events</span>
            </div>
            {query.isLoading ? (
              <div className="space-y-2 p-3">{Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-9 w-full" />)}</div>
            ) : (query.data?.length ?? 0) === 0 ? (
              <EmptyState compact icon={Package} title="No movements yet" description="Record an opening or stock movement." />
            ) : (
              <div className="max-h-[300px] overflow-y-auto">
                {query.data?.map((movement) => (
                  <div key={movement.id} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0">
                    <span className={cn(
                      'flex size-8 shrink-0 items-center justify-center rounded border',
                      movement.type === 'in' ? 'border-good/20 bg-good/[0.05] text-good' : movement.type === 'out' ? 'border-warn/20 bg-warn/[0.05] text-warn' : 'border-info/20 bg-info/[0.05] text-info',
                    )}>
                      {movement.type === 'in' ? <ArrowDownLeft size={15} /> : movement.type === 'out' ? <ArrowUpRight size={15} /> : <SlidersHorizontal size={15} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13.5px] font-medium text-body">
                        {labelize(movement.type)} · <span className="money font-semibold text-ink">{formatQuantity(movement.quantityMilli)} {item.unit}</span>
                      </div>
                      <div className="mt-1 text-[12.5px] text-muted">
                        {formatShortDate(movement.occurredOn)}
                        {movement.reference ? ` · ${movement.reference}` : ''}
                        {movement.note ? ` · ${movement.note}` : ''}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="money text-[13.5px] font-semibold text-ink">{formatMoney(movement.unitCostCents, currency)}</div>
                      <div className="text-[12.5px] text-muted">per {item.unit}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
