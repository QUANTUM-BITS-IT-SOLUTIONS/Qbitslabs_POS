import { api, qs } from '@/lib/api';
import type { PurchaseService, PagedResult } from '../interfaces';
import {
  apiPurchaseInvoiceToInvoice,
  apiPurchaseOrderToDomain,
  apiPurchaseReturnToInvoice,
} from './mappers';

type ApiObj = Record<string, unknown>;

function paged<T>(
  items: T[],
  meta: { total: number; page: number; pageSize: number } | undefined,
  q: { page?: number; pageSize?: number },
): PagedResult<T> {
  return {
    items,
    total: meta?.total ?? items.length,
    page: meta?.page ?? q.page ?? 1,
    pageSize: meta?.pageSize ?? q.pageSize ?? 20,
  };
}

export const httpPurchaseService: PurchaseService = {
  async orders(q = {}) {
    const { data, meta } = await api.get<ApiObj[]>(
      `/purchase-orders${qs({ status: q.status, page: q.page, pageSize: 20 })}`,
    );
    return paged((data as ApiObj[]).map(apiPurchaseOrderToDomain), meta, q);
  },

  async createOrder(input) {
    const { data } = await api.post<ApiObj>('/purchase-orders', {
      supplierId: input.supplierId,
      expectedAt: input.expectedAt,
      items: input.lines
        .filter((l) => l.productId)
        .map((l) => ({ productId: l.productId, quantity: l.quantity, unitPrice: l.unitPrice })),
    });
    return apiPurchaseOrderToDomain(data as ApiObj);
  },

  async invoices(q = {}) {
    const { data, meta } = await api.get<ApiObj[]>(
      `/purchase-invoices${qs({ page: q.page, pageSize: 20 })}`,
    );
    return paged((data as ApiObj[]).map(apiPurchaseInvoiceToInvoice), meta, q);
  },

  async receiveGoods(orderId: string) {
    await api.post<ApiObj>(`/purchase-orders/${orderId}/receive`, {});
    const { data } = await api.get<ApiObj>(`/purchase-orders/${orderId}`);
    return apiPurchaseOrderToDomain(data as ApiObj);
  },

  async returns() {
    const { data } = await api.get<ApiObj[]>('/purchase-returns?pageSize=200');
    return (data as ApiObj[]).map(apiPurchaseReturnToInvoice);
  },

  async createReturn(invoiceId, lines) {
    const { data } = await api.post<ApiObj>('/purchase-returns', {
      purchaseInvoiceId: invoiceId,
      items: lines.map((l) => ({ purchaseItemId: l.lineId, quantity: l.quantity })),
    });
    return apiPurchaseReturnToInvoice(data as ApiObj);
  },
};
