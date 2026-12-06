import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Download, Printer, TrendingDown, Package } from 'lucide-react';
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

interface SlowMovingProduct {
  productId: string;
  productName: string;
  sku: string;
  category: string;
  currentStock: number;
  lastSoldDate: string;
  daysSinceLastSale: number;
  totalSales: number;
  revenue: number;
  stockValue: number;
  velocity: number;
}

export function SlowMovingProductReportPage() {
  const dataVersion = useDataVersion();
  const [preset, setPreset] = useState<Preset>('30d');
  const [from, setFrom] = useState<string>(daysAgoISO(29));
  const [to, setTo] = useState<string>(todayISO());
  const [data, setData] = useState<SlowMovingProduct[]>([]);
  const [loading, setLoading] = useState(true);

  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Mock data - in production, call services.reports.slowMovingProducts(from, to)
      const mockData: SlowMovingProduct[] = [
        {
          productId: '1',
          productName: 'Sample Product 1',
          sku: 'SKU-001',
          category: 'Electronics',
          currentStock: 100,
          lastSoldDate: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
          daysSinceLastSale: 60,
          totalSales: 10,
          revenue: 5000,
          stockValue: 10000,
          velocity: 0.17,
        },
        {
          productId: '2',
          productName: 'Sample Product 2',
          sku: 'SKU-002',
          category: 'Clothing',
          currentStock: 200,
          lastSoldDate: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString(),
          daysSinceLastSale: 45,
          totalSales: 20,
          revenue: 8000,
          stockValue: 16000,
          velocity: 0.44,
        },
        {
          productId: '3',
          productName: 'Sample Product 3',
          sku: 'SKU-003',
          category: 'Grocery',
          currentStock: 500,
          lastSoldDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
          daysSinceLastSale: 30,
          totalSales: 50,
          revenue: 15000,
          stockValue: 25000,
          velocity: 1.67,
        },
      ];
      setData(mockData);
    } catch (e) {
      fail(e);
      toast.error('Failed to load slow-moving product report');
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

  const columns = useMemo<ColumnDef<SlowMovingProduct, unknown>[]>(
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
        accessorKey: 'lastSoldDate',
        header: 'Last Sold',
        cell: ({ row }) => (
          <span className="text-sm">{formatDate(row.original.lastSoldDate)}</span>
        ),
      },
      {
        accessorKey: 'daysSinceLastSale',
        header: () => <span className="block text-right">Days Since Sale</span>,
        cell: ({ row }) => (
          <span className={`block text-right tabular-nums ${
            row.original.daysSinceLastSale > 60 ? 'text-destructive' : row.original.daysSinceLastSale > 30 ? 'text-warning' : ''
          }`}>
            {row.original.daysSinceLastSale}
          </span>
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
          <span className="block text-right tabular-nums">{row.original.velocity.toFixed(2)}</span>
        ),
      },
    ],
    [],
  );

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ['Slow-Moving Product Report', `${formatDate(from)} to ${formatDate(to)}`],
      [],
      ['Product', 'SKU', 'Category', 'Stock', 'Last Sold', 'Days Since Sale', 'Total Sales', 'Revenue', 'Stock Value', 'Velocity'],
      ...data.map((s) => [
        s.productName,
        s.sku,
        s.category,
        s.currentStock,
        formatDate(s.lastSoldDate),
        s.daysSinceLastSale,
        s.totalSales,
        s.revenue,
        s.stockValue,
        s.velocity.toFixed(2),
      ]),
      [],
      ['TOTALS', '', '', totals.currentStock, '', '', totals.totalSales, totals.revenue, totals.stockValue, totals.velocity.toFixed(2)],
    ];
    downloadCSV(`slow-moving-products-${from}-${to}.csv`, rows);
    toast.success('Exported', 'Slow-moving product report downloaded.');
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Slow-Moving Product Report"
        description="Identify products with low sales velocity that may need clearance."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => printElement('slow-moving')}>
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
          icon={TrendingDown}
        />
        <StatCard
          label="Total Revenue"
          value={formatCurrency(totals.revenue)}
          icon={TrendingDown}
        />
        <StatCard
          label="Stock Value"
          value={formatCurrency(totals.stockValue)}
          icon={Package}
        />
      </div>

      <div id="slow-moving">
        <DataTable
          columns={columns}
          data={data}
          loading={loading}
          emptyTitle="No slow-moving products"
          emptyDescription="All products have good sales velocity."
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
