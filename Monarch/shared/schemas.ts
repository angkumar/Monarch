import { z } from 'zod';

export const ROLES = ['owner', 'admin', 'member'] as const;
export type Role = (typeof ROLES)[number];

export const INVOICE_DIRECTIONS = ['receivable', 'payable'] as const;
export type InvoiceDirection = (typeof INVOICE_DIRECTIONS)[number];

export const EXPENSE_CATEGORIES = [
  'software',
  'contractors',
  'office',
  'marketing',
  'travel',
  'meals',
  'utilities',
  'equipment',
  'professional_services',
  'taxes',
  'other',
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  software: 'Software',
  contractors: 'Contractors',
  office: 'Office',
  marketing: 'Marketing',
  travel: 'Travel',
  meals: 'Meals',
  utilities: 'Utilities',
  equipment: 'Equipment',
  professional_services: 'Professional services',
  taxes: 'Taxes',
  other: 'Other',
};

export const FINDING_STATUSES = ['open', 'investigating', 'resolved', 'dismissed'] as const;
export type FindingStatus = (typeof FINDING_STATUSES)[number];

export const FINDING_CLASSIFICATIONS = [
  'confirmed',
  'potential',
  'missing_documentation',
  'informational',
] as const;
export type FindingClassification = (typeof FINDING_CLASSIFICATIONS)[number];

export const SEVERITIES = ['high', 'medium', 'low', 'info'] as const;
export type Severity = (typeof SEVERITIES)[number];

export const NOTIFICATION_TYPES = [
  'invoice_due_soon',
  'invoice_overdue',
  'bill_due_soon',
  'finding_open',
  'low_stock',
  'recurring_expense',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const NOTIFICATION_LABELS: Record<NotificationType, string> = {
  invoice_due_soon: 'Invoice due soon',
  invoice_overdue: 'Overdue invoices',
  bill_due_soon: 'Bills due soon',
  finding_open: 'Unresolved audit findings',
  low_stock: 'Low inventory',
  recurring_expense: 'Recurring costs',
};

export const UNIT_TYPES = ['item', 'hour', 'month', 'kg', 'day'] as const;
export type UnitType = (typeof UNIT_TYPES)[number];

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD'] as const;

// ---------------------------------------------------------------------------
// Validation helpers
// ---------------------------------------------------------------------------

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const emailSchema = z
  .string()
  .trim()
  .min(3, 'Enter an email address')
  .max(254)
  .refine((value) => emailPattern.test(value), 'Enter a valid email address');

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
export const dateSchema = z
  .string()
  .regex(datePattern, 'Use YYYY-MM-DD')
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, 'Use a real date');

export const idSchema = z.string().min(1).max(100);
const centsSchema = z.number().int().min(0).max(9_000_000_000_000);
const quantitySchema = z.number().int().min(0).max(9_000_000_000);
const trimmed = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value === '' ? undefined : value));

export const roleSchema = z.enum(ROLES);
export const currencySchema = z.enum(CURRENCIES);
export const directionSchema = z.enum(INVOICE_DIRECTIONS);

// ---------------------------------------------------------------------------
// Auth and business
// ---------------------------------------------------------------------------

export const signupSchema = z.object({
  name: trimmed(80),
  email: emailSchema.transform((value) => value.toLowerCase()),
  password: z.string().min(10, 'Use at least 10 characters').max(200),
});

export const loginSchema = z.object({
  email: emailSchema.transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(200),
});

export const profileSchema = z.object({
  name: trimmed(80),
  email: emailSchema.transform((value) => value.toLowerCase()),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(10, 'Use at least 10 characters').max(200),
});

export const businessCreateSchema = z.object({
  name: trimmed(120),
  currency: currencySchema.default('USD'),
});

export const businessUpdateSchema = z.object({
  name: trimmed(120),
  currency: currencySchema,
});

export const inviteSchema = z.object({
  email: z
    .string()
    .trim()
    .max(254)
    .optional()
    .transform((value) => (value === '' ? undefined : value))
    .refine((value) => value === undefined || emailPattern.test(value), 'Enter a valid email address')
    .transform((value) => value?.toLowerCase()),
  role: roleSchema.exclude(['owner']).default('member'),
});

export const joinBusinessSchema = z.object({
  code: z.string().trim().min(4).max(40),
});

export const memberRoleSchema = z.object({
  role: roleSchema.exclude(['owner']),
});

// ---------------------------------------------------------------------------
// Parties
// ---------------------------------------------------------------------------

export const partySchema = z.object({
  name: trimmed(120),
  email: optionalText(254),
  phone: optionalText(40),
  notes: optionalText(1000),
});

// ---------------------------------------------------------------------------
// Invoices and payments
// ---------------------------------------------------------------------------

