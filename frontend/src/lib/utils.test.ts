import { describe, it, expect } from 'vitest';
import { formatCurrency, formatQty, toISODate, cn } from '@/lib/utils';

describe('formatCurrency', () => {
  it('formats INR', () => {
    expect(formatCurrency(1234.5)).toContain('1,234');
  });
  it('handles null/undefined', () => {
    expect(formatCurrency(null)).toBe('—');
    expect(formatCurrency(undefined)).toBe('—');
  });
});

describe('formatQty', () => {
  it('trims trailing zeros', () => {
    expect(formatQty(2)).toBe('2');
    expect(formatQty(1.5)).toBe('1.5');
    expect(formatQty(0.333)).toBe('0.333');
  });
});

describe('toISODate', () => {
  it('formats yyyy-mm-dd', () => {
    expect(toISODate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

describe('cn', () => {
  it('merges tailwind classes', () => {
    expect(cn('p-2', 'p-4')).toBe('p-4');
  });
});
