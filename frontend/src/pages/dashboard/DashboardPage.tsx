import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Banknote,
  Boxes,
  CalendarClock,
  HandCoins,
  Package,
  Percent,
  Receipt,
  ShoppingCart,
  TrendingUp,
  TrendingDown,
  Users,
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
  Customer,
  DashboardMetrics,
  DimensionSales,
  Invoice,
  PaymentBreakdown,
  Product,
  SalesPoint,
  TopProduct,
} from '@/shared';
import { PAYMENT_METHODS } from '@/shared';
import { services } from '@/services';
import { useDataVersion } from '@/stores/dataStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DateRangePicker, type Preset } from '@/components/common/DateRangePicker';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  cn,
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
  byStore: DimensionSales[];
  byTerminal: DimensionSales[];
  byCashier: DimensionSales[];
  recentTransactions: Invoice[];
}

interface CustomerIntel {
  total: number;
  active: number;
  outstanding: number;
  top: Customer[];
}

interface InventoryIntel {
  items: Product[];
  totalValue: number;
  deadStock: Product[];
}

function initialRange(): { from: string; to: string } {
  return { from: daysAgoISO(6), to: toISODate(new Date()) };
}

function prevRange(from: string, to: string): { from: string; to: string } {
  const fromD = new Date(`${from}T00:00:00`);
  const toD = new Date(`${to}T00:00:00`);
  const days = Math.max(1, Math.round((toD.getTime() - fromD.getTime()) / 86400000) + 1);
  const prevTo = new Date(fromD.getTime() - 86400000);
  const prevFrom = new Date(prevTo.getTime() - (days - 1) * 86400000);
  return { from: toISODate(prevFrom), to: toISODate(prevTo) };
}

function methodLabel(method: string): string {
  return PAYMENT_METHODS.find((m) => m.value === method)?.label ?? method;
}

function compactCurrency(v: number): string {
  if (Math.abs(v) >= 100000) return `₹${(v / 100000).toFixed(1)}L`;
  if (Math.abs(v) >= 1000) return `₹${(v / 1000).toFixed(0)}k`;
  return `₹${v}`;
}

