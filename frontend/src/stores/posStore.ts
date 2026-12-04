import type { Customer, Invoice, InvoiceLine, PaymentMethod, PaymentSplit, Product } from '@/shared';
import { create } from 'zustand';
import { services } from '@/services';
import { recordRecent } from '@/lib/posPrefs';
import { toast } from './uiStore';

export interface CartLine {
  key: string; // unique per line (productId + weight variant)
  productId: string;
  productName: string;
  sku?: string;
  barcode?: string;
  unitPrice: number;
  mrp: number;
  gstRate: number;
  unit: string;
  packType: 'packaged' | 'loose';
  quantity: number; // pieces/units
  weight?: number; // kg for weight-based items (qty already reflects weight)
  stock: number;
  discount: number; // ₹ off this line
  discountReason?: string;
  priceOverride?: boolean; // unitPrice differs from catalogue price
  image?: string;
}

interface PosState {
  lines: CartLine[];
  customer: Customer | null;
  billDiscount: number; // ₹ off invoice
  billDiscountReason?: string;
  clientRef: string; // idempotency key for the current bill
  paymentMethod: PaymentMethod;
  splits: PaymentSplit[];
  lastInvoice: Invoice | null;
  addProduct: (p: Product, quantity?: number, weight?: number) => void;
  updateQuantity: (key: string, qty: number) => void;
  updateWeight: (key: string, weight: number) => void;
  setLineDiscount: (key: string, discount: number) => void;
  setLineDiscountReason: (key: string, reason: string | undefined) => void;
  setLinePrice: (key: string, price: number) => void;
  removeLine: (key: string) => void;
  setBillDiscount: (n: number) => void;
  setBillDiscountReason: (reason: string | undefined) => void;
  clear: () => void;
  setCustomer: (c: Customer | null) => void;
  setPaymentMethod: (m: PaymentMethod) => void;
  setSplits: (s: PaymentSplit[]) => void;
  holdBill: () => Promise<void>;
  completeSale: () => Promise<boolean>;
  loadHeldBill: (lines: CartLine[], customer: Customer | null) => void;
  resetAfterSale: () => void;
}

let lineSeq = 0;
const key = () => `line-${++lineSeq}-${Date.now().toString(36)}`;
const newClientRef = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `ref-${Date.now()}-${Math.random().toString(36).slice(2)}`;

