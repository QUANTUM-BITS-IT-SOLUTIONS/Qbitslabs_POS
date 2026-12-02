import type {
  CategorySales,
  DashboardMetrics,
  PaymentBreakdown,
  SalesPoint,
  TopProduct,
} from '@/shared';
import {
  invoices as seedInvoices,
  saleReturns,
  products,
  categories,
  expenses as dbExpenses,
  customers,
  suppliers,
} from '@/mocks/db';
import type { Invoice } from '@/shared';
import type { ReportService } from '../interfaces';

const allInvoices: Invoice[] = [...seedInvoices, ...saleReturns];

function inRange(iso: string, from: string, to: string) {
  const d = iso.slice(0, 10);
  return d >= from && d <= to;
}

function computeSummary(from: string, to: string) {
  const sales = allInvoices.filter(
    (i) => inRange(i.createdAt, from, to) && i.status === 'completed',
  );
  const revenue = sales.reduce((s, i) => s + i.grandTotal, 0);
  const tax = sales.reduce((s, i) => s + i.taxTotal, 0);
  const cost = sales.reduce(
    (s, i) =>
      s +
      i.lines.reduce((ls, l) => {
        const p = products.find((x) => x.id === l.productId);
        return ls + (p?.purchasePrice ?? l.unitPrice * 0.7) * l.quantity;
      }, 0),
    0,
  );
  const expenses = dbExpenses
    .filter((e) => inRange(e.createdAt, from, to))
    .reduce((s, e) => s + e.amount, 0);
  const metrics: DashboardMetrics = {
    todaySales: revenue,
    totalRevenue: revenue,
    grossProfit: Math.round((revenue - tax - cost) * 100) / 100,
    totalExpenses: expenses,
    transactions: sales.length,
    averageOrderValue: sales.length ? Math.round((revenue / sales.length) * 100) / 100 : 0,
    totalProducts: products.length,
    lowStockProducts: products.filter((p) => p.stock <= p.minStock).length,
    inventoryValue: products.reduce((s, p) => s + p.sellingPrice * p.stock, 0),
  };
  return { sales, metrics, cost };
}

