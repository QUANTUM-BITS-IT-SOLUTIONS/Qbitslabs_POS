import { describe, it, expect } from 'vitest';
import { computeTotals, type CartLine } from '@/stores/posStore';

function line(over: Partial<CartLine> = {}): CartLine {
  return {
    key: 'k1',
    productId: 'p1',
    productName: 'Test',
    unitPrice: 100,
    mrp: 110,
    gstRate: 10,
    unit: 'pcs',
    packType: 'packaged',
    quantity: 2,
    stock: 50,
    discount: 0,
    ...over,
  };
}

describe('computeTotals', () => {
  it('computes subtotal, tax and grand total', () => {
    const t = computeTotals([line()]);
    expect(t.subtotal).toBe(200);
    expect(t.taxable).toBe(200);
    expect(t.taxTotal).toBe(20);
    expect(t.grandTotal).toBe(220);
  });

  it('applies line discounts before tax', () => {
    const t = computeTotals([line({ discount: 20 })]);
    expect(t.discountTotal).toBe(20);
    expect(t.taxTotal).toBe(18); // (200-20)*10%
    expect(t.grandTotal).toBe(198);
  });

  it('applies bill-level discount proportionally', () => {
    const t = computeTotals([line(), line({ key: 'k2', productId: 'p2' })], 40);
    expect(t.discountTotal).toBe(40);
    expect(t.subtotal).toBe(400);
    expect(t.taxTotal).toBe(36); // (400-40)*10%
  });

  it('handles empty cart', () => {
    const t = computeTotals([]);
    expect(t.grandTotal).toBe(0);
    expect(t.lineCount).toBe(0);
  });

  it('supports fractional weight quantities', () => {
    const t = computeTotals([line({ quantity: 1.5, unit: 'kg', packType: 'loose' })]);
    expect(t.subtotal).toBe(150);
  });
});
