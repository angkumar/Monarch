import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  Package,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { cn, formatMoney, formatQuantity } from '@/lib/format';
import type { InventoryItem } from '@/lib/types';
import { ItemDetailModal, ItemForm, MovementForm } from '@/components/inventory/InventoryForms';
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Money,
  PageHeader,
  Panel,
  SectionHead,
  Skeleton,
  Status,
  useToast,
} from '@/components/ui';

interface InventoryData {
  items: InventoryItem[];
  metrics: {
    totalValueCents: number;
    itemCount: number;
    lowStockCount: number;
    totalUnits: number;
  };
}

export default function Inventory() {
  const { activeBusiness, activeBusinessId, role } = useSession();
  const currency = activeBusiness?.currency ?? 'USD';
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const [search, setSearch] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [movementOpen, setMovementOpen] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<InventoryItem | null>(null);

  const query = useQuery({
    queryKey: ['app', activeBusinessId, 'inventory'],
    queryFn: () => api<InventoryData>('/inventory'),
    enabled: Boolean(activeBusinessId),
  });

  const archive = useMutation({
    mutationFn: (item: InventoryItem) => api(`/inventory/${item.id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setArchiveTarget(null);
      setSelectedId(null);
      addToast('Inventory item archived');
      void queryClient.invalidateQueries({ queryKey: ['app'] });
    },
    onError: (error: Error) => addToast('Could not archive the item', { tone: 'error', description: error.message }),
  });

  const items = query.data?.items ?? [];
  const metrics = query.data?.metrics;
  const filtered = items.filter((item) => {
    if (lowOnly && !item.lowStock) return false;
    const term = search.toLowerCase().trim();
    if (term && !`${item.name} ${item.sku} ${item.supplierName ?? ''}`.toLowerCase().includes(term)) return false;
    return true;
  });
  const selectedItem = items.find((item) => item.id === selectedId) ?? null;
  const lowStockItems = items.filter((item) => item.lowStock);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Inventory"
        description="On-hand quantities, weighted unit costs and the movement history behind every count."
        actions={
          <Button
            variant="primary"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus size={16} /> New item
          </Button>
        }
      />

      {/* Statement ------------------------------------------------------- */}
      <Panel className="overflow-hidden">
        <div className="grid lg:grid-cols-[1.1fr_1fr]">
          <div className="px-5 py-5">
            <div className="text-[13px] font-semibold text-muted">Stock value, as recorded</div>
            <div className="figure mt-2">{formatMoney(metrics?.totalValueCents ?? 0, currency, { showCents: false })}</div>
            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
              <span>Quantity on hand × weighted unit cost</span>
              <span>·</span>
              <span>Point in time, not a period figure</span>
            </div>
          </div>

          <div className="grid sm:grid-cols-3">
            <div className="border-t border-line px-5 py-4 lg:border-l lg:border-t-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-semibold text-muted">Active items</span>
                <Boxes size={15} className="text-muted" aria-hidden="true" />
              </div>
              <div className="mt-1.5 text-[18px] font-semibold tabular-nums text-ink">{metrics?.itemCount ?? 0}</div>
              <div className="mt-1 text-[12.5px] text-muted">Archived items excluded</div>
            </div>
            <div className="border-t border-line px-5 py-4 sm:border-l lg:border-t-0">
              <div className="text-[12.5px] font-semibold text-muted">Quantity on hand</div>
              <div className="mt-1.5 text-[18px] font-semibold tabular-nums text-ink">{formatQuantity(metrics?.totalUnits ?? 0)}</div>
              <div className="mt-1 text-[12.5px] text-muted">Across all units of measure</div>
            </div>
            <div className="border-t border-line px-5 py-4 sm:border-l lg:border-t-0">
              <div className="text-[12.5px] font-semibold text-muted">At or below reorder level</div>
              <div className={cn('mt-1.5 text-[18px] font-semibold tabular-nums', (metrics?.lowStockCount ?? 0) > 0 ? 'text-warn' : 'text-ink')}>
                {metrics?.lowStockCount ?? 0}
              </div>
              <div className="mt-1 text-[12.5px] text-muted">{lowStockItems.length > 0 ? 'Needs replenishment' : 'No item is short'}</div>
            </div>
          </div>
        </div>
      </Panel>

      {/* Low stock ------------------------------------------------------- */}
      {lowStockItems.length > 0 ? (
        <Panel className="overflow-hidden border-warn/30">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
            <div className="flex items-center gap-2">
              <Status tone="warn">
                {lowStockItems.length} {lowStockItems.length === 1 ? 'item needs' : 'items need'} replenishment
              </Status>
            </div>
            <Button variant="secondary" size="sm" onClick={() => setLowOnly(true)}>
              Show only low stock
            </Button>
          </div>
          <div className="flex gap-2 overflow-x-auto px-4 py-3">
            {lowStockItems.slice(0, 8).map((item) => (
              <button
                key={item.id}
                onClick={() => setSelectedId(item.id)}
                className="flex shrink-0 flex-col rounded border border-line bg-surface px-3 py-2.5 text-left transition hover:border-line-strong hover:bg-surface-2"
              >
                <span className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                  <Package size={14} className="text-warn" aria-hidden="true" /> {item.name}
                </span>
                <span className="mt-1 text-[12.5px] tabular-nums text-muted">
                  {formatQuantity(item.quantityMilli)} / {formatQuantity(item.reorderLevelMilli)} {item.unit}
                </span>
              </button>
            ))}
          </div>
        </Panel>
      ) : null}

      {/* Ledger ---------------------------------------------------------- */}
      <section className="flex flex-col gap-3">
        <SectionHead
          title="Stock ledger"
          description="Every active item with its counted quantity, weighted cost and reorder level."
          action={<span className="text-[12.5px] font-medium text-muted">{filtered.length} of {items.length} items</span>}
        />
        <Panel className="overflow-hidden">
          <div className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="search min-w-[220px] flex-1 sm:max-w-sm">
              <Search size={15} />
              <input
                aria-label="Search inventory"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name, SKU or supplier"
                className="input h-10 text-[13.5px]"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-pressed={lowOnly}
                onClick={() => setLowOnly((value) => !value)}
                className="chip"
                data-active={lowOnly ? 'true' : undefined}
              >
                Low stock only
              </button>
              {(search || lowOnly) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearch('');
                    setLowOnly(false);
                  }}
                >
                  Clear filters
                </Button>
              )}
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Item</th>
                  <th scope="col">SKU</th>
                  <th scope="col">Supplier</th>
                  <th scope="col" className="num">
                    On hand
                  </th>
                  <th scope="col" className="num">
                    Unit cost
                  </th>
                  <th scope="col" className="num">
                    Value
                  </th>
                  <th scope="col">Stock</th>
                  <th scope="col" className="w-24">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {query.isLoading ? (
                  Array.from({ length: 5 }).map((_, index) => (
                    <tr key={index}>
                      <td colSpan={8}>
                        <Skeleton className="h-7 w-full" />
                      </td>
                    </tr>
                  ))
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8}>
                      <EmptyState
                        icon={Package}
                        title={items.length === 0 ? 'No inventory items yet' : lowOnly ? 'No low-stock items' : 'No items match the search'}
                        description={
                          items.length === 0
                            ? 'Add your first item to track quantities, costs and reorder levels.'
                            : lowOnly
                              ? 'All stock is above its reorder level.'
                              : 'Try a different name, SKU or supplier.'
                        }
                        action={
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setEditing(null);
                              setFormOpen(true);
                            }}
                          >
                            <Plus size={14} /> New item
                          </Button>
                        }
                      />
                    </td>
                  </tr>
                ) : (
                  filtered.map((item) => (
                    <tr
                      key={item.id}
                      className="clickable"
                      tabIndex={0}
                      onClick={() => setSelectedId(item.id)}
                      onKeyDown={(event) => {
                        if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
                          event.preventDefault();
                          setSelectedId(item.id);
                        }
                      }}
                    >
                      <td>
                        <span className="flex items-center gap-2.5">
                          <Package size={15} className={item.lowStock ? 'text-warn' : 'text-muted'} aria-hidden="true" />
                          <span className="text-[13.5px] font-semibold text-ink">{item.name}</span>
                        </span>
                      </td>
                      <td>
                        <span className="mono text-[12.5px] text-muted">{item.sku}</span>
                      </td>
                      <td className="text-[13px] text-muted">{item.supplierName ?? '—'}</td>
                      <td className="num">
                        {formatQuantity(item.quantityMilli)} <span className="text-[12.5px] font-medium text-muted">{item.unit}</span>
                      </td>
                      <td className="num text-[13px] text-body">
                        {formatMoney(item.unitCostCents, currency)}
                      </td>
                      <td className="num">
                        <Money cents={item.valueCents} currency={currency} className="text-[14px]" />
                      </td>
                      <td>
                        <Badge tone={item.lowStock ? 'warn' : 'good'}>{item.lowStock ? 'Low' : 'In stock'}</Badge>
                      </td>
                      <td className="actions">
                        <span className="row-actions" onClick={(event) => event.stopPropagation()}>
                          <button
                            className="icon-btn"
                            aria-label={`Record a movement for ${item.name}`}
                            onClick={() => {
                              setSelectedId(item.id);
                              setMovementOpen(true);
                            }}
                          >
                            <ArrowUpRight size={15} />
                          </button>
                          <button
                            className="icon-btn"
                            aria-label={`Edit ${item.name}`}
                            onClick={() => {
                              setEditing(item);
                              setFormOpen(true);
                            }}
                          >
                            <Pencil size={15} />
                          </button>
                          {role !== 'member' ? (
                            <button
                              className="icon-btn hover:text-bad"
                              aria-label={`Archive ${item.name}`}
                              onClick={() => setArchiveTarget(item)}
                            >
                              <Trash2 size={15} />
                            </button>
                          ) : null}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {query.error ? (
            <div className="border-t border-line p-4">
              <ErrorState message={query.error instanceof Error ? query.error.message : undefined} onRetry={() => void query.refetch()} />
            </div>
          ) : null}
        </Panel>

        <div className="grid gap-x-6 gap-y-2 text-[12.5px] leading-relaxed text-muted sm:grid-cols-3">
          <p className="flex items-start gap-2">
            <ArrowDownLeft size={15} className="mt-0.5 shrink-0 text-good" aria-hidden="true" />
            Receipts raise the quantity and recalculate the weighted average cost.
          </p>
          <p className="flex items-start gap-2">
            <ArrowUpRight size={15} className="mt-0.5 shrink-0 text-warn" aria-hidden="true" />
            Usage lowers quantity and keeps the recorded cost.
          </p>
          <p className="flex items-start gap-2">
            <SlidersHorizontal size={15} className="mt-0.5 shrink-0 text-info" aria-hidden="true" />
            Adjustments set the counted quantity and are logged.
          </p>
        </div>
      </section>

      <ItemForm open={formOpen} onOpenChange={setFormOpen} item={editing} />
      <MovementForm
        open={movementOpen}
        onOpenChange={setMovementOpen}
        item={items.find((entry) => entry.id === (movementOpen ? selectedId ?? editing?.id : null)) ?? null}
      />
      <ItemDetailModal
        open={Boolean(selectedId) && !movementOpen}
        onOpenChange={(open) => !open && setSelectedId(null)}
        item={selectedItem}
        onEdit={() => {
          if (!selectedItem) return;
          setEditing(selectedItem);
          setSelectedId(null);
          setFormOpen(true);
        }}
        onMove={() => setMovementOpen(true)}
      />
      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => !open && setArchiveTarget(null)}
        title={`Archive ${archiveTarget?.name ?? 'this item'}?`}
        description="The item is hidden from active inventory and alerts. Movement history stays in the audit trail."
        confirmLabel="Archive item"
        destructive
        onConfirm={() => archiveTarget && archive.mutate(archiveTarget)}
        loading={archive.isPending}
      />
    </div>
  );
}
