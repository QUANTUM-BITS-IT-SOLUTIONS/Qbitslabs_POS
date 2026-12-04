import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { Product } from '@/shared';
import { Boxes, Download, PackageX, Printer, Tags } from 'lucide-react';
import { services } from '@/services';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { StatCard } from '@/components/common/StatCard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/stores/uiStore';
import { useDataVersion } from '@/stores/dataStore';
import { downloadCSV, formatCurrency, formatQty, printElement, toISODate } from '@/lib/utils';

export function InventoryReportPage() {
  const dataVersion = useDataVersion();
  const [items, setItems] = useState<Product[]>([]);
  const [totalValue, setTotalValue] = useState(0);
  const [deadStock, setDeadStock] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await services.reports.inventoryReport();
      setItems(res.items);
      setTotalValue(res.totalValue);
      setDeadStock(res.deadStock);
    } catch (e) {
        fail(e);
      toast.error('Failed to load inventory report');
    } finally {
      setLoading(false);
    }
  }, [reloadKey]);

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  const skuCount = items.length;
  const deadStockValue = useMemo(
    () => deadStock.reduce((s, p) => s + p.purchasePrice * p.stock, 0),
    [deadStock],
  );

  const columns = useMemo<ColumnDef<Product, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Product',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.name}</p>
            <p className="text-xs text-muted-foreground">{row.original.sku}</p>
          </div>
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
        accessorKey: 'sellingPrice',
        header: () => <span className="block text-right">Selling Price</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {formatCurrency(row.original.sellingPrice)}
          </span>
        ),
      },
      {
        accessorKey: 'stockValue',
        header: () => <span className="block text-right">Stock Value</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {formatCurrency(row.original.sellingPrice * row.original.stock)}
          </span>
        ),
      },
      {
        accessorKey: 'costValue',
        header: () => <span className="block text-right">Cost Value</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {formatCurrency(row.original.purchasePrice * row.original.stock)}
          </span>
        ),
      },
      {
        accessorKey: 'margin',
        header: () => <span className="block text-right">Margin</span>,
        cell: ({ row }) => {
          const m =
            row.original.sellingPrice > 0
              ? ((row.original.sellingPrice - row.original.purchasePrice) /
                  row.original.sellingPrice) *
                100
              : 0;
          return <span className="block text-right tabular-nums">{m.toFixed(1)}%</span>;
        },
      },
    ],
    [],
  );

  const deadColumns = useMemo<ColumnDef<Product, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Product',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.name}</p>
            <p className="text-xs text-muted-foreground">{row.original.sku}</p>
          </div>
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
        accessorKey: 'costValue',
        header: () => <span className="block text-right">Tied-up Cost</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums text-destructive">
            {formatCurrency(row.original.purchasePrice * row.original.stock)}
          </span>
        ),
      },
    ],
    [],
  );

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ['Inventory Report'],
      [],
      ['Product', 'SKU', 'Stock', 'Selling Price', 'Stock Value', 'Cost Value', 'Margin %'],
      ...items.map((p) => [
        p.name,
        p.sku,
        p.stock,
        p.sellingPrice,
        p.sellingPrice * p.stock,
        p.purchasePrice * p.stock,
        p.sellingPrice > 0
          ? Math.round(((p.sellingPrice - p.purchasePrice) / p.sellingPrice) * 1000) / 10
          : 0,
      ]),
    ];
    downloadCSV(`inventory-report-${toISODate(new Date())}.csv`, rows);
    toast.success('CSV exported');
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Inventory Report"
        description="Stock valuation and dead-stock analysis."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={loading}>
              <Download className="mr-1.5 h-4 w-4" />
              Export CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => printElement('inventory-report-print')}
            >
              <Printer className="mr-1.5 h-4 w-4" />
              Print
            </Button>
          </>
        }
      />

      <div id="inventory-report-print">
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
                label="Total inventory value"
                value={formatCurrency(totalValue)}
                icon={Boxes}
                hint="At selling price"
              />
              <StatCard label="SKUs" value={skuCount} icon={Tags} hint="Products in catalogue" />
              <StatCard
                label="Dead stock value"
                value={formatCurrency(deadStockValue)}
                icon={PackageX}
                hint={`${deadStock.length} items with zero stock`}
              />
            </div>

            <h2 className="mb-2 text-sm font-semibold">Valuation by product (sorted by value)</h2>
            <DataTable
              columns={columns}
              data={items}
              dense
              className="mb-6"
              emptyTitle="No inventory"
            
        error={error}
        onRetry={retry}/>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Dead stock (zero stock on hand)</CardTitle>
              </CardHeader>
              <CardContent>
                <DataTable
                  columns={deadColumns}
                  data={deadStock}
                  dense
                  emptyTitle="No dead stock"
                  emptyDescription="All products have stock on hand."
                
        error={error}
        onRetry={retry}/>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
