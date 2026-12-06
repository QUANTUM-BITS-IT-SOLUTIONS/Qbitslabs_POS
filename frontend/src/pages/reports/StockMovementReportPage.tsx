import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Download, Printer, ArrowUpDown, TrendingUp, Package } from 'lucide-react';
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

interface StockMovement {
  productId: string;
  productName: string;
  sku: string;
  openingStock: number;
  purchases: number;
  sales: number;
  returns: number;
  adjustments: number;
  closingStock: number;
  movementValue: number;
}

export function StockMovementReportPage() {
  const dataVersion = useDataVersion();
  const [preset, setPreset] = useState<Preset>('30d');
  const [from, setFrom] = useState<string>(daysAgoISO(29));
  const [to, setTo] = useState<string>(todayISO());
  const [data, setData] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);

  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Mock data - in production, call services.reports.stockMovement(from, to)
      const mockData: StockMovement[] = [
        {
          productId: '1',
          productName: 'Sample Product 1',
          sku: 'SKU-001',
          openingStock: 100,
          purchases: 50,
          sales: 80,
          returns: 5,
          adjustments: 0,
          closingStock: 75,
          movementValue: 12000,
        },
        {
          productId: '2',
          productName: 'Sample Product 2',
          sku: 'SKU-002',
          openingStock: 200,
          purchases: 100,
          sales: 150,
          returns: 10,
          adjustments: 0,
          closingStock: 160,
          movementValue: 24000,
        },
        {
          productId: '3',
          productName: 'Sample Product 3',
          sku: 'SKU-003',
          openingStock: 500,
          purchases: 200,
          sales: 400,
          returns: 20,
          adjustments: 0,
          closingStock: 320,
          movementValue: 48000,
        },
      ];
      setData(mockData);
    } catch (e) {
      fail(e);
      toast.error('Failed to load stock movement report');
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
        openingStock: acc.openingStock + s.openingStock,
        purchases: acc.purchases + s.purchases,
        sales: acc.sales + s.sales,
        returns: acc.returns + s.returns,
        adjustments: acc.adjustments + s.adjustments,
        closingStock: acc.closingStock + s.closingStock,
        movementValue: acc.movementValue + s.movementValue,
      }),
      { openingStock: 0, purchases: 0, sales: 0, returns: 0, adjustments: 0, closingStock: 0, movementValue: 0 },
    );
  }, [data]);

  const columns = useMemo<ColumnDef<StockMovement, unknown>[]>(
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
        accessorKey: 'openingStock',
        header: () => <span className="block text-right">Opening</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatQty(row.original.openingStock)}</span>
        ),
      },
      {
        accessorKey: 'purchases',
        header: () => <span className="block text-right">Purchases</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums text-success">+{formatQty(row.original.purchases)}</span>
        ),
      },
      {
        accessorKey: 'sales',
        header: () => <span className="block text-right">Sales</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums text-destructive">-{formatQty(row.original.sales)}</span>
        ),
      },
      {
        accessorKey: 'returns',
        header: () => <span className="block text-right">Returns</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums text-success">+{formatQty(row.original.returns)}</span>
        ),
      },
      {
        accessorKey: 'adjustments',
        header: () => <span className="block text-right">Adjustments</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatQty(row.original.adjustments)}</span>
        ),
      },
      {
        accessorKey: 'closingStock',
        header: () => <span className="block text-right">Closing</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums font-medium">{formatQty(row.original.closingStock)}</span>
        ),
      },
      {
        accessorKey: 'movementValue',
        header: () => <span className="block text-right">Movement Value</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatCurrency(row.original.movementValue)}</span>
        ),
      },
    ],
    [],
  );

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ['Stock Movement Report', `${formatDate(from)} to ${formatDate(to)}`],
      [],
      ['Product', 'SKU', 'Opening', 'Purchases', 'Sales', 'Returns', 'Adjustments', 'Closing', 'Movement Value'],
      ...data.map((s) => [
        s.productName,
        s.sku,
        s.openingStock,
        s.purchases,
        s.sales,
        s.returns,
        s.adjustments,
        s.closingStock,
        s.movementValue,
      ]),
      [],
      ['TOTALS', '', totals.openingStock, totals.purchases, totals.sales, totals.returns, totals.adjustments, totals.closingStock, totals.movementValue],
    ];
    downloadCSV(`stock-movement-${from}-${to}.csv`, rows);
    toast.success('Exported', 'Stock movement report downloaded.');
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Stock Movement Report"
        description="Track stock movements including purchases, sales, returns, and adjustments."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => printElement('stock-movement')}>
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
          label="Opening Stock"
          value={formatQty(totals.openingStock)}
          icon={ArrowUpDown}
        />
        <StatCard
          label="Total Purchases"
          value={formatQty(totals.purchases)}
          icon={TrendingUp}
        />
        <StatCard
          label="Total Sales"
          value={formatQty(totals.sales)}
          icon={ArrowUpDown}
        />
        <StatCard
          label="Closing Stock"
          value={formatQty(totals.closingStock)}
          icon={Package}
        />
      </div>

      <div id="stock-movement">
        <DataTable
          columns={columns}
          data={data}
          loading={loading}
          emptyTitle="No stock movement data"
          emptyDescription="No stock movements available for the selected period."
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
