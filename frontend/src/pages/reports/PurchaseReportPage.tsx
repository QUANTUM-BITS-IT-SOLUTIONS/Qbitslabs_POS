import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Download, Printer, ShoppingCart, TrendingUp } from 'lucide-react';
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

interface PurchaseData {
  purchaseId: string;
  purchaseNumber: string;
  supplierName: string;
  date: string;
  items: number;
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  status: 'pending' | 'received' | 'cancelled';
  paymentStatus: 'paid' | 'partial' | 'unpaid';
}

export function PurchaseReportPage() {
  const dataVersion = useDataVersion();
  const [preset, setPreset] = useState<Preset>('30d');
  const [from, setFrom] = useState<string>(daysAgoISO(29));
  const [to, setTo] = useState<string>(todayISO());
  const [data, setData] = useState<PurchaseData[]>([]);
  const [loading, setLoading] = useState(true);

  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Mock data - in production, call services.reports.purchaseReport(from, to)
      const mockData: PurchaseData[] = [
        {
          purchaseId: '1',
          purchaseNumber: 'PO-20241204-001',
          supplierName: 'ABC Supplies',
          date: new Date().toISOString(),
          items: 10,
          subtotal: 50000,
          tax: 9000,
          discount: 1000,
          total: 58000,
          status: 'received',
          paymentStatus: 'paid',
        },
        {
          purchaseId: '2',
          purchaseNumber: 'PO-20241203-002',
          supplierName: 'XYZ Traders',
          date: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
          items: 5,
          subtotal: 25000,
          tax: 4500,
          discount: 500,
          total: 29000,
          status: 'pending',
          paymentStatus: 'unpaid',
        },
        {
          purchaseId: '3',
          purchaseNumber: 'PO-20241202-003',
          supplierName: 'DEF Distributors',
          date: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
          items: 8,
          subtotal: 40000,
          tax: 7200,
          discount: 800,
          total: 46400,
          status: 'received',
          paymentStatus: 'partial',
        },
      ];
      setData(mockData);
    } catch (e) {
      fail(e);
      toast.error('Failed to load purchase report');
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
        items: acc.items + p.items,
        subtotal: acc.subtotal + p.subtotal,
        tax: acc.tax + p.tax,
        discount: acc.discount + p.discount,
        total: acc.total + p.total,
      }),
      { items: 0, subtotal: 0, tax: 0, discount: 0, total: 0 },
    );
  }, [data]);

  const columns = useMemo<ColumnDef<PurchaseData, unknown>[]>(
    () => [
      {
        accessorKey: 'purchaseNumber',
        header: 'Purchase #',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.purchaseNumber}</p>
            <p className="text-xs text-muted-foreground">{formatDate(row.original.date)}</p>
          </div>
        ),
      },
      {
        accessorKey: 'supplierName',
        header: 'Supplier',
        cell: ({ row }) => <span className="font-medium">{row.original.supplierName}</span>,
      },
      {
        accessorKey: 'items',
        header: () => <span className="block text-right">Items</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{row.original.items}</span>
        ),
      },
      {
        accessorKey: 'subtotal',
        header: () => <span className="block text-right">Subtotal</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {formatCurrency(row.original.subtotal)}
          </span>
        ),
      },
      {
        accessorKey: 'tax',
        header: () => <span className="block text-right">Tax</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {formatCurrency(row.original.tax)}
          </span>
        ),
      },
      {
        accessorKey: 'discount',
        header: () => <span className="block text-right">Discount</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums text-success">
            -{formatCurrency(row.original.discount)}
          </span>
        ),
      },
      {
        accessorKey: 'total',
        header: () => <span className="block text-right">Total</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums font-medium">
            {formatCurrency(row.original.total)}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => {
          const status = row.original.status;
          const variant = status === 'received' ? 'success' : status === 'pending' ? 'warning' : 'destructive';
          return <span className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${variant === 'success' ? 'bg-success/10 text-success' : variant === 'warning' ? 'bg-warning/10 text-warning' : 'bg-destructive/10 text-destructive'}`}>{status}</span>;
        },
      },
      {
        accessorKey: 'paymentStatus',
        header: 'Payment',
        cell: ({ row }) => {
          const status = row.original.paymentStatus;
          const variant = status === 'paid' ? 'success' : status === 'partial' ? 'warning' : 'destructive';
          return <span className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${variant === 'success' ? 'bg-success/10 text-success' : variant === 'warning' ? 'bg-warning/10 text-warning' : 'bg-destructive/10 text-destructive'}`}>{status}</span>;
        },
      },
    ],
    [],
  );

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ['Purchase Report', `${formatDate(from)} to ${formatDate(to)}`],
      [],
      ['Purchase #', 'Supplier', 'Date', 'Items', 'Subtotal', 'Tax', 'Discount', 'Total', 'Status', 'Payment Status'],
      ...data.map((p) => [
        p.purchaseNumber,
        p.supplierName,
        formatDate(p.date),
        p.items,
        p.subtotal,
        p.tax,
        p.discount,
        p.total,
        p.status,
        p.paymentStatus,
      ]),
      [],
      ['TOTALS', '', '', totals.items, totals.subtotal, totals.tax, totals.discount, totals.total, '', ''],
    ];
    downloadCSV(`purchase-report-${from}-${to}.csv`, rows);
    toast.success('Exported', 'Purchase report downloaded.');
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Purchase Report"
        description="Analyze purchase orders, supplier payments, and procurement costs."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => printElement('purchase-report')}>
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
          label="Total Purchases"
          value={formatCurrency(totals.total)}
          icon={ShoppingCart}
        />
        <StatCard
          label="Total Items"
          value={totals.items}
          icon={TrendingUp}
        />
        <StatCard
          label="Total Tax"
          value={formatCurrency(totals.tax)}
          icon={ShoppingCart}
        />
        <StatCard
          label="Total Discount"
          value={formatCurrency(totals.discount)}
          icon={TrendingUp}
        />
      </div>

      <div id="purchase-report">
        <DataTable
          columns={columns}
          data={data}
          loading={loading}
          emptyTitle="No purchase data"
          emptyDescription="No purchase orders available for the selected period."
          page={1}
          pageSize={data.length}
          total={data.length}
          onPageChange={() => {}}
          getRowId={(p) => p.purchaseId}
          error={error}
          onRetry={retry}
        />
      </div>
    </div>
  );
}
