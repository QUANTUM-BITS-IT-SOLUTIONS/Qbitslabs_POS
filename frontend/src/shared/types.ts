// ─── Qbitslabs POS domain types ─────────────────────────────────────────────────
// Frontend domain types, mapped from the live Qbitslabs API by src/services/http/mappers.ts.

export type ID = string;

export type Money = number; // INR, stored as number with 2dp precision in services

export type PaymentMethod = 'cash' | 'card' | 'upi' | 'wallet' | 'credit' | 'split';

export type ProductStatus = 'active' | 'inactive' | 'out_of_stock';
export type PackType = 'packaged' | 'loose';
export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';

export interface Category {
  id: ID;
  name: string;
  description?: string;
  parentId?: ID | null;
  status: 'active' | 'inactive';
}

export interface Brand {
  id: ID;
  name: string;
  status: 'active' | 'inactive';
}

export interface ProductSupplier {
  id: ID;
  supplierId: ID;
  supplierName: string;
  supplierCode: string;
  purchasePrice: Money;
  isPreferred: boolean;
}

export interface ProductSellingUnit {
  id: ID;
  unitId: ID;
  unitCode: string;
  unitName: string;
  quantity: number; // base units per selling unit
  sellingPrice: Money;
  barcode?: string;
  isDefault: boolean;
}

export interface ProductBatch {
  id: ID;
  batchNumber: string;
  expiryDate?: string;
  quantity: number;
  purchasePrice: Money;
}

export interface Product {
  id: ID;
  name: string;
  sku: string;
  barcode?: string;
  categoryId: ID;
  brandId?: ID;
  purchasePrice: Money;
  sellingPrice: Money;
  mrp: Money;
  gstRate: number; // percent, e.g. 5 | 12 | 18 | 28
  unit: string; // e.g. 'pcs', 'kg', 'L', 'pack'
  packType: PackType;
  stock: number;
  minStock: number;
  image?: string; // data-URL or placeholder key
  status: ProductStatus;
  hsnCode?: string;
  description?: string;
  productSuppliers?: ProductSupplier[];
  sellingUnits?: ProductSellingUnit[];
  batches?: ProductBatch[];
}

export type CustomerGroup = 'regular' | 'vip' | 'wholesale' | 'corporate';

export interface Customer {
  id: ID;
  name: string;
  phone: string;
  email?: string;
  customerCode: string; // human friendly e.g. C-1001
  qrIdentifier?: string; // placeholder identifier
  totalPurchases: Money;
  totalOrders: number;
  averageOrderValue: Money;
  outstandingBalance: Money; // positive = customer owes store (khata debit)
  creditLimit: Money;
  lastPurchaseAt?: string;
  registeredAt: string;
  status: 'active' | 'inactive';
  notes?: string;
  address?: string;
  gstin?: string;
  group?: CustomerGroup;
  loyaltyPoints?: number;
  loyaltyTier?: string;
}

export interface Supplier {
  id: ID;
  name: string;
  contactPerson?: string;
  phone: string;
  email?: string;
  supplierCode: string;
  totalPurchases: Money;
  totalOrders: number;
  outstandingBalance: Money; // positive = store owes supplier
  creditLimit: Money;
  paymentTerms?: string; // e.g. "Net 30", "COD"
  lastPurchaseAt?: string;
  status: 'active' | 'inactive';
  notes?: string;
  address?: string;
  gstin?: string;
}

export type InvoiceStatus = 'completed' | 'held' | 'returned' | 'cancelled';
export type InvoiceType = 'sale' | 'sale_return' | 'purchase' | 'purchase_return';

export type ReturnReason =
  | 'damaged'
  | 'defective'
  | 'wrong_item'
  | 'not_as_described'
  | 'customer_preference'
  | 'expired'
  | 'other';

export type ReturnDisposition = 'resalable' | 'damaged' | 'write_off' | 'supplier_return';

export type RefundStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';

