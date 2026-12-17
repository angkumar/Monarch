import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import {
  centsToInput,
  dollarsToCents,
  formatMoney,
  formatQuantity,
  quantityToMilli,
} from '@/lib/format';
import type { Contract, Party, PurchaseOrder, WorkRecord } from '@/lib/types';
import { Button, Field, Input, Modal, Select, Textarea, useToast } from '@/components/ui';

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

interface ItemDraft {
  key: string;
  description: string;
  quantity: string;
  unitPrice: string;
  unit: string;
  maxQuantity: string;
}

function itemDraft(overrides?: Partial<ItemDraft>): ItemDraft {
  return { key: crypto.randomUUID(), description: '', quantity: '1', unitPrice: '', unit: 'item', maxQuantity: '', ...overrides };
}

function VendorSelect({
  vendors,
  value,
  onChange,
  id,
}: {
  vendors: Party[];
  value: string;
  onChange: (value: string) => void;
  id: string;
}) {
  return (
    <Select id={id} value={value} onChange={(event) => onChange(event.target.value)} required>
      <option value="">Select a vendor</option>
      {vendors.map((vendor) => (
        <option key={vendor.id} value={vendor.id}>{vendor.name}</option>
      ))}
    </Select>
  );
}

function useVendors(open: boolean) {
  const { activeBusinessId } = useSession();
  return useQuery({
    queryKey: ['app', activeBusinessId, 'vendors'],
    queryFn: () => api<Party[]>('/vendors'),
    enabled: open && Boolean(activeBusinessId),
  });
}

/* ------------------------------------------------------------------------- */
/* Purchase orders                                                           */
/* ------------------------------------------------------------------------- */

