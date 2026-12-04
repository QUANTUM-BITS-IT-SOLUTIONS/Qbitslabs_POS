import type {
  Brand,
  CashMovement,
  Category,
  Customer,
  DayClosing,
  Expense,
  Invoice,
  InvoiceLine,
  KhataEntry,
  Notification,
  PaymentMethod,
  Product,
  PurchaseOrder,
  Role,
  StockMovement,
  StockTransfer,
  Store,
  Supplier,
  Terminal,
  User,
} from '@/shared';

// ─── API → domain mappers ────────────────────────────────────────────────────
// The API returns Prisma entities: Decimal fields serialize as strings, dates as
// ISO strings, relations nested. These mappers normalize to @/shared types.

type AnyObj = Record<string, unknown>;

const num = (v: unknown): number => (v === null || v === undefined ? 0 : Number(v));
const str = (v: unknown): string | undefined =>
  v === null || v === undefined ? undefined : String(v);

/** Base-unit quantity → display-unit quantity for the product's unit. */
export function baseToDisplay(
  qtyBase: number,
  unit?: { code?: string; kind?: string } | null,
): number {
  if (!unit) return qtyBase;
  if (unit.kind === 'weight') return unit.code === 'kg' ? qtyBase / 1000 : qtyBase; // g base
  if (unit.kind === 'volume') return unit.code === 'L' ? qtyBase / 1000 : qtyBase; // ml base
  return qtyBase; // piece / pack ≈ 1 base unit
}

export function apiProductToDomain(p: AnyObj): Product {
  const unit = p.unit as { code?: string; kind?: string } | undefined;
  const tax = p.taxProfile as { cgstRate?: unknown; sgstRate?: unknown } | undefined;
  const barcodes = p.barcodes as { code: string; isPrimary?: boolean }[] | undefined;
  const primary = barcodes?.find((b) => b.isPrimary) ?? barcodes?.[0];
  const stockBase = num(p.stock ?? p.stockQty);
  const stock = baseToDisplay(stockBase, unit);
  const minStock = baseToDisplay(num(p.minStock), unit);
  const rawStatus = p.status as string;

  const productSuppliers = (p.productSuppliers as AnyObj[] | undefined)?.map((ps) => ({
    id: String(ps.id),
    supplierId: String(ps.supplierId),
    supplierName: String((ps.supplier as AnyObj)?.name ?? ''),
    supplierCode: String((ps.supplier as AnyObj)?.supplierCode ?? ''),
    purchasePrice: num(ps.purchasePrice),
    isPreferred: Boolean(ps.isPreferred),
  }));

  const sellingUnits = (p.sellingUnits as AnyObj[] | undefined)?.map((su) => ({
    id: String(su.id),
    unitId: String(su.unitId),
    unitCode: String((su.unit as AnyObj)?.code ?? ''),
    unitName: String((su.unit as AnyObj)?.name ?? ''),
    quantity: num(su.quantity),
    sellingPrice: num(su.sellingPrice),
    barcode: str(su.barcode),
    isDefault: Boolean(su.isDefault),
  }));

  const batches = (p.batches as AnyObj[] | undefined)?.map((b) => ({
    id: String(b.id),
    batchNumber: String(b.batchNumber),
    expiryDate: b.expiryDate ? String(b.expiryDate).slice(0, 10) : undefined,
    quantity: num(b.quantity),
    purchasePrice: num(b.purchasePrice),
  }));

  return {
    id: String(p.id),
    name: String(p.name),
    sku: String(p.sku),
    barcode: primary?.code,
    categoryId: String((p.category as AnyObj)?.id ?? p.categoryId ?? ''),
    brandId: str((p.brand as AnyObj)?.id ?? p.brandId),
    purchasePrice: num(p.purchasePrice),
    sellingPrice: num(p.sellingPrice),
    mrp: num(p.mrp ?? p.sellingPrice),
    gstRate: tax ? num(tax.cgstRate) + num(tax.sgstRate) : 0,
    unit: unit?.code ?? 'pcs',
    packType: (p.packType as Product['packType']) ?? 'packaged',
    stock,
    minStock,
    image: str(p.imageUrl),
    status: (rawStatus === 'out_of_stock' ? 'out_of_stock' : rawStatus) as Product['status'],
    hsnCode: str(p.hsnCode),
    description: str(p.description),
    productSuppliers,
    sellingUnits,
    batches,
  };
}

