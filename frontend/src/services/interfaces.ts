import type {
  Brand,
  CashMovement,
  Category,
  Customer,
  DayClosing,
  Expense,
  Invoice,
  KhataEntry,
  Notification,
  PriceHistoryEntry,
  Product,
  PurchaseOrder,
  ReorderAlert,
  Refund,
  Role,
  StockCount,
  StockMovement,
  StockTransfer,
  Store,
  Supplier,
  Terminal,
  User,
} from '@/shared';

// ─── Service interfaces ──────────────────────────────────────────────────────
// UI components depend ONLY on these interfaces. Implementations are HTTP-backed
// (src/services/http/) against the live Qbitslabs API.

export interface ProductQuery {
  search?: string;
  categoryId?: string;
  brandId?: string;
  status?: string;
  lowStock?: boolean;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

export interface PagedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ProductService {
  list(q: ProductQuery): Promise<PagedResult<Product>>;
  getById(id: string): Promise<Product | undefined>;
  getByBarcode(barcode: string): Promise<Product | undefined>;
  search(term: string, limit?: number): Promise<Product[]>;
  create(input: Partial<Product>): Promise<Product>;
  update(id: string, input: Partial<Product>): Promise<Product>;
  remove(id: string): Promise<void>;
  all(): Product[];
  // Sub-resources
  addSupplier(productId: string, input: { supplierId: string; purchasePrice: number; isPreferred?: boolean }): Promise<unknown>;
  removeSupplier(productId: string, supplierId: string): Promise<void>;
  addSellingUnit(productId: string, input: { unitId: string; quantity: number; sellingPrice: number; barcode?: string; isDefault?: boolean }): Promise<unknown>;
  removeSellingUnit(productId: string, unitId: string): Promise<void>;
  addBatch(productId: string, input: { batchNumber: string; expiryDate?: string; quantity: number; purchasePrice: number }): Promise<unknown>;
  removeBatch(productId: string, batchId: string): Promise<void>;
  // Bulk
  exportAll(): Promise<{ exportedAt: string; count: number; products: Record<string, unknown>[] }>;
  importMany(products: Record<string, unknown>[]): Promise<{ created: number; updated: number; skipped: number; errors: string[] }>;
}

export interface CategoryService {
  list(): Promise<Category[]>;
  create(input: Partial<Category>): Promise<Category>;
  update(id: string, input: Partial<Category>): Promise<Category>;
  remove(id: string): Promise<void>;
}

export interface BrandService {
  list(): Promise<Brand[]>;
  create(input: Partial<Brand>): Promise<Brand>;
  update(id: string, input: Partial<Brand>): Promise<Brand>;
  remove(id: string): Promise<void>;
}

export interface InvoiceService {
  listSales(q?: {
    search?: string;
    from?: string;
    to?: string;
    status?: string;
    paymentMethod?: string;
    cashierId?: string;
    terminalId?: string;
    customerId?: string;
    page?: number;
    pageSize?: number;
  }): Promise<PagedResult<Invoice>>;
  getById(id: string): Promise<Invoice | undefined>;
  getHeldBills(): Promise<Invoice[]>;
  holdBill(
    invoice: Omit<Invoice, 'id' | 'invoiceNumber' | 'status' | 'createdAt'>,
  ): Promise<Invoice>;
  resumeHeldBill(id: string): Promise<Invoice | undefined>;
  deleteHeldBill(id: string): Promise<void>;
  completeSale(
    input: Omit<Invoice, 'id' | 'invoiceNumber' | 'status' | 'createdAt' | 'type'> & {
      type?: Invoice['type'];
      clientRef?: string;
    },
  ): Promise<Invoice>;
  returnSale(
    originalInvoiceId: string,
    lines: { lineId: string; quantity: number }[],
    reason?: string,
    disposition?: string,
  ): Promise<Invoice>;
}

export interface RefundService {
  list(q?: {
    search?: string;
    status?: string;
    method?: string;
    page?: number;
    pageSize?: number;
  }): Promise<PagedResult<Refund>>;
  getById(id: string): Promise<Refund | undefined>;
  processRefund(
    refundId: string,
    method: string,
    reference?: string,
  ): Promise<Refund>;
  cancelRefund(refundId: string): Promise<void>;
}

export interface InventoryService {
  stockOverview(q?: {
    search?: string;
    categoryId?: string;
    status?: string;
    page?: number;
  }): Promise<PagedResult<Product>>;
  ledger(q?: {
    productId?: string;
    type?: string;
    from?: string;
    to?: string;
    page?: number;
  }): Promise<PagedResult<StockMovement>>;
  adjust(input: { productId: string; quantity: number; reason: string }): Promise<StockMovement>;
  lowStock(): Promise<Product[]>;
  transfers(): Promise<StockTransfer[]>;
  createTransfer(
    input: Omit<StockTransfer, 'id' | 'transferNumber' | 'status' | 'createdAt'>,
  ): Promise<StockTransfer>;
  receiveTransfer(id: string): Promise<StockTransfer>;
  valuation(): Promise<{ totalValue: number; totalCost: number; items: number }>;
  // Stock counts
  stockCounts(q?: { storeId?: string; status?: string; page?: number }): Promise<PagedResult<StockCount>>;
  getStockCount(id: string): Promise<StockCount>;
  createStockCount(input: { storeId?: string; notes?: string }): Promise<StockCount>;
  updateStockCountItem(countId: string, productId: string, countedQty: number): Promise<unknown>;
  completeStockCount(countId: string, items: { productId: string; countedQty: number }[]): Promise<StockCount>;
  cancelStockCount(id: string): Promise<StockCount>;
  // Write-offs & supplier returns
  writeOff(input: { productId: string; quantity: number; type: 'damaged' | 'expired'; reason: string; storeId?: string }): Promise<StockMovement>;
  supplierReturn(input: { productId: string; quantity: number; supplierId: string; reason: string; storeId?: string }): Promise<StockMovement>;
  // Price history & alerts
  priceHistory(productId: string): Promise<PriceHistoryEntry[]>;
  reorderAlerts(): Promise<ReorderAlert[]>;
}

export interface CustomerService {
  list(q?: { search?: string; page?: number }): Promise<PagedResult<Customer>>;
  getById(id: string): Promise<Customer | undefined>;
  create(input: Partial<Customer>): Promise<Customer>;
  update(id: string, input: Partial<Customer>): Promise<Customer>;
  khata(customerId: string): Promise<KhataEntry[]>;
  addKhataEntry(
    customerId: string,
    entry: Omit<KhataEntry, 'id' | 'customerId' | 'createdAt' | 'createdBy'>,
  ): Promise<KhataEntry>;
}

export interface SupplierService {
  list(q?: { search?: string; page?: number }): Promise<PagedResult<Supplier>>;
  getById(id: string): Promise<Supplier | undefined>;
  create(input: Partial<Supplier>): Promise<Supplier>;
  update(id: string, input: Partial<Supplier>): Promise<Supplier>;
}

export interface PurchaseService {
  orders(q?: { status?: string; page?: number }): Promise<PagedResult<PurchaseOrder>>;
  createOrder(
    input: Omit<PurchaseOrder, 'id' | 'poNumber' | 'status' | 'createdAt'>,
  ): Promise<PurchaseOrder>;
  invoices(q?: { page?: number }): Promise<PagedResult<Invoice>>;
  receiveGoods(orderId: string): Promise<PurchaseOrder>;
  returns(): Promise<Invoice[]>;
  createReturn(invoiceId: string, lines: { lineId: string; quantity: number }[]): Promise<Invoice>;
}

export interface FinanceService {
  expenses(q?: {
    category?: string;
    from?: string;
    to?: string;
    page?: number;
  }): Promise<PagedResult<Expense>>;
  addExpense(
    input: Omit<Expense, 'id' | 'expenseNumber' | 'createdAt' | 'createdBy'>,
  ): Promise<Expense>;
  cashMovements(date?: string): Promise<CashMovement[]>;
  openingCash(date: string): Promise<number>;
  setOpeningCash(date: string, amount: number): Promise<void>;
  dayClosing(date?: string): Promise<DayClosing>;
  closeDay(input: { date: string; actualCash: number; closedBy: string }): Promise<DayClosing>;
}

export interface ReportService {
  salesSummary(
    from: string,
    to: string,
  ): Promise<{
    metrics: import('@/shared').DashboardMetrics;
    trend: import('@/shared').SalesPoint[];
    paymentBreakdown: import('@/shared').PaymentBreakdown[];
    categorySales: import('@/shared').CategorySales[];
    topProducts: import('@/shared').TopProduct[];
    byStore: import('@/shared').DimensionSales[];
    byTerminal: import('@/shared').DimensionSales[];
    byCashier: import('@/shared').DimensionSales[];
    recentTransactions: Invoice[];
  }>;
  profitSummary(
    from: string,
    to: string,
  ): Promise<{
    grossProfit: number;
    margin: number;
    byCategory: { name: string; profit: number }[];
  }>;
  inventoryReport(): Promise<{ items: Product[]; totalValue: number; deadStock: Product[] }>;
  gstReport(
    from: string,
    to: string,
  ): Promise<{
    taxable: number;
    cgst: number;
    sgst: number;
    igst: number;
    total: number;
    byRate: { rate: number; taxable: number; tax: number }[];
  }>;
  customerReport(): Promise<{
    total: number;
    active: number;
    outstanding: number;
    top: Customer[];
  }>;
  supplierReport(): Promise<{ total: number; active: number; payable: number; top: Supplier[] }>;
}

export interface AuthService {
  login(email: string, password: string): Promise<{
    user: User;
    accessToken: string;
    refreshToken: string;
  }>;
  logout(): Promise<void>;
}

export interface AdminService {
  users(): Promise<User[]>;
  createUser(input: {
    name: string;
    email: string;
    password: string;
    roleIds?: string[];
  }): Promise<User>;
  updateUser(id: string, input: { status?: 'active' | 'inactive' }): Promise<User>;
  roles(): Promise<Role[]>;
  terminals(): Promise<Terminal[]>;
  createTerminal(input: { name: string; code: string; storeId: string }): Promise<Terminal>;
  stores(): Promise<Store[]>;
  notifications(): Promise<Notification[]>;
  markNotificationRead(id: string): Promise<void>;
}