export function PurchaseOrderModal({
  open,
  onClose,
  order,
}: {
  open: boolean;
  onClose: () => void;
  order?: PurchaseOrder | null;
}) {
  const { activeBusiness } = useSession();
  const currency = activeBusiness?.currency ?? 'USD';
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const vendorsQuery = useVendors(open);
  const [number, setNumber] = useState('');
  const [vendorId, setVendorId] = useState('');
  const [issueDate, setIssueDate] = useState(today());
  const [status, setStatus] = useState<'open' | 'approved' | 'closed' | 'cancelled'>('approved');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<ItemDraft[]>([itemDraft()]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setNumber(order?.number ?? '');
    setVendorId(order?.vendorId ?? '');
    setIssueDate(order?.issueDate ?? today());
    setStatus(order?.status ?? 'approved');
    setNotes(order?.notes ?? '');
    setItems(
      order && order.items.length > 0
        ? order.items.map((item) =>
            itemDraft({
              description: item.description,
              quantity: formatQuantity(item.quantityMilli),
              unitPrice: centsToInput(item.unitPriceCents),
            }),
          )
        : [itemDraft()],
    );
    setError(null);
  }, [open, order]);

  const total = items.reduce(
    (sum, item) => sum + Math.round(((quantityToMilli(item.quantity) ?? 0) * (dollarsToCents(item.unitPrice) ?? 0)) / 1000),
    0,
  );

  async function submit() {
    setError(null);
    if (!number.trim() || !vendorId) return setError('Add a purchase order number and vendor.');
    if (items.some((item) => !item.description.trim() || (quantityToMilli(item.quantity) ?? 0) <= 0 || dollarsToCents(item.unitPrice) === null)) {
      return setError('Every line needs a description, quantity and unit price.');
    }
    setSaving(true);
    try {
      const body = {
        number: number.trim(),
        vendorId,
        issueDate,
        status,
        notes: notes.trim() || undefined,
        items: items.map((item) => ({
          description: item.description.trim(),
          quantityMilli: quantityToMilli(item.quantity) ?? 0,
          unitPriceCents: dollarsToCents(item.unitPrice) ?? 0,
        })),
      };
      if (order) await api(`/audit/purchase-orders/${order.id}`, { method: 'PATCH', body });
      else await api('/audit/purchase-orders', { method: 'POST', body });
      addToast(order ? 'Purchase order updated' : 'Purchase order added');
      void queryClient.invalidateQueries({ queryKey: ['app'] });
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save the purchase order.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={order ? `Edit purchase order ${order.number}` : 'New purchase order'}
      description="The audit engine compares invoice quantities and rates with approved evidence like this."
      size="wide"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={() => void submit()} loading={saving}>{order ? 'Save changes' : 'Add purchase order'}</Button>
        </>
      }
    >
      <div className="space-y-4">
        {error ? <div role="alert" className="rounded border border-bad/40 bg-bad/[0.06] px-3.5 py-3 text-[13.5px] font-medium leading-relaxed text-bad">{error}</div> : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Purchase order number" htmlFor="po-number">
            <Input id="po-number" value={number} onChange={(event) => setNumber(event.target.value)} placeholder="PO-ATL-115" />
          </Field>
          <Field label="Vendor" htmlFor="po-vendor">
            <VendorSelect id="po-vendor" vendors={vendorsQuery.data ?? []} value={vendorId} onChange={setVendorId} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Issue date" htmlFor="po-date">
            <Input id="po-date" type="date" value={issueDate} onChange={(event) => setIssueDate(event.target.value)} />
          </Field>
          <Field label="Status" htmlFor="po-status">
            <Select id="po-status" value={status} onChange={(event) => setStatus(event.target.value as typeof status)}>
              <option value="approved">Approved</option>
              <option value="open">Open</option>
              <option value="closed">Closed</option>
              <option value="cancelled">Cancelled</option>
            </Select>
          </Field>
          <div className="flex items-end">
            <div className="w-full rounded border border-line bg-surface-2 px-3.5 py-2.5">
              <div className="text-[12px] font-semibold text-muted">Order total</div>
              <div className="money mt-1 text-[16px] font-semibold text-ink">{formatMoney(total, currency)}</div>
            </div>
          </div>
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="field-label">Approved lines</span>
            <span className="text-[12.5px] font-medium text-muted">Quantity × price</span>
          </div>
          <div className="overflow-hidden rounded border border-line">
            {items.map((item, index) => (
              <div key={item.key} className="grid grid-cols-2 gap-2.5 border-b border-line px-3.5 py-3 last:border-b-0 sm:grid-cols-[1fr_92px_128px_40px] sm:items-center">
                <Input
                  aria-label={`Description line ${index + 1}`}
                  value={item.description}
                  onChange={(event) => setItems((current) => current.map((entry) => (entry.key === item.key ? { ...entry, description: event.target.value } : entry)))}
                  placeholder="Describe the approved item or service"
                  className="col-span-2 sm:col-span-1"
                />
                <Input
                  aria-label={`Quantity line ${index + 1}`}
                  inputMode="decimal"
                  value={item.quantity}
                  onChange={(event) => setItems((current) => current.map((entry) => (entry.key === item.key ? { ...entry, quantity: event.target.value } : entry)))}
                />
                <Input
                  aria-label={`Unit price line ${index + 1}`}
                  inputMode="decimal"
                  value={item.unitPrice}
                  onChange={(event) => setItems((current) => current.map((entry) => (entry.key === item.key ? { ...entry, unitPrice: event.target.value } : entry)))}
                  placeholder="0.00"
                />
                <button
                  type="button"
                  className="icon-btn size-9 justify-self-end hover:text-bad"
                  aria-label="Remove line"
                  onClick={() => setItems((current) => (current.length === 1 ? current : current.filter((entry) => entry.key !== item.key)))}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            <button type="button" onClick={() => setItems((current) => [...current, itemDraft()])} className="flex w-full items-center gap-2 border-t border-line bg-surface-2 px-3.5 py-3 text-[13.5px] font-semibold text-body hover:bg-surface-3 hover:text-ink">
              <Plus size={15} /> Add line
            </button>
          </div>
        </div>
        <Field label="Notes" htmlFor="po-notes">
          <Textarea id="po-notes" value={notes} onChange={(event) => setNotes(event.target.value)} className="min-h-[84px] text-[14px]" placeholder="Approval context or scope." />
        </Field>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------------- */
/* Contracts                                                                 */
/* ------------------------------------------------------------------------- */

export function ContractModal({
  open,
  onClose,
  contract,
}: {
  open: boolean;
  onClose: () => void;
  contract?: Contract | null;
}) {
  const { activeBusiness } = useSession();
  const currency = activeBusiness?.currency ?? 'USD';
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const vendorsQuery = useVendors(open);
  const [title, setTitle] = useState('');
  const [vendorId, setVendorId] = useState('');
  const [startDate, setStartDate] = useState(today());
  const [endDate, setEndDate] = useState('');
  const [status, setStatus] = useState<'active' | 'expired' | 'draft'>('active');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<ItemDraft[]>([itemDraft({ unit: 'month' })]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(contract?.title ?? '');
    setVendorId(contract?.vendorId ?? '');
    setStartDate(contract?.startDate ?? today());
    setEndDate(contract?.endDate ?? '');
    setStatus(contract?.status ?? 'active');
    setNotes(contract?.notes ?? '');
    setItems(
      contract && contract.items.length > 0
        ? contract.items.map((item) =>
            itemDraft({
              description: item.description,
              unitPrice: centsToInput(item.unitPriceCents),
              unit: item.unit,
              maxQuantity: item.maxQuantityMilli !== null ? formatQuantity(item.maxQuantityMilli) : '',
            }),
          )
        : [itemDraft({ unit: 'month' })],
    );
    setError(null);
  }, [open, contract]);

  async function submit() {
    setError(null);
    if (!title.trim() || !vendorId) return setError('Add a contract title and vendor.');
    if (endDate && endDate < startDate) return setError('The end date cannot be before the start date.');
    if (items.some((item) => !item.description.trim() || dollarsToCents(item.unitPrice) === null)) {
      return setError('Every contract line needs a description and rate.');
    }
    setSaving(true);
    try {
      const body = {
        vendorId,
        title: title.trim(),
        startDate,
        endDate: endDate || null,
        status,
        notes: notes.trim() || undefined,
        items: items.map((item) => ({
          description: item.description.trim(),
          unitPriceCents: dollarsToCents(item.unitPrice) ?? 0,
          unit: item.unit,
          maxQuantityMilli: item.maxQuantity ? quantityToMilli(item.maxQuantity) : null,
        })),
      };
      if (contract) await api(`/audit/contracts/${contract.id}`, { method: 'PATCH', body });
      else await api('/audit/contracts', { method: 'POST', body });
      addToast(contract ? 'Contract updated' : 'Contract added');
      void queryClient.invalidateQueries({ queryKey: ['app'] });
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save the contract.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={contract ? `Edit ${contract.title}` : 'New contract'}
      description="Contract rates are a source of truth for price checks during an audit."
      size="wide"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={() => void submit()} loading={saving}>{contract ? 'Save changes' : 'Add contract'}</Button>
        </>
      }
    >
      <div className="space-y-4">
        {error ? <div role="alert" className="rounded border border-bad/40 bg-bad/[0.06] px-3.5 py-3 text-[13.5px] font-medium leading-relaxed text-bad">{error}</div> : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Contract title" htmlFor="contract-title">
            <Input id="contract-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Managed hosting agreement" />
          </Field>
          <Field label="Vendor" htmlFor="contract-vendor">
            <VendorSelect id="contract-vendor" vendors={vendorsQuery.data ?? []} value={vendorId} onChange={setVendorId} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Start date" htmlFor="contract-start">
            <Input id="contract-start" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
          </Field>
          <Field label="End date" hint="Leave blank for open-ended." htmlFor="contract-end">
            <Input id="contract-end" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
          </Field>
          <Field label="Status" htmlFor="contract-status">
            <Select id="contract-status" value={status} onChange={(event) => setStatus(event.target.value as typeof status)}>
              <option value="active">Active</option>
              <option value="expired">Expired</option>
              <option value="draft">Draft</option>
            </Select>
          </Field>
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="field-label">Agreed rates</span>
            <span className="text-[12.5px] font-medium text-muted">Rate and unit</span>
          </div>
          <div className="overflow-hidden rounded border border-line">
            {items.map((item, index) => (
              <div key={item.key} className="grid grid-cols-2 gap-2.5 border-b border-line px-3.5 py-3 last:border-b-0 sm:grid-cols-[1fr_108px_104px_112px_40px] sm:items-center">
                <Input
                  aria-label={`Description line ${index + 1}`}
                  value={item.description}
                  onChange={(event) => setItems((current) => current.map((entry) => (entry.key === item.key ? { ...entry, description: event.target.value } : entry)))}
                  placeholder="Item or service"
                  className="col-span-2 sm:col-span-1"
                />
                <Input
                  aria-label={`Rate line ${index + 1}`}
                  inputMode="decimal"
                  value={item.unitPrice}
                  onChange={(event) => setItems((current) => current.map((entry) => (entry.key === item.key ? { ...entry, unitPrice: event.target.value } : entry)))}
                  placeholder="0.00"
                />
                <Select
                  aria-label={`Unit line ${index + 1}`}
                  value={item.unit}
                  onChange={(event) => setItems((current) => current.map((entry) => (entry.key === item.key ? { ...entry, unit: event.target.value } : entry)))}
                >
                  <option value="item">Item</option>
                  <option value="hour">Hour</option>
                  <option value="month">Month</option>
                  <option value="day">Day</option>
                  <option value="kg">Kg</option>
                </Select>
                <Input
                  aria-label={`Maximum quantity line ${index + 1}`}
                  inputMode="decimal"
                  value={item.maxQuantity}
                  onChange={(event) => setItems((current) => current.map((entry) => (entry.key === item.key ? { ...entry, maxQuantity: event.target.value } : entry)))}
                  placeholder="Max qty"
                />
                <button
                  type="button"
                  className="icon-btn size-9 justify-self-end hover:text-bad"
                  aria-label="Remove line"
                  onClick={() => setItems((current) => (current.length === 1 ? current : current.filter((entry) => entry.key !== item.key)))}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            <button type="button" onClick={() => setItems((current) => [...current, itemDraft({ unit: 'month' })])} className="flex w-full items-center gap-2 border-t border-line bg-surface-2 px-3.5 py-3 text-[13.5px] font-semibold text-body hover:bg-surface-3 hover:text-ink">
              <Plus size={15} /> Add rate
            </button>
          </div>
        </div>
        <Field label="Notes" htmlFor="contract-notes">
          <Textarea id="contract-notes" value={notes} onChange={(event) => setNotes(event.target.value)} className="min-h-[84px] text-[14px]" placeholder="Scope, renewal terms or approval notes." />
        </Field>
        <p className="text-[13px] leading-relaxed text-muted">{currency} rates are stored as integer cents. The audit engine uses the rate active on the invoice issue date.</p>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------------- */
/* Work records                                                              */
/* ------------------------------------------------------------------------- */

export function WorkRecordModal({
  open,
  onClose,
  record,
  purchaseOrders,
  contracts,
}: {
  open: boolean;
  onClose: () => void;
  record?: WorkRecord | null;
  purchaseOrders: PurchaseOrder[];
  contracts: Contract[];
}) {
  const { user, activeBusinessId } = useSession();
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const vendorsQuery = useQueriesVendors(open);
  const [vendorId, setVendorId] = useState('');
  const [purchaseOrderId, setPurchaseOrderId] = useState('');
  const [contractId, setContractId] = useState('');
  const [workedOn, setWorkedOn] = useState(today());
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('hour');
  const [approvedBy, setApprovedBy] = useState(user?.name ?? '');
  const [status, setStatus] = useState<'pending' | 'approved' | 'rejected'>('approved');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setVendorId(record?.vendorId ?? '');
    setPurchaseOrderId(record?.purchaseOrderId ?? '');
    setContractId(record?.contractId ?? '');
    setWorkedOn(record?.workedOn ?? today());
    setDescription(record?.description ?? '');
    setQuantity(record ? formatQuantity(record.quantityMilli) : '1');
    setUnit(record?.unit ?? 'hour');
    setApprovedBy(record?.approvedBy ?? user?.name ?? '');
    setStatus(record?.status ?? 'approved');
    setNotes(record?.notes ?? '');
    setError(null);
  }, [open, record, user?.name]);

  async function submit() {
    setError(null);
    if (!vendorId || !description.trim() || !approvedBy.trim()) return setError('Add a vendor, description and approver.');
    if ((quantityToMilli(quantity) ?? 0) <= 0) return setError('Quantity must be above zero.');
    setSaving(true);
    try {
      const body = {
        vendorId,
        purchaseOrderId: purchaseOrderId || null,
        contractId: contractId || null,
        workedOn,
        description: description.trim(),
        quantityMilli: quantityToMilli(quantity) ?? 0,
        unit,
        approvedBy: approvedBy.trim(),
        status,
        notes: notes.trim() || undefined,
      };
      if (record) await api(`/audit/work-records/${record.id}`, { method: 'PATCH', body });
      else await api('/audit/work-records', { method: 'POST', body });
      addToast(record ? 'Work record updated' : 'Work record added');
      void queryClient.invalidateQueries({ queryKey: ['app', activeBusinessId] });
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save the work record.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={record ? 'Edit work record' : 'New work record'}
      description="Only approved records are used as evidence that work was actually delivered."
      size="wide"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={() => void submit()} loading={saving}>{record ? 'Save changes' : 'Add work record'}</Button>
        </>
      }
    >
      <div className="space-y-4">
        {error ? <div role="alert" className="rounded border border-bad/40 bg-bad/[0.06] px-3.5 py-3 text-[13.5px] font-medium leading-relaxed text-bad">{error}</div> : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Vendor" htmlFor="work-vendor">
            <VendorSelect id="work-vendor" vendors={vendorsQuery.data ?? []} value={vendorId} onChange={setVendorId} />
          </Field>
          <Field label="Work date" htmlFor="work-date">
            <Input id="work-date" type="date" value={workedOn} onChange={(event) => setWorkedOn(event.target.value)} />
          </Field>
        </div>
        <Field label="What was delivered" htmlFor="work-description">
          <Input id="work-description" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Courier services — expedited" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Quantity" htmlFor="work-quantity">
            <Input id="work-quantity" inputMode="decimal" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
          </Field>
          <Field label="Unit" htmlFor="work-unit">
            <Select id="work-unit" value={unit} onChange={(event) => setUnit(event.target.value)}>
              <option value="hour">Hour</option>
              <option value="item">Item</option>
              <option value="day">Day</option>
              <option value="month">Month</option>
              <option value="kg">Kg</option>
            </Select>
          </Field>
          <Field label="Approval status" htmlFor="work-status">
            <Select id="work-status" value={status} onChange={(event) => setStatus(event.target.value as typeof status)}>
              <option value="approved">Approved</option>
              <option value="pending">Pending</option>
              <option value="rejected">Rejected</option>
            </Select>
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Approved by" htmlFor="work-approved-by">
            <Input id="work-approved-by" value={approvedBy} onChange={(event) => setApprovedBy(event.target.value)} />
          </Field>
          <Field label="Purchase order" htmlFor="work-po">
            <Select id="work-po" value={purchaseOrderId} onChange={(event) => setPurchaseOrderId(event.target.value)}>
              <option value="">None</option>
              {purchaseOrders.map((order) => <option key={order.id} value={order.id}>{order.number} · {order.vendorName}</option>)}
            </Select>
          </Field>
          <Field label="Contract" htmlFor="work-contract">
            <Select id="work-contract" value={contractId} onChange={(event) => setContractId(event.target.value)}>
              <option value="">None</option>
              {contracts.map((contract) => <option key={contract.id} value={contract.id}>{contract.title}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Notes" htmlFor="work-notes">
          <Textarea id="work-notes" value={notes} onChange={(event) => setNotes(event.target.value)} className="min-h-[84px] text-[14px]" placeholder="Delivery context or approval limits." />
        </Field>
      </div>
    </Modal>
  );
}

function useQueriesVendors(open: boolean) {
  return useVendors(open);
}
