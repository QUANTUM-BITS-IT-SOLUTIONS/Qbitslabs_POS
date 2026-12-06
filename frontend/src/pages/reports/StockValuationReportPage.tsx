import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Download, Printer, Package, TrendingUp } from 'lucide-react';
import { services } from '@/services';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { StatCard } from '@/components/common/StatCard';
import { Button } from '@/components/ui/button';
import { toast } from '@/stores/uiStore';
import { useDataVersion } from '@/stores/dataStore';
import { downloadCSV, formatCurrency, formatDate, formatQty, printElement } from '@/lib/utils';

interface StockValuation {
  productId: string;
  productName: string;
  sku: string;
  category: string;
  currentStock: number;
  purchasePrice: number;
  sellingPrice: number;
  costValue: number;
  sellingValue: number;
  potentialProfit: number;
  margin: number;
}

export function StockValuationReportPage() {
  const dataVersion = useDataVersion();
  const [data, setData] = useState<StockValuation[]>([]);
  const [loading, setLoading] = useState(true);

  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Mock data - in production, call services.reports.stockValuation()
      const mockData: StockValuation[] = [
        {
          productId: '1',
          productName: 'Sample Product 1',
          sku: 'SKU-001',
          category: 'Electronics',
          currentStock: 100,
          purchasePrice: 100,
          sellingPrice: 150,
          costValue: 10000,
          sellingValue: 15000,
          potentialProfit: 5000,
          margin: 33.33,
        },
        {
          productId: '2',
          productName: 'Sample Product 2',
          sku: 'SKU-002',
          category: 'Clothing',
          currentStock: 200,
          purchasePrice: 50,
          sellingPrice: 80,
          costValue: 10000,
          sellingValue: 16000,
          potentialProfit: 6000,
          margin: 37.5,
        },
        {
          productId: '3',
          productName: 'Sample Product 3',
          sku: 'SKU-003',
          category: 'Grocery',
          currentStock: 500,
          purchasePrice: 20,
          sellingPrice: 30,
          costValue: 10000,
          sellingValue: 15000,
          potentialProfit: 5000,
          margin: 33.33,
        },
      ];
      setData(mockData);
    } catch (e) {
      fail(e);
      toast.error('Failed to load stock valuation report');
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
        costValue: acc.costValue + s.costValue,
        sellingValue: acc.sellingValue + s.sellingValue,
        potentialProfit: acc.potentialProfit + s.potentialProfit,
      }),
      { currentStock: 0, costValue: 0, sellingValue: 0, potentialProfit: 0 },
    );
  }, [data]);

  const columns = useMemo<ColumnDef<StockValuation, unknown>[]>(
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
        accessorKey: 'purchasePrice',
        header: () => <span className="block text-right">Cost Price</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatCurrency(row.original.purchasePrice)}</span>
        ),
      },
      {
        accessorKey: 'sellingPrice',
        header: () => <span className="block text-right">Selling Price</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatCurrency(row.original.sellingPrice)}</span>
        ),
      },
      {
        accessorKey: 'costValue',
        header: () => <span className="block text-right">Cost Value</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatCurrency(row.original.costValue)}</span>
        ),
      },
      {
        accessorKey: 'sellingValue',
        header: () => <span className="block text-right">Selling Value</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatCurrency(row.original.sellingValue)}</span>
        ),
      },
      {
        accessorKey: 'potentialProfit',
        header: () => <span className="block text-right">Potential Profit</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums font-medium text-success">
            {formatCurrency(row.original.potentialProfit)}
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
    const rows: (string | number)[][] = [
      ['Stock Valuation Report', formatDate(new Date().toISOString())],
      [],
      ['Product', 'SKU', 'Category', 'Stock', 'Cost Price', 'Selling Price', 'Cost Value', 'Selling Value', 'Potential Profit', 'Margin %'],
      ...data.map((s) => [
        s.productName,
        s.sku,
        s.category,
        s.currentStock,
        s.purchasePrice,
        s.sellingPrice,
        s.costValue,
        s.sellingValue,
        s.potentialProfit,
        s.margin,
      ]),
      [],
      ['TOTALS', '', '', totals.currentStock, '', '', totals.costValue, totals.sellingValue, totals.potentialProfit, ''],
    ];
    downloadCSV(`stock-valuation-${formatDate(new Date().toISOString())}.csv`, rows);
    toast.success('Exported', 'Stock valuation report downloaded.');
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Stock Valuation Report"
        description="Analyze inventory value, cost, and potential profit."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => printElement('stock-valuation')}>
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
          label="Total Stock"
          value={formatQty(totals.currentStock)}
          icon={Package}
        />
        <StatCard
          label="Cost Value"
          value={formatCurrency(totals.costValue)}
          icon={Package}
        />
        <StatCard
          label="Selling Value"
          value={formatCurrency(totals.sellingValue)}
          icon={TrendingUp}
        />
        <StatCard
          label="Potential Profit"
          value={formatCurrency(totals.potentialProfit)}
          icon={TrendingUp}
        />
      </div>

      <div id="stock-valuation">
        <DataTable
          columns={columns}
          data={data}
          loading={loading}
          emptyTitle="No stock data"
          emptyDescription="No inventory data available."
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
