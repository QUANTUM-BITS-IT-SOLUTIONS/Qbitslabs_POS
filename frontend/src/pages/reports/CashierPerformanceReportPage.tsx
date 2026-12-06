import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Download, Printer, User, TrendingUp } from 'lucide-react';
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

interface CashierPerformance {
  cashierId: string;
  cashierName: string;
  terminal: string;
  transactions: number;
  totalSales: number;
  averageOrderValue: number;
  returns: number;
  discounts: number;
  netSales: number;
  efficiency: number;
}

export function CashierPerformanceReportPage() {
  const dataVersion = useDataVersion();
  const [preset, setPreset] = useState<Preset>('30d');
  const [from, setFrom] = useState<string>(daysAgoISO(29));
  const [to, setTo] = useState<string>(todayISO());
  const [data, setData] = useState<CashierPerformance[]>([]);
  const [loading, setLoading] = useState(true);

  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Mock data - in production, call services.reports.cashierPerformance(from, to)
      const mockData: CashierPerformance[] = [
        {
          cashierId: '1',
          cashierName: 'John Doe',
          terminal: 'Terminal 1',
          transactions: 150,
          totalSales: 75000,
          averageOrderValue: 500,
          returns: 5,
          discounts: 2500,
          netSales: 72500,
          efficiency: 95,
        },
        {
          cashierId: '2',
          cashierName: 'Jane Smith',
          terminal: 'Terminal 2',
          transactions: 120,
          totalSales: 60000,
          averageOrderValue: 500,
          returns: 3,
          discounts: 2000,
          netSales: 58000,
          efficiency: 92,
        },
        {
          cashierId: '3',
          cashierName: 'Bob Johnson',
          terminal: 'Terminal 1',
          transactions: 100,
          totalSales: 50000,
          averageOrderValue: 500,
          returns: 8,
          discounts: 3000,
          netSales: 47000,
          efficiency: 88,
        },
      ];
      setData(mockData);
    } catch (e) {
      fail(e);
      toast.error('Failed to load cashier performance report');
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
        transactions: acc.transactions + c.transactions,
        totalSales: acc.totalSales + c.totalSales,
        returns: acc.returns + c.returns,
        discounts: acc.discounts + c.discounts,
        netSales: acc.netSales + c.netSales,
      }),
      { transactions: 0, totalSales: 0, returns: 0, discounts: 0, netSales: 0 },
    );
  }, [data]);

  const columns = useMemo<ColumnDef<CashierPerformance, unknown>[]>(
    () => [
      {
        accessorKey: 'cashierName',
        header: 'Cashier',
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="font-medium">{row.original.cashierName}</p>
              <p className="text-xs text-muted-foreground">{row.original.terminal}</p>
            </div>
          </div>
        ),
      },
      {
        accessorKey: 'transactions',
        header: () => <span className="block text-right">Transactions</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{row.original.transactions}</span>
        ),
      },
      {
        accessorKey: 'totalSales',
        header: () => <span className="block text-right">Total Sales</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {formatCurrency(row.original.totalSales)}
          </span>
        ),
      },
      {
        accessorKey: 'averageOrderValue',
        header: () => <span className="block text-right">Avg Order</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {formatCurrency(row.original.averageOrderValue)}
          </span>
        ),
      },
      {
        accessorKey: 'returns',
        header: () => <span className="block text-right">Returns</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums text-destructive">
            {row.original.returns}
          </span>
        ),
      },
      {
        accessorKey: 'discounts',
        header: () => <span className="block text-right">Discounts</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums text-warning">
            {formatCurrency(row.original.discounts)}
          </span>
        ),
      },
      {
        accessorKey: 'netSales',
        header: () => <span className="block text-right">Net Sales</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums font-medium">
            {formatCurrency(row.original.netSales)}
          </span>
        ),
      },
      {
        accessorKey: 'efficiency',
        header: () => <span className="block text-right">Efficiency</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{row.original.efficiency}%</span>
        ),
      },
    ],
    [],
  );

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ['Cashier Performance Report', `${formatDate(from)} to ${formatDate(to)}`],
      [],
      ['Cashier', 'Terminal', 'Transactions', 'Total Sales', 'Avg Order', 'Returns', 'Discounts', 'Net Sales', 'Efficiency %'],
      ...data.map((c) => [
        c.cashierName,
        c.terminal,
        c.transactions,
        c.totalSales,
        c.averageOrderValue,
        c.returns,
        c.discounts,
        c.netSales,
        c.efficiency,
      ]),
      [],
      ['TOTALS', '', totals.transactions, totals.totalSales, '', totals.returns, totals.discounts, totals.netSales, ''],
    ];
    downloadCSV(`cashier-performance-${from}-${to}.csv`, rows);
    toast.success('Exported', 'Cashier performance report downloaded.');
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Cashier Performance Report"
        description="Analyze cashier performance, sales, and efficiency metrics."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => printElement('cashier-performance')}>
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
          label="Total Transactions"
          value={totals.transactions}
          icon={User}
        />
        <StatCard
          label="Total Sales"
          value={formatCurrency(totals.totalSales)}
          icon={TrendingUp}
        />
        <StatCard
          label="Total Returns"
          value={totals.returns}
          icon={User}
        />
        <StatCard
          label="Net Sales"
          value={formatCurrency(totals.netSales)}
          icon={TrendingUp}
        />
      </div>

      <div id="cashier-performance">
        <DataTable
          columns={columns}
          data={data}
          loading={loading}
          emptyTitle="No cashier data"
          emptyDescription="No sales data available for the selected period."
          page={1}
          pageSize={data.length}
          total={data.length}
          onPageChange={() => {}}
          getRowId={(c) => c.cashierId}
          error={error}
          onRetry={retry}
        />
      </div>
    </div>
  );
}
