import { api, qs } from '@/lib/api';
import type { InventoryService } from '../interfaces';
import {
  apiProductToDomain,
  apiStockMovementToDomain,
  apiTransferToDomain,
} from './mappers';

type ApiObj = Record<string, unknown>;

const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

export const httpInventoryService: InventoryService = {
  async stockOverview(q = {}) {
    const { data, meta } = await api.get<ApiObj[]>(
      `/inventory${qs({
        search: q.search,
        categoryId: q.categoryId,
        status: q.status === 'out_of_stock' ? 'out_of_stock' : undefined,
        page: q.page,
        pageSize: 20,
      })}`,
    );
    const items = (data as ApiObj[]).map(apiProductToDomain);
    return {
      items,
      total: meta?.total ?? items.length,
      page: meta?.page ?? q.page ?? 1,
      pageSize: meta?.pageSize ?? 20,
    };
  },

  async ledger(q = {}) {
    const { data, meta } = await api.get<ApiObj[]>(
      `/inventory/ledger${qs({
        productId: q.productId,
        type: q.type,
        from: q.from,
        to: q.to,
        page: q.page,
        pageSize: 20,
      })}`,
    );
    const items = (data as ApiObj[]).map(apiStockMovementToDomain);
    return {
      items,
      total: meta?.total ?? items.length,
      page: meta?.page ?? q.page ?? 1,
      pageSize: meta?.pageSize ?? 20,
    };
  },

  async adjust(input) {
    const { data } = await api.post<ApiObj>('/inventory/adjustments', {
      productId: input.productId,
      quantity: input.quantity,
      reason: input.reason,
    });
    const movement = (data as ApiObj).movement as ApiObj | undefined;
    return apiStockMovementToDomain(movement ?? (data as ApiObj));
  },

  async lowStock() {
    const { data } = await api.get<ApiObj[]>('/inventory/low-stock');
    return (data as ApiObj[]).map(apiProductToDomain);
  },

  async transfers() {
    const { data } = await api.get<ApiObj[]>('/inventory/transfers?pageSize=200');
    return (data as ApiObj[]).map(apiTransferToDomain);
  },

  async createTransfer(input) {
    const { data } = await api.post<ApiObj>('/inventory/transfers', {
      fromStoreId: input.fromStoreId,
      toStoreId: input.toStoreId,
      items: [{ productId: input.productId, quantity: input.quantity }],
    });
    return apiTransferToDomain(data as ApiObj);
  },

  async receiveTransfer(id: string) {
    const { data } = await api.post<ApiObj>(`/inventory/transfers/${id}/receive`);
    return apiTransferToDomain(data as ApiObj);
  },

  async valuation() {
    const { data } = await api.get<ApiObj>('/inventory/valuation');
    const items = (data as ApiObj).items;
    return {
      totalValue: num((data as ApiObj).totalValue),
      totalCost: num((data as ApiObj).totalCost),
      items: Array.isArray(items) ? items.length : 0,
    };
  },

  // ── Stock counts ──────────────────────────────────────────────────────

  async stockCounts(q = {}) {
    const { data, meta } = await api.get<ApiObj[]>(
      `/inventory/stock-counts${qs({ storeId: q.storeId, status: q.status, page: q.page, pageSize: 20 })}`,
    );
    const items = (data as ApiObj[]).map((c) => ({
      id: String(c.id),
      storeId: String(c.storeId),
      storeName: String((c.store as ApiObj)?.name ?? ''),
      status: c.status as 'draft' | 'in_progress' | 'completed' | 'cancelled',
      notes: c.notes as string | undefined,
      itemCount: Number((c._count as ApiObj)?.items ?? 0),
      createdAt: String(c.createdAt),
      completedAt: c.completedAt ? String(c.completedAt) : undefined,
    }));
    return {
      items,
      total: meta?.total ?? items.length,
      page: meta?.page ?? q.page ?? 1,
      pageSize: meta?.pageSize ?? 20,
    };
  },

  async getStockCount(id: string) {
    const { data } = await api.get<ApiObj>(`/inventory/stock-counts/${id}`);
    const c = data as ApiObj;
    return {
      id: String(c.id),
      storeId: String(c.storeId),
      storeName: String((c.store as ApiObj)?.name ?? ''),
      status: c.status as 'draft' | 'in_progress' | 'completed' | 'cancelled',
      notes: c.notes as string | undefined,
      itemCount: Array.isArray(c.items) ? c.items.length : 0,
      createdAt: String(c.createdAt),
      completedAt: c.completedAt ? String(c.completedAt) : undefined,
      items: (c.items as ApiObj[] ?? []).map((i) => ({
        id: String(i.id),
        productId: String(i.productId),
        productName: String((i.product as ApiObj)?.name ?? ''),
        sku: String((i.product as ApiObj)?.sku ?? ''),
        unitCode: String(((i.product as ApiObj)?.unit as ApiObj)?.code ?? ''),
        systemQty: num(i.systemQty),
        countedQty: i.countedQty !== null && i.countedQty !== undefined ? num(i.countedQty) : undefined,
        variance: i.variance !== null && i.variance !== undefined ? num(i.variance) : undefined,
      })),
    };
  },

  async createStockCount(input) {
    const { data } = await api.post<ApiObj>('/inventory/stock-counts', {
      storeId: input.storeId,
      notes: input.notes,
    });
    return this.getStockCount(String((data as ApiObj).id));
  },

  async updateStockCountItem(countId: string, productId: string, countedQty: number) {
    const { data } = await api.post<ApiObj>(
      `/inventory/stock-counts/${countId}/items/${productId}`,
      { countedQty },
    );
    return data;
  },

  async completeStockCount(countId: string, items: { productId: string; countedQty: number }[]) {
    const { data } = await api.post<ApiObj>(`/inventory/stock-counts/${countId}/complete`, { items });
    return this.getStockCount(countId);
  },

  async cancelStockCount(id: string) {
    const { data } = await api.post<ApiObj>(`/inventory/stock-counts/${id}/cancel`);
    return this.getStockCount(id);
  },

  // ── Write-offs & supplier returns ─────────────────────────────────────

  async writeOff(input) {
    const { data } = await api.post<ApiObj>('/inventory/write-offs', {
      productId: input.productId,
      quantity: input.quantity,
      type: input.type,
      reason: input.reason,
      storeId: input.storeId,
    });
    const movement = (data as ApiObj).movement as ApiObj | undefined;
    return apiStockMovementToDomain(movement ?? (data as ApiObj));
  },

  async supplierReturn(input) {
    const { data } = await api.post<ApiObj>('/inventory/supplier-returns', {
      productId: input.productId,
      quantity: input.quantity,
      supplierId: input.supplierId,
      reason: input.reason,
      storeId: input.storeId,
    });
    const movement = (data as ApiObj).movement as ApiObj | undefined;
    return apiStockMovementToDomain(movement ?? (data as ApiObj));
  },

  // ── Price history & alerts ────────────────────────────────────────────

  async priceHistory(productId: string) {
    const { data } = await api.get<ApiObj[]>(`/inventory/price-history/${productId}`);
    return (data as ApiObj[]).map((h) => ({
      id: String(h.id),
      productId: String(h.productId),
      type: h.type as 'purchase' | 'selling' | 'mrp',
      oldPrice: h.oldPrice !== null && h.oldPrice !== undefined ? num(h.oldPrice) : undefined,
      newPrice: num(h.newPrice),
      changedById: h.changedById ? String(h.changedById) : undefined,
      createdAt: String(h.createdAt),
    }));
  },

  async reorderAlerts() {
    const { data } = await api.get<ApiObj[]>('/inventory/reorder-alerts');
    return (data as ApiObj[]).map((a) => ({
      productId: String(a.productId),
      sku: String(a.sku),
      name: String(a.name),
      unit: a.unit as { code: string; name: string },
      currentStock: num(a.currentStock),
      minStock: num(a.minStock),
      deficit: num(a.deficit),
      status: a.status as 'out_of_stock' | 'low_stock' | 'ok',
    }));
  },
};
