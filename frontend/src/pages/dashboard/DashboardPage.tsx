import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Boxes,
  CalendarClock,
  Package,
  Receipt,
  ShoppingCart,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  CategorySales,
  DashboardMetrics,
  Invoice,
  PaymentBreakdown,
  SalesPoint,
  TopProduct,
} from '@/shared';
import { PAYMENT_METHODS } from '@/shared';
import { services } from '@/services';
import { useDataVersion } from '@/stores/dataStore';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard, MoneyStat } from '@/components/common/StatCard';
import { DateRangePicker, type Preset } from '@/components/common/DateRangePicker';
import { DataTable } from '@/components/common/DataTable';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import {
  daysAgoISO,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
  toISODate,
} from '@/lib/utils';
import { CHART_COLORS } from '@/lib/chartTheme';

interface SalesSummary {
  metrics: DashboardMetrics;
  trend: SalesPoint[];
  paymentBreakdown: PaymentBreakdown[];
  categorySales: CategorySales[];
  topProducts: TopProduct[];
  recentTransactions: Invoice[];
}

function initialRange(): { from: string; to: string } {
  return { from: daysAgoISO(6), to: toISODate(new Date()) };
}

function methodLabel(method: string): string {
  return PAYMENT_METHODS.find((m) => m.value === method)?.label ?? method;
}

function compactCurrency(v: number): string {
  if (Math.abs(v) >= 100000) return `â‚¹${(v / 100000).toFixed(1)}L`;
  if (Math.abs(v) >= 1000) return `â‚¹${(v / 1000).toFixed(0)}k`;
  return `â‚¹${v}`;
}

