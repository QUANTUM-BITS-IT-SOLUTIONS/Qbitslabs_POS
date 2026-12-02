import type { PurchaseOrder, Invoice } from '@/shared';
import {
  purchaseOrders as dbPOs,
  purchaseInvoices as dbPinv,
  purchaseReturns as dbPret,
  products,
  uid,
} from '@/mocks/db';
import { useDataStore } from '@/stores/dataStore';
import type { PagedResult, PurchaseService } from '../interfaces';

const bump = () => useDataStore.getState().bump();
const pinv: Invoice[] = [...dbPinv];
const pret: Invoice[] = [...dbPret];
let poSeq = 720;

function paginate<T>(items: T[], page = 1, pageSize = 15): PagedResult<T> {
  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    total: items.length,
    page,
    pageSize,
  };
}

export const mockPurchaseService: PurchaseService = {
  async orders(q = {}) {
    let items = [...dbPOs];
    if (q.status) items = items.filter((p) => p.status === q.status);
    return paginate(items, q.page);
  },
  async createOrder(input) {
    const po: PurchaseOrder = {
      ...input,
      id: uid('po'),
      poNumber: `PO-${poSeq++}`,
      status: 'draft',
      createdAt: new Date().toISOString(),
    };
    dbPOs.unshift(po);
    bump();
    return po;
  },
  async invoices(q = {}) {
    return paginate(pinv, q.page);
  },
  async receiveGoods(orderId) {
    const po = dbPOs.find((p) => p.id === orderId);
    if (po && po.status !== 'received') {
      po.status = 'received';
      for (const line of po.lines) {
        const p = products.find((x) => x.id === line.productId);
        if (p) p.stock += line.quantity;
      }
      bump();
    }
    return po as PurchaseOrder;
  },
  async returns() {
    return pret;
  },
  async createReturn(invoiceId, lines) {
    const orig = pinv.find((i) => i.id === invoiceId);
    const retLines = (orig?.lines ?? [])
      .filter((l) => lines.some((r) => r.lineId === l.id))
      .map((l) => {
        const req = lines.find((r) => r.lineId === l.id)!;
        return { ...l, id: uid('line'), quantity: Math.min(req.quantity, l.quantity) };
      });
    const subtotal = retLines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
    const taxTotal = retLines.reduce((s, l) => s + (l.unitPrice * l.quantity * l.gstRate) / 100, 0);
    const inv: Invoice = {
      id: uid('pret'),
      invoiceNumber: `PRET-${String(600 + pret.length + 1)}`,
      type: 'purchase_return',
      status: 'completed',
      supplierId: orig?.supplierId,
      lines: retLines,
      subtotal: Math.round(subtotal * 100) / 100,
      discountTotal: 0,
      taxTotal: Math.round(taxTotal * 100) / 100,
      grandTotal: Math.round((subtotal + taxTotal) * 100) / 100,
      payments: [{ method: 'credit', amount: Math.round((subtotal + taxTotal) * 100) / 100 }],
      createdAt: new Date().toISOString(),
    };
    for (const l of retLines) {
      const p = products.find((x) => x.id === l.productId);
      if (p) p.stock = Math.max(0, p.stock - l.quantity);
    }
    pret.unshift(inv);
    bump();
    return inv;
  },
};
