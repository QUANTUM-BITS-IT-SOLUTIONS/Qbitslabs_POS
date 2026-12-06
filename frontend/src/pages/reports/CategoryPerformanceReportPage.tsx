import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Download, Printer, TrendingUp } from 'lucide-react';
import { services } from '@/services';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { StatCard } from '@/components/common/StatCard';
import { DateRangePicker, type Preset } from '@/components/common/DateRangePicker';
import { Button } from '@/components/ui/button';
import { toast } from '@/stores/uiStore';
import { useDataVersion } from '@/stores/dataStore';
import { downloadCSV, formatCurrency, formatDate, printElement, todayISO, daysAgoISO } from '@/lib/utils';

interface CategoryPerformance {
  category: string;
  productCount: number;
  quantitySold: number;
  revenue: number;
  cost: number;
  profit: number;
  margin: number;
  share: number;
}

export function CategoryPerformanceReportPage() {
  const dataVersion = useDataVersion();
  const [preset, setPreset] = useState<Preset>('30d');
  const [from, setFrom] = useState<string>(daysAgoISO(29));
  const [to, setTo] = useState<string>(todayISO());
  const [data, setData] = useState<CategoryPerformance[]>([]);
  const [loading, setLoading] = useState(true);

  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Mock data - in production, call services.reports.categoryPerformance(from, to)
      const mockData: CategoryPerformance[] = [
        {
          category: 'Electronics',
          productCount: 50,
          quantitySold: 500,
          revenue: 250000,
          cost: 150000,
          profit: 100000,
          margin: 40,
          share: 50,
        },
        {
          category: 'Clothing',
          productCount: 100,
          quantitySold: 1000,
          revenue: 200000,
          cost: 120000,
          profit: 80000,
          margin: 40,
          share: 40,
        },
        {
          category: 'Grocery',
          productCount: 200,
          quantitySold: 2000,
          revenue: 100000,
          cost: 70000,
          profit: 30000,
          margin: 30,
          share: 20,
        },
      ];
      setData(mockData);
    } catch (e) {
      fail(e);
      toast.error('Failed to load category performance report');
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

  const totals = useMemo(() => {
    return data.reduce(
      (acc, c) => ({
        productCount: acc.productCount + c.productCount,
        quantitySold: acc.quantitySold + c.quantitySold,
        revenue: acc.revenue + c.revenue,
        cost: acc.cost + c.cost,
        profit: acc.profit + c.profit,
      }),
      { productCount: 0, quantitySold: 0, revenue: 0, cost: 0, profit: 0 },
    );
  }, [data]);

  const columns = useMemo<ColumnDef<CategoryPerformance, unknown>[]>(
    () => [
      {
        accessorKey: 'category',
        header: 'Category',
        cell: ({ row }) => <span className="font-medium">{row.original.category}</span>,
      },
      {
        accessorKey: 'productCount',
        header: () => <span className="block text-right">Products</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{row.original.productCount}</span>
        ),
      },
      {
        accessorKey: 'quantitySold',
        header: () => <span className="block text-right">Qty Sold</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{row.original.quantitySold}</span>
        ),
      },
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
        header: () => <span className="block text-right">Cost</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {formatCurrency(row.original.cost)}
          </span>
        ),
      },
      {
        accessorKey: 'profit',
        header: () => <span className="block text-right">Profit</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums font-medium text-success">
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
      {
        accessorKey: 'share',
        header: () => <span className="block text-right">Share</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{row.original.share}%</span>
        ),
      },
    ],
    [],
  );

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ['Category Performance Report', `${formatDate(from)} to ${formatDate(to)}`],
      [],
      ['Category', 'Products', 'Qty Sold', 'Revenue', 'Cost', 'Profit', 'Margin %', 'Share %'],
      ...data.map((c) => [
        c.category,
        c.productCount,
        c.quantitySold,
        c.revenue,
        c.cost,
        c.profit,
        c.margin,
        c.share,
      ]),
      [],
      ['TOTALS', totals.productCount, totals.quantitySold, totals.revenue, totals.cost, totals.profit, '', ''],
    ];
    downloadCSV(`category-performance-${from}-${to}.csv`, rows);
    toast.success('Exported', 'Category performance report downloaded.');
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Category Performance Report"
        description="Analyze sales and profitability by product category."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => printElement('category-performance')}>
              <Printer className="h-4 w-4" /> Print
            </Button>
            <Button variant="outline" onClick={exportCsv}>
              <Download className="h-4 w-4" /> Export CSV
            </Button>
          </div>
        }
      />

      <div className="mb-4">
        <DateRangePicker preset={preset} from={from} to={to} onChange={onRange} />
      </div>

      {/* Summary cards */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Revenue"
          value={formatCurrency(totals.revenue)}
          icon={TrendingUp}
        />
        <StatCard
          label="Total Profit"
          value={formatCurrency(totals.profit)}
          icon={TrendingUp}
        />
        <StatCard
          label="Categories"
          value={data.length}
          icon={TrendingUp}
        />
        <StatCard
          label="Products"
          value={totals.productCount}
          icon={TrendingUp}
        />
      </div>

      <div id="category-performance">
        <DataTable
          columns={columns}
          data={data}
          loading={loading}
          emptyTitle="No category data"
          emptyDescription="No sales data available for the selected period."
          page={1}
          pageSize={data.length}
          total={data.length}
          onPageChange={() => {}}
          getRowId={(c) => c.category}
          error={error}
          onRetry={retry}
        />
      </div>
    </div>
  );
}