export const invoiceItemSchema = z.object({
  description: trimmed(300),
  quantityMilli: quantitySchema,
  unitPriceCents: centsSchema,
});

export const invoiceCreateSchema = z.object({
  direction: directionSchema,
  number: trimmed(60),
  customerId: idSchema.nullish(),
  vendorId: idSchema.nullish(),
  issueDate: dateSchema,
  dueDate: dateSchema,
  taxCents: centsSchema.default(0),
  notes: optionalText(2000),
  items: z.array(invoiceItemSchema).min(1, 'Add at least one line item').max(100),
  sourceDocumentId: idSchema.nullish(),
});

export const invoiceUpdateSchema = invoiceCreateSchema;

export const paymentSchema = z.object({
  amountCents: centsSchema.refine((value) => value > 0, 'Payment must be more than zero'),
  paidAt: dateSchema,
  method: optionalText(60),
  reference: optionalText(100),
});

// ---------------------------------------------------------------------------
// Evidence records
// ---------------------------------------------------------------------------

const evidenceItemSchema = z.object({
  description: trimmed(300),
  quantityMilli: quantitySchema,
  unitPriceCents: centsSchema,
});

export const purchaseOrderSchema = z.object({
  number: trimmed(60),
  vendorId: idSchema,
  issueDate: dateSchema,
  status: z.enum(['open', 'approved', 'closed', 'cancelled']).default('approved'),
  notes: optionalText(1000),
  items: z.array(evidenceItemSchema).min(1).max(100),
});

export const contractSchema = z.object({
  vendorId: idSchema,
  title: trimmed(160),
  startDate: dateSchema,
  endDate: dateSchema.nullish(),
  status: z.enum(['active', 'expired', 'draft']).default('active'),
  notes: optionalText(1000),
  items: z
    .array(
      z.object({
        description: trimmed(300),
        unitPriceCents: centsSchema,
        unit: z.enum(UNIT_TYPES).default('item'),
        maxQuantityMilli: quantitySchema.nullish(),
      }),
    )
    .min(1)
    .max(100),
});

export const workRecordSchema = z.object({
  vendorId: idSchema,
  purchaseOrderId: idSchema.nullish(),
  contractId: idSchema.nullish(),
  workedOn: dateSchema,
  description: trimmed(300),
  quantityMilli: quantitySchema,
  unit: z.enum(UNIT_TYPES).default('hour'),
  approvedBy: trimmed(120),
  status: z.enum(['pending', 'approved', 'rejected']).default('approved'),
  notes: optionalText(1000),
});

// ---------------------------------------------------------------------------
// Expenses, inventory, assistant, notifications
// ---------------------------------------------------------------------------

export const expenseSchema = z.object({
  vendorId: idSchema.nullish(),
  category: z.enum(EXPENSE_CATEGORIES).default('other'),
  description: trimmed(300),
  amountCents: centsSchema,
  spentOn: dateSchema,
  isRecurring: z.boolean().default(false),
  notes: optionalText(1000),
});

export const expenseUpdateSchema = expenseSchema;

export const inventoryItemSchema = z.object({
  sku: trimmed(60),
  name: trimmed(160),
  unit: z.enum(UNIT_TYPES).default('item'),
  quantityMilli: quantitySchema,
  unitCostCents: centsSchema,
  reorderLevelMilli: quantitySchema,
  supplierId: idSchema.nullish(),
});

export const stockMovementSchema = z.object({
  type: z.enum(['in', 'out', 'adjust']),
  quantityMilli: quantitySchema.refine((value) => value > 0, 'Quantity must be more than zero'),
  unitCostCents: centsSchema,
  occurredOn: dateSchema,
  reference: optionalText(100),
  invoiceId: idSchema.nullish(),
  expenseId: idSchema.nullish(),
  note: optionalText(500),
});

export const findingUpdateSchema = z.object({
  status: z.enum(FINDING_STATUSES),
  note: optionalText(1000),
});

export const assistantMessageSchema = z.object({
  content: z.string().trim().min(2, 'Ask a question').max(1200),
});

export const assistantConversationSchema = z.object({
  title: optionalText(120),
});

export const notificationPreferenceSchema = z.object({
  preferences: z
    .array(
      z.object({
        type: z.enum(NOTIFICATION_TYPES),
        enabled: z.boolean(),
      }),
    )
    .max(12),
});

export const reportKindSchema = z.enum(['pl', 'categories', 'aging', 'vendors', 'invoices']);

export type SignupInput = z.infer<typeof signupSchema>;
export type InvoiceCreateInput = z.infer<typeof invoiceCreateSchema>;
export type ExpenseInput = z.infer<typeof expenseSchema>;
export type PartyInput = z.infer<typeof partySchema>;
