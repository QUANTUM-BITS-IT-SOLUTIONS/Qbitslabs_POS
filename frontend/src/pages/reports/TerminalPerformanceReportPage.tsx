import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Download, Printer, Monitor, TrendingUp } from 'lucide-react';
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

interface TerminalPerformance {
  terminalId: string;
  terminalName: string;
  storeName: string;
  transactions: number;
  totalSales: number;
  averageOrderValue: number;
  uptime: number;
  efficiency: number;
  lastActive: string;
}

export function TerminalPerformanceReportPage() {
  const dataVersion = useDataVersion();
  const [preset, setPreset] = useState<Preset>('30d');
  const [from, setFrom] = useState<string>(daysAgoISO(29));
  const [to, setTo] = useState<string>(todayISO());
  const [data, setData] = useState<TerminalPerformance[]>([]);
  const [loading, setLoading] = useState(true);

  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Mock data - in production, call services.reports.terminalPerformance(from, to)
      const mockData: TerminalPerformance[] = [
        {
          terminalId: '1',
          terminalName: 'Terminal 1',
          storeName: 'Main Store',
          transactions: 200,
          totalSales: 100000,
          averageOrderValue: 500,
          uptime: 98,
          efficiency: 95,
          lastActive: new Date().toISOString(),
        },
        {
          terminalId: '2',
          terminalName: 'Terminal 2',
          storeName: 'Main Store',
          transactions: 150,
          totalSales: 75000,
          averageOrderValue: 500,
          uptime: 95,
          efficiency: 92,
          lastActive: new Date().toISOString(),
        },
        {
          terminalId: '3',
          terminalName: 'Terminal 3',
          storeName: 'Branch Store',
          transactions: 100,
          totalSales: 50000,
          averageOrderValue: 500,
          uptime: 90,
          efficiency: 88,
          lastActive: new Date().toISOString(),
        },
      ];
      setData(mockData);
    } catch (e) {
      fail(e);
      toast.error('Failed to load terminal performance report');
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
      (acc, t) => ({
        transactions: acc.transactions + t.transactions,
        totalSales: acc.totalSales + t.totalSales,
        uptime: acc.uptime + t.uptime,
        efficiency: acc.efficiency + t.efficiency,
      }),
      { transactions: 0, totalSales: 0, uptime: 0, efficiency: 0 },
    );
  }, [data]);

  const columns = useMemo<ColumnDef<TerminalPerformance, unknown>[]>(
    () => [
      {
        accessorKey: 'terminalName',
        header: 'Terminal',
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <Monitor className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="font-medium">{row.original.terminalName}</p>
              <p className="text-xs text-muted-foreground">{row.original.storeName}</p>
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
        accessorKey: 'uptime',
        header: () => <span className="block text-right">Uptime</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{row.original.uptime}%</span>
        ),
      },
      {
        accessorKey: 'efficiency',
        header: () => <span className="block text-right">Efficiency</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{row.original.efficiency}%</span>
        ),
      },
      {
        accessorKey: 'lastActive',
        header: 'Last Active',
        cell: ({ row }) => (
          <span className="text-sm">{formatDate(row.original.lastActive)}</span>
        ),
      },
    ],
    [],
  );

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ['Terminal Performance Report', `${formatDate(from)} to ${formatDate(to)}`],
      [],
      ['Terminal', 'Store', 'Transactions', 'Total Sales', 'Avg Order', 'Uptime %', 'Efficiency %', 'Last Active'],
      ...data.map((t) => [
        t.terminalName,
        t.storeName,
        t.transactions,
        t.totalSales,
        t.averageOrderValue,
        t.uptime,
        t.efficiency,
        formatDate(t.lastActive),
      ]),
      [],
      ['TOTALS', '', totals.transactions, totals.totalSales, '', totals.uptime, totals.efficiency, ''],
    ];
    downloadCSV(`terminal-performance-${from}-${to}.csv`, rows);
    toast.success('Exported', 'Terminal performance report downloaded.');
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Terminal Performance Report"
        description="Analyze terminal performance, uptime, and efficiency metrics."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => printElement('terminal-performance')}>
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
          icon={Monitor}
        />
        <StatCard
          label="Total Sales"
          value={formatCurrency(totals.totalSales)}
          icon={TrendingUp}
        />
        <StatCard
          label="Avg Uptime"
          value={`${(totals.uptime / data.length).toFixed(1)}%`}
          icon={Monitor}
        />
        <StatCard
          label="Avg Efficiency"
          value={`${(totals.efficiency / data.length).toFixed(1)}%`}
          icon={TrendingUp}
        />
      </div>

      <div id="terminal-performance">
        <DataTable
          columns={columns}
          data={data}
          loading={loading}
          emptyTitle="No terminal data"
          emptyDescription="No terminal activity available for the selected period."
          page={1}
          pageSize={data.length}
          total={data.length}
          onPageChange={() => {}}
          getRowId={(t) => t.terminalId}
          error={error}
          onRetry={retry}
        />
      </div>
    </div>
  );
}