export interface Refund {
  id: ID;
  refundNumber: string;
  invoiceId: ID;
  invoiceNumber: string;
  amount: Money;
  method: PaymentMethod;
  status: RefundStatus;
  reference?: string;
  processedBy?: string;
  processedAt?: string;
  createdAt: string;
}

export interface InvoiceLine {
  id: ID;
  productId?: ID;
  productName: string;
  sku?: string;
  quantity: number;
  unit: string;
  unitPrice: Money;
  discount: Money; // absolute amount on the line
  gstRate: number;
  total: Money;
  weight?: number; // kg for weight-based lines
  discountReason?: string;
  priceOverride?: boolean;
  // Return-related fields
  returnableQty?: number; // quantity available for return
  returnedQty?: number; // quantity already returned
}

export interface PaymentSplit {
  method: PaymentMethod;
  amount: Money;
}

export interface Invoice {
  id: ID;
  invoiceNumber: string;
  type: InvoiceType;
  status: InvoiceStatus;
  customerId?: ID;
  customerName?: string;
  supplierId?: ID;
  lines: InvoiceLine[];
  subtotal: Money;
  discountTotal: Money;
  taxTotal: Money;
  grandTotal: Money;
  payments: PaymentSplit[];
  discountReason?: string;
  cashierName?: string;
  cashierId?: string;
  terminalId?: string;
  terminalName?: string;
  storeId?: ID;
  storeName?: string;
  createdAt: string; // ISO
  heldAt?: string;
  completedAt?: string;
  // Return-related
  originalInvoiceId?: ID; // For sale_return invoices
  returnReason?: string;
  returnDisposition?: ReturnDisposition;
}

export type StockMovementType =
  | 'purchase'
  | 'sale'
  | 'sale_return'
  | 'supplier_return'
  | 'adjustment'
  | 'transfer_out'
  | 'transfer_in'
  | 'opening'
  | 'damaged'
  | 'expired'
  | 'stock_count';

export interface StockMovement {
  id: ID;
  productId: ID;
  productName: string;
  type: StockMovementType;
  quantity: number; // signed
  reason?: string;
  referenceId?: string;
  createdAt: string;
  storeId?: ID;
}

export interface StockTransfer {
  id: ID;
  transferNumber: string;
  productId: ID;
  productName: string;
  fromStoreId: ID;
  toStoreId: ID;
  quantity: number;
  status: 'pending' | 'in_transit' | 'received' | 'cancelled';
  createdAt: string;
  receivedAt?: string;
}

export interface StockCountItem {
  id: ID;
  productId: ID;
  productName: string;
  sku: string;
  unitCode: string;
  systemQty: number;
  countedQty?: number;
  variance?: number;
}

export interface StockCount {
  id: ID;
  storeId: ID;
  storeName: string;
  status: 'draft' | 'in_progress' | 'completed' | 'cancelled';
  notes?: string;
  itemCount: number;
  createdAt: string;
  completedAt?: string;
  items?: StockCountItem[];
}

export interface PriceHistoryEntry {
  id: ID;
  productId: ID;
  type: 'purchase' | 'selling' | 'mrp';
  oldPrice?: number;
  newPrice: number;
  changedById?: string;
  createdAt: string;
}

export interface ReorderAlert {
  productId: ID;
  sku: string;
  name: string;
  unit: { code: string; name: string };
  currentStock: number;
  minStock: number;
  deficit: number;
  status: 'out_of_stock' | 'low_stock' | 'ok';
}

export type PurchaseOrderStatus = 'draft' | 'pending' | 'approved' | 'partial' | 'received' | 'cancelled';

export interface PurchaseOrder {
  id: ID;
  poNumber: string;
  supplierId: ID;
  supplierName: string;
  status: PurchaseOrderStatus;
  expectedAt?: string;
  supplierRef?: string;
  lines: InvoiceLine[];
  subtotal: Money;
  taxTotal: Money;
  discountTotal: Money;
  grandTotal: Money;
  notes?: string;
  createdAt: string;
  approvedAt?: string;
  receivedAt?: string;
}

