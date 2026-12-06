import { api, qs } from '@/lib/api';
import type { RefundService } from '../interfaces';

export const httpRefundService: RefundService = {
  async list(q) {
    const res = await api.get(`/refunds?${qs(q || {})}`);
    return res.data as any;
  },

  async getById(id) {
    const res = await api.get(`/refunds/${id}`);
    return res.data as any;
  },

  async processRefund(refundId, method, reference) {
    const res = await api.post(`/refunds/${refundId}/process`, { method, reference });
    return res.data as any;
  },

  async cancelRefund(refundId) {
    await api.post(`/refunds/${refundId}/cancel`);
  },
};
