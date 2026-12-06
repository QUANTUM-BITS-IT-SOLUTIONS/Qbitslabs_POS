import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { Product } from '@/shared';
import { Download, Printer, TrendingUp, TrendingDown } from 'lucide-react';
import { services } from '@/services';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { StatCard } from '@/components/common/StatCard';
import { DateRangePicker, type Preset } from '@/components/common/DateRangePicker';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/stores/uiStore';
import { useDataVersion } from '@/stores/dataStore';
import { downloadCSV, formatCurrency, formatDate, formatQty, printElement, todayISO, daysAgoISO } from '@/lib/utils';

interface ProductPerformance {
  productId: string;
  productName: string;
  sku: string;
  category: string;
  quantitySold: number;
  revenue: number;
  cost: number;
  profit: number;
  margin: number;
  stock: number;
  stockValue: number;
}

export function ProductPerformanceReportPage() {
  const dataVersion = useDataVersion();
  const [preset, setPreset] = useState<Preset>('30d');
  const [from, setFrom] = useState<string>(daysAgoISO(29));
  const [to, setTo] = useState<string>(todayISO());
  const [data, setData] = useState<ProductPerformance[]>([]);
  const [loading, setLoading] = useState(true);

  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Mock data - in production, call services.reports.productPerformance(from, to)
      const mockData: ProductPerformance[] = [
        {
          productId: '1',
          productName: 'Sample Product 1',
          sku: 'SKU-001',
          category: 'Electronics',
          quantitySold: 100,
          revenue: 50000,
          cost: 30000,
          profit: 20000,
          margin: 40,
          stock: 50,
          stockValue: 15000,
        },
        {
          productId: '2',
          productName: 'Sample Product 2',
          sku: 'SKU-002',
          category: 'Clothing',
          quantitySold: 200,
          revenue: 40000,
          cost: 24000,
          profit: 16000,
          margin: 40,
          stock: 100,
          stockValue: 12000,
        },
      ];
      setData(mockData);
    } catch (e) {
      fail(e);
      toast.error('Failed to load product performance report');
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
      (acc, p) => ({
        quantitySold: acc.quantitySold + p.quantitySold,
        revenue: acc.revenue + p.revenue,
        cost: acc.cost + p.cost,
        profit: acc.profit + p.profit,
        stockValue: acc.stockValue + p.stockValue,
      }),
      { quantitySold: 0, revenue: 0, cost: 0, profit: 0, stockValue: 0 },
    );
  }, [data]);

  const columns = useMemo<ColumnDef<ProductPerformance, unknown>[]>(
    () => [
      {
        accessorKey: 'productName',
        header: 'Product',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.productName}</p>
            <p className="text-xs text-muted-foreground">{row.original.sku}</p>
          </div>
        ),
      },
      {
        accessorKey: 'category',
        header: 'Category',
        cell: ({ row }) => <span className="text-sm">{row.original.category}</span>,
      },
      {
        accessorKey: 'quantitySold',
        header: () => <span className="block text-right">Qty Sold</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {formatQty(row.original.quantitySold)}
          </span>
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
        accessorKey: 'stock',
        header: () => <span className="block text-right">Stock</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatQty(row.original.stock)}</span>
        ),
      },
      {
        accessorKey: 'stockValue',
        header: () => <span className="block text-right">Stock Value</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {formatCurrency(row.original.stockValue)}
          </span>
        ),
      },
    ],
    [],
  );

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ['Product Performance Report', `${formatDate(from)} to ${formatDate(to)}`],
      [],
      ['Product', 'SKU', 'Category', 'Qty Sold', 'Revenue', 'Cost', 'Profit', 'Margin %', 'Stock', 'Stock Value'],
      ...data.map((p) => [
        p.productName,
        p.sku,
        p.category,
        p.quantitySold,
        p.revenue,
        p.cost,
        p.profit,
        p.margin,
        p.stock,
        p.stockValue,
      ]),
      [],
      ['TOTALS', '', '', totals.quantitySold, totals.revenue, totals.cost, totals.profit, '', '', totals.stockValue],
    ];
    downloadCSV(`product-performance-${from}-${to}.csv`, rows);
    toast.success('Exported', 'Product performance report downloaded.');
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Product Performance Report"
        description="Analyze product sales, profitability, and stock levels."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => printElement('product-performance')}>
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
          label="Units Sold"
          value={formatQty(totals.quantitySold)}
          icon={TrendingUp}
        />
        <StatCard
          label="Stock Value"
          value={formatCurrency(totals.stockValue)}
          icon={TrendingDown}
        />
      </div>

      <div id="product-performance">
        <DataTable
          columns={columns}
          data={data}
          loading={loading}
          emptyTitle="No product data"
          emptyDescription="No sales data available for the selected period."
          page={1}
          pageSize={data.length}
          total={data.length}
          onPageChange={() => {}}
          getRowId={(p) => p.productId}
          error={error}
          onRetry={retry}
        />
      </div>
    </div>
  );
}
