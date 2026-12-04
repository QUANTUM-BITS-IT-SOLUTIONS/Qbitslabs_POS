import type { Product } from '@/shared';
import { api, qs } from '@/lib/api';
import type { PagedResult, ProductQuery, ProductService } from '../interfaces';
import { apiProductToDomain } from './mappers';

type ApiObj = Record<string, unknown>;

async function resolveUnitId(unitCode: string | undefined): Promise<string | undefined> {
  if (!unitCode) return undefined;
  const { data } = await api.get<ApiObj[]>('/units');
  const found = (data as ApiObj[]).find((u) => u.code === unitCode);
  return found ? String(found.id) : undefined;
}

function toCreatePayload(input: Partial<Product>) {
  return {
    name: input.name,
    sku: input.sku,
    description: input.description,
    categoryId: input.categoryId,
    brandId: input.brandId,
    barcode: input.barcode,
    purchasePrice: input.purchasePrice,
    sellingPrice: input.sellingPrice,
    mrp: input.mrp,
    packType: input.packType,
    imageUrl: input.image,
    hsnCode: input.hsnCode,
    status: input.status === 'out_of_stock' ? 'inactive' : input.status,
    minStock: input.minStock,
  };
}

export const httpProductService: ProductService = {
  async list(q: ProductQuery): Promise<PagedResult<Product>> {
    const { data, meta } = await api.get<ApiObj[]>(
      `/products${qs({
        search: q.search,
        categoryId: q.categoryId,
        brandId: q.brandId,
        status: q.status,
        lowStock: q.lowStock ? 'true' : undefined,
        page: q.page,
        pageSize: q.pageSize,
        sortBy: q.sortBy,
        sortDir: q.sortDir,
      })}`,
    );
    return {
      items: (data as ApiObj[]).map(apiProductToDomain),
      total: meta?.total ?? (data as ApiObj[]).length,
      page: meta?.page ?? q.page ?? 1,
      pageSize: meta?.pageSize ?? q.pageSize ?? 20,
    };
  },

  async getById(id: string) {
    const { data } = await api.get<ApiObj>(`/products/${id}`);
    return apiProductToDomain(data as ApiObj);
  },

  async getByBarcode(barcode: string) {
    try {
      const { data } = await api.get<ApiObj>(`/products/barcode/${encodeURIComponent(barcode)}`);
      const p = (data as ApiObj).product ?? data;
      return apiProductToDomain(p as ApiObj);
    } catch {
      return undefined;
    }
  },

  async search(term: string, limit = 10) {
    const { data } = await api.get<ApiObj[]>(`/products${qs({ search: term, pageSize: limit })}`);
    return (data as ApiObj[]).map(apiProductToDomain);
  },

  async create(input: Partial<Product>) {
    const unitId = await resolveUnitId(input.unit);
    const { data } = await api.post<ApiObj>('/products', { ...toCreatePayload(input), unitId });
    return apiProductToDomain(data as ApiObj);
  },

  async update(id: string, input: Partial<Product>) {
    const unitId = input.unit ? await resolveUnitId(input.unit) : undefined;
    const { data } = await api.patch<ApiObj>(`/products/${id}`, {
      ...toCreatePayload(input),
      ...(unitId ? { unitId } : {}),
    });
    return apiProductToDomain(data as ApiObj);
  },

  async remove(id: string) {
    await api.delete(`/products/${id}`);
  },

  all(): Product[] {
    return [];
  },

  // ── Sub-resources ─────────────────────────────────────────────────────

  async addSupplier(productId: string, input: { supplierId: string; purchasePrice: number; isPreferred?: boolean }) {
    const { data } = await api.post<ApiObj>(`/products/${productId}/suppliers`, input);
    return data;
  },

  async removeSupplier(productId: string, supplierId: string) {
    await api.delete(`/products/${productId}/suppliers/${supplierId}`);
  },

  async addSellingUnit(productId: string, input: { unitId: string; quantity: number; sellingPrice: number; barcode?: string; isDefault?: boolean }) {
    const { data } = await api.post<ApiObj>(`/products/${productId}/selling-units`, input);
    return data;
  },

  async removeSellingUnit(productId: string, unitId: string) {
    await api.delete(`/products/${productId}/selling-units/${unitId}`);
  },

  async addBatch(productId: string, input: { batchNumber: string; expiryDate?: string; quantity: number; purchasePrice: number }) {
    const { data } = await api.post<ApiObj>(`/products/${productId}/batches`, input);
    return data;
  },

  async removeBatch(productId: string, batchId: string) {
    await api.delete(`/products/${productId}/batches/${batchId}`);
  },

  // ── Bulk ──────────────────────────────────────────────────────────────

  async exportAll() {
    const { data } = await api.get<ApiObj>('/products/export');
    return data as { exportedAt: string; count: number; products: Record<string, unknown>[] };
  },

  async importMany(products: Record<string, unknown>[]) {
    const { data } = await api.post<ApiObj>('/products/import', { products });
    return data as { created: number; updated: number; skipped: number; errors: string[] };
  },
};