export function apiCategoryToDomain(c: AnyObj): Category {
  return {
    id: String(c.id),
    name: String(c.name),
    description: str(c.description),
    parentId: str(c.parentId),
    status: (c.status as Category['status']) ?? 'active',
  };
}

export function apiBrandToDomain(b: AnyObj): Brand {
  return {
    id: String(b.id),
    name: String(b.name),
    status: (b.status as Brand['status']) ?? 'active',
  };
}

export function apiCustomerToDomain(c: AnyObj): Customer {
  return {
    id: String(c.id),
    name: String(c.name),
    phone: String(c.phone ?? ''),
    email: str(c.email),
    customerCode: String(c.customerCode ?? ''),
    qrIdentifier: str(c.qrIdentifier),
    totalPurchases: num(c.totalPurchases),
    outstandingBalance: num(c.outstandingBalance),
    lastPurchaseAt: str(c.lastPurchaseAt),
    status: (c.status as Customer['status']) ?? 'active',
    notes: str(c.notes),
    address: str(c.address),
    gstin: str(c.gstin),
  };
}

export function apiSupplierToDomain(s: AnyObj): Supplier {
  return {
    id: String(s.id),
    name: String(s.name),
    phone: String(s.phone ?? ''),
    email: str(s.email),
    supplierCode: String(s.supplierCode ?? ''),
    totalPurchases: num(s.totalPurchases),
    outstandingBalance: num(s.outstandingBalance),
    lastPurchaseAt: str(s.lastPurchaseAt),
    status: (s.status as Supplier['status']) ?? 'active',
    notes: str(s.notes),
    address: str(s.address),
    gstin: str(s.gstin),
  };
}

// ── Sales ──────────────────────────────────────────────────────────────

function apiSaleItemToLine(i: AnyObj): InvoiceLine {
  return {
    id: String(i.id),
    productId: str(i.productId),
    productName: String(i.productName ?? ''),
    sku: str(i.sku),
    quantity: num(i.quantity),
    unit: String(i.unit ?? 'pcs'),
    unitPrice: num(i.unitPrice),
    discount: num(i.discount),
    gstRate: num(i.gstRate),
    total: num(i.total),
  };
}

export function apiSaleToInvoice(s: AnyObj): Invoice {
  const items = (s.items as AnyObj[] | undefined) ?? [];
  const payments = (s.payments as AnyObj[] | undefined) ?? [];
  const customer = s.customer as AnyObj | undefined;
  const cashier = s.cashier as AnyObj | undefined;
  return {
    id: String(s.id),
    invoiceNumber: String(s.invoiceNumber ?? ''),
    type: (s.type as Invoice['type']) ?? 'sale',
    status: (s.status as Invoice['status']) ?? 'completed',
    customerId: str(customer?.id ?? s.customerId),
    customerName: str(customer?.name),
    supplierId: str(s.supplierId),
    lines: items.map(apiSaleItemToLine),
    subtotal: num(s.subtotal),
    discountTotal: num(s.discountTotal),
    taxTotal: num(s.taxTotal),
    grandTotal: num(s.grandTotal),
    payments: payments.map((p) => ({
      method: (p.method as PaymentMethod) ?? 'cash',
      amount: num(p.amount),
    })),
    cashierName: str(cashier?.name),
    terminalId: str(s.terminalId),
    createdAt: String(s.createdAt ?? s.completedAt ?? ''),
    heldAt: str(s.heldAt),
  };
}

/** HeldBill.payload stores the serialized invoice-ish cart payload. */
export function apiHeldBillToInvoice(h: AnyObj): Invoice {
  const p = (h.payload ?? {}) as AnyObj;
  return {
    ...(p as unknown as Invoice),
    id: String(h.id),
    invoiceNumber: '',
    type: 'sale',
    status: 'held',
    customerId: str(h.customerId) ?? (p.customerId as string | undefined),
    createdAt: String(h.createdAt ?? ''),
    heldAt: String(h.createdAt ?? ''),
  };
}

// ── Inventory ──────────────────────────────────────────────────────────

