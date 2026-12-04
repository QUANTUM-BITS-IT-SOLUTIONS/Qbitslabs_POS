import { api, qs } from '@/lib/api';
import type { InvoiceService } from '../interfaces';
import { apiHeldBillToInvoice, apiSaleToInvoice } from './mappers';

type ApiObj = Record<string, unknown>;

const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

export const httpInvoiceService: InvoiceService = {
  async listSales(q = {}) {
    const { data, meta } = await api.get<ApiObj[]>(
      `/sales${qs({
        search: q.search,
        from: q.from,
        to: q.to,
        status: q.status,
        page: q.page,
        pageSize: q.pageSize ?? 20,
      })}`,
    );
    const items = (data as ApiObj[])
      .map(apiSaleToInvoice)
      .filter((i) => i.type === 'sale' || i.type === 'sale_return');
    return {
      items,
      total: meta?.total ?? items.length,
      page: meta?.page ?? q.page ?? 1,
      pageSize: meta?.pageSize ?? q.pageSize ?? 20,
    };
  },

  async getById(id: string) {
    try {
      const { data } = await api.get<ApiObj>(`/sales/${id}`);
      return apiSaleToInvoice(data as ApiObj);
    } catch {
      return undefined;
    }
  },

  async getHeldBills() {
    const { data } = await api.get<ApiObj[]>('/sales/held');
    return (data as ApiObj[]).map(apiHeldBillToInvoice);
  },

  async holdBill(input) {
    const { data } = await api.post<ApiObj>('/sales/hold', {
      payload: input,
      customerId: input.customerId,
      label: input.customerName,
    });
    return apiHeldBillToInvoice(data as ApiObj);
  },

  async resumeHeldBill(id: string) {
    try {
      const { data } = await api.post<ApiObj>(`/sales/held/${id}/resume`);
      return apiHeldBillToInvoice(data as ApiObj);
    } catch {
      return undefined;
    }
  },

  async deleteHeldBill(id: string) {
    await api.delete(`/sales/held/${id}`);
  },

  async completeSale(input) {
    const { data } = await api.post<ApiObj>('/sales/complete', {
      customerId: input.customerId,
      items: input.lines.map((l) => ({
        productId: l.productId,
        productName: l.productName,
        sku: l.sku,
        quantity: l.quantity,
        unit: l.unit,
        unitPrice: l.unitPrice,
        discount: l.discount,
        gstRate: l.gstRate,
        weight: l.weight,
        discountReason: l.discountReason,
        priceOverride: l.priceOverride,
      })),
      discountTotal: input.discountTotal,
      taxTotal: input.taxTotal,
      grandTotal: input.grandTotal,
      payments: input.payments.map((p) => ({ method: p.method, amount: p.amount })),
      discountReason: input.discountReason,
      clientRef: input.clientRef,
    });
    return apiSaleToInvoice(data as ApiObj);
  },

  async returnSale(originalInvoiceId, lines, reason) {
    const { data } = await api.post<ApiObj>('/returns', {
      saleId: originalInvoiceId,
      items: lines.map((l) => ({ saleItemId: l.lineId, quantity: l.quantity })),
      reason,
      refundMethod: 'cash',
    });
    const r = data as ApiObj;
    const retSale = r.returnSale as ApiObj | undefined;
    return {
      id: String(r.id),
      invoiceNumber: String(r.returnNumber ?? retSale?.invoiceNumber ?? 'RET'),
      type: 'sale_return',
      status: 'completed',
      lines: [],
      subtotal: 0,
      discountTotal: 0,
      taxTotal: 0,
      grandTotal: num(r.refundAmount),
      payments: [{ method: 'cash' as const, amount: num(r.refundAmount) }],
      createdAt: String(r.createdAt ?? ''),
    };
  },
};
