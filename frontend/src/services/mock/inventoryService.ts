import type { StockMovement, StockTransfer } from '@/shared';
import {
  products,
  stockMovements as dbMovements,
  stockTransfers as dbTransfers,
  uid,
} from '@/mocks/db';
import { useDataStore } from '@/stores/dataStore';
import type { InventoryService } from '../interfaces';

const bump = () => useDataStore.getState().bump();
let trfSeq = 900;

export const mockInventoryService: InventoryService = {
  async stockOverview(q = {}) {
    let items = [...products];
    if (q.search) {
      const s = q.search.toLowerCase();
      items = items.filter(
        (p) => p.name.toLowerCase().includes(s) || p.sku.toLowerCase().includes(s),
      );
    }
    if (q.categoryId) items = items.filter((p) => p.categoryId === q.categoryId);
    if (q.status === 'low_stock') items = items.filter((p) => p.stock > 0 && p.stock <= p.minStock);
    if (q.status === 'out_of_stock') items = items.filter((p) => p.stock <= 0);
    if (q.status === 'in_stock') items = items.filter((p) => p.stock > p.minStock);
    const page = q.page ?? 1;
    const pageSize = 20;
    return {
      items: items.slice((page - 1) * pageSize, page * pageSize),
      total: items.length,
      page,
      pageSize,
    };
  },
  async ledger(q = {}) {
    let items = [...dbMovements];
    if (q.productId) items = items.filter((m) => m.productId === q.productId);
    if (q.type) items = items.filter((m) => m.type === q.type);
    if (q.from) items = items.filter((m) => m.createdAt.slice(0, 10) >= q.from!);
    if (q.to) items = items.filter((m) => m.createdAt.slice(0, 10) <= q.to!);
    items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const page = q.page ?? 1;
    const pageSize = 25;
    return {
      items: items.slice((page - 1) * pageSize, page * pageSize),
      total: items.length,
      page,
      pageSize,
    };
  },
  async adjust(input) {
    const p = products.find((x) => x.id === input.productId);
    if (!p) throw new Error('Product not found');
    p.stock = Math.max(0, p.stock + input.quantity);
    p.status = p.stock <= 0 ? 'out_of_stock' : 'active';
    const movement: StockMovement = {
      id: uid('sm'),
      productId: p.id,
      productName: p.name,
      type: 'adjustment',
      quantity: input.quantity,
      reason: input.reason,
      createdAt: new Date().toISOString(),
      storeId: 'store-1',
    };
    dbMovements.unshift(movement);
    bump();
    return movement;
  },
  async lowStock() {
    return products.filter((p) => p.stock <= p.minStock);
  },
  async transfers() {
    return dbTransfers;
  },
  async createTransfer(input) {
    const t: StockTransfer = {
      ...input,
      id: uid('trf'),
      transferNumber: `TRF-${trfSeq++}`,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    dbTransfers.unshift(t);
    bump();
    return t;
  },
  async receiveTransfer(id) {
    const t = dbTransfers.find((x) => x.id === id);
    if (t) {
      t.status = 'received';
      t.receivedAt = new Date().toISOString();
      const p = products.find((x) => x.id === t.productId);
      if (p && t.toStoreId === 'store-1') p.stock += t.quantity;
      bump();
    }
    return t as StockTransfer;
  },
  async valuation() {
    return {
      totalValue: products.reduce((s, p) => s + p.sellingPrice * p.stock, 0),
      totalCost: products.reduce((s, p) => s + p.purchasePrice * p.stock, 0),
      items: products.length,
    };
  },
};
