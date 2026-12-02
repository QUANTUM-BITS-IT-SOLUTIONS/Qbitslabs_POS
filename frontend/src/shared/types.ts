// â”€â”€â”€ Qbitslabs POS domain types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Local copy (frontend owns its domain types â€” decoupled from backend in Phase 2).
// All data served by mock services is clearly demonstration data.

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
}

export interface Customer {
  id: ID;
  name: string;
  phone: string;
  email?: string;
  customerCode: string; // human friendly e.g. C-1001
  qrIdentifier?: string; // placeholder identifier
  totalPurchases: Money;
  outstandingBalance: Money; // positive = customer owes store (khata debit)
  lastPurchaseAt?: string;
  status: 'active' | 'inactive';
  notes?: string;
  address?: string;
  gstin?: string;
}

export interface Supplier {
  id: ID;
  name: string;
  phone: string;
  email?: string;
  supplierCode: string;
  totalPurchases: Money;
  outstandingBalance: Money; // positive = store owes supplier
  lastPurchaseAt?: string;
  status: 'active' | 'inactive';
  notes?: string;
  address?: string;
  gstin?: string;
}

export type InvoiceStatus = 'completed' | 'held' | 'returned' | 'cancelled';
export type InvoiceType = 'sale' | 'sale_return' | 'purchase' | 'purchase_return';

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
  cashierName?: string;
  terminalId?: string;
  createdAt: string; // ISO
  heldAt?: string;
}

export type StockMovementType =
  'purchase' | 'sale' | 'sale_return' | 'adjustment' | 'transfer_out' | 'transfer_in' | 'opening';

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

export interface PurchaseOrder {
  id: ID;
  poNumber: string;
  supplierId: ID;
  supplierName: string;
  status: 'draft' | 'sent' | 'partial' | 'received' | 'cancelled';
  expectedAt?: string;
  lines: InvoiceLine[];
  subtotal: Money;
  taxTotal: Money;
  grandTotal: Money;
  createdAt: string;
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
  status: 'open' | 'closed';
  closedBy?: string;
  closedAt?: string;
}

export interface KhataEntry {
  id: ID;
  customerId: ID;
  type: 'credit' | 'payment'; // credit = customer owes more; payment = reduces balance
  amount: Money;
  description: string;
  referenceId?: string;
  createdAt: string;
  createdBy: string;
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
  transactions: number;
  averageOrderValue: Money;
  totalProducts: number;
  lowStockProducts: number;
  inventoryValue: Money;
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
