import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  TrendingUp,
  Wallet,
  Banknote,
  Package,
  Percent,
  ShoppingCart,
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  downloadCSV,
  daysAgoISO,
  formatCurrency,
  formatDate,
  formatNumber,
  toISODate,
} from '@/lib/utils';
import { CHART_COLORS } from '@/lib/chartTheme';
import { toast } from '@/stores/uiStore';

interface SalesSummary {
  metrics: DashboardMetrics;
  trend: SalesPoint[];
  paymentBreakdown: PaymentBreakdown[];
  categorySales: CategorySales[];
  topProducts: TopProduct[];
  recentTransactions: Invoice[];
}

interface ProfitSummary {
  grossProfit: number;
  margin: number;
  byCategory: { name: string; profit: number }[];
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

export function AnalyticsPage() {
  const dataVersion = useDataVersion();
  const [preset, setPreset] = useState<Preset>('30d');
  const [range, setRange] = useState(() => ({ from: daysAgoISO(29), to: toISODate(new Date()) }));
  const [summary, setSummary] = useState<SalesSummary | null>(null);
  const [profit, setProfit] = useState<ProfitSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    setLoading(true);
    Promise.all([
      services.reports.salesSummary(range.from, range.to),
      services.reports.profitSummary(range.from, range.to),
    ])
      .then(([s, p]) => {
        if (!live) return;
        setSummary(s);
        setProfit(p);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [range.from, range.to, dataVersion]);

  const metrics = summary?.metrics;

  // AOV per day derived from the daily trend (sales / orders).
  const aovTrend = useMemo(
    () =>
      (summary?.trend ?? []).map((p) => ({
        date: p.date,
        aov: p.orders > 0 ? Math.round((p.sales / p.orders) * 100) / 100 : 0,
      })),
    [summary],
  );

  const top10 = useMemo(() => (summary?.topProducts ?? []).slice(0, 10), [summary]);
  const maxTopRevenue = useMemo(() => Math.max(1, ...top10.map((p) => p.revenue)), [top10]);

  const handleExport = () => {
    if (!summary || summary.trend.length === 0) {
      toast.warning('Nothing to export', 'There is no sales data for the selected period.');
      return;
    }
    downloadCSV(`sales-trend-${range.from}-to-${range.to}.csv`, [
      ['Date', 'Sales (INR)', 'Orders'],
      ...summary.trend.map((p) => [p.date, p.sales, p.orders]),
    ]);
    toast.success('CSV exported', 'Daily sales trend downloaded.');
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Analytics"
        description="Deep-dive into sales performance, margins and product trends."
        actions={
          <>
            <Button variant="outline" size="sm" className="h-9" onClick={handleExport}>
              <Download className="mr-1.5 h-4 w-4" />
              Export CSV
            </Button>
            <DateRangePicker
              preset={preset}
              from={range.from}
              to={range.to}
              onChange={(p, from, to) => {
                setPreset(p);
                setRange({ from, to });
              }}
            />
          </>
        }
      />

      {/* â”€â”€â”€ Metrics â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        <MoneyStat label="Total revenue" value={metrics?.totalRevenue ?? 0} icon={TrendingUp} />
        <StatCard
          label="Transactions"
          value={formatNumber(metrics?.transactions ?? 0)}
          icon={ShoppingCart}
        />
        <MoneyStat label="Avg. order value" value={metrics?.averageOrderValue ?? 0} icon={Wallet} />
        <MoneyStat
          label="Gross profit"
          value={profit?.grossProfit ?? metrics?.grossProfit ?? 0}
          icon={Banknote}
        />
        <StatCard
          label="Profit margin"
          value={profit ? `${profit.margin.toFixed(1)}%` : 'â€”'}
          icon={Percent}
          hint={`${formatDate(range.from)} â€“ ${formatDate(range.to)}`}
        />
        <MoneyStat label="Total expenses" value={metrics?.totalExpenses ?? 0} icon={Wallet} />
        <StatCard
          label="Total products"
          value={formatNumber(metrics?.totalProducts ?? 0)}
          icon={Package}
        />
        <StatCard
          label="Low stock items"
          value={formatNumber(metrics?.lowStockProducts ?? 0)}
          icon={AlertTriangle}
        />
      </div>

      {/* â”€â”€â”€ Sales trend + orders per day â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Sales trend</CardTitle>
            <CardDescription>Daily revenue with cumulative shape</CardDescription>
          </CardHeader>
          <CardContent>
            {loading || !summary ? (
              <Skeleton className="h-72 w-full" />
            ) : summary.trend.length === 0 ? (
              <div className="flex h-72 items-center justify-center text-sm text-muted-foreground">
                No sales in this period
              </div>
            ) : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={summary.trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="analyticsSalesFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#2F5D3A" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#2F5D3A" stopOpacity={0.02} />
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
                      stroke="#2F5D3A"
                      strokeWidth={2}
                      fill="url(#analyticsSalesFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Transactions per day</CardTitle>
            <CardDescription>Number of completed sales each day</CardDescription>
          </CardHeader>
          <CardContent>
            {loading || !summary ? (
              <Skeleton className="h-72 w-full" />
            ) : summary.trend.length === 0 ? (
              <div className="flex h-72 items-center justify-center text-sm text-muted-foreground">
                No transactions in this period
              </div>
            ) : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summary.trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="hsl(var(--border))"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="date"
                      tickFormatter={trendLabel}
                      tick={{ fontSize: 10 }}
                      stroke="hsl(var(--muted-foreground))"
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11 }}
                      stroke="hsl(var(--muted-foreground))"
                      width={28}
                    />
                    <Tooltip
                      formatter={(value) => [Number(value), 'Orders']}
                      labelFormatter={(label) => formatDate(String(label))}
                    />
                    <Bar dataKey="orders" fill="#3E6B4F" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* â”€â”€â”€ AOV trend + payment donut â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Average order value trend</CardTitle>
            <CardDescription>Revenue per transaction by day</CardDescription>
          </CardHeader>
          <CardContent>
            {loading || !summary ? (
              <Skeleton className="h-64 w-full" />
            ) : aovTrend.length === 0 ? (
              <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                No data for this period
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={aovTrend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="aovFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#B1997B" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#B1997B" stopOpacity={0.02} />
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
                      tickFormatter={(v: number) => compactCurrency(v)}
                      tick={{ fontSize: 11 }}
                      stroke="hsl(var(--muted-foreground))"
                      width={52}
                    />
                    <Tooltip
                      formatter={(value) => [formatCurrency(Number(value)), 'Avg. order value']}
                      labelFormatter={(label) => formatDate(String(label))}
                    />
                    <Area
                      type="monotone"
                      dataKey="aov"
                      stroke="#B1997B"
                      strokeWidth={2}
                      fill="url(#aovFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Payment mix</CardTitle>
            <CardDescription>Revenue share by payment method</CardDescription>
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
                      innerRadius={50}
                      outerRadius={80}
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
      </div>

      {/* â”€â”€â”€ Category sales + profit by category â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Sales by category</CardTitle>
            <CardDescription>Revenue per category, sorted descending</CardDescription>
          </CardHeader>
          <CardContent>
            {loading || !summary ? (
              <Skeleton className="h-72 w-full" />
            ) : summary.categorySales.length === 0 ? (
              <div className="flex h-72 items-center justify-center text-sm text-muted-foreground">
                No category sales in this period
              </div>
            ) : (
              <div className="h-72">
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

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Profit by category</CardTitle>
            <CardDescription>Gross profit contribution per category</CardDescription>
          </CardHeader>
          <CardContent>
            {loading || !profit ? (
              <Skeleton className="h-72 w-full" />
            ) : profit.byCategory.length === 0 ? (
              <div className="flex h-72 items-center justify-center text-sm text-muted-foreground">
                No profit data for this period
              </div>
            ) : (
              <div className="h-72 space-y-3 overflow-y-auto pr-1">
                {[...profit.byCategory]
                  .sort((a, b) => b.profit - a.profit)
                  .map((c) => (
                    <div key={c.name}>
                      <div className="mb-1 flex items-center justify-between text-sm">
                        <span className="font-medium">{c.name}</span>
                        <span className="tabular-nums text-muted-foreground">
                          {formatCurrency(c.profit)}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{
                            width: `${Math.max(2, Math.min(100, (Math.abs(c.profit) / Math.max(1, ...profit.byCategory.map((x) => Math.abs(x.profit)))) * 100))}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* â”€â”€â”€ Top 10 products â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <Card className="mt-4">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Top 10 products</CardTitle>
          <CardDescription>Best sellers by revenue in the selected period</CardDescription>
        </CardHeader>
        <CardContent>
          {loading || !summary ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-8 w-full" />
              ))}
            </div>
          ) : top10.length === 0 ? (
            <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
              No product sales in this period
            </div>
          ) : (
            <div className="space-y-3">
              {top10.map((p, i) => (
                <div key={p.productId} className="flex items-center gap-3">
                  <span className="w-6 shrink-0 text-right text-xs font-semibold tabular-nums text-muted-foreground">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                      <span className="truncate font-medium">{p.name}</span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {formatCurrency(p.revenue)} Â· {formatNumber(p.quantity)} sold
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${Math.max(2, (p.revenue / maxTopRevenue) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
