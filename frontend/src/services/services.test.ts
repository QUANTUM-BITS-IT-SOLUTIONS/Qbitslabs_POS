import { describe, it, expect, beforeEach } from 'vitest';
import { services } from '@/services';
import { products } from '@/mocks/db';
import { useDataStore } from '@/stores/dataStore';

describe('mock product service', () => {
  beforeEach(() => {
    useDataStore.setState({ version: 0 });
  });

  it('lists products with pagination', async () => {
    const res = await services.products.list({ page: 1, pageSize: 10 });
    expect(res.items.length).toBe(10);
    expect(res.total).toBe(products.length);
  });

  it('searches by name', async () => {
    const res = await services.products.search('cadbury');
    expect(res.length).toBeGreaterThan(0);
    expect(res[0].name.toLowerCase()).toContain('cadbury');
  });

  it('finds by barcode', async () => {
    const p = products[0];
    const found = await services.products.getByBarcode(p.barcode!);
    expect(found?.id).toBe(p.id);
  });

  it('creates and updates products', async () => {
    const created = await services.products.create({ name: 'Test Product X', sellingPrice: 99 });
    expect(created.id).toBeTruthy();
    const updated = await services.products.update(created.id, { sellingPrice: 129 });
    expect(updated.sellingPrice).toBe(129);
    await services.products.remove(created.id);
    expect(await services.products.getById(created.id)).toBeUndefined();
  });
});

describe('mock invoice service', () => {
  it('holds and resumes bills', async () => {
    const before = (await services.invoices.getHeldBills()).length;
    const held = await services.invoices.holdBill({
      type: 'sale',
      lines: [],
      subtotal: 0,
      discountTotal: 0,
      taxTotal: 0,
      grandTotal: 0,
      payments: [],
    });
    expect((await services.invoices.getHeldBills()).length).toBe(before + 1);
    await services.invoices.resumeHeldBill(held.id);
    expect((await services.invoices.getHeldBills()).length).toBe(before);
  });
});
