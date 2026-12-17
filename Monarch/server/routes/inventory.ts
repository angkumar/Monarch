import { Hono } from 'hono';
import { and, desc, eq } from 'drizzle-orm';
import { requireAuth, requireBusiness, requireRole, type AppEnv } from '../auth';
import { db, newId, nowIso } from '../db';
import { expenses, inventoryItems, inventoryMovements, invoices, vendors } from '../db/schema';
import { AppError, parse, readJson } from '../lib/http';
import { writeAuditLog } from '../lib/audit-log';
import { inventoryItemSchema, stockMovementSchema } from '@shared/schemas';
import { formatQuantity } from '@shared/money';

const inventoryRoutes = new Hono<AppEnv>();
inventoryRoutes.use('*', requireAuth, requireBusiness);

function stockValue(quantityMilli: number, unitCostCents: number): number {
  return Math.round((quantityMilli * unitCostCents) / 1000);
}

function supplierNames(businessId: string): Map<string, string> {
  return new Map(
    db
      .select({ id: vendors.id, name: vendors.name })
      .from(vendors)
      .where(eq(vendors.businessId, businessId))
      .all()
      .map((row) => [row.id, row.name]),
  );
}

function itemView(
  item: typeof inventoryItems.$inferSelect,
  names: Map<string, string>,
): typeof inventoryItems.$inferSelect & {
  supplierName: string | null;
  valueCents: number;
  lowStock: boolean;
  quantity: string;
} {
  return {
    ...item,
    supplierName: item.supplierId ? names.get(item.supplierId) ?? null : null,
    valueCents: stockValue(item.quantityMilli, item.unitCostCents),
    lowStock: item.quantityMilli <= item.reorderLevelMilli,
    quantity: formatQuantity(item.quantityMilli),
  };
}

inventoryRoutes.get('/', (c) => {
  const businessId = c.get('businessId');
  const names = supplierNames(businessId);
  const rows = db
    .select()
    .from(inventoryItems)
    .where(and(eq(inventoryItems.businessId, businessId), eq(inventoryItems.archived, false)))
    .orderBy(inventoryItems.name)
    .all()
    .map((item) => itemView(item, names));
  return c.json({
    data: {
      items: rows,
      metrics: {
        totalValueCents: rows.reduce((sum, item) => sum + item.valueCents, 0),
        itemCount: rows.length,
        lowStockCount: rows.filter((item) => item.lowStock).length,
        totalUnits: rows.reduce((sum, item) => sum + item.quantityMilli, 0),
      },
    },
  });
});

inventoryRoutes.post('/', async (c) => {
  const businessId = c.get('businessId');
  const user = c.get('user');
  const input = parse(inventoryItemSchema, await readJson(c));
  if (input.supplierId) {
    const supplier = db
      .select({ id: vendors.id })
      .from(vendors)
      .where(and(eq(vendors.id, input.supplierId), eq(vendors.businessId, businessId)))
      .get();
    if (!supplier) throw new AppError(400, 'supplier_not_found', 'Supplier not found.');
  }
  const id = newId();
  db.transaction((tx) => {
    tx.insert(inventoryItems)
      .values({
        id,
        businessId,
        sku: input.sku,
        name: input.name,
        unit: input.unit,
        quantityMilli: input.quantityMilli,
        unitCostCents: input.unitCostCents,
        reorderLevelMilli: input.reorderLevelMilli,
        supplierId: input.supplierId ?? null,
        archived: false,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      })
      .run();
    if (input.quantityMilli > 0) {
      tx.insert(inventoryMovements)
        .values({
          id: newId(),
          businessId,
          itemId: id,
          type: 'in',
          quantityMilli: input.quantityMilli,
          unitCostCents: input.unitCostCents,
          occurredOn: new Date().toISOString().slice(0, 10),
          reference: 'Opening balance',
          invoiceId: null,
          expenseId: null,
          note: 'Initial stock entered when the item was created.',
          createdBy: user.id,
          createdAt: nowIso(),
        })
        .run();
    }
  });
  writeAuditLog(c, 'inventory_item.created', 'inventory_item', id, {
    name: input.name,
    quantityMilli: input.quantityMilli,
  });
  return c.json({ data: { id } }, 201);
});

inventoryRoutes.patch('/:id', async (c) => {
  const businessId = c.get('businessId');
  const id = c.req.param('id');
  const input = parse(inventoryItemSchema, await readJson(c));
  const existing = db
    .select()
    .from(inventoryItems)
    .where(and(eq(inventoryItems.id, id), eq(inventoryItems.businessId, businessId)))
    .get();
  if (!existing) throw new AppError(404, 'item_not_found', 'Inventory item not found.');
  if (input.supplierId) {
    const supplier = db
      .select({ id: vendors.id })
      .from(vendors)
      .where(and(eq(vendors.id, input.supplierId), eq(vendors.businessId, businessId)))
      .get();
    if (!supplier) throw new AppError(400, 'supplier_not_found', 'Supplier not found.');
  }
  // Quantity changes must go through a stock movement to keep history.
  db.update(inventoryItems)
    .set({
      sku: input.sku,
      name: input.name,
      unit: input.unit,
      unitCostCents: input.unitCostCents,
      reorderLevelMilli: input.reorderLevelMilli,
      supplierId: input.supplierId ?? null,
      updatedAt: nowIso(),
    })
    .where(eq(inventoryItems.id, id))
    .run();
  writeAuditLog(c, 'inventory_item.updated', 'inventory_item', id, { name: input.name });
  return c.json({ data: { ok: true } });
});