export function apiStockMovementToDomain(m: AnyObj): StockMovement {
  const product = m.product as AnyObj | undefined;
  return {
    id: String(m.id),
    productId: String(m.productId),
    productName: String(product?.name ?? ''),
    type: (m.type as StockMovement['type']) ?? 'adjustment',
    quantity: num(m.quantity),
    reason: str(m.reason),
    referenceId: str(m.referenceId),
    createdAt: String(m.createdAt ?? ''),
    storeId: str(m.storeId),
  };
}

export function apiTransferToDomain(t: AnyObj): StockTransfer {
  const items = (t.items as AnyObj[] | undefined) ?? [];
  const first = items[0] ?? {};
  const product = first.product as AnyObj | undefined;
  return {
    id: String(t.id),
    transferNumber: String(t.transferNumber ?? ''),
    productId: String(first.productId ?? ''),
    productName: String(product?.name ?? ''),
    fromStoreId: String(t.fromStoreId),
    toStoreId: String(t.toStoreId),
    quantity: num(first.quantity),
    status: (t.status as StockTransfer['status']) ?? 'pending',
    createdAt: String(t.createdAt ?? ''),
    receivedAt: str(t.receivedAt),
  };
}

// ── Purchases ──────────────────────────────────────────────────────────

function apiPurchaseItemToLine(i: AnyObj): InvoiceLine {
  const product = i.product as AnyObj | undefined;
  const qty = num(i.quantity);
  const price = num(i.unitPrice);
  return {
    id: String(i.id),
    productId: str(i.productId),
    productName: String(product?.name ?? i.productName ?? ''),
    sku: str(product?.sku ?? i.sku),
    quantity: qty,
    unit: 'pcs',
    unitPrice: price,
    discount: 0,
    gstRate: num(i.gstRate),
    total: num(i.total ?? qty * price),
  };
}

export function apiPurchaseOrderToDomain(o: AnyObj): PurchaseOrder {
  const items = (o.items as AnyObj[] | undefined) ?? [];
  const supplier = o.supplier as AnyObj | undefined;
  return {
    id: String(o.id),
    poNumber: String(o.poNumber ?? ''),
    supplierId: String(o.supplierId),
    supplierName: String(supplier?.name ?? ''),
    status: (o.status as PurchaseOrder['status']) ?? 'draft',
    expectedAt: str(o.expectedAt),
    lines: items.map(apiPurchaseItemToLine),
    subtotal: num(o.subtotal),
    taxTotal: num(o.taxTotal),
    grandTotal: num(o.grandTotal),
    createdAt: String(o.createdAt ?? ''),
  };
}

export function apiPurchaseInvoiceToInvoice(inv: AnyObj): Invoice {
  const items = (inv.items as AnyObj[] | undefined) ?? [];
  const supplier = inv.supplier as AnyObj | undefined;
  return {
    id: String(inv.id),
    invoiceNumber: String(inv.invoiceNumber ?? ''),
    type: 'purchase',
    status: (inv.status as Invoice['status']) ?? 'completed',
    supplierId: str(inv.supplierId),
    customerName: str(supplier?.name),
    lines: items.map(apiPurchaseItemToLine),
    subtotal: num(inv.subtotal),
    discountTotal: 0,
    taxTotal: num(inv.taxTotal),
    grandTotal: num(inv.grandTotal),
    payments: [],
    createdAt: String(inv.createdAt ?? ''),
  };
}

export function apiPurchaseReturnToInvoice(r: AnyObj): Invoice {
  const items = (r.items as AnyObj[] | undefined) ?? [];
  const pi = r.purchaseInvoice as AnyObj | undefined;
  const ri = r.returnInvoice as AnyObj | undefined;
  return {
    id: String(r.id),
    invoiceNumber: String(r.returnNumber ?? ri?.invoiceNumber ?? ''),
    type: 'purchase_return',
    status: 'completed',
    supplierId: str(pi?.supplierId),
    customerName: str((pi?.supplier as AnyObj | undefined)?.name),
    lines: items.map((i) => ({
      id: String(i.id),
      productId: str(i.productId),
      productName: '',
      quantity: num(i.quantity),
      unit: 'pcs',
      unitPrice: 0,
      discount: 0,
      gstRate: 0,
      total: num(i.amount),
    })),
    subtotal: 0,
    discountTotal: 0,
    taxTotal: 0,
    grandTotal: num(r.refundAmount),
    payments: [],
    createdAt: String(r.createdAt ?? ''),
  };
}