function trendLabel(date: string): string {
  const d = new Date(`${date}T00:00:00`);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

function pctDelta(curr: number, prev: number): { text: string; positive: boolean } | undefined {
  if (!Number.isFinite(curr) || !Number.isFinite(prev)) return undefined;
  if (prev === 0) {
    return curr === 0 ? undefined : { text: curr > 0 ? 'New' : '—', positive: curr > 0 };
  }
  const pct = ((curr - prev) / Math.abs(prev)) * 100;
  const arrow = pct >= 0 ? '▲' : '▼';
  return { text: `${arrow} ${Math.abs(pct).toFixed(0)}%`, positive: pct >= 0 };
}

function KpiCard({
  label,
  definition,
  value,
  icon: Icon,
  delta,
  invertDelta,
  hint,
  onClick,
}: {
  label: string;
  definition: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
  delta?: { text: string; positive: boolean };
  invertDelta?: boolean;
  hint?: string;
  onClick?: () => void;
}) {
  const good = delta ? (invertDelta ? !delta.positive : delta.positive) : undefined;
  return (
    <button
      type="button"
      onClick={onClick}
      title={definition}
      className="text-left transition-transform hover:-translate-y-0.5"
    >
      <Card className="h-full overflow-hidden">
        <CardContent className="flex items-start justify-between p-4">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {label}
            </p>
            <p className="mt-1 truncate text-2xl font-semibold tabular-nums">{value}</p>
            <div className="mt-1 flex items-center gap-2 text-xs">
              {delta && (
                <span
                  className={cn(
                    'inline-flex items-center gap-0.5 font-medium',
                    good ? 'text-success' : 'text-destructive',
                  )}
                >
                  {delta.positive ? (
                    <TrendingUp className="h-3 w-3" />
                  ) : (
                    <TrendingDown className="h-3 w-3" />
                  )}
                  {delta.text}
                </span>
              )}
              {hint && <span className="text-muted-foreground">{hint}</span>}
            </div>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon className="h-5 w-5" />
          </div>
        </CardContent>
      </Card>
    </button>
  );
}

function DimensionList({
  title,
  description,
  data,
}: {
  title: string;
  description: string;
  data: DimensionSales[];
}) {
  const max = Math.max(...data.map((d) => d.sales), 1);
  return (
    <div>
      <div className="mb-2">
        <p className="text-sm font-semibold">{title}</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      {data.length === 0 ? (
        <p className="py-6 text-center text-xs text-muted-foreground">No data in this period</p>
      ) : (
        <ul className="space-y-2">
          {data.slice(0, 6).map((d) => (
            <li key={d.name}>
              <div className="flex items-center justify-between text-xs">
                <span className="truncate font-medium">{d.name}</span>
                <span className="tabular-nums text-muted-foreground">
                  {formatCurrency(d.sales)} · {d.orders} orders
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${(d.sales / max) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();
  const dataVersion = useDataVersion();
  const [preset, setPreset] = useState<Preset>('7d');
  const [range, setRange] = useState(initialRange);
  const [summary, setSummary] = useState<SalesSummary | null>(null);
  const [prevSummary, setPrevSummary] = useState<SalesSummary | null>(null);
  const [customers, setCustomers] = useState<CustomerIntel | null>(null);
  const [inventory, setInventory] = useState<InventoryIntel | null>(null);
  const [loading, setLoading] = useState(true);

  const { error, fail, retry, reloadKey } = useTableError();

  const prev = useMemo(() => prevRange(range.from, range.to), [range.from, range.to]);

  useEffect(() => {
    let live = true;
    setLoading(true);
    Promise.all([
      services.reports.salesSummary(range.from, range.to),
      services.reports.salesSummary(prev.from, prev.to),
      services.reports.customerReport(),
      services.reports.inventoryReport(),
    ])
      .then(([cur, prv, cust, inv]) => {
        if (!live) return;
        setSummary(cur);
        setPrevSummary(prv);
        setCustomers(cust);
        setInventory(inv);
      })
      .catch((e) => {
        fail(e);
        if (live) {
          setSummary(null);
          setPrevSummary(null);
        }
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [range.from, range.to, prev.from, prev.to, dataVersion, reloadKey, fail]);

  const metrics = summary?.metrics;
  const prevMetrics = prevSummary?.metrics;
  const todayISO = useMemo(() => toISODate(new Date()), []);
  const todaySales = useMemo(
    () => summary?.trend.find((p) => p.date === todayISO)?.sales ?? 0,
    [summary, todayISO],
  );

  const lowStockItems = useMemo(
    () =>
      (inventory?.items ?? [])
        .filter((p) => p.stock <= p.minStock)
        .sort((a, b) => a.stock - b.stock)
        .slice(0, 6),
    [inventory],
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
            : '—',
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

  const customerColumns = useMemo<ColumnDef<Customer, unknown>[]>(
    () => [
      { accessorKey: 'name', header: 'Customer' },
      {
        accessorKey: 'totalPurchases',
        header: 'Total purchases',
        cell: ({ row }) => (
          <span className="tabular-nums">{formatCurrency(row.original.totalPurchases)}</span>
        ),
      },
      {
        accessorKey: 'outstandingBalance',
        header: 'Outstanding',
        cell: ({ row }) => (
          <span
            className={cn(
              'tabular-nums',
              row.original.outstandingBalance > 0 && 'font-medium text-warning-foreground',
            )}
          >
            {formatCurrency(row.original.outstandingBalance)}
          </span>
        ),
      },
    ],
    [],
  );

  const d = (curr?: number, prevV?: number) => pctDelta(curr ?? 0, prevV ?? 0);

  return (
    <div className="page-container">
      <PageHeader
        title="Dashboard"
        description="Business intelligence overview — sales, profit, inventory and customers."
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

      {/* ─── KPI cards ──────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6">
        <KpiCard
          label="Today's sales"
          definition="Completed sales recorded today (store time)."
          value={formatCurrency(todaySales)}
          icon={CalendarClock}
          hint="vs previous period daily avg"
        />
        <KpiCard
          label="Total revenue"
          definition="Sum of grand totals for completed sales in the selected period."
          value={formatCurrency(metrics?.totalRevenue ?? 0)}
          icon={TrendingUp}
          delta={d(metrics?.totalRevenue, prevMetrics?.totalRevenue)}
          onClick={() => navigate('/reports/sales')}
        />
        <KpiCard
          label="Gross profit"
          definition="Revenue minus cost of goods sold (purchase price × qty) before expenses."
          value={formatCurrency(metrics?.grossProfit ?? 0)}
          icon={Banknote}
          delta={d(metrics?.grossProfit, prevMetrics?.grossProfit)}
          onClick={() => navigate('/reports/profit')}
        />
        <KpiCard
          label="Net profit"
          definition="Gross profit minus operating expenses for the period."
          value={formatCurrency(metrics?.netProfit ?? 0)}
          icon={HandCoins}
          delta={d(metrics?.netProfit, prevMetrics?.netProfit)}
        />
        <KpiCard
          label="Total expenses"
          definition="All recorded expenses in the selected period."
          value={formatCurrency(metrics?.totalExpenses ?? 0)}
          icon={Wallet}
          delta={d(metrics?.totalExpenses, prevMetrics?.totalExpenses)}
          invertDelta
          onClick={() => navigate('/finance/expenses')}
        />
        <KpiCard
          label="Avg order value"
          definition="Total revenue ÷ number of completed transactions."
          value={formatCurrency(metrics?.averageOrderValue ?? 0)}
          icon={Receipt}
          delta={d(metrics?.averageOrderValue, prevMetrics?.averageOrderValue)}
        />
        <KpiCard
          label="Transactions"
          definition="Count of completed sales invoices in the period."
          value={formatNumber(metrics?.transactions ?? 0)}
          icon={ShoppingCart}
          delta={d(metrics?.transactions, prevMetrics?.transactions)}
          onClick={() => navigate('/sales/history')}
        />
        <KpiCard
          label="Returns"
          definition="Total value of sale returns processed in the period."
          value={formatCurrency(metrics?.returnsTotal ?? 0)}
          icon={TrendingDown}
          delta={d(metrics?.returnsTotal, prevMetrics?.returnsTotal)}
          invertDelta
          onClick={() => navigate('/sales/returns')}
        />
        <KpiCard
          label="Tax collected"
          definition="GST collected on sales in the period."
          value={formatCurrency(metrics?.taxTotal ?? 0)}
          icon={Percent}
          delta={d(metrics?.taxTotal, prevMetrics?.taxTotal)}
          onClick={() => navigate('/reports/gst')}
        />
        <KpiCard
          label="Discounts"
          definition="Total bill and line discounts given in the period."
          value={formatCurrency(metrics?.discountTotal ?? 0)}
          icon={Award}
          delta={d(metrics?.discountTotal, prevMetrics?.discountTotal)}
          invertDelta
        />
        <KpiCard
          label="Products"
          definition="Active products in the catalogue."
          value={formatNumber(metrics?.totalProducts ?? 0)}
          icon={Package}
          onClick={() => navigate('/catalogue/products')}
        />
        <KpiCard
          label="Low stock"
          definition="Products at or below their minimum stock level."
          value={formatNumber(metrics?.lowStockProducts ?? 0)}
          icon={AlertTriangle}
          hint={metrics && metrics.lowStockProducts > 0 ? 'Needs attention' : 'Healthy'}
          onClick={() => navigate('/inventory/low-stock')}
        />
      </div>

      {/* ─── Row 2 KPIs: inventory + customers ──────────────── */}
      <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard
          label="Inventory value"
          definition="Stock on hand valued at purchase price."
          value={formatCurrency(metrics?.inventoryValue ?? inventory?.totalValue ?? 0)}
          icon={Boxes}
          onClick={() => navigate('/inventory/overview')}
        />
        <KpiCard
          label="Outstanding credit"
          definition="Total customer khata balances owed to the store."
          value={formatCurrency(customers?.outstanding ?? 0)}
          icon={HandCoins}
          hint={`${formatNumber(customers?.active ?? 0)} active customers`}
          onClick={() => navigate('/parties/customers')}
        />
        <KpiCard
          label="Dead stock items"
          definition="Products with zero stock that have never been sold."
          value={formatNumber(inventory?.deadStock.length ?? 0)}
          icon={Package}
          hint="Never sold"
          onClick={() => navigate('/reports/inventory')}
        />
        <KpiCard
          label="Total customers"
          definition="Registered customers in the system."
          value={formatNumber(customers?.total ?? 0)}
          icon={Users}
          onClick={() => navigate('/parties/customers')}
        />
      </div>

      {/* ─── Sales trend ─────────────────────────────────────── */}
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

      {/* ─── Profit bridge + payment/category ──────────────── */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Profit bridge</CardTitle>
            <CardDescription>Revenue → profit for the period</CardDescription>
          </CardHeader>
          <CardContent>
            {loading || !metrics ? (
              <Skeleton className="h-56 w-full" />
            ) : (
              <div className="space-y-2 text-sm">
                {[
                  { label: 'Gross revenue', value: metrics.totalRevenue, strong: true },
                  { label: 'Discounts', value: -metrics.discountTotal },
                  { label: 'Returns', value: -metrics.returnsTotal },
                  { label: 'Tax collected (memo)', value: metrics.taxTotal, muted: true },
                  { label: 'Cost of goods sold', value: -(metrics.totalRevenue - metrics.grossProfit) },
                  { label: 'Gross profit', value: metrics.grossProfit, strong: true },
                  { label: 'Operating expenses', value: -metrics.totalExpenses },
                  { label: 'Net profit', value: metrics.netProfit, strong: true, hero: true },
                ].map((r) => (
                  <div
                    key={r.label}
                    className={cn(
                      'flex items-center justify-between rounded px-2 py-1.5',
                      r.hero && 'bg-primary/10 font-semibold',
                    )}
                  >
                    <span className={cn(r.muted && 'text-muted-foreground')}>{r.label}</span>
                    <span className="tabular-nums">{formatCurrency(r.value)}</span>
                  </div>
                ))}
                <p className="pt-1 text-xs text-muted-foreground">
                  Margin:{' '}
                  {metrics.totalRevenue > 0
                    ? `${((metrics.netProfit / metrics.totalRevenue) * 100).toFixed(1)}%`
                    : '—'}{' '}
                  net margin
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Payment breakdown</CardTitle>
            <CardDescription>Share of revenue by payment method</CardDescription>
          </CardHeader>
          <CardContent>
            {loading || !summary ? (
              <Skeleton className="h-56 w-full" />
            ) : summary.paymentBreakdown.length === 0 ? (
              <div className="flex h-56 items-center justify-center text-sm text-muted-foreground">
                No payments in this period
              </div>
            ) : (
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summary.paymentBreakdown}
                      dataKey="amount"
                      nameKey="method"
                      innerRadius={45}
                      outerRadius={75}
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
              <Skeleton className="h-56 w-full" />
            ) : summary.categorySales.length === 0 ? (
              <div className="flex h-56 items-center justify-center text-sm text-muted-foreground">
                No category sales in this period
              </div>
            ) : (
              <div className="h-56">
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
                      width={100}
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

      {/* ─── Dimension breakdowns ────────────────────────────── */}
      <Card className="mt-4">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Sales by dimension</CardTitle>
          <CardDescription>Revenue split across stores, terminals and cashiers</CardDescription>
        </CardHeader>
        <CardContent>
          {loading || !summary ? (
            <Skeleton className="h-48 w-full" />
          ) : (
            <div className="grid gap-6 md:grid-cols-3">
              <DimensionList
                title="By store"
                description="Revenue per store location"
                data={summary.byStore}
              />
              <DimensionList
                title="By terminal"
                description="Revenue per billing terminal"
                data={summary.byTerminal}
              />
              <DimensionList
                title="By cashier"
                description="Revenue per cashier"
                data={summary.byCashier}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* ─── Inventory + customer intelligence ──────────────── */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-start justify-between space-y-0 pb-2">
            <div>
              <CardTitle className="text-base">Inventory intelligence</CardTitle>
              <CardDescription>
                {formatNumber(metrics?.lowStockProducts ?? 0)} low-stock ·{' '}
                {formatNumber(inventory?.deadStock.length ?? 0)} dead stock ·{' '}
                {formatCurrency(inventory?.totalValue ?? 0)} stock value
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              onClick={() => navigate('/inventory/low-stock')}
            >
              View all
              <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-48 w-full" />
            ) : lowStockItems.length === 0 ? (
              <div className="flex h-48 flex-col items-center justify-center text-sm text-muted-foreground">
                <AlertTriangle className="mb-2 h-6 w-6" />
                All stock levels are healthy
              </div>
            ) : (
              <ul className="divide-y">
                {lowStockItems.map((p) => (
                  <li key={p.id} className="flex items-center justify-between py-2 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{p.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {p.sku} · min {p.minStock} {p.unit}
                      </p>
                    </div>
                    <Badge
                      variant={p.stock <= 0 ? 'destructive' : 'secondary'}
                      className="tabular-nums"
                    >
                      {p.stock} {p.unit}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-start justify-between space-y-0 pb-2">
            <div>
              <CardTitle className="text-base">Customer intelligence</CardTitle>
              <CardDescription>
                {formatNumber(customers?.total ?? 0)} customers ·{' '}
                {formatCurrency(customers?.outstanding ?? 0)} outstanding
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              onClick={() => navigate('/parties/customers')}
            >
              View all
              <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-48 w-full" />
            ) : !customers || customers.top.length === 0 ? (
              <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
                No customer data yet
              </div>
            ) : (
              <DataTable
                columns={customerColumns}
                data={customers.top.slice(0, 6)}
                getRowId={(c) => c.id}
                onRowClick={() => navigate('/parties/customers')}
                emptyTitle="No customers"
                dense
              />
            )}
          </CardContent>
        </Card>
      </div>

      {/* ─── Top products + recent transactions ──────────────── */}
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
              error={error}
              onRetry={retry}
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
