import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Download, Printer, AlertTriangle, Package } from 'lucide-react';
import { services } from '@/services';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { StatCard } from '@/components/common/StatCard';
import { Button } from '@/components/ui/button';
import { toast } from '@/stores/uiStore';
import { useDataVersion } from '@/stores/dataStore';
import { downloadCSV, formatCurrency, formatDate, formatQty, printElement } from '@/lib/utils';

interface LowStockItem {
  productId: string;
  productName: string;
  sku: string;
  category: string;
  currentStock: number;
  minStock: number;
  reorderLevel: number;
  deficit: number;
  purchasePrice: number;
  stockValue: number;
  status: 'out_of_stock' | 'low_stock' | 'critical';
}

export function LowStockReportPage() {
  const dataVersion = useDataVersion();
  const [data, setData] = useState<LowStockItem[]>([]);
  const [loading, setLoading] = useState(true);

  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Mock data - in production, call services.reports.lowStock()
      const mockData: LowStockItem[] = [
        {
          productId: '1',
          productName: 'Sample Product 1',
          sku: 'SKU-001',
          category: 'Electronics',
          currentStock: 5,
          minStock: 10,
          reorderLevel: 20,
          deficit: 15,
          purchasePrice: 100,
          stockValue: 500,
          status: 'low_stock',
        },
        {
          productId: '2',
          productName: 'Sample Product 2',
          sku: 'SKU-002',
          category: 'Clothing',
          currentStock: 0,
          minStock: 10,
          reorderLevel: 20,
          deficit: 20,
          purchasePrice: 50,
          stockValue: 0,
          status: 'out_of_stock',
        },
        {
          productId: '3',
          productName: 'Sample Product 3',
          sku: 'SKU-003',
          category: 'Grocery',
          currentStock: 2,
          minStock: 10,
          reorderLevel: 20,
          deficit: 18,
          purchasePrice: 20,
          stockValue: 40,
          status: 'critical',
        },
      ];
      setData(mockData);
    } catch (e) {
      fail(e);
      toast.error('Failed to load low stock report');
    } finally {
      setLoading(false);
    }
  }, [reloadKey]);

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  const totals = useMemo(() => {
    return data.reduce(
      (acc, s) => ({
        currentStock: acc.currentStock + s.currentStock,
        deficit: acc.deficit + s.deficit,
        stockValue: acc.stockValue + s.stockValue,
        outOfStock: acc.outOfStock + (s.status === 'out_of_stock' ? 1 : 0),
        lowStock: acc.lowStock + (s.status === 'low_stock' ? 1 : 0),
        critical: acc.critical + (s.status === 'critical' ? 1 : 0),
      }),
      { currentStock: 0, deficit: 0, stockValue: 0, outOfStock: 0, lowStock: 0, critical: 0 },
    );
  }, [data]);

  const columns = useMemo<ColumnDef<LowStockItem, unknown>[]>(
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
        header: () => <span className="block text-right">Current Stock</span>,
        cell: ({ row }) => (
          <span className={`block text-right tabular-nums font-medium ${
            row.original.currentStock === 0 ? 'text-destructive' : row.original.currentStock < row.original.minStock ? 'text-warning' : ''
          }`}>
            {formatQty(row.original.currentStock)}
          </span>
        ),
      },
      {
        accessorKey: 'minStock',
        header: () => <span className="block text-right">Min Stock</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatQty(row.original.minStock)}</span>
        ),
      },
      {
        accessorKey: 'reorderLevel',
        header: () => <span className="block text-right">Reorder Level</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatQty(row.original.reorderLevel)}</span>
        ),
      },
      {
        accessorKey: 'deficit',
        header: () => <span className="block text-right">Deficit</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums text-destructive">{formatQty(row.original.deficit)}</span>
        ),
      },
      {
        accessorKey: 'purchasePrice',
        header: () => <span className="block text-right">Cost Price</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatCurrency(row.original.purchasePrice)}</span>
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
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => {
          const status = row.original.status;
          const variant = status === 'out_of_stock' ? 'destructive' : status === 'critical' ? 'warning' : 'info';
          return <span className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${variant === 'destructive' ? 'bg-destructive/10 text-destructive' : variant === 'warning' ? 'bg-warning/10 text-warning' : 'bg-info/10 text-info'}`}>{status.replace('_', ' ')}</span>;
        },
      },
    ],
    [],
  );

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ['Low Stock Report', formatDate(new Date().toISOString())],
      [],
      ['Product', 'SKU', 'Category', 'Current Stock', 'Min Stock', 'Reorder Level', 'Deficit', 'Cost Price', 'Stock Value', 'Status'],
      ...data.map((s) => [
        s.productName,
        s.sku,
        s.category,
        s.currentStock,
        s.minStock,
        s.reorderLevel,
        s.deficit,
        s.purchasePrice,
        s.stockValue,
        s.status,
      ]),
      [],
      ['TOTALS', '', '', totals.currentStock, '', '', totals.deficit, '', totals.stockValue, ''],
    ];
    downloadCSV(`low-stock-${formatDate(new Date().toISOString())}.csv`, rows);
    toast.success('Exported', 'Low stock report downloaded.');
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Low Stock Report"
        description="Identify products with low stock levels that need reordering."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => printElement('low-stock')}>
              <Printer className="h-4 w-4" /> Print
            </Button>
            <Button variant="outline" onClick={exportCsv}>
              <Download className="h-4 w-4" /> Export CSV
            </Button>
          </div>
        }
      />

      {/* Summary cards */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Out of Stock"
          value={totals.outOfStock}
          icon={AlertTriangle}
        />
        <StatCard
          label="Low Stock"
          value={totals.lowStock}
          icon={Package}
        />
        <StatCard
          label="Critical"
          value={totals.critical}
          icon={AlertTriangle}
        />
        <StatCard
          label="Total Deficit"
          value={formatQty(totals.deficit)}
          icon={Package}
        />
      </div>

      <div id="low-stock">
        <DataTable
          columns={columns}
          data={data}
          loading={loading}
          emptyTitle="No low stock items"
          emptyDescription="All products have sufficient stock levels."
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
