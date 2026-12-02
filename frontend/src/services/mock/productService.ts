import type { Product } from '@/shared';
import { products as dbProducts, uid } from '@/mocks/db';
import { useDataStore } from '@/stores/dataStore';
import type { PagedResult, ProductQuery, ProductService } from '../interfaces';

const bump = () => useDataStore.getState().bump();

function matches(p: Product, q: ProductQuery): boolean {
  if (q.search) {
    const s = q.search.toLowerCase();
    if (
      !p.name.toLowerCase().includes(s) &&
      !p.sku.toLowerCase().includes(s) &&
      !(p.barcode ?? '').includes(s)
    )
      return false;
  }
  if (q.categoryId && p.categoryId !== q.categoryId) return false;
  if (q.brandId && p.brandId !== q.brandId) return false;
  if (q.status && p.status !== q.status) return false;
  if (q.lowStock && p.stock > p.minStock) return false;
  return true;
}

export const mockProductService: ProductService = {
  async list(q: ProductQuery = {}): Promise<PagedResult<Product>> {
    const page = q.page ?? 1;
    const pageSize = q.pageSize ?? 20;
    let items = dbProducts.filter((p) => matches(p, q));
    const sortBy = q.sortBy ?? 'name';
    const dir = q.sortDir === 'desc' ? -1 : 1;
    items = [...items].sort((a, b) => {
      const av = (a as unknown as Record<string, unknown>)[sortBy];
      const bv = (b as unknown as Record<string, unknown>)[sortBy];
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
      return String(av ?? '').localeCompare(String(bv ?? '')) * dir;
    });
    const total = items.length;
    items = items.slice((page - 1) * pageSize, page * pageSize);
    return { items, total, page, pageSize };
  },
  async getById(id) {
    return dbProducts.find((p) => p.id === id);
  },
  async getByBarcode(barcode) {
    return dbProducts.find((p) => p.barcode === barcode);
  },
  async search(term, limit = 12) {
    const s = term.toLowerCase();
    return dbProducts
      .filter(
        (p) =>
          p.status !== 'inactive' &&
          (p.name.toLowerCase().includes(s) ||
            p.sku.toLowerCase().includes(s) ||
            (p.barcode ?? '').includes(s)),
      )
      .slice(0, limit);
  },
  async create(input) {
    const product: Product = {
      id: uid('prod'),
      name: input.name ?? 'New Product',
      sku: input.sku ?? `SKU-${Date.now().toString(36).toUpperCase()}`,
      barcode: input.barcode,
      categoryId: input.categoryId ?? '',
      brandId: input.brandId,
      purchasePrice: input.purchasePrice ?? 0,
      sellingPrice: input.sellingPrice ?? 0,
      mrp: input.mrp ?? input.sellingPrice ?? 0,
      gstRate: input.gstRate ?? 0,
      unit: input.unit ?? 'pcs',
      packType: input.packType ?? 'packaged',
      stock: input.stock ?? 0,
      minStock: input.minStock ?? 5,
      image: input.image,
      status: input.status ?? 'active',
      hsnCode: input.hsnCode,
      description: input.description,
    };
    dbProducts.push(product);
    bump();
    return product;
  },
  async update(id, input) {
    const p = dbProducts.find((x) => x.id === id);
    if (p) {
      Object.assign(p, input);
      if (typeof input.stock === 'number') {
        p.status = input.stock <= 0 ? 'out_of_stock' : 'active';
      }
      bump();
    }
    return p as Product;
  },
  async remove(id) {
    const i = dbProducts.findIndex((x) => x.id === id);
    if (i >= 0) dbProducts.splice(i, 1);
    bump();
  },
  all() {
    return dbProducts;
  },
};