export interface Expense {
  id: ID;
  expenseNumber: string;
  category: string;
  description: string;
  amount: Money;
  paymentMethod: PaymentMethod;
  createdBy: string;
  createdAt: string;
  storeId?: ID;
}

export interface CashMovement {
  id: ID;
  type: 'opening' | 'sale' | 'expense' | 'deposit' | 'withdrawal' | 'closing';
  amount: Money;
  description: string;
  createdAt: string;
}

export interface DayClosing {
  id: ID;
  storeId: ID;
  date: string;
  openingCash: Money;
  expectedCash: Money;
  actualCash: Money;
  difference: Money;
  totalSales: Money;
  totalExpenses: Money;
  status: 'open' | 'closed' | 'approved';
  closedBy?: string;
  closedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
}

export interface KhataEntry {
  id: ID;
  customerId: ID;
  type: 'credit' | 'payment' | 'advance'; // credit = customer owes more; payment = reduces balance; advance = customer prepaid
  amount: Money;
  description: string;
  referenceId?: string;
  referenceType?: 'sale' | 'payment' | 'adjustment';
  dueDate?: string;
  createdAt: string;
  createdBy: string;
}

export interface SupplierLedgerEntry {
  id: ID;
  supplierId: ID;
  type: 'debit' | 'payment' | 'credit_note'; // debit = store owes supplier; payment = reduces balance; credit_note = supplier credit
  amount: Money;
  description: string;
  referenceId?: string;
  referenceType?: 'purchase' | 'payment' | 'return' | 'adjustment';
  dueDate?: string;
  createdAt: string;
  createdBy: string;
}

export interface LoyaltyTransaction {
  id: ID;
  customerId: ID;
  type: 'earned' | 'redeemed' | 'expired' | 'adjusted';
  points: number; // positive for earned, negative for redeemed
  reason: string;
  referenceId?: string;
  referenceType?: 'sale' | 'redemption' | 'manual_adjust';
  balanceAfter: number;
  expiryDate?: string;
  createdAt: string;
  createdBy: string;
}

export interface GoodsReceipt {
  id: ID;
  receiptNumber: string;
  purchaseOrderId: ID;
  poNumber: string;
  supplierId: ID;
  supplierName: string;
  status: 'partial' | 'complete';
  receivedAt: string;
  receivedBy: string;
  notes?: string;
  lines: {
    productId: ID;
    productName: string;
    orderedQty: number;
    receivedQty: number;
    rejectedQty: number;
    damagedQty: number;
    batchNumber?: string;
    expiryDate?: string;
    purchaseRate: Money;
  }[];
  totalReceived: number;
  totalRejected: number;
  totalDamaged: number;
}

// Cash Management Types
export type CashTransactionType = 'opening' | 'cash_sale' | 'collection' | 'refund' | 'expense' | 'deposit' | 'withdrawal' | 'closing';

export interface CashTransaction {
  id: ID;
  type: CashTransactionType;
  amount: Money;
  description: string;
  referenceId?: string;
  referenceType?: string;
  createdAt: string;
  createdBy: string;
  terminalId?: ID;
  shiftId?: ID;
}

export interface CashSummary {
  openingCash: Money;
  cashSales: Money;
  cashCollections: Money;
  cashRefunds: Money;
  cashExpenses: Money;
  deposits: Money;
  withdrawals: Money;
  expectedClosing: Money;
  actualClosing?: Money;
  variance?: Money;
}

// Cashier Shift Types
export type ShiftStatus = 'open' | 'closed' | 'approved';

export interface CashierShift {
  id: ID;
  shiftNumber: string;
  cashierId: ID;
  cashierName: string;
  terminalId: ID;
  terminalName: string;
  status: ShiftStatus;
  openingCash: Money;
  closingCash?: Money;
  expectedCash?: Money;
  variance?: Money;
  openedAt: string;
  closedAt?: string;
  approvedAt?: string;
  approvedBy?: string;
  notes?: string;
  transactions: CashTransaction[];
}

// Expense Types
export type ExpenseCategory = 'rent' | 'utilities' | 'salary' | 'maintenance' | 'supplies' | 'marketing' | 'other';
export type ExpenseStatus = 'pending' | 'approved' | 'rejected';

