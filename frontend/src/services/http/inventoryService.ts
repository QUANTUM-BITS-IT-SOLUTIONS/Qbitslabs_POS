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
};
