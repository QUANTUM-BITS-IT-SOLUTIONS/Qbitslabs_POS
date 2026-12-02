import type { Invoice } from '@/shared';
import {
  invoices as dbInvoices,
  heldBillsSeed,
  products,
  customers,
  saleReturns,
  uid,
} from '@/mocks/db';
import { useDataStore } from '@/stores/dataStore';
import { useAuthStore } from '@/stores/authStore';
import type { InvoiceService, PagedResult } from '../interfaces';

const bump = () => useDataStore.getState().bump();
const held: Invoice[] = [...heldBillsSeed];
const allSales: Invoice[] = [...dbInvoices, ...saleReturns];

let saleSeq = 5000;
const nextInvoiceNumber = () => `INV-${saleSeq++}`;

function paginate(items: Invoice[], page = 1, pageSize = 15): PagedResult<Invoice> {
  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    total: items.length,
    page,
    pageSize,
  };
}

export const mockInvoiceService: InvoiceService = {
  async listSales(q = {}) {
    let items = allSales.filter((i) => i.type === 'sale' || i.type === 'sale_return');
    if (q.search) {
      const s = q.search.toLowerCase();
      items = items.filter(
        (i) =>
          i.invoiceNumber.toLowerCase().includes(s) ||
          (i.customerName ?? '').toLowerCase().includes(s),
      );
    }
    if (q.from) items = items.filter((i) => i.createdAt.slice(0, 10) >= q.from!);
    if (q.to) items = items.filter((i) => i.createdAt.slice(0, 10) <= q.to!);
    if (q.status) items = items.filter((i) => i.status === q.status);
    return paginate(items, q.page, q.pageSize);
  },
  async getById(id) {
    return allSales.find((i) => i.id === id) ?? held.find((i) => i.id === id);
  },
  async getHeldBills() {
    return held;
  },
  async holdBill(input) {
    const inv: Invoice = {
      ...input,
      id: uid('held'),
      invoiceNumber: '',
      status: 'held',
      createdAt: new Date().toISOString(),
      heldAt: new Date().toISOString(),
    };
    held.push(inv);
    bump();
    return inv;
  },
  async resumeHeldBill(id) {
    const idx = held.findIndex((i) => i.id === id);
    if (idx < 0) return undefined;
    const [inv] = held.splice(idx, 1);
    bump();
    return inv;
  },
  async deleteHeldBill(id) {
    const idx = held.findIndex((i) => i.id === id);
    if (idx >= 0) held.splice(idx, 1);
    bump();
  },
  async completeSale(input) {
    const user = useAuthStore.getState().user;
    const inv: Invoice = {
      ...input,
      id: uid('inv'),
      invoiceNumber: nextInvoiceNumber(),
      type: input.type ?? 'sale',
      status: 'completed',
      createdAt: new Date().toISOString(),
      cashierName: user?.name,
      terminalId: useAuthStore.getState().terminalId,
    };
    // Decrement stock for completed sales (demo state).
    if (inv.type === 'sale') {
      for (const line of inv.lines) {
        const p = products.find((x) => x.id === line.productId);
        if (p) {
          p.stock = Math.max(0, p.stock - line.quantity);
          p.status = p.stock <= 0 ? 'out_of_stock' : 'active';
        }
      }
    }
    allSales.unshift(inv);
    // Reflect credit sales in customer outstanding balance.
    if (inv.customerId) {
      const c = customers.find((x) => x.id === inv.customerId);
      if (c) {
        const creditAmt = inv.payments
          .filter((p) => p.method === 'credit')
          .reduce((s, p) => s + p.amount, 0);
        if (creditAmt > 0) c.outstandingBalance += creditAmt;
        c.totalPurchases += inv.grandTotal;
        c.lastPurchaseAt = inv.createdAt;
      }
    }
    bump();
    return inv;
  },
  async returnSale(originalInvoiceId, lines, _reason) {
    const orig = allSales.find((i) => i.id === originalInvoiceId);
    const returnLines = (orig?.lines ?? [])
      .filter((l) => lines.some((r) => r.lineId === l.id))
      .map((l) => {
        const req = lines.find((r) => r.lineId === l.id)!;
        const qty = Math.min(req.quantity, l.quantity);
        const tax = ((l.unitPrice * qty - l.discount * (qty / l.quantity)) * l.gstRate) / 100;
        const taxable = l.unitPrice * qty - l.discount * (qty / l.quantity);
        return {
          ...l,
          id: uid('line'),
          quantity: qty,
          total: Math.round((taxable + tax) * 100) / 100,
        };
      });
    const subtotal = returnLines.reduce((s, l) => s + l.unitPrice * l.quantity - l.discount, 0);
    const taxTotal = returnLines.reduce(
      (s, l) => s + ((l.unitPrice * l.quantity - l.discount) * l.gstRate) / 100,
      0,
    );
    const inv: Invoice = {
      id: uid('ret'),
      invoiceNumber: `RET-${String(1000 + allSales.filter((i) => i.type === 'sale_return').length + 1)}`,
      type: 'sale_return',
      status: 'completed',
      customerId: orig?.customerId,
      customerName: orig?.customerName,
      lines: returnLines,
      subtotal: Math.round(subtotal * 100) / 100,
      discountTotal: 0,
      taxTotal: Math.round(taxTotal * 100) / 100,
      grandTotal: Math.round((subtotal + taxTotal) * 100) / 100,
      payments: [{ method: 'cash', amount: Math.round((subtotal + taxTotal) * 100) / 100 }],
      createdAt: new Date().toISOString(),
    };
    // Restore stock.
    for (const line of returnLines) {
      const p = products.find((x) => x.id === line.productId);
      if (p) p.stock += line.quantity;
    }
    allSales.unshift(inv);
    bump();
    return inv;
  },
};
