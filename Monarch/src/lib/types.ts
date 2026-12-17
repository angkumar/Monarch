export type Role = 'owner' | 'admin' | 'member';
export type InvoiceDirection = 'receivable' | 'payable';
export type PaymentStatus = 'draft' | 'void' | 'paid' | 'partial' | 'overdue' | 'open';

export interface Party {
  id: string;
  businessId?: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  notes?: string | null;
  archived: boolean;
  createdAt?: string;
  openBalanceCents?: number;
  payableCents?: number;
  expenseCents?: number;
  invoiceCount?: number;
}

export interface Invoice {
  id: string;
  businessId: string;
  direction: InvoiceDirection;
  number: string;
  customerId: string | null;
  vendorId: string | null;
  issueDate: string;
  dueDate: string;
  currency: string;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  notes: string | null;
  status: 'draft' | 'sent' | 'void';
  sourceDocumentId: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  customerName: string | null;
  vendorName: string | null;
  counterpartyName: string;
  paidCents: number;
  balanceCents: number;
  paymentStatus: PaymentStatus;
  isOverdue: boolean;
  daysOverdue: number;
  lastPaymentDate: string | null;
  openFindingCount: number;
}

export interface InvoiceLine {
  id: string;
  invoiceId: string;
  description: string;
  quantityMilli: number;
  unitPriceCents: number;
  lineTotalCents: number;
  position: number;
}

export interface Payment {
  id: string;
  invoiceId: string;
  amountCents: number;
  paidAt: string;
  method: string | null;
  reference: string | null;
  createdAt: string;
}

export interface DocumentMeta {
  id: string;
  filename: string;
  mime: string;
  sizeBytes: number;
  sha256?: string;
  kind: string;
  extractionStatus: string;
  extracted?: unknown;
  invoiceId: string | null;
  createdAt: string;
  downloadUrl: string;
}

export interface Finding {
  id: string;
  invoiceId: string;
  auditRunId: string | null;
  ruleId: string;
  classification: 'confirmed' | 'potential' | 'missing_documentation' | 'informational';
  severity: 'high' | 'medium' | 'low' | 'info';
  confidence: number;
  title: string;
  explanation: string;
  recommendation: string;
  expectedCents: number | null;
  actualCents: number | null;
  differenceCents: number | null;
  evidence: Record<string, any>;
  status: 'open' | 'investigating' | 'resolved' | 'dismissed';
  resolutionNote: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  invoice?: {
    id: string;
    number: string;
    issueDate: string;
    dueDate: string;
    totalCents: number;
    currency: string;
    counterparty: string;
    direction: InvoiceDirection;
    paymentStatus: PaymentStatus;
  } | null;
  events?: FindingEvent[];
}

export interface FindingEvent {
  id: string;
  action: string;
  note: string | null;
  actorId: string;
  createdAt: string;
}

export interface InvoiceDetail {
  invoice: Invoice;
  items: InvoiceLine[];
  payments: Payment[];
  findings: Finding[];
  documents: DocumentMeta[];
  history: Array<{
    id: string;
    action: string;
    createdAt: string;
    userId: string | null;
    metadataJson: string | null;
  }>;
}

export interface Expense {
  id: string;
  vendorId: string | null;
  vendorName: string | null;
  category: string;
  description: string;
  amountCents: number;
  spentOn: string;
  isRecurring: boolean;
  notes: string | null;
  createdAt: string;
}

export interface Insight {
  id: string;
  kind: 'recurring' | 'unusual' | 'possible_duplicate' | 'summary';
  title: string;
  body: string;
  severity: 'info' | 'low' | 'medium';
  amountCents?: number;
  expenseIds?: string[];
}

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  unit: string;
  quantityMilli: number;
  quantity: string;
  unitCostCents: number;
  reorderLevelMilli: number;
  supplierId: string | null;
  supplierName: string | null;
  valueCents: number;
  lowStock: boolean;
  archived: boolean;
  updatedAt: string;
}

export interface Movement {
  id: string;
  itemId: string;
  type: 'in' | 'out' | 'adjust';
  quantityMilli: number;
  unitCostCents: number;
  occurredOn: string;
  reference: string | null;
  invoiceId: string | null;
  expenseId: string | null;
  note: string | null;
  createdAt: string;
}

export interface PurchaseOrder {
  id: string;
  number: string;
  vendorId: string;
  vendorName: string;
  issueDate: string;
  status: 'open' | 'approved' | 'closed' | 'cancelled';
  totalCents: number;
  notes: string | null;
  items: Array<{
    id: string;
    description: string;
    quantityMilli: number;
    unitPriceCents: number;
    lineTotalCents: number;
  }>;
}

export interface Contract {
  id: string;
  vendorId: string;
  vendorName: string;
  title: string;
  startDate: string;
  endDate: string | null;
  status: 'active' | 'expired' | 'draft';
  notes: string | null;
  items: Array<{
    id: string;
    description: string;
    unitPriceCents: number;
    unit: string;
    maxQuantityMilli: number | null;
  }>;
}

export interface WorkRecord {
  id: string;
  vendorId: string;
  vendorName: string;
  purchaseOrderId: string | null;
  contractId: string | null;
  workedOn: string;
  description: string;
  quantityMilli: number;
  unit: string;
  approvedBy: string;
  status: 'pending' | 'approved' | 'rejected';
  notes: string | null;
}

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  dueAt: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface AssistantConversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface Citation {
  type: string;
  id: string;
  label: string;
  link: string;
  amountCents?: number;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations: Citation[];
  meta: { mode: string; note: string; model?: string; factCount?: number } | null;
  createdAt: string;
}