function trendLabel(date: string): string {
  const d = new Date(`${date}T00:00:00`);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

export function DashboardPage() {
  const navigate = useNavigate();
  const dataVersion = useDataVersion();
  const [preset, setPreset] = useState<Preset>('7d');
  const [range, setRange] = useState(initialRange);
  const [summary, setSummary] = useState<SalesSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    setLoading(true);
    services.reports
      .salesSummary(range.from, range.to)
      .then((d) => {
        if (live) setSummary(d);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [range.from, range.to, dataVersion]);

  const metrics = summary?.metrics;
  const todayISO = useMemo(() => toISODate(new Date()), []);
  // The mock service reports range-level sales on todaySales; derive today's
  // figure from the per-day trend instead.
  const todaySales = useMemo(
    () => summary?.trend.find((p) => p.date === todayISO)?.sales ?? 0,
    [summary, todayISO],
  );

  const invoiceColumns = useMemo<ColumnDef<Invoice, unknown>[]>(
    () => [
      {
        accessorKey: 'invoiceNumber',
        header: 'Invoice',
        cell: ({ row }) => <span className="font-medium">{row.original.invoiceNumber}</span>,
      },
      {
        accessorKey: 'customerName',
        header: 'Customer',
        cell: ({ row }) => row.original.customerName ?? 'Walk-in',
      },
      {
        accessorKey: 'createdAt',
        header: 'Date',
        cell: ({ row }) => formatDateTime(row.original.createdAt),
      },
      {
        accessorKey: 'payments',
        header: 'Payment',
        cell: ({ row }) =>
          row.original.payments.length > 0
            ? row.original.payments.map((p) => methodLabel(p.method)).join(' + ')
            : 'â€”',
      },
      {
        accessorKey: 'grandTotal',
        header: 'Total',
        cell: ({ row }) => (
          <span className="block text-right font-medium tabular-nums">
            {formatCurrency(row.original.grandTotal)}
          </span>
        ),
      },
    ],
    [],
  );

  const topProductColumns = useMemo<ColumnDef<TopProduct, unknown>[]>(
    () => [
      { accessorKey: 'name', header: 'Product' },
      {
        accessorKey: 'quantity',
        header: 'Qty sold',
        cell: ({ row }) => (
          <span className="tabular-nums">{formatNumber(row.original.quantity)}</span>
        ),
      },
      {
        accessorKey: 'revenue',
        header: 'Revenue',
        cell: ({ row }) => (
          <span className="block text-right font-medium tabular-nums">
            {formatCurrency(row.original.revenue)}
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <div className="page-container">
      <PageHeader
        title="Dashboard"
        description="Overview of store performance for the selected period."
        actions={
          <DateRangePicker
            preset={preset}
            from={range.from}
            to={range.to}
            onChange={(p, from, to) => {
              setPreset(p);
              setRange({ from, to });
            }}
          />
        }
      />

      {/* â”€â”€â”€ Metrics â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        <MoneyStat label="Today's sales" value={todaySales} icon={CalendarClock} />
        <MoneyStat label="Total revenue" value={metrics?.totalRevenue ?? 0} icon={TrendingUp} />
        <MoneyStat label="Gross profit" value={metrics?.grossProfit ?? 0} icon={Banknote} />
        <MoneyStat label="Total expenses" value={metrics?.totalExpenses ?? 0} icon={Wallet} />
        <MoneyStat
          label="Average order value"
          value={metrics?.averageOrderValue ?? 0}
          icon={Receipt}
        />
        <StatCard
          label="Transactions"
          value={formatNumber(metrics?.transactions ?? 0)}
          icon={ShoppingCart}
          hint={`${formatDate(range.from)} â€“ ${formatDate(range.to)}`}
        />
        <StatCard
          label="Products"
          value={formatNumber(metrics?.totalProducts ?? 0)}
          icon={Package}
        />
        <StatCard
          label="Low stock items"
          value={formatNumber(metrics?.lowStockProducts ?? 0)}
          icon={AlertTriangle}
          trend={
            metrics && metrics.lowStockProducts > 0
              ? { value: 'Needs attention', positive: false }
              : undefined
          }
        />
        <MoneyStat label="Inventory value" value={metrics?.inventoryValue ?? 0} icon={Boxes} />
      </div>

      {/* â”€â”€â”€ Sales trend â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <Card className="mt-4">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Sales trend</CardTitle>
          <CardDescription>Daily revenue across the selected period</CardDescription>
        </CardHeader>
        <CardContent>
          {loading || !summary ? (
            <Skeleton className="h-64 w-full" />
          ) : summary.trend.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
              No sales in this period
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={summary.trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="hsl(var(--border))"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="date"
                    tickFormatter={trendLabel}
                    tick={{ fontSize: 11 }}
                    stroke="hsl(var(--muted-foreground))"
                  />
                  <YAxis
                    tickFormatter={compactCurrency}
                    tick={{ fontSize: 11 }}
                    stroke="hsl(var(--muted-foreground))"
                    width={52}
                  />
                  <Tooltip
                    formatter={(value) => [formatCurrency(Number(value)), 'Sales']}
                    labelFormatter={(label) => formatDate(String(label))}
                  />
                  <Area
                    type="monotone"
                    dataKey="sales"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2}
                    fill="url(#salesFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* â”€â”€â”€ Breakdowns â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Payment breakdown</CardTitle>
            <CardDescription>Share of revenue by payment method</CardDescription>
          </CardHeader>
          <CardContent>
            {loading || !summary ? (
              <Skeleton className="h-64 w-full" />
            ) : summary.paymentBreakdown.length === 0 ? (
              <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                No payments in this period
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summary.paymentBreakdown}
                      dataKey="amount"
                      nameKey="method"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={2}
                    >
                      {summary.paymentBreakdown.map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value, name) => [
                        formatCurrency(Number(value)),
                        methodLabel(String(name)),
                      ]}
                    />
                    <Legend
                      formatter={(value) => methodLabel(String(value))}
                      wrapperStyle={{ fontSize: 12 }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Sales by category</CardTitle>
            <CardDescription>Revenue per product category</CardDescription>
          </CardHeader>
          <CardContent>
            {loading || !summary ? (
              <Skeleton className="h-64 w-full" />
            ) : summary.categorySales.length === 0 ? (
              <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                No category sales in this period
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={summary.categorySales}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 8, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="hsl(var(--border))"
                      horizontal={false}
                    />
                    <XAxis
                      type="number"
                      tickFormatter={compactCurrency}
                      tick={{ fontSize: 11 }}
                      stroke="hsl(var(--muted-foreground))"
                    />
                    <YAxis
                      type="category"
                      dataKey="category"
                      width={110}
                      tick={{ fontSize: 11 }}
                      stroke="hsl(var(--muted-foreground))"
                    />
                    <Tooltip
                      formatter={(value) => [formatCurrency(Number(value)), 'Sales']}
                      cursor={{ fill: 'hsl(var(--muted))' }}
                    />
                    <Bar dataKey="sales" fill="#2F5D3A" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* â”€â”€â”€ Top products + recent transactions â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Top products</CardTitle>
            <CardDescription>Best sellers by revenue in this period</CardDescription>
          </CardHeader>
          <CardContent>
            <DataTable
              columns={topProductColumns}
              data={summary?.topProducts ?? []}
              loading={loading}
              getRowId={(p) => p.productId}
              emptyTitle="No product sales"
              emptyDescription="No products were sold in the selected period."
              dense
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader className="flex-row items-start justify-between space-y-0 pb-2">
            <div>
              <CardTitle className="text-base">Recent transactions</CardTitle>
              <CardDescription>Latest completed sales in this period</CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              onClick={() => navigate('/sales/history')}
            >
              View all
              <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent>
            <DataTable
              columns={invoiceColumns}
              data={summary?.recentTransactions ?? []}
              loading={loading}
              getRowId={(i) => i.id}
              onRowClick={() => navigate('/sales/history')}
              emptyTitle="No transactions"
              emptyDescription="No completed sales were recorded in the selected period."
              dense
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