inventoryRoutes.delete('/:id', requireRole('owner', 'admin'), (c) => {
  const businessId = c.get('businessId');
  const id = c.req.param('id');
  const existing = db
    .select()
    .from(inventoryItems)
    .where(and(eq(inventoryItems.id, id), eq(inventoryItems.businessId, businessId)))
    .get();
  if (!existing) throw new AppError(404, 'item_not_found', 'Inventory item not found.');
  db.update(inventoryItems).set({ archived: true, updatedAt: nowIso() }).where(eq(inventoryItems.id, id)).run();
  writeAuditLog(c, 'inventory_item.archived', 'inventory_item', id);
  return c.json({ data: { ok: true } });
});

inventoryRoutes.get('/:id/movements', (c) => {
  const businessId = c.get('businessId');
  const id = c.req.param('id');
  const item = db
    .select()
    .from(inventoryItems)
    .where(and(eq(inventoryItems.id, id), eq(inventoryItems.businessId, businessId)))
    .get();
  if (!item) throw new AppError(404, 'item_not_found', 'Inventory item not found.');
  const rows = db
    .select()
    .from(inventoryMovements)
    .where(and(eq(inventoryMovements.businessId, businessId), eq(inventoryMovements.itemId, id)))
    .orderBy(desc(inventoryMovements.occurredOn))
    .all();
  return c.json({ data: rows });
});

inventoryRoutes.post('/:id/movements', async (c) => {
  const businessId = c.get('businessId');
  const user = c.get('user');
  const id = c.req.param('id');
  const input = parse(stockMovementSchema, await readJson(c));
  const item = db
    .select()
    .from(inventoryItems)
    .where(and(eq(inventoryItems.id, id), eq(inventoryItems.businessId, businessId)))
    .get();
  if (!item) throw new AppError(404, 'item_not_found', 'Inventory item not found.');

  if (input.invoiceId) {
    const invoice = db
      .select({ id: invoices.id })
      .from(invoices)
      .where(and(eq(invoices.id, input.invoiceId), eq(invoices.businessId, businessId)))
      .get();
    if (!invoice) throw new AppError(400, 'invoice_not_found', 'Invoice not found.');
  }
  if (input.expenseId) {
    const expense = db
      .select({ id: expenses.id })
      .from(expenses)
      .where(and(eq(expenses.id, input.expenseId), eq(expenses.businessId, businessId)))
      .get();
    if (!expense) throw new AppError(400, 'expense_not_found', 'Expense not found.');
  }

  let newQuantity = item.quantityMilli;
  if (input.type === 'in') newQuantity += input.quantityMilli;
  if (input.type === 'out') newQuantity -= input.quantityMilli;
  if (input.type === 'adjust') newQuantity = input.quantityMilli;
  if (newQuantity < 0) {
    throw new AppError(400, 'negative_stock', `Only ${formatQuantity(item.quantityMilli)} ${item.unit} is on hand.`);
  }

  let newUnitCost = item.unitCostCents;
  if (input.type === 'in' && input.unitCostCents > 0) {
    const previousValue = BigInt(item.quantityMilli) * BigInt(item.unitCostCents);
    const addedValue = BigInt(input.quantityMilli) * BigInt(input.unitCostCents);
    const totalQuantity = BigInt(item.quantityMilli + input.quantityMilli);
    if (totalQuantity > 0n) {
      newUnitCost = Number((previousValue + addedValue + totalQuantity / 2n) / totalQuantity);
    }
  } else if ((input.type === 'adjust' || input.type === 'out') && input.unitCostCents > 0) {
    newUnitCost = input.unitCostCents;
  }

  db.transaction((tx) => {
    tx.insert(inventoryMovements)
      .values({
        id: newId(),
        businessId,
        itemId: id,
        type: input.type,
        quantityMilli: input.quantityMilli,
        unitCostCents: input.unitCostCents,
        occurredOn: input.occurredOn,
        reference: input.reference ?? null,
        invoiceId: input.invoiceId ?? null,
        expenseId: input.expenseId ?? null,
        note: input.note ?? null,
        createdBy: user.id,
        createdAt: nowIso(),
      })
      .run();
    tx.update(inventoryItems)
      .set({ quantityMilli: newQuantity, unitCostCents: newUnitCost, updatedAt: nowIso() })
      .where(eq(inventoryItems.id, id))
      .run();
  });
  writeAuditLog(c, 'inventory.movement', 'inventory_item', id, {
    type: input.type,
    quantityMilli: input.quantityMilli,
    newQuantityMilli: newQuantity,
  });

  const names = supplierNames(businessId);
  const updated = db.select().from(inventoryItems).where(eq(inventoryItems.id, id)).get();
  return c.json({ data: updated ? itemView(updated, names) : null }, 201);
});

export default inventoryRoutes;
