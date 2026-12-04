import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ReportQueryDto } from './dto/reports.dto';

const n = (v: Prisma.Decimal | number | string | null | undefined) => Number(v ?? 0);
const r2 = (v: number) => Math.round(v * 100) / 100;

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  private saleWhere(q: ReportQueryDto): Prisma.SaleWhereInput {
    return {
      type: 'sale',
      status: 'completed',
      ...(q.storeId && { storeId: q.storeId }),
      ...(q.from || q.to
        ? {
            createdAt: {
              ...(q.from && { gte: new Date(q.from) }),
              ...(q.to && { lte: new Date(q.to) }),
            },
          }
        : {}),
    };
  }

  private async saleItemsInRange(q: ReportQueryDto) {
    const saleWhere = this.saleWhere(q);
    return this.prisma.saleItem.findMany({
      where: { sale: { is: saleWhere } },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            sku: true,
            purchasePrice: true,
            categoryId: true,
            category: { select: { name: true } },
          },
        },
        sale: { select: { createdAt: true, grandTotal: true } },
      },
    });
  }

  private dayKey(d: Date) {
    return d.toISOString().slice(0, 10);
  }

  async salesSummary(q: ReportQueryDto) {
    const saleWhere = this.saleWhere(q);
    const [sales, saleItems, payments, expenseAgg, productCount, balances, returnsAgg, recent] =
      await Promise.all([
        this.prisma.sale.findMany({
          where: saleWhere,
          select: {
            id: true,
            createdAt: true,
            grandTotal: true,
            discountTotal: true,
            taxTotal: true,
            storeId: true,
            store: { select: { name: true } },
            terminal: { select: { name: true } },
            cashier: { select: { name: true } },
          },
        }),
        this.saleItemsInRange(q),
        this.prisma.payment.findMany({
          where: { sale: { is: saleWhere } },
          select: { method: true, amount: true },
        }),
        this.prisma.expense.aggregate({
          _sum: { amount: true },
          ...(q.from || q.to || q.storeId
            ? {
                where: {
                  ...(q.storeId && { storeId: q.storeId }),
                  ...(q.from || q.to
                    ? {
                        createdAt: {
                          ...(q.from && { gte: new Date(q.from) }),
                          ...(q.to && { lte: new Date(q.to) }),
                        },
                      }
                    : {}),
                },
              }
            : {}),
        }),
        this.prisma.product.count({ where: { isArchived: false } }),
        this.prisma.stockBalance.findMany({
          include: {
            product: { select: { purchasePrice: true, minStock: true } },
          },
        }),
        this.prisma.sale.aggregate({
          _sum: { grandTotal: true },
          where: {
            type: 'sale_return',
            status: 'completed',
            ...(q.storeId && { storeId: q.storeId }),
            ...(q.from || q.to
              ? {
                  createdAt: {
                    ...(q.from && { gte: new Date(q.from) }),
                    ...(q.to && { lte: new Date(q.to) }),
                  },
                }
              : {}),
          },
        }),
        this.prisma.sale.findMany({
          where: { type: 'sale', status: 'completed', ...(q.storeId && { storeId: q.storeId }) },
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: {
            items: { select: { productName: true, quantity: true, unitPrice: true, total: true } },
            payments: { select: { method: true, amount: true, reference: true } },
            customer: { select: { name: true, phone: true } },
            store: { select: { name: true } },
          },
        }),
      ]);

    const totalRevenue = r2(sales.reduce((s, x) => s + n(x.grandTotal), 0));
    const discountTotal = r2(sales.reduce((s, x) => s + n(x.discountTotal), 0));
    const taxTotal = r2(sales.reduce((s, x) => s + n(x.taxTotal), 0));
    const returnsTotal = r2(n(returnsAgg._sum.grandTotal));
    const grossProfit = r2(
      saleItems.reduce(
        (s, i) => s + (n(i.unitPrice) - n(i.product?.purchasePrice)) * n(i.quantity),
        0,
      ),
    );
    const totalExpenses = r2(n(expenseAgg._sum.amount));
    const transactions = sales.length;

    const today = new Date();
    const todayKey = this.dayKey(today);
    const todaySales = r2(
      sales
        .filter((s) => this.dayKey(s.createdAt) === todayKey)
        .reduce((s, x) => s + n(x.grandTotal), 0),
    );

    const byDay = new Map<string, { sales: number; orders: number }>();
    for (const s of sales) {
      const k = this.dayKey(s.createdAt);
      const e = byDay.get(k) ?? { sales: 0, orders: 0 };
      e.sales += n(s.grandTotal);
      e.orders += 1;
      byDay.set(k, e);
    }
    const trend = [...byDay.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, v]) => ({ date, sales: r2(v.sales), orders: v.orders }));

    const payMap = new Map<string, number>();
    for (const p of payments) {
      payMap.set(p.method, (payMap.get(p.method) ?? 0) + n(p.amount));
    }
    const payTotal = [...payMap.values()].reduce((a, b) => a + b, 0);
    const paymentBreakdown = [...payMap.entries()].map(([method, amount]) => ({
      method,
      amount: r2(amount),
      share: payTotal > 0 ? r2((amount / payTotal) * 100) : 0,
    }));

    const catMap = new Map<string, number>();
    let itemSalesTotal = 0;
    for (const i of saleItems) {
      const cat = i.product?.category?.name ?? 'Uncategorized';
      const amt = n(i.total);
      catMap.set(cat, (catMap.get(cat) ?? 0) + amt);
      itemSalesTotal += amt;
    }
    const categorySales = [...catMap.entries()].map(([category, salesAmt]) => ({
      category,
      sales: r2(salesAmt),
      share: itemSalesTotal > 0 ? r2((salesAmt / itemSalesTotal) * 100) : 0,
    }));

    const prodMap = new Map<string, { name: string; quantity: number; revenue: number }>();
    for (const i of saleItems) {
      const key = i.productId ?? i.productName;
      const e = prodMap.get(key) ?? {
        name: i.product?.name ?? i.productName,
        quantity: 0,
        revenue: 0,
      };
      e.quantity += n(i.quantity);
      e.revenue += n(i.total);
      prodMap.set(key, e);
    }
    const topProducts = [...prodMap.entries()]
      .map(([productId, v]) => ({
        productId,
        ...v,
        quantity: r2(v.quantity),
        revenue: r2(v.revenue),
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    // Dimension breakdowns: store / terminal / cashier
    const dimMap = (
      key: (s: (typeof sales)[number]) => string,
    ) => {
      const m = new Map<string, { name: string; sales: number; orders: number }>();
      for (const s of sales) {
        const name = key(s) || 'Unknown';
        const e = m.get(name) ?? { name, sales: 0, orders: 0 };
        e.sales += n(s.grandTotal);
        e.orders += 1;
        m.set(name, e);
      }
      return [...m.values()]
        .map((v) => ({ name: v.name, sales: r2(v.sales), orders: v.orders }))
        .sort((a, b) => b.sales - a.sales);
    };
    const byStore = dimMap((s) => s.store?.name ?? '');
    const byTerminal = dimMap((s) => s.terminal?.name ?? '');
    const byCashier = dimMap((s) => s.cashier?.name ?? '');

    let inventoryValue = 0;
    let lowStockProducts = 0;
    for (const b of balances) {
      const qty = n(b.quantity);
      inventoryValue += qty * n(b.product?.purchasePrice);
      if (qty <= n(b.product?.minStock)) lowStockProducts += 1;
    }

    return {
      metrics: {
        todaySales,
        totalRevenue,
        grossProfit,
        totalExpenses,
        netProfit: r2(grossProfit - totalExpenses),
        discountTotal,
        taxTotal,
        returnsTotal,
        transactions,
        averageOrderValue: transactions > 0 ? r2(totalRevenue / transactions) : 0,
        totalProducts: productCount,
        lowStockProducts,
        inventoryValue: r2(inventoryValue),
      },
      trend,
      paymentBreakdown,
      categorySales,
      topProducts,
      byStore,
      byTerminal,
      byCashier,
      recentTransactions: recent,
    };
  }

  async profitSummary(q: ReportQueryDto) {
    const [saleItems, sales] = await Promise.all([
      this.saleItemsInRange(q),
      this.prisma.sale.findMany({ where: this.saleWhere(q), select: { grandTotal: true } }),
    ]);
    let grossProfit = 0;
    let revenue = 0;
    const byCat = new Map<string, number>();
    for (const i of saleItems) {
      const profit = (n(i.unitPrice) - n(i.product?.purchasePrice)) * n(i.quantity);
      const cat = i.product?.category?.name ?? 'Uncategorized';
      grossProfit += profit;
      byCat.set(cat, (byCat.get(cat) ?? 0) + profit);
    }
    revenue = sales.reduce((s, x) => s + n(x.grandTotal), 0);
    grossProfit = r2(grossProfit);
    return {
      grossProfit,
      margin: revenue > 0 ? r2((grossProfit / revenue) * 100) : 0,
      byCategory: [...byCat.entries()]
        .map(([name, profit]) => ({ name, profit: r2(profit) }))
        .sort((a, b) => b.profit - a.profit),
    };
  }

  async inventory() {
    const [products, soldIds] = await Promise.all([
      this.prisma.product.findMany({
        where: { isArchived: false },
        include: {
          category: { select: { name: true } },
          unit: { select: { code: true, name: true } },
          stockBalances: { include: { store: { select: { name: true } } } },
        },
        orderBy: { name: 'asc' },
      }),
      this.prisma.saleItem.findMany({
        where: { productId: { not: null } },
        select: { productId: true },
        distinct: ['productId'],
      }),
    ]);
    const sold = new Set(soldIds.map((s) => s.productId));
    const items = products.map((p) => {
      const stock = p.stockBalances.reduce((s, b) => s + n(b.quantity), 0);
      const purchasePrice = n(p.purchasePrice);
      return {
        productId: p.id,
        sku: p.sku,
        name: p.name,
        category: p.category?.name ?? null,
        unit: p.unit?.code ?? null,
        status: p.status,
        stock,
        minStock: n(p.minStock),
        purchasePrice,
        sellingPrice: n(p.sellingPrice),
        stockValue: r2(stock * purchasePrice),
        byStore: p.stockBalances.map((b) => ({
          storeId: b.storeId,
          store: b.store?.name ?? null,
          quantity: n(b.quantity),
        })),
      };
    });
    const deadStock = items.filter((i) => i.stock <= 0 && !sold.has(i.productId));
    return {
      items,
      totalValue: r2(items.reduce((s, i) => s + i.stockValue, 0)),
      deadStock,
    };
  }

  async gst(q: ReportQueryDto) {
    const items = await this.prisma.saleItem.findMany({
      where: { sale: { is: this.saleWhere(q) } },
      select: { total: true, gstRate: true },
    });
    let taxable = 0;
    let tax = 0;
    const byRate = new Map<number, { taxable: number; tax: number }>();
    for (const i of items) {
      const total = n(i.total);
      const rate = n(i.gstRate);
      const lineTaxable = rate > 0 ? total / (1 + rate / 100) : total;
      const lineTax = total - lineTaxable;
      taxable += lineTaxable;
      tax += lineTax;
      const e = byRate.get(rate) ?? { taxable: 0, tax: 0 };
      e.taxable += lineTaxable;
      e.tax += lineTax;
      byRate.set(rate, e);
    }
    taxable = r2(taxable);
    tax = r2(tax);
    const cgst = r2(tax / 2);
    const sgst = r2(tax / 2);
    return {
      taxable,
      cgst,
      sgst,
      igst: 0,
      total: r2(taxable + tax),
      taxCollected: tax,
      byRate: [...byRate.entries()].map(([rate, v]) => ({
        rate,
        taxable: r2(v.taxable),
        tax: r2(v.tax),
      })),
    };
  }

  async customers() {
    const [total, active, agg, top] = await Promise.all([
      this.prisma.customer.count(),
      this.prisma.customer.count({ where: { status: 'active' } }),
      this.prisma.customer.aggregate({ _sum: { outstandingBalance: true } }),
      this.prisma.customer.findMany({
        orderBy: { totalPurchases: 'desc' },
        take: 10,
        select: {
          id: true,
          customerCode: true,
          name: true,
          phone: true,
          totalPurchases: true,
          outstandingBalance: true,
          status: true,
        },
      }),
    ]);
    return { total, active, outstanding: r2(n(agg._sum.outstandingBalance)), top };
  }

  async suppliers() {
    const [total, active, agg, top] = await Promise.all([
      this.prisma.supplier.count(),
      this.prisma.supplier.count({ where: { status: 'active' } }),
      this.prisma.supplier.aggregate({ _sum: { outstandingBalance: true } }),
      this.prisma.supplier.findMany({
        orderBy: { totalPurchases: 'desc' },
        take: 10,
        select: {
          id: true,
          supplierCode: true,
          name: true,
          phone: true,
          totalPurchases: true,
          outstandingBalance: true,
          status: true,
        },
      }),
    ]);
    return { total, active, payable: r2(n(agg._sum.outstandingBalance)), top };
  }
}