export interface Expense {
  id: ID;
  expenseNumber: string;
  category: ExpenseCategory;
  name: string;
  amount: Money;
  date: string;
  paymentMethod: PaymentMethod;
  reference?: string;
  notes?: string;
  attachments?: string[];
  userId: ID;
  userName: string;
  status: ExpenseStatus;
  approvedBy?: string;
  approvedAt?: string;
  createdAt: string;
}

// Profit and Loss Types
export interface ProfitLoss {
  period: string;
  grossRevenue: Money;
  discounts: Money;
  returns: Money;
  netSales: Money;
  costOfGoodsSold: Money;
  grossProfit: Money;
  operatingExpenses: Money;
  netProfit: Money;
  calculationRules: string[];
}

export interface User {
  id: ID;
  name: string;
  email: string;
  role: string;
  status: 'active' | 'inactive';
  lastLoginAt?: string;
}

export interface Role {
  id: ID;
  name: string;
  permissions: string[];
  userCount: number;
}

export interface Terminal {
  id: ID;
  name: string;
  code: string;
  status: 'online' | 'offline' | 'maintenance';
  storeId: ID;
  lastSeenAt?: string;
}

export interface Store {
  id: ID;
  name: string;
  code: string;
  address: string;
  phone: string;
  gstin: string;
  currency: string;
}

export interface Notification {
  id: ID;
  title: string;
  body: string;
  type: 'info' | 'warning' | 'success' | 'error';
  read: boolean;
  createdAt: string;
}

export interface DateRange {
  from: string; // ISO date yyyy-mm-dd
  to: string;
}

export interface DashboardMetrics {
  todaySales: Money;
  totalRevenue: Money;
  grossProfit: Money;
  totalExpenses: Money;
  netProfit: Money;
  discountTotal: Money;
  taxTotal: Money;
  returnsTotal: Money;
  transactions: number;
  averageOrderValue: Money;
  totalProducts: number;
  lowStockProducts: number;
  inventoryValue: Money;
}

export interface DimensionSales {
  name: string;
  sales: Money;
  orders: number;
}

export interface SalesPoint {
  date: string;
  sales: Money;
  orders: number;
}

export interface PaymentBreakdown {
  method: PaymentMethod;
  amount: Money;
  share: number; // percent
}

export interface CategorySales {
  category: string;
  sales: Money;
  share: number;
}

export interface TopProduct {
  productId: ID;
  name: string;
  quantity: number;
  revenue: Money;
}

// Multi-Tenancy Types
export interface Tenant {
  id: ID;
  name: string;
  slug: string;
  status: 'active' | 'suspended' | 'trial';
  subscriptionPlan: string;
  trialEndsAt?: string;
  billingStatus: 'active' | 'past_due' | 'cancelled';
  createdAt: string;
  updatedAt: string;
}

export interface TenantMembership {
  id: ID;
  tenantId: ID;
  userId: ID;
  role: string;
  permissions: string[];
  storeIds?: ID[];
  terminalIds?: ID[];
  createdAt: string;
}

export interface SubscriptionPlan {
  id: ID;
  name: string;
  price: Money;
  billingCycle: 'monthly' | 'yearly';
  features: string[];
  limits: {
    stores: number;
    terminals: number;
    users: number;
    products: number;
  };
  isActive: boolean;
}

export interface Subscription {
  id: ID;
  tenantId: ID;
  planId: ID;
  status: 'active' | 'trial' | 'past_due' | 'cancelled';
  trialEndsAt?: string;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelledAt?: string;
  createdAt: string;
}

export interface PlatformAdmin {
  id: ID;
  email: string;
  name: string;
  role: 'super_admin' | 'support' | 'billing';
  permissions: string[];
  lastLoginAt?: string;
  createdAt: string;
}

export interface TenantIsolation {
  tenantId: ID;
  storeId?: ID;
  terminalId?: ID;
  userId: ID;
  permissions: string[];
}
