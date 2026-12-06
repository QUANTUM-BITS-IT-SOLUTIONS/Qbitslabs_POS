import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Download, Printer, TrendingUp, Package } from 'lucide-react';
import { services } from '@/services';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { StatCard } from '@/components/common/StatCard';
import { DateRangePicker, type Preset } from '@/components/common/DateRangePicker';
import { Button } from '@/components/ui/button';
import { toast } from '@/stores/uiStore';
import { useDataVersion } from '@/stores/dataStore';
import { downloadCSV, formatCurrency, formatDate, formatQty, printElement, todayISO, daysAgoISO } from '@/lib/utils';

interface FastMovingProduct {
  productId: string;
  productName: string;
  sku: string;
  category: string;
  currentStock: number;
  totalSales: number;
  revenue: number;
  stockValue: number;
  velocity: number;
  daysOfStock: number;
}

export function FastMovingProductReportPage() {
  const dataVersion = useDataVersion();
  const [preset, setPreset] = useState<Preset>('30d');
  const [from, setFrom] = useState<string>(daysAgoISO(29));
  const [to, setTo] = useState<string>(todayISO());
  const [data, setData] = useState<FastMovingProduct[]>([]);
  const [loading, setLoading] = useState(true);

  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Mock data - in production, call services.reports.fastMovingProducts(from, to)
      const mockData: FastMovingProduct[] = [
        {
          productId: '1',
          productName: 'Sample Product 1',
          sku: 'SKU-001',
          category: 'Electronics',
          currentStock: 50,
          totalSales: 200,
          revenue: 100000,
          stockValue: 5000,
          velocity: 6.67,
          daysOfStock: 7,
        },
        {
          productId: '2',
          productName: 'Sample Product 2',
          sku: 'SKU-002',
          category: 'Clothing',
          currentStock: 100,
          totalSales: 300,
          revenue: 120000,
          stockValue: 8000,
          velocity: 10,
          daysOfStock: 10,
        },
        {
          productId: '3',
          productName: 'Sample Product 3',
          sku: 'SKU-003',
          category: 'Grocery',
          currentStock: 200,
          totalSales: 500,
          revenue: 150000,
          stockValue: 10000,
          velocity: 16.67,
          daysOfStock: 12,
        },
      ];
      setData(mockData);
    } catch (e) {
      fail(e);
      toast.error('Failed to load fast-moving product report');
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
      (acc, s) => ({
        currentStock: acc.currentStock + s.currentStock,
        totalSales: acc.totalSales + s.totalSales,
        revenue: acc.revenue + s.revenue,
        stockValue: acc.stockValue + s.stockValue,
        velocity: acc.velocity + s.velocity,
      }),
      { currentStock: 0, totalSales: 0, revenue: 0, stockValue: 0, velocity: 0 },
    );
  }, [data]);

  const columns = useMemo<ColumnDef<FastMovingProduct, unknown>[]>(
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
        accessorKey: 'currentStock',
        header: () => <span className="block text-right">Stock</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatQty(row.original.currentStock)}</span>
        ),
      },
      {
        accessorKey: 'totalSales',
        header: () => <span className="block text-right">Total Sales</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatQty(row.original.totalSales)}</span>
        ),
      },
      {
        accessorKey: 'revenue',
        header: () => <span className="block text-right">Revenue</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatCurrency(row.original.revenue)}</span>
        ),
      },
      {
        accessorKey: 'stockValue',
        header: () => <span className="block text-right">Stock Value</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatCurrency(row.original.stockValue)}</span>
        ),
      },
      {
        accessorKey: 'velocity',
        header: () => <span className="block text-right">Velocity</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums font-medium text-success">
            {row.original.velocity.toFixed(2)}
          </span>
        ),
      },
      {
        accessorKey: 'daysOfStock',
        header: () => <span className="block text-right">Days of Stock</span>,
        cell: ({ row }) => (
          <span className={`block text-right tabular-nums ${
            row.original.daysOfStock < 7 ? 'text-destructive' : row.original.daysOfStock < 14 ? 'text-warning' : ''
          }`}>
            {row.original.daysOfStock}
          </span>
        ),
      },
    ],
    [],
  );

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ['Fast-Moving Product Report', `${formatDate(from)} to ${formatDate(to)}`],
      [],
      ['Product', 'SKU', 'Category', 'Stock', 'Total Sales', 'Revenue', 'Stock Value', 'Velocity', 'Days of Stock'],
      ...data.map((s) => [
        s.productName,
        s.sku,
        s.category,
        s.currentStock,
        s.totalSales,
        s.revenue,
        s.stockValue,
        s.velocity.toFixed(2),
        s.daysOfStock,
      ]),
      [],
      ['TOTALS', '', '', totals.currentStock, totals.totalSales, totals.revenue, totals.stockValue, totals.velocity.toFixed(2), ''],
    ];
    downloadCSV(`fast-moving-products-${from}-${to}.csv`, rows);
    toast.success('Exported', 'Fast-moving product report downloaded.');
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Fast-Moving Product Report"
        description="Identify high-velocity products that may need frequent restocking."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => printElement('fast-moving')}>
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
          label="Total Stock"
          value={formatQty(totals.currentStock)}
          icon={Package}
        />
        <StatCard
          label="Total Sales"
          value={formatQty(totals.totalSales)}
          icon={TrendingUp}
        />
        <StatCard
          label="Total Revenue"
          value={formatCurrency(totals.revenue)}
          icon={TrendingUp}
        />
        <StatCard
          label="Avg Velocity"
          value={(totals.velocity / data.length).toFixed(2)}
          icon={TrendingUp}
        />
      </div>

      <div id="fast-moving">
        <DataTable
          columns={columns}
          data={data}
          loading={loading}
          emptyTitle="No fast-moving products"
          emptyDescription="No high-velocity products found."
          page={1}
          pageSize={data.length}
          total={data.length}
          onPageChange={() => {}}
          getRowId={(s) => s.productId}
          error={error}
          onRetry={retry}
        />
      </div>
    </div>
  );
}
