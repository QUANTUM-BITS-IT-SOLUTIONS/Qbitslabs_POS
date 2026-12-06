import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Download, Printer, RotateCcw, TrendingDown } from 'lucide-react';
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

interface ReturnData {
  returnId: string;
  returnNumber: string;
  originalInvoice: string;
  customerName: string;
  date: string;
  items: number;
  subtotal: number;
  tax: number;
  total: number;
  reason: string;
  disposition: string;
  refundMethod: string;
  status: 'completed' | 'pending' | 'cancelled';
}

export function ReturnsRefundsReportPage() {
  const dataVersion = useDataVersion();
  const [preset, setPreset] = useState<Preset>('30d');
  const [from, setFrom] = useState<string>(daysAgoISO(29));
  const [to, setTo] = useState<string>(todayISO());
  const [data, setData] = useState<ReturnData[]>([]);
  const [loading, setLoading] = useState(true);

  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Mock data - in production, call services.reports.returnsRefunds(from, to)
      const mockData: ReturnData[] = [
        {
          returnId: '1',
          returnNumber: 'RET-20241204-001',
          originalInvoice: 'INV-20241204-001',
          customerName: 'John Customer',
          date: new Date().toISOString(),
          items: 2,
          subtotal: 1000,
          tax: 180,
          total: 1180,
          reason: 'Defective product',
          disposition: 'damaged',
          refundMethod: 'cash',
          status: 'completed',
        },
        {
          returnId: '2',
          returnNumber: 'RET-20241203-002',
          originalInvoice: 'INV-20241203-002',
          customerName: 'Jane Customer',
          date: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
          items: 1,
          subtotal: 500,
          tax: 90,
          total: 590,
          reason: 'Wrong item',
          disposition: 'resalable',
          refundMethod: 'upi',
          status: 'completed',
        },
        {
          returnId: '3',
          returnNumber: 'RET-20241202-003',
          originalInvoice: 'INV-20241202-003',
          customerName: 'Bob Customer',
          date: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
          items: 3,
          subtotal: 1500,
          tax: 270,
          total: 1770,
          reason: 'Changed mind',
          disposition: 'resalable',
          refundMethod: 'credit',
          status: 'pending',
        },
      ];
      setData(mockData);
    } catch (e) {
      fail(e);
      toast.error('Failed to load returns and refunds report');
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
      (acc, r) => ({
        items: acc.items + r.items,
        subtotal: acc.subtotal + r.subtotal,
        tax: acc.tax + r.tax,
        total: acc.total + r.total,
      }),
      { items: 0, subtotal: 0, tax: 0, total: 0 },
    );
  }, [data]);

  const columns = useMemo<ColumnDef<ReturnData, unknown>[]>(
    () => [
      {
        accessorKey: 'returnNumber',
        header: 'Return #',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.returnNumber}</p>
            <p className="text-xs text-muted-foreground">{formatDate(row.original.date)}</p>
          </div>
        ),
      },
      {
        accessorKey: 'originalInvoice',
        header: 'Original Invoice',
        cell: ({ row }) => <span className="text-sm">{row.original.originalInvoice}</span>,
      },
      {
        accessorKey: 'customerName',
        header: 'Customer',
        cell: ({ row }) => <span className="font-medium">{row.original.customerName}</span>,
      },
      {
        accessorKey: 'items',
        header: () => <span className="block text-right">Items</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatQty(row.original.items)}</span>
        ),
      },
      {
        accessorKey: 'subtotal',
        header: () => <span className="block text-right">Subtotal</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatCurrency(row.original.subtotal)}</span>
        ),
      },
      {
        accessorKey: 'tax',
        header: () => <span className="block text-right">Tax</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatCurrency(row.original.tax)}</span>
        ),
      },
      {
        accessorKey: 'total',
        header: () => <span className="block text-right">Total</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums font-medium">{formatCurrency(row.original.total)}</span>
        ),
      },
      {
        accessorKey: 'reason',
        header: 'Reason',
        cell: ({ row }) => <span className="text-sm">{row.original.reason}</span>,
      },
      {
        accessorKey: 'disposition',
        header: 'Disposition',
        cell: ({ row }) => <span className="text-sm">{row.original.disposition}</span>,
      },
      {
        accessorKey: 'refundMethod',
        header: 'Refund Method',
        cell: ({ row }) => <span className="text-sm">{row.original.refundMethod}</span>,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => {
          const status = row.original.status;
          const variant = status === 'completed' ? 'success' : status === 'pending' ? 'warning' : 'destructive';
          return <span className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${variant === 'success' ? 'bg-success/10 text-success' : variant === 'warning' ? 'bg-warning/10 text-warning' : 'bg-destructive/10 text-destructive'}`}>{status}</span>;
        },
      },
    ],
    [],
  );

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ['Returns and Refunds Report', `${formatDate(from)} to ${formatDate(to)}`],
      [],
      ['Return #', 'Original Invoice', 'Customer', 'Date', 'Items', 'Subtotal', 'Tax', 'Total', 'Reason', 'Disposition', 'Refund Method', 'Status'],
      ...data.map((r) => [
        r.returnNumber,
        r.originalInvoice,
        r.customerName,
        formatDate(r.date),
        r.items,
        r.subtotal,
        r.tax,
        r.total,
        r.reason,
        r.disposition,
        r.refundMethod,
        r.status,
      ]),
      [],
      ['TOTALS', '', '', '', totals.items, totals.subtotal, totals.tax, totals.total, '', '', '', ''],
    ];
    downloadCSV(`returns-refunds-${from}-${to}.csv`, rows);
    toast.success('Exported', 'Returns and refunds report downloaded.');
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Returns and Refunds Report"
        description="Analyze returns, refunds, and their impact on revenue."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => printElement('returns-refunds')}>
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
          label="Total Returns"
          value={data.length}
          icon={RotateCcw}
        />
        <StatCard
          label="Total Items"
          value={formatQty(totals.items)}
          icon={TrendingDown}
        />
        <StatCard
          label="Total Refund"
          value={formatCurrency(totals.total)}
          icon={TrendingDown}
        />
        <StatCard
          label="Refund Rate"
          value={`${((totals.total / (totals.total + 100000)) * 100).toFixed(1)}%`}
          icon={TrendingDown}
        />
      </div>

      <div id="returns-refunds">
        <DataTable
          columns={columns}
          data={data}
          loading={loading}
          emptyTitle="No returns data"
          emptyDescription="No returns or refunds available for the selected period."
          page={1}
          pageSize={data.length}
          total={data.length}
          onPageChange={() => {}}
          getRowId={(r) => r.returnId}
          error={error}
          onRetry={retry}
        />
      </div>
    </div>
  );
}
