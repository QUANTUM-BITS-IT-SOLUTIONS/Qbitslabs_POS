import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Download, Printer, CalendarCheck, TrendingUp } from 'lucide-react';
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

interface DayClosingData {
  closingId: string;
  date: string;
  storeName: string;
  openingCash: number;
  cashSales: number;
  cashCollections: number;
  cashRefunds: number;
  cashExpenses: number;
  deposits: number;
  withdrawals: number;
  expectedCash: number;
  actualCash: number;
  variance: number;
  upiTotal: number;
  cardTotal: number;
  walletTotal: number;
  creditTotal: number;
  totalSales: number;
  totalReturns: number;
  netSales: number;
  status: 'open' | 'closed' | 'approved';
  closedBy: string;
}

export function DayClosingReportPage() {
  const dataVersion = useDataVersion();
  const [preset, setPreset] = useState<Preset>('30d');
  const [from, setFrom] = useState<string>(daysAgoISO(29));
  const [to, setTo] = useState<string>(todayISO());
  const [data, setData] = useState<DayClosingData[]>([]);
  const [loading, setLoading] = useState(true);

  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Mock data - in production, call services.reports.dayClosingReport(from, to)
      const mockData: DayClosingData[] = [
        {
          closingId: '1',
          date: new Date().toISOString(),
          storeName: 'Main Store',
          openingCash: 10000,
          cashSales: 50000,
          cashCollections: 15000,
          cashRefunds: 2000,
          cashExpenses: 5000,
          deposits: 10000,
          withdrawals: 5000,
          expectedCash: 63000,
          actualCash: 62500,
          variance: -500,
          upiTotal: 20000,
          cardTotal: 15000,
          walletTotal: 5000,
          creditTotal: 10000,
          totalSales: 100000,
          totalReturns: 5000,
          netSales: 95000,
          status: 'closed',
          closedBy: 'John Admin',
        },
        {
          closingId: '2',
          date: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
          storeName: 'Main Store',
          openingCash: 8000,
          cashSales: 40000,
          cashCollections: 12000,
          cashRefunds: 1500,
          cashExpenses: 3000,
          deposits: 8000,
          withdrawals: 3000,
          expectedCash: 50500,
          actualCash: 50000,
          variance: -500,
          upiTotal: 16000,
          cardTotal: 12000,
          walletTotal: 4000,
          creditTotal: 8000,
          totalSales: 80000,
          totalReturns: 3000,
          netSales: 77000,
          status: 'approved',
          closedBy: 'Jane Manager',
        },
        {
          closingId: '3',
          date: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
          storeName: 'Branch Store',
          openingCash: 5000,
          cashSales: 30000,
          cashCollections: 10000,
          cashRefunds: 1000,
          cashExpenses: 2000,
          deposits: 5000,
          withdrawals: 2000,
          expectedCash: 35000,
          actualCash: 34500,
          variance: -500,
          upiTotal: 12000,
          cardTotal: 8000,
          walletTotal: 3000,
          creditTotal: 5000,
          totalSales: 60000,
          totalReturns: 2000,
          netSales: 58000,
          status: 'closed',
          closedBy: 'Bob Staff',
        },
      ];
      setData(mockData);
    } catch (e) {
      fail(e);
      toast.error('Failed to load day closing report');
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
      (acc, d) => ({
        openingCash: acc.openingCash + d.openingCash,
        cashSales: acc.cashSales + d.cashSales,
        cashCollections: acc.cashCollections + d.cashCollections,
        cashRefunds: acc.cashRefunds + d.cashRefunds,
        cashExpenses: acc.cashExpenses + d.cashExpenses,
        deposits: acc.deposits + d.deposits,
        withdrawals: acc.withdrawals + d.withdrawals,
        expectedCash: acc.expectedCash + d.expectedCash,
        actualCash: acc.actualCash + d.actualCash,
        variance: acc.variance + d.variance,
        upiTotal: acc.upiTotal + d.upiTotal,
        cardTotal: acc.cardTotal + d.cardTotal,
        walletTotal: acc.walletTotal + d.walletTotal,
        creditTotal: acc.creditTotal + d.creditTotal,
        totalSales: acc.totalSales + d.totalSales,
        totalReturns: acc.totalReturns + d.totalReturns,
        netSales: acc.netSales + d.netSales,
      }),
      {
        openingCash: 0,
        cashSales: 0,
        cashCollections: 0,
        cashRefunds: 0,
        cashExpenses: 0,
        deposits: 0,
        withdrawals: 0,
        expectedCash: 0,
        actualCash: 0,
        variance: 0,
        upiTotal: 0,
        cardTotal: 0,
        walletTotal: 0,
        creditTotal: 0,
        totalSales: 0,
        totalReturns: 0,
        netSales: 0,
      },
    );
  }, [data]);

  const columns = useMemo<ColumnDef<DayClosingData, unknown>[]>(
    () => [
      {
        accessorKey: 'date',
        header: 'Date',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{formatDate(row.original.date)}</p>
            <p className="text-xs text-muted-foreground">{row.original.storeName}</p>
          </div>
        ),
      },
      {
        accessorKey: 'openingCash',
        header: () => <span className="block text-right">Opening</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatCurrency(row.original.openingCash)}</span>
        ),
      },
      {
        accessorKey: 'cashSales',
        header: () => <span className="block text-right">Cash Sales</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatCurrency(row.original.cashSales)}</span>
        ),
      },
      {
        accessorKey: 'cashCollections',
        header: () => <span className="block text-right">Collections</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatCurrency(row.original.cashCollections)}</span>
        ),
      },
      {
        accessorKey: 'cashRefunds',
        header: () => <span className="block text-right">Refunds</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums text-destructive">{formatCurrency(row.original.cashRefunds)}</span>
        ),
      },
      {
        accessorKey: 'cashExpenses',
        header: () => <span className="block text-right">Expenses</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums text-destructive">{formatCurrency(row.original.cashExpenses)}</span>
        ),
      },
      {
        accessorKey: 'deposits',
        header: () => <span className="block text-right">Deposits</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatCurrency(row.original.deposits)}</span>
        ),
      },
      {
        accessorKey: 'withdrawals',
        header: () => <span className="block text-right">Withdrawals</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums text-destructive">{formatCurrency(row.original.withdrawals)}</span>
        ),
      },
      {
        accessorKey: 'expectedCash',
        header: () => <span className="block text-right">Expected</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums font-medium">{formatCurrency(row.original.expectedCash)}</span>
        ),
      },
      {
        accessorKey: 'actualCash',
        header: () => <span className="block text-right">Actual</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatCurrency(row.original.actualCash)}</span>
        ),
      },
      {
        accessorKey: 'variance',
        header: () => <span className="block text-right">Variance</span>,
        cell: ({ row }) => (
          <span className={`block text-right tabular-nums font-medium ${
            row.original.variance >= 0 ? 'text-success' : 'text-destructive'
          }`}>
            {formatCurrency(row.original.variance)}
          </span>
        ),
      },
      {
        accessorKey: 'upiTotal',
        header: () => <span className="block text-right">UPI</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatCurrency(row.original.upiTotal)}</span>
        ),
      },
      {
        accessorKey: 'cardTotal',
        header: () => <span className="block text-right">Card</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatCurrency(row.original.cardTotal)}</span>
        ),
      },
      {
        accessorKey: 'walletTotal',
        header: () => <span className="block text-right">Wallet</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatCurrency(row.original.walletTotal)}</span>
        ),
      },
      {
        accessorKey: 'creditTotal',
        header: () => <span className="block text-right">Credit</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatCurrency(row.original.creditTotal)}</span>
        ),
      },
      {
        accessorKey: 'totalSales',
        header: () => <span className="block text-right">Total Sales</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums font-medium">{formatCurrency(row.original.totalSales)}</span>
        ),
      },
      {
        accessorKey: 'totalReturns',
        header: () => <span className="block text-right">Returns</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums text-destructive">{formatCurrency(row.original.totalReturns)}</span>
        ),
      },
      {
        accessorKey: 'netSales',
        header: () => <span className="block text-right">Net Sales</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums font-medium">{formatCurrency(row.original.netSales)}</span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => {
          const status = row.original.status;
          const variant = status === 'approved' ? 'success' : status === 'closed' ? 'info' : 'warning';
          return <span className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${variant === 'success' ? 'bg-success/10 text-success' : variant === 'info' ? 'bg-info/10 text-info' : 'bg-warning/10 text-warning'}`}>{status}</span>;
        },
      },
      {
        accessorKey: 'closedBy',
        header: 'Closed By',
        cell: ({ row }) => <span className="text-sm">{row.original.closedBy}</span>,
      },
    ],
    [],
  );

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ['Day Closing Report', `${formatDate(from)} to ${formatDate(to)}`],
      [],
      ['Date', 'Store', 'Opening', 'Cash Sales', 'Collections', 'Refunds', 'Expenses', 'Deposits', 'Withdrawals', 'Expected', 'Actual', 'Variance', 'UPI', 'Card', 'Wallet', 'Credit', 'Total Sales', 'Returns', 'Net Sales', 'Status', 'Closed By'],
      ...data.map((d) => [
        formatDate(d.date),
        d.storeName,
        d.openingCash,
        d.cashSales,
        d.cashCollections,
        d.cashRefunds,
        d.cashExpenses,
        d.deposits,
        d.withdrawals,
        d.expectedCash,
        d.actualCash,
        d.variance,
        d.upiTotal,
        d.cardTotal,
        d.walletTotal,
        d.creditTotal,
        d.totalSales,
        d.totalReturns,
        d.netSales,
        d.status,
        d.closedBy,
      ]),
      [],
      ['TOTALS', '', totals.openingCash, totals.cashSales, totals.cashCollections, totals.cashRefunds, totals.cashExpenses, totals.deposits, totals.withdrawals, totals.expectedCash, totals.actualCash, totals.variance, totals.upiTotal, totals.cardTotal, totals.walletTotal, totals.creditTotal, totals.totalSales, totals.totalReturns, totals.netSales, '', ''],
    ];
    downloadCSV(`day-closing-${from}-${to}.csv`, rows);
    toast.success('Exported', 'Day closing report downloaded.');
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Day Closing Report"
        description="Analyze daily cash reconciliation, digital payments, and closing variance."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => printElement('day-closing')}>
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
          label="Total Sales"
          value={formatCurrency(totals.totalSales)}
          icon={TrendingUp}
        />
        <StatCard
          label="Net Sales"
          value={formatCurrency(totals.netSales)}
          icon={CalendarCheck}
        />
        <StatCard
          label="Expected Cash"
          value={formatCurrency(totals.expectedCash)}
          icon={CalendarCheck}
        />
        <StatCard
          label="Total Variance"
          value={formatCurrency(totals.variance)}
          icon={TrendingUp}
        />
      </div>

      <div id="day-closing">
        <DataTable
          columns={columns}
          data={data}
          loading={loading}
          emptyTitle="No day closing data"
          emptyDescription="No day closing records available for the selected period."
          page={1}
          pageSize={data.length}
          total={data.length}
          onPageChange={() => {}}
          getRowId={(d) => d.closingId}
          error={error}
          onRetry={retry}
        />
      </div>
    </div>
  );
}
