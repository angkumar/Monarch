import { sql } from 'drizzle-orm';
import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';
import type {
  ExpenseCategory,
  FindingClassification,
  FindingStatus,
  InvoiceDirection,
  NotificationType,
  Role,
  Severity,
} from '@shared/schemas';

const now = sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`;

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash').notNull(),
  lastLoginAt: text('last_login_at'),
  createdAt: text('created_at').notNull().default(now),
});

export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: text('expires_at').notNull(),
    userAgent: text('user_agent'),
    ip: text('ip'),
    createdAt: text('created_at').notNull().default(now),
  },
  (table) => [index('sessions_user_idx').on(table.userId)],
);

export const businesses = sqliteTable('businesses', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  currency: text('currency').notNull().default('USD'),
  isDemo: integer('is_demo', { mode: 'boolean' }).notNull().default(false),
  createdBy: text('created_by').notNull(),
  createdAt: text('created_at').notNull().default(now),
});

export const memberships = sqliteTable(
  'memberships',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: text('role').$type<Role>().notNull().default('member'),
    createdAt: text('created_at').notNull().default(now),
  },
  (table) => [
    uniqueIndex('memberships_business_user_uq').on(table.businessId, table.userId),
    index('memberships_user_idx').on(table.userId),
  ],
);

export const invitations = sqliteTable(
  'invitations',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    email: text('email'),
    role: text('role').$type<Role>().notNull().default('member'),
    code: text('code').notNull().unique(),
    createdBy: text('created_by').notNull(),
    expiresAt: text('expires_at').notNull(),
    acceptedAt: text('accepted_at'),
    acceptedBy: text('accepted_by'),
    createdAt: text('created_at').notNull().default(now),
  },
  (table) => [index('invitations_business_idx').on(table.businessId)],
);

export const customers = sqliteTable(
  'customers',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    email: text('email'),
    phone: text('phone'),
    notes: text('notes'),
    archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
    createdAt: text('created_at').notNull().default(now),
  },
  (table) => [index('customers_business_idx').on(table.businessId)],
);

export const vendors = sqliteTable(
  'vendors',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    email: text('email'),
    phone: text('phone'),
    notes: text('notes'),
    archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
    createdAt: text('created_at').notNull().default(now),
  },
  (table) => [index('vendors_business_idx').on(table.businessId)],
);

export const invoices = sqliteTable(
  'invoices',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    direction: text('direction').$type<InvoiceDirection>().notNull(),
    number: text('number').notNull(),
    customerId: text('customer_id').references(() => customers.id, { onDelete: 'set null' }),
    vendorId: text('vendor_id').references(() => vendors.id, { onDelete: 'set null' }),
    issueDate: text('issue_date').notNull(),
    dueDate: text('due_date').notNull(),
    currency: text('currency').notNull().default('USD'),
    subtotalCents: integer('subtotal_cents').notNull().default(0),
    taxCents: integer('tax_cents').notNull().default(0),
    totalCents: integer('total_cents').notNull().default(0),
    notes: text('notes'),
    status: text('status').$type<'draft' | 'sent' | 'void'>().notNull().default('sent'),
    sourceDocumentId: text('source_document_id'),
    createdBy: text('created_by').notNull(),
    createdAt: text('created_at').notNull().default(now),
    updatedAt: text('updated_at').notNull().default(now),
  },
  (table) => [
    index('invoices_business_date_idx').on(table.businessId, table.issueDate),
    index('invoices_business_direction_idx').on(table.businessId, table.direction),
    index('invoices_business_vendor_idx').on(table.businessId, table.vendorId),
    index('invoices_business_customer_idx').on(table.businessId, table.customerId),
    index('invoices_business_number_idx').on(table.businessId, table.number),
  ],
);

export const invoiceItems = sqliteTable(
  'invoice_items',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    invoiceId: text('invoice_id')
      .notNull()
      .references(() => invoices.id, { onDelete: 'cascade' }),
    description: text('description').notNull(),
    quantityMilli: integer('quantity_milli').notNull(),
    unitPriceCents: integer('unit_price_cents').notNull(),
    lineTotalCents: integer('line_total_cents').notNull(),
    position: integer('position').notNull().default(0),
  },
  (table) => [index('invoice_items_invoice_idx').on(table.invoiceId)],
);

export const payments = sqliteTable(
  'payments',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    invoiceId: text('invoice_id')
      .notNull()
      .references(() => invoices.id, { onDelete: 'cascade' }),
    amountCents: integer('amount_cents').notNull(),
    paidAt: text('paid_at').notNull(),
    method: text('method'),
    reference: text('reference'),
    createdBy: text('created_by').notNull(),
    createdAt: text('created_at').notNull().default(now),
  },
  (table) => [
    index('payments_business_date_idx').on(table.businessId, table.paidAt),
    index('payments_invoice_idx').on(table.invoiceId),
  ],
);

export const documents = sqliteTable(
  'documents',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    invoiceId: text('invoice_id').references(() => invoices.id, { onDelete: 'set null' }),
    uploadedBy: text('uploaded_by').notNull(),
    filename: text('filename').notNull(),
    mime: text('mime').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    sha256: text('sha256').notNull(),
    storagePath: text('storage_path').notNull(),
    kind: text('kind')
      .$type<'invoice' | 'purchase_order' | 'contract' | 'work_record' | 'receipt' | 'other'>()
      .notNull()
      .default('invoice'),
    extractionStatus: text('extraction_status')
      .$type<'pending' | 'extracted' | 'manual' | 'failed'>()
      .notNull()
      .default('pending'),
    extractedJson: text('extracted_json'),
    createdAt: text('created_at').notNull().default(now),
  },
  (table) => [
    index('documents_business_idx').on(table.businessId),
    index('documents_invoice_idx').on(table.invoiceId),
    index('documents_hash_idx').on(table.businessId, table.sha256),
  ],
);

export const purchaseOrders = sqliteTable(
  'purchase_orders',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    number: text('number').notNull(),
    vendorId: text('vendor_id')
      .notNull()
      .references(() => vendors.id, { onDelete: 'cascade' }),
    issueDate: text('issue_date').notNull(),
    status: text('status').$type<'open' | 'approved' | 'closed' | 'cancelled'>().notNull().default('approved'),
    totalCents: integer('total_cents').notNull().default(0),
    notes: text('notes'),
    createdBy: text('created_by').notNull(),
    createdAt: text('created_at').notNull().default(now),
  },
  (table) => [
    index('purchase_orders_business_idx').on(table.businessId),
    index('purchase_orders_vendor_idx').on(table.vendorId),
  ],
);

export const purchaseOrderItems = sqliteTable(
  'purchase_order_items',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    purchaseOrderId: text('purchase_order_id')
      .notNull()
      .references(() => purchaseOrders.id, { onDelete: 'cascade' }),
    description: text('description').notNull(),
    quantityMilli: integer('quantity_milli').notNull(),
    unitPriceCents: integer('unit_price_cents').notNull(),
    lineTotalCents: integer('line_total_cents').notNull(),
  },
  (table) => [index('po_items_po_idx').on(table.purchaseOrderId)],
);

export const contracts = sqliteTable(
  'contracts',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    vendorId: text('vendor_id')
      .notNull()
      .references(() => vendors.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    startDate: text('start_date').notNull(),
    endDate: text('end_date'),
    status: text('status').$type<'active' | 'expired' | 'draft'>().notNull().default('active'),
    notes: text('notes'),
    createdBy: text('created_by').notNull(),
    createdAt: text('created_at').notNull().default(now),
  },
  (table) => [
    index('contracts_business_idx').on(table.businessId),
    index('contracts_vendor_idx').on(table.vendorId),
  ],
);

export const contractItems = sqliteTable(
  'contract_items',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    contractId: text('contract_id')
      .notNull()
      .references(() => contracts.id, { onDelete: 'cascade' }),
    description: text('description').notNull(),
    unitPriceCents: integer('unit_price_cents').notNull(),
    unit: text('unit').notNull().default('item'),
    maxQuantityMilli: integer('max_quantity_milli'),
  },
  (table) => [index('contract_items_contract_idx').on(table.contractId)],
);

export const workRecords = sqliteTable(
  'work_records',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    vendorId: text('vendor_id')
      .notNull()
      .references(() => vendors.id, { onDelete: 'cascade' }),
    purchaseOrderId: text('purchase_order_id').references(() => purchaseOrders.id, {
      onDelete: 'set null',
    }),
    contractId: text('contract_id').references(() => contracts.id, { onDelete: 'set null' }),
    workedOn: text('worked_on').notNull(),
    description: text('description').notNull(),
    quantityMilli: integer('quantity_milli').notNull(),
    unit: text('unit').notNull().default('hour'),
    approvedBy: text('approved_by').notNull(),
    status: text('status').$type<'pending' | 'approved' | 'rejected'>().notNull().default('approved'),
    notes: text('notes'),
    createdBy: text('created_by').notNull(),
    createdAt: text('created_at').notNull().default(now),
  },
  (table) => [
    index('work_records_business_idx').on(table.businessId),
    index('work_records_vendor_idx').on(table.vendorId),
    index('work_records_date_idx').on(table.businessId, table.workedOn),
  ],
);

export const expenses = sqliteTable(
  'expenses',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    vendorId: text('vendor_id').references(() => vendors.id, { onDelete: 'set null' }),
    category: text('category').$type<ExpenseCategory>().notNull().default('other'),
    description: text('description').notNull(),
    amountCents: integer('amount_cents').notNull(),
    spentOn: text('spent_on').notNull(),
    isRecurring: integer('is_recurring', { mode: 'boolean' }).notNull().default(false),
    notes: text('notes'),
    documentId: text('document_id'),
    createdBy: text('created_by').notNull(),
    createdAt: text('created_at').notNull().default(now),
    updatedAt: text('updated_at').notNull().default(now),
  },
  (table) => [
    index('expenses_business_date_idx').on(table.businessId, table.spentOn),
    index('expenses_business_category_idx').on(table.businessId, table.category),
  ],
);

export const inventoryItems = sqliteTable(
  'inventory_items',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    sku: text('sku').notNull(),
    name: text('name').notNull(),
    unit: text('unit').notNull().default('item'),
    quantityMilli: integer('quantity_milli').notNull().default(0),
    unitCostCents: integer('unit_cost_cents').notNull().default(0),
    reorderLevelMilli: integer('reorder_level_milli').notNull().default(0),
    supplierId: text('supplier_id').references(() => vendors.id, { onDelete: 'set null' }),
    archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
    createdAt: text('created_at').notNull().default(now),
    updatedAt: text('updated_at').notNull().default(now),
  },
  (table) => [index('inventory_items_business_idx').on(table.businessId)],
);

export const inventoryMovements = sqliteTable(
  'inventory_movements',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    itemId: text('item_id')
      .notNull()
      .references(() => inventoryItems.id, { onDelete: 'cascade' }),
    type: text('type').$type<'in' | 'out' | 'adjust'>().notNull(),
    quantityMilli: integer('quantity_milli').notNull(),
    unitCostCents: integer('unit_cost_cents').notNull().default(0),
    occurredOn: text('occurred_on').notNull(),
    reference: text('reference'),
    invoiceId: text('invoice_id').references(() => invoices.id, { onDelete: 'set null' }),
    expenseId: text('expense_id').references(() => expenses.id, { onDelete: 'set null' }),
    note: text('note'),
    createdBy: text('created_by').notNull(),
    createdAt: text('created_at').notNull().default(now),
  },
  (table) => [
    index('inventory_movements_item_idx').on(table.itemId),
    index('inventory_movements_business_idx').on(table.businessId),
  ],
);

export const auditRuns = sqliteTable(
  'audit_runs',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    invoiceId: text('invoice_id').references(() => invoices.id, { onDelete: 'set null' }),
    runBy: text('run_by').notNull(),
    status: text('status').$type<'running' | 'completed' | 'failed'>().notNull().default('running'),
    summaryJson: text('summary_json'),
    engineVersion: text('engine_version').notNull().default('1.0'),
    createdAt: text('created_at').notNull().default(now),
    completedAt: text('completed_at'),
  },
  (table) => [index('audit_runs_business_idx').on(table.businessId, table.createdAt)],
);

export const auditFindings = sqliteTable(
  'audit_findings',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    auditRunId: text('audit_run_id').references(() => auditRuns.id, { onDelete: 'set null' }),
    invoiceId: text('invoice_id')
      .notNull()
      .references(() => invoices.id, { onDelete: 'cascade' }),
    ruleId: text('rule_id').notNull(),
    classification: text('classification').$type<FindingClassification>().notNull(),
    severity: text('severity').$type<Severity>().notNull(),
    confidence: integer('confidence').notNull().default(50),
    title: text('title').notNull(),
    explanation: text('explanation').notNull(),
    recommendation: text('recommendation').notNull(),
    expectedCents: integer('expected_cents'),
    actualCents: integer('actual_cents'),
    differenceCents: integer('difference_cents'),
    evidenceJson: text('evidence_json'),
    fingerprint: text('fingerprint').notNull(),
    status: text('status').$type<FindingStatus>().notNull().default('open'),
    resolutionNote: text('resolution_note'),
    resolvedBy: text('resolved_by'),
    resolvedAt: text('resolved_at'),
    createdAt: text('created_at').notNull().default(now),
    updatedAt: text('updated_at').notNull().default(now),
  },
  (table) => [
    index('findings_business_status_idx').on(table.businessId, table.status),
    index('findings_business_fingerprint_idx').on(table.businessId, table.fingerprint),
    index('findings_invoice_idx').on(table.invoiceId),
  ],
);

export const findingEvents = sqliteTable(
  'finding_events',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    findingId: text('finding_id')
      .notNull()
      .references(() => auditFindings.id, { onDelete: 'cascade' }),
    actorId: text('actor_id').notNull(),
    action: text('action').notNull(),
    note: text('note'),
    createdAt: text('created_at').notNull().default(now),
  },
  (table) => [index('finding_events_finding_idx').on(table.findingId)],
);

export const notifications = sqliteTable(
  'notifications',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').$type<NotificationType>().notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    link: text('link'),
    dueAt: text('due_at'),
    readAt: text('read_at'),
    dismissedAt: text('dismissed_at'),
    dedupeKey: text('dedupe_key').notNull(),
    createdAt: text('created_at').notNull().default(now),
  },
  (table) => [
    uniqueIndex('notifications_dedupe_uq').on(table.businessId, table.userId, table.dedupeKey),
    index('notifications_user_idx').on(table.businessId, table.userId, table.createdAt),
  ],
);

export const notificationPreferences = sqliteTable(
  'notification_preferences',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').$type<NotificationType>().notNull(),
    enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
  },
  (table) => [
    uniqueIndex('notification_prefs_uq').on(table.businessId, table.userId, table.type),
  ],
);

export const aiConversations = sqliteTable(
  'ai_conversations',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    createdAt: text('created_at').notNull().default(now),
    updatedAt: text('updated_at').notNull().default(now),
  },
  (table) => [index('ai_conversations_user_idx').on(table.businessId, table.userId)],
);

export const aiMessages = sqliteTable(
  'ai_messages',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => aiConversations.id, { onDelete: 'cascade' }),
    role: text('role').$type<'user' | 'assistant'>().notNull(),
    content: text('content').notNull(),
    citationsJson: text('citations_json'),
    metaJson: text('meta_json'),
    model: text('model'),
    createdAt: text('created_at').notNull().default(now),
  },
  (table) => [index('ai_messages_conversation_idx').on(table.conversationId)],
);

export const auditLogs = sqliteTable(
  'audit_logs',
  {
    id: text('id').primaryKey(),
    businessId: text('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    userId: text('user_id'),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    metadataJson: text('metadata_json'),
    ip: text('ip'),
    createdAt: text('created_at').notNull().default(now),
  },
  (table) => [index('audit_logs_business_idx').on(table.businessId, table.createdAt)],
);