// ── Finance / parties / admin ──────────────────────────────────────────

export function apiExpenseToDomain(e: AnyObj): Expense {
  const category = e.category as AnyObj | undefined;
  const user = e.user as AnyObj | undefined;
  return {
    id: String(e.id),
    expenseNumber: String(e.expenseNumber ?? ''),
    category: String(category?.name ?? ''),
    description: String(e.description ?? ''),
    amount: num(e.amount),
    paymentMethod: (e.paymentMethod as Expense['paymentMethod']) ?? 'cash',
    createdBy: String(user?.name ?? ''),
    createdAt: String(e.createdAt ?? ''),
    storeId: str(e.storeId),
  };
}

export function apiLedgerEntryToKhata(e: AnyObj): KhataEntry {
  return {
    id: String(e.id),
    customerId: String(e.customerId),
    type: (e.type as KhataEntry['type']) ?? 'credit',
    amount: num(e.amount),
    description: str(e.description) ?? '',
    referenceId: str(e.referenceId),
    createdAt: String(e.createdAt ?? ''),
    createdBy: '',
  };
}

export function apiUserToDomain(u: AnyObj): User {
  const roles = u.roles as AnyObj[] | undefined;
  const first = roles?.[0];
  const roleName =
    (first?.role as AnyObj | undefined)?.name ?? (first?.name as string | undefined) ?? 'Staff';
  return {
    id: String(u.id),
    name: String(u.name ?? ''),
    email: String(u.email ?? ''),
    role: String(roleName),
    status: (u.status as User['status']) === 'inactive' ? 'inactive' : 'active',
    lastLoginAt: str(u.lastLoginAt),
  };
}

export function apiMeToUser(u: AnyObj): User {
  const roles = u.roles as AnyObj[] | undefined;
  const roleName = roles?.[0]?.name ?? 'Staff';
  return {
    id: String(u.id),
    name: String(u.name ?? ''),
    email: String(u.email ?? ''),
    role: String(roleName),
    status: (u.status as User['status']) === 'inactive' ? 'inactive' : 'active',
  };
}

export function apiRoleToDomain(r: AnyObj): Role {
  const count = r._count as AnyObj | undefined;
  return {
    id: String(r.id),
    name: String(r.name ?? ''),
    permissions: [],
    userCount: num(count?.userRoles),
  };
}

export function apiTerminalToDomain(t: AnyObj): Terminal {
  return {
    id: String(t.id),
    name: String(t.name ?? ''),
    code: String(t.code ?? ''),
    status: (t.status as Terminal['status']) ?? 'offline',
    storeId: String(t.storeId ?? ''),
    lastSeenAt: str(t.lastSeenAt),
  };
}

export function apiStoreToDomain(s: AnyObj): Store {
  return {
    id: String(s.id),
    name: String(s.name ?? ''),
    code: String(s.code ?? ''),
    address: str(s.address) ?? '',
    phone: str(s.phone) ?? '',
    gstin: str(s.gstin) ?? '',
    currency: str(s.currency) ?? 'INR',
  };
}

export function apiCashMovementToDomain(m: AnyObj): CashMovement {
  return {
    id: String(m.id),
    type: (m.type as CashMovement['type']) ?? 'sale',
    amount: num(m.amount),
    description: String(m.description ?? ''),
    createdAt: String(m.createdAt ?? ''),
  };
}

export function apiDayClosingToDomain(d: AnyObj): DayClosing {
  return {
    id: d.id ? String(d.id) : '',
    storeId: String(d.storeId ?? ''),
    date: String(d.date ?? ''),
    openingCash: num(d.openingCash),
    expectedCash: num(d.expectedCash),
    actualCash: num(d.actualCash),
    difference: num(d.difference),
    totalSales: num(d.totalSales),
    totalExpenses: num(d.totalExpenses),
    status: (d.status as DayClosing['status']) ?? 'open',
    closedBy: str(d.closedBy),
    closedAt: str(d.closedAt),
  };
}

export function apiNotificationToDomain(n: AnyObj): Notification {
  return {
    id: String(n.id),
    title: String(n.title ?? ''),
    body: String(n.body ?? ''),
    type: (n.type as Notification['type']) ?? 'info',
    read: Boolean(n.read),
    createdAt: String(n.createdAt ?? ''),
  };
}
