import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { CategorySales } from '@/shared';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Percent, Printer, TrendingUp } from 'lucide-react';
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

interface CategoryRow {
  category: string;
  revenue: number;
  cost: number;
  profit: number;
  margin: number;
}

export function ProfitReportPage() {
  const dataVersion = useDataVersion();
  const [preset, setPreset] = useState<Preset>('30d');
  const [from, setFrom] = useState<string>(daysAgoISO(29));
  const [to, setTo] = useState<string>(todayISO());
  const [grossProfit, setGrossProfit] = useState(0);
  const [margin, setMargin] = useState(0);
  const [revenue, setRevenue] = useState(0);
  const [rows, setRows] = useState<CategoryRow[]>([]);
  const [chartData, setChartData] = useState<{ name: string; profit: number }[]>([]);
  const [loading, setLoading] = useState(true);

  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [profit, sales] = await Promise.all([
        services.reports.profitSummary(from, to),
        services.reports.salesSummary(from, to),
      ]);
      setGrossProfit(profit.grossProfit);
      setMargin(profit.margin);
      setRevenue(sales.metrics.totalRevenue);

      const salesByCat = new Map<string, number>();
      for (const c of sales.categorySales as CategorySales[]) salesByCat.set(c.category, c.sales);
      const profitByCat = new Map(profit.byCategory.map((b) => [b.name, b.profit]));
      const names = new Set([...salesByCat.keys(), ...profitByCat.keys()]);
      const merged: CategoryRow[] = [...names].map((name) => {
        const rev = salesByCat.get(name) ?? 0;
        const prof = profitByCat.get(name) ?? 0;
        const cost = Math.max(0, rev - prof);
        return {
          category: name,
          revenue: Math.round(rev * 100) / 100,
          cost: Math.round(cost * 100) / 100,
          profit: Math.round(prof * 100) / 100,
          margin: rev ? Math.round((prof / rev) * 1000) / 10 : 0,
        };
      });
      merged.sort((a, b) => b.profit - a.profit);
      setRows(merged);
      setChartData(profit.byCategory.map((b) => ({ name: b.name, profit: b.profit })));
    } catch (e) {
        fail(e);
      toast.error('Failed to load profit report');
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

  const columns = useMemo<ColumnDef<CategoryRow, unknown>[]>(
    () => [
      { accessorKey: 'category', header: 'Category' },
      {
        accessorKey: 'revenue',
        header: () => <span className="block text-right">Revenue</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {formatCurrency(row.original.revenue)}
          </span>
        ),
      },
      {
        accessorKey: 'cost',
        header: () => <span className="block text-right">Cost (est.)</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatCurrency(row.original.cost)}</span>
        ),
      },
      {
        accessorKey: 'profit',
        header: () => <span className="block text-right">Profit</span>,
        cell: ({ row }) => (
          <span className="block text-right font-medium tabular-nums text-success">
            {formatCurrency(row.original.profit)}
          </span>
        ),
      },
      {
        accessorKey: 'margin',
        header: () => <span className="block text-right">Margin</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{row.original.margin}%</span>
        ),
      },
    ],
    [],
  );

  const exportCsv = () => {
    const csvRows: (string | number)[][] = [
      ['Profit Report', `${formatDate(from)} to ${formatDate(to)}`],
      [],
      ['Category', 'Revenue', 'Cost (est.)', 'Profit', 'Margin %'],
      ...rows.map((r) => [r.category, r.revenue, r.cost, r.profit, r.margin]),
    ];
    downloadCSV(`profit-report-${from}-to-${to}.csv`, csvRows);
    toast.success('CSV exported');
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Profit Report"
        description={`Profitability for ${formatDate(from)} → ${formatDate(to)}.`}
        actions={
          <>
            <DateRangePicker preset={preset} from={from} to={to} onChange={onRange} />
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={loading}>
              <Download className="mr-1.5 h-4 w-4" />
              Export CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => printElement('profit-report-print')}>
              <Printer className="mr-1.5 h-4 w-4" />
              Print
            </Button>
          </>
        }
      />

      <div id="profit-report-print">
        {loading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : (
          <>
            <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <StatCard
                label="Gross profit"
                value={formatCurrency(grossProfit)}
                icon={TrendingUp}
                hint="Revenue − tax − cost"
              />
              <StatCard
                label="Profit margin"
                value={`${margin}%`}
                icon={Percent}
                hint="Gross profit / revenue"
              />
              <StatCard
                label="Total revenue"
                value={formatCurrency(revenue)}
                hint="Completed sales in period"
              />
            </div>

            <Card className="mb-4">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Profit by category</CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="hsl(var(--border))"
                      vertical={false}
                    />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis
                      tick={{ fontSize: 11 }}
                      tickFormatter={(v: number) => `₹${(v / 1000).toFixed(0)}k`}
                      width={48}
                    />
                    <Tooltip formatter={(v) => formatCurrency(Number(v))} />
                    <Legend />
                    <Bar dataKey="profit" fill="#3E6B4F" radius={[4, 4, 0, 0]} name="Profit" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <h2 className="mb-2 text-sm font-semibold">Revenue vs cost vs profit by category</h2>
            <DataTable columns={columns} data={rows} dense emptyTitle="No data in period" 
        error={error}
        onRetry={retry}/>
            <p className="mt-2 text-xs text-muted-foreground">
              Cost is estimated as revenue minus reported profit per category.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