export const usePosStore = create<PosState>((set, get) => ({
  lines: [],
  customer: null,
  billDiscount: 0,
  billDiscountReason: undefined,
  clientRef: newClientRef(),
  paymentMethod: 'cash',
  splits: [],
  lastInvoice: null,

  addProduct: (p, quantity = 1, weight) => {
    const { lines } = get();
    const existing = lines.find((l) => l.productId === p.id && !l.weight && !weight);
    if (existing && p.packType !== 'loose') {
      set({
        lines: lines.map((l) =>
          l.key === existing.key ? { ...l, quantity: l.quantity + quantity } : l,
        ),
      });
      return;
    }
    const qty = weight ?? quantity;
    set({
      lines: [
        ...lines,
        {
          key: key(),
          productId: p.id,
          productName: p.name,
          sku: p.sku,
          barcode: p.barcode,
          unitPrice: p.sellingPrice,
          mrp: p.mrp,
          gstRate: p.gstRate,
          unit: p.unit,
          packType: p.packType,
          quantity: qty,
          weight,
          stock: p.stock,
          discount: 0,
          image: p.image,
        },
      ],
    });
  },

  updateQuantity: (k, qty) =>
    set((s) => ({
      lines: s.lines.map((l) => (l.key === k ? { ...l, quantity: Math.max(0.001, qty) } : l)),
    })),

  updateWeight: (k, weight) =>
    set((s) => ({
      lines: s.lines.map((l) => (l.key === k ? { ...l, weight, quantity: weight } : l)),
    })),

  setLineDiscount: (k, discount) =>
    set((s) => ({
      lines: s.lines.map((l) => (l.key === k ? { ...l, discount: Math.max(0, discount) } : l)),
    })),

  setLineDiscountReason: (k, reason) =>
    set((s) => ({
      lines: s.lines.map((l) => (l.key === k ? { ...l, discountReason: reason } : l)),
    })),

  setLinePrice: (k, price) =>
    set((s) => ({
      lines: s.lines.map((l) =>
        l.key === k && Number.isFinite(price) && price >= 0
          ? { ...l, unitPrice: Math.round(price * 100) / 100, priceOverride: true }
          : l,
      ),
    })),

  removeLine: (k) => set((s) => ({ lines: s.lines.filter((l) => l.key !== k) })),

  setBillDiscount: (billDiscount) => set({ billDiscount: Math.max(0, billDiscount) }),

  setBillDiscountReason: (billDiscountReason) => set({ billDiscountReason }),

  clear: () =>
    set({
      lines: [],
      customer: null,
      billDiscount: 0,
      billDiscountReason: undefined,
      clientRef: newClientRef(),
      splits: [],
    }),

  setCustomer: (customer) => set({ customer }),
  setPaymentMethod: (paymentMethod) => set({ paymentMethod, splits: [] }),
  setSplits: (splits) => set({ splits }),

  holdBill: async () => {
    const { lines, customer, billDiscount } = get();
    if (lines.length === 0) {
      toast.warning('Nothing to hold', 'Add items to the bill first.');
      return;
    }
    const totals = computeTotals(lines, billDiscount);
    const invoiceLines: InvoiceLine[] = lines.map((l) => ({
      id: l.key,
      productId: l.productId,
      productName: l.productName,
      sku: l.sku,
      quantity: l.quantity,
      unit: l.unit,
      unitPrice: l.unitPrice,
      discount: l.discount,
      gstRate: l.gstRate,
      total: 0,
    }));
    await services.invoices.holdBill({
      type: 'sale',
      customerId: customer?.id,
      customerName: customer?.name,
      lines: invoiceLines,
      subtotal: totals.subtotal,
      discountTotal: totals.discountTotal,
      taxTotal: totals.taxTotal,
      grandTotal: totals.grandTotal,
      payments: [],
    });
    toast.success('Bill held', `${lines.length} item(s) parked for later.`);
    get().clear();
  },

  completeSale: async () => {
    const { lines, customer, billDiscount, billDiscountReason, clientRef, paymentMethod, splits } =
      get();
    if (lines.length === 0) {
      toast.warning('Empty bill', 'Add items before checkout.');
      return false;
    }
    const totals = computeTotals(lines, billDiscount);
    if (paymentMethod === 'credit' && !customer) {
      toast.error('Customer required', 'Select a customer for khata/credit billing.');
      return false;
    }
    const payments: PaymentSplit[] =
      paymentMethod === 'split' && splits.length > 0
        ? splits
        : [
            {
              method: paymentMethod === 'split' ? 'cash' : paymentMethod,
              amount: totals.grandTotal,
            },
          ];
    const invoiceLines: InvoiceLine[] = lines.map((l) => ({
      id: l.key,
      productId: l.productId,
      productName: l.productName,
      sku: l.sku,
      quantity: l.quantity,
      unit: l.unit,
      unitPrice: l.unitPrice,
      discount: l.discount,
      gstRate: l.gstRate,
      total: 0,
      weight: l.weight,
      discountReason: l.discountReason,
      priceOverride: l.priceOverride,
    }));
    const inv = await services.invoices.completeSale({
      type: 'sale',
      customerId: customer?.id,
      customerName: customer?.name,
      lines: invoiceLines,
      subtotal: totals.subtotal,
      discountTotal: totals.discountTotal,
      taxTotal: totals.taxTotal,
      grandTotal: totals.grandTotal,
      payments,
      discountReason: billDiscountReason,
      clientRef,
    });
    for (const l of lines) recordRecent(l.productId);
    set({
      lastInvoice: inv,
    });
    toast.success('Sale completed', `${inv.invoiceNumber} · ${totals.grandTotal.toFixed(2)}`);
    get().resetAfterSale();
    return true;
  },

  loadHeldBill: (heldLines, heldCustomer) => {
    set({
      lines: heldLines,
      customer: heldCustomer,
      billDiscount: 0,
      billDiscountReason: undefined,
      clientRef: newClientRef(),
      splits: [],
      paymentMethod: 'cash',
    });
  },

  resetAfterSale: () =>
    set({
      lines: [],
      customer: null,
      billDiscount: 0,
      billDiscountReason: undefined,
      clientRef: newClientRef(),
      splits: [],
      paymentMethod: 'cash',
    }),
}));

export interface BillTotals {
  lineCount: number;
  itemCount: number;
  subtotal: number;
  discountTotal: number;
  taxable: number;
  taxTotal: number;
  grandTotal: number;
}

export function computeTotals(lines: CartLine[], billDiscount = 0): BillTotals {
  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const lineDiscounts = lines.reduce((s, l) => s + l.discount, 0);
  const discountTotal = Math.min(subtotal, lineDiscounts + billDiscount);
  let taxTotal = 0;
  const taxable = subtotal - discountTotal;
  for (const l of lines) {
    const lineGross = l.unitPrice * l.quantity;
    const lineDisc = l.discount + billDiscount * (lineGross / (subtotal || 1));
    const lineNet = Math.max(0, lineGross - lineDisc);
    taxTotal += (lineNet * l.gstRate) / 100;
  }
  return {
    lineCount: lines.length,
    itemCount: lines.reduce((s, l) => s + l.quantity, 0),
    subtotal: round2(subtotal),
    discountTotal: round2(discountTotal),
    taxable: round2(taxable),
    taxTotal: round2(taxTotal),
    grandTotal: round2(taxable + taxTotal),
  };
}

const round2 = (n: number) => Math.round(n * 100) / 100;
