import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { Invoice, SalesPoint, TopProduct } from '@/shared';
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
import { Banknote, Download, Printer, Receipt, TrendingUp } from 'lucide-react';
import { services } from '@/services';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { StatCard } from '@/components/common/StatCard';
import { DateRangePicker, type Preset } from '@/components/common/DateRangePicker';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/stores/uiStore';
import { useDataVersion } from '@/stores/dataStore';
import {
  downloadCSV,
  formatCurrency,
  formatDate,
  printElement,
  todayISO,
  daysAgoISO,
} from '@/lib/utils';
import { CHART_COLORS_6 } from '@/lib/chartTheme';

const PIE_COLORS = CHART_COLORS_6;

interface SalesData {
  revenue: number;
  orders: number;
  aov: number;
  expenses: number;
  trend: SalesPoint[];
  paymentBreakdown: { method: string; amount: number; share: number }[];
  categorySales: { category: string; sales: number; share: number }[];
  topProducts: TopProduct[];
  recentTransactions: Invoice[];
}

export function SalesReportPage() {
  const dataVersion = useDataVersion();
  const [preset, setPreset] = useState<Preset>('30d');
  const [from, setFrom] = useState<string>(daysAgoISO(29));
  const [to, setTo] = useState<string>(todayISO());
  const [data, setData] = useState<SalesData | null>(null);
  const [loading, setLoading] = useState(true);

  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await services.reports.salesSummary(from, to);
      setData({
        revenue: res.metrics.totalRevenue,
        orders: res.metrics.transactions,
        aov: res.metrics.averageOrderValue,
        expenses: res.metrics.totalExpenses,
        trend: res.trend,
        paymentBreakdown: res.paymentBreakdown,
        categorySales: res.categorySales,
        topProducts: res.topProducts,
        recentTransactions: res.recentTransactions,
      });
    } catch (e) {
        fail(e);
      toast.error('Failed to load sales report');
    } finally {
      setLoading(false);
    }
  }, [from, to, reloadKey]);

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  const onRange = (p: Preset, f: string, t: string) => {
    setPreset(p);
    setFrom(f);
    setTo(t);
  };

  const topProductColumns = useMemo<ColumnDef<TopProduct, unknown>[]>(
    () => [
      { accessorKey: 'name', header: 'Product' },
      {
        accessorKey: 'quantity',
        header: () => <span className="block text-right">Qty</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{row.original.quantity}</span>
        ),
      },
      {
        accessorKey: 'revenue',
        header: () => <span className="block text-right">Revenue</span>,
        cell: ({ row }) => (
          <span className="block text-right font-medium tabular-nums">
            {formatCurrency(row.original.revenue)}
          </span>
        ),
      },
    ],
    [],
  );

  const dailyColumns = useMemo<ColumnDef<SalesPoint, unknown>[]>(
    () => [
      { accessorKey: 'date', header: 'Date', cell: ({ row }) => formatDate(row.original.date) },
      {
        accessorKey: 'sales',
        header: () => <span className="block text-right">Sales</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {formatCurrency(row.original.sales)}
          </span>
        ),
      },
      {
        accessorKey: 'orders',
        header: () => <span className="block text-right">Orders</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{row.original.orders}</span>
        ),
      },
    ],
    [],
  );

  const exportCsv = () => {
    if (!data) return;
    const rows: (string | number)[][] = [
      ['Sales Report', `${formatDate(from)} to ${formatDate(to)}`],
      [],
      ['Date', 'Sales', 'Orders'],
      ...data.trend.map((t) => [formatDate(t.date), t.sales, t.orders]),
      [],
      ['Top Products'],
      ['Product', 'Qty', 'Revenue'],
      ...data.topProducts.map((p) => [p.name, p.quantity, p.revenue]),
    ];
    downloadCSV(`sales-report-${from}-to-${to}.csv`, rows);
    toast.success('CSV exported');
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Sales Report"
        description={`Sales performance for ${formatDate(from)} → ${formatDate(to)}.`}
        actions={
          <>
            <DateRangePicker preset={preset} from={from} to={to} onChange={onRange} />
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={!data}>
              <Download className="mr-1.5 h-4 w-4" />
              Export CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => printElement('sales-report-print')}>
              <Printer className="mr-1.5 h-4 w-4" />
              Print
            </Button>
          </>
        }
      />

      <div id="sales-report-print">
        {loading || !data ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : (
          <>
            <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Total revenue"
                value={formatCurrency(data.revenue)}
                icon={Banknote}
              />
              <StatCard label="Orders" value={data.orders} icon={Receipt} />
              <StatCard
                label="Avg order value"
                value={formatCurrency(data.aov)}
                icon={TrendingUp}
              />
              <StatCard
                label="Expenses"
                value={formatCurrency(data.expenses)}
                hint="Recorded in period"
              />
            </div>

            <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Sales trend</CardTitle>
                </CardHeader>
                <CardContent className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.trend} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="hsl(var(--border))"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 11 }}
                        tickFormatter={(d: string) => formatDate(d)}
                      />
                      <YAxis
                        tick={{ fontSize: 11 }}
                        tickFormatter={(v: number) => `₹${(v / 1000).toFixed(0)}k`}
                        width={48}
                      />
                      <Tooltip
                        formatter={(v) => formatCurrency(Number(v))}
                        labelFormatter={(l) => formatDate(String(l))}
                      />
                      <Area
                        type="monotone"
                        dataKey="sales"
                        stroke="#2F5D3A"
                        fill="#2F5D3A"
                        fillOpacity={0.15}
                        strokeWidth={2}
                        name="Sales"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Payment method breakdown</CardTitle>
                </CardHeader>
                <CardContent className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.paymentBreakdown}
                        dataKey="amount"
                        nameKey="method"
                        innerRadius={50}
                        outerRadius={80}
                        paddingAngle={2}
                      >
                        {data.paymentBreakdown.map((_, i) => (
                          <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => formatCurrency(Number(v))} />
                      <Legend formatter={(v: string) => v.charAt(0).toUpperCase() + v.slice(1)} />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>

            <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Sales by category</CardTitle>
                </CardHeader>
                <CardContent className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.categorySales}
                      margin={{ top: 4, right: 8, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="hsl(var(--border))"
                        vertical={false}
                      />
                      <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                      <YAxis
                        tick={{ fontSize: 11 }}
                        tickFormatter={(v: number) => `₹${(v / 1000).toFixed(0)}k`}
                        width={48}
                      />
                      <Tooltip formatter={(v) => formatCurrency(Number(v))} />
                      <Bar dataKey="sales" fill="#2F5D3A" radius={[4, 4, 0, 0]} name="Sales" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Top products</CardTitle>
                </CardHeader>
                <CardContent>
                  <DataTable
                    columns={topProductColumns}
                    data={data.topProducts}
                    dense
                    emptyTitle="No sales in period"
                  
        error={error}
        onRetry={retry}/>
                </CardContent>
              </Card>
            </div>

            <h2 className="mb-2 text-sm font-semibold">Daily breakdown</h2>
            <DataTable
              columns={dailyColumns}
              data={data.trend}
              dense
              emptyTitle="No sales in period"
            
        error={error}
        onRetry={retry}/>
          </>
        )}
      </div>
    </div>
  );
}