export const mockReportService: ReportService = {
  async salesSummary(from, to) {
    const { sales, metrics } = computeSummary(from, to);
    // Daily trend
    const days = new Map<string, { sales: number; orders: number }>();
    for (const inv of sales) {
      const d = inv.createdAt.slice(0, 10);
      const cur = days.get(d) ?? { sales: 0, orders: 0 };
      cur.sales += inv.grandTotal;
      cur.orders += 1;
      days.set(d, cur);
    }
    const trend: SalesPoint[] = [...days.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, v]) => ({ date, sales: Math.round(v.sales * 100) / 100, orders: v.orders }));
    // Payment breakdown
    const payMap = new Map<string, number>();
    for (const inv of sales)
      for (const p of inv.payments) payMap.set(p.method, (payMap.get(p.method) ?? 0) + p.amount);
    const total = [...payMap.values()].reduce((s, v) => s + v, 0) || 1;
    const paymentBreakdown: PaymentBreakdown[] = [...payMap.entries()].map(([method, amount]) => ({
      method: method as PaymentBreakdown['method'],
      amount: Math.round(amount * 100) / 100,
      share: Math.round((amount / total) * 1000) / 10,
    }));
    // Category sales
    const catMap = new Map<string, number>();
    for (const inv of sales)
      for (const l of inv.lines) {
        const p = products.find((x) => x.id === l.productId);
        const cat = categories.find((c) => c.id === p?.categoryId)?.name ?? 'Other';
        catMap.set(cat, (catMap.get(cat) ?? 0) + l.total);
      }
    const catTotal = [...catMap.values()].reduce((s, v) => s + v, 0) || 1;
    const categorySales: CategorySales[] = [...catMap.entries()]
      .map(([category, salesAmt]) => ({
        category,
        sales: Math.round(salesAmt * 100) / 100,
        share: Math.round((salesAmt / catTotal) * 1000) / 10,
      }))
      .sort((a, b) => b.sales - a.sales);
    // Top products
    const prodMap = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const inv of sales)
      for (const l of inv.lines) {
        const cur = prodMap.get(l.productId ?? l.productName) ?? {
          name: l.productName,
          qty: 0,
          revenue: 0,
        };
        cur.qty += l.quantity;
        cur.revenue += l.total;
        prodMap.set(l.productId ?? l.productName, cur);
      }
    const topProducts: TopProduct[] = [...prodMap.entries()]
      .map(([productId, v]) => ({
        productId,
        name: v.name,
        quantity: v.qty,
        revenue: Math.round(v.revenue * 100) / 100,
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);
    return {
      metrics,
      trend,
      paymentBreakdown,
      categorySales,
      topProducts,
      recentTransactions: sales.slice(0, 10),
    };
  },
  async profitSummary(from, to) {
    const { sales, cost } = computeSummary(from, to);
    const revenue = sales.reduce((s, i) => s + i.grandTotal, 0);
    const tax = sales.reduce((s, i) => s + i.taxTotal, 0);
    const grossProfit = revenue - tax - cost;
    const byCatMap = new Map<string, number>();
    for (const inv of sales)
      for (const l of inv.lines) {
        const p = products.find((x) => x.id === l.productId);
        const cat = categories.find((c) => c.id === p?.categoryId)?.name ?? 'Other';
        const lineCost = (p?.purchasePrice ?? l.unitPrice * 0.7) * l.quantity;
        byCatMap.set(cat, (byCatMap.get(cat) ?? 0) + (l.total - lineCost));
      }
    return {
      grossProfit: Math.round(grossProfit * 100) / 100,
      margin: revenue ? Math.round((grossProfit / revenue) * 1000) / 10 : 0,
      byCategory: [...byCatMap.entries()].map(([name, profit]) => ({
        name,
        profit: Math.round(profit * 100) / 100,
      })),
    };
  },
  async inventoryReport() {
    const valued = products.map((p) => ({
      ...p,
      value: p.sellingPrice * p.stock,
      cost: p.purchasePrice * p.stock,
    }));
    const deadStock = valued.filter((p) => p.stock === 0);
    return {
      items: valued.sort((a, b) => b.value - a.value),
      totalValue: valued.reduce((s, p) => s + p.value, 0),
      deadStock: deadStock.sort((a, b) => b.cost - a.cost),
    };
  },
  async gstReport(from, to) {
    const sales = allInvoices.filter(
      (i) => inRange(i.createdAt, from, to) && i.type === 'sale' && i.status === 'completed',
    );
    let taxable = 0;
    let cgst = 0;
    let sgst = 0;
    let igst = 0;
    const byRateMap = new Map<number, { taxable: number; tax: number }>();
    for (const inv of sales) {
      for (const l of inv.lines) {
        const lineTaxable = l.unitPrice * l.quantity - l.discount;
        const lineTax = (lineTaxable * l.gstRate) / 100;
        taxable += lineTaxable;
        const intra = true; // demo: treat all as intra-state
        if (intra) {
          cgst += lineTax / 2;
          sgst += lineTax / 2;
        } else igst += lineTax;
        const cur = byRateMap.get(l.gstRate) ?? { taxable: 0, tax: 0 };
        cur.taxable += lineTaxable;
        cur.tax += lineTax;
        byRateMap.set(l.gstRate, cur);
      }
    }
    return {
      taxable: Math.round(taxable * 100) / 100,
      cgst: Math.round(cgst * 100) / 100,
      sgst: Math.round(sgst * 100) / 100,
      igst: Math.round(igst * 100) / 100,
      total: Math.round((cgst + sgst + igst) * 100) / 100,
      byRate: [...byRateMap.entries()]
        .map(([rate, v]) => ({
          rate,
          taxable: Math.round(v.taxable * 100) / 100,
          tax: Math.round(v.tax * 100) / 100,
        }))
        .sort((a, b) => a.rate - b.rate),
    };
  },
  async customerReport() {
    const active = customers.filter((c) => c.status === 'active');
    return {
      total: customers.length,
      active: active.length,
      outstanding: active.reduce((s, c) => s + c.outstandingBalance, 0),
      top: [...customers].sort((a, b) => b.totalPurchases - a.totalPurchases).slice(0, 10),
    };
  },
  async supplierReport() {
    const active = suppliers.filter((s) => s.status === 'active');
    return {
      total: suppliers.length,
      active: active.length,
      payable: active.reduce((s, x) => s + x.outstandingBalance, 0),
      top: [...suppliers].sort((a, b) => b.totalPurchases - a.totalPurchases).slice(0, 10),
    };
  },
};
