import { api, qs } from '@/lib/api';
import type {
  CategorySales,
  DashboardMetrics,
  DimensionSales,
  PaymentBreakdown,
  Product,
  SalesPoint,
  TopProduct,
} from '@/shared';
import type { ReportService } from '../interfaces';
import {
  apiCustomerToDomain,
  apiSaleToInvoice,
  apiSupplierToDomain,
} from './mappers';

type ApiObj = Record<string, unknown>;

function apiInventoryItemToProduct(i: ApiObj): Product {
  const sellingPrice = Number(i.sellingPrice ?? 0);
  const status = String(i.status ?? 'active');
  return {
    id: String(i.productId ?? i.id ?? ''),
    name: String(i.name ?? ''),
    sku: String(i.sku ?? ''),
    categoryId: '',
    purchasePrice: Number(i.purchasePrice ?? 0),
    sellingPrice,
    mrp: sellingPrice,
    gstRate: 0,
    unit: String(i.unit ?? 'pcs'),
    packType: 'packaged',
    stock: Number(i.stock ?? 0),
    minStock: Number(i.minStock ?? 0),
    status: (status === 'inactive' ? 'inactive' : status === 'out_of_stock' ? 'out_of_stock' : 'active') as Product['status'],
  };
}

export const httpReportService: ReportService = {
  async salesSummary(from, to) {
    const { data } = await api.get<ApiObj>(`/reports/sales-summary${qs({ from, to })}`);
    const d = data as ApiObj;
    return {
      metrics: d.metrics as DashboardMetrics,
      trend: (d.trend as SalesPoint[]) ?? [],
      paymentBreakdown: (d.paymentBreakdown as PaymentBreakdown[]) ?? [],
      categorySales: (d.categorySales as CategorySales[]) ?? [],
      topProducts: (d.topProducts as TopProduct[]) ?? [],
      byStore: (d.byStore as DimensionSales[]) ?? [],
      byTerminal: (d.byTerminal as DimensionSales[]) ?? [],
      byCashier: (d.byCashier as DimensionSales[]) ?? [],
      recentTransactions: ((d.recentTransactions as ApiObj[]) ?? []).map(apiSaleToInvoice),
    };
  },

  async profitSummary(from, to) {
    const { data } = await api.get<ApiObj>(`/reports/profit-summary${qs({ from, to })}`);
    const d = data as ApiObj;
    return {
      grossProfit: Number(d.grossProfit ?? 0),
      margin: Number(d.margin ?? 0),
      byCategory: ((d.byCategory as ApiObj[]) ?? []).map((c) => ({
        name: String(c.name ?? ''),
        profit: Number(c.profit ?? 0),
      })),
    };
  },

  async inventoryReport() {
    const { data } = await api.get<ApiObj>('/reports/inventory');
    const d = data as ApiObj;
    const items = ((d.items as ApiObj[]) ?? []).map(apiInventoryItemToProduct);
    const totalValue = items.reduce((s, p) => s + p.sellingPrice * p.stock, 0);
    const deadStock = ((d.deadStock as ApiObj[]) ?? []).map(apiInventoryItemToProduct);
    return { items, totalValue, deadStock };
  },

  async gstReport(from, to) {
    const { data } = await api.get<ApiObj>(`/reports/gst${qs({ from, to })}`);
    const d = data as ApiObj;
    return {
      taxable: Number(d.taxable ?? 0),
      cgst: Number(d.cgst ?? 0),
      sgst: Number(d.sgst ?? 0),
      igst: Number(d.igst ?? 0),
      total: Number(d.total ?? 0),
      byRate: ((d.byRate as ApiObj[]) ?? []).map((r) => ({
        rate: Number(r.rate ?? 0),
        taxable: Number(r.taxable ?? 0),
        tax: Number(r.tax ?? 0),
      })),
    };
  },

  async customerReport() {
    const { data } = await api.get<ApiObj>('/reports/customers');
    const d = data as ApiObj;
    return {
      total: Number(d.total ?? 0),
      active: Number(d.active ?? 0),
      outstanding: Number(d.outstanding ?? 0),
      top: ((d.top as ApiObj[]) ?? []).map(apiCustomerToDomain),
    };
  },

  async supplierReport() {
    const { data } = await api.get<ApiObj>('/reports/suppliers');
    const d = data as ApiObj;
    return {
      total: Number(d.total ?? 0),
      active: Number(d.active ?? 0),
      payable: Number(d.payable ?? 0),
      top: ((d.top as ApiObj[]) ?? []).map(apiSupplierToDomain),
    };
  },
};
