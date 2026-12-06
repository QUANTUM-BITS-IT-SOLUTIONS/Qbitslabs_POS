import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Download, Printer, Wallet, TrendingUp } from 'lucide-react';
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

interface ExpenseData {
  expenseId: string;
  expenseNumber: string;
  category: string;
  description: string;
  amount: number;
  paymentMethod: string;
  date: string;
  userName: string;
  status: 'approved' | 'pending' | 'rejected';
}

export function ExpenseReportPage() {
  const dataVersion = useDataVersion();
  const [preset, setPreset] = useState<Preset>('30d');
  const [from, setFrom] = useState<string>(daysAgoISO(29));
  const [to, setTo] = useState<string>(todayISO());
  const [data, setData] = useState<ExpenseData[]>([]);
  const [loading, setLoading] = useState(true);

  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Mock data - in production, call services.reports.expenseReport(from, to)
      const mockData: ExpenseData[] = [
        {
          expenseId: '1',
          expenseNumber: 'EXP-20241204-001',
          category: 'Rent',
          description: 'Monthly rent payment',
          amount: 50000,
          paymentMethod: 'bank_transfer',
          date: new Date().toISOString(),
          userName: 'John Admin',
          status: 'approved',
        },
        {
          expenseId: '2',
          expenseNumber: 'EXP-20241203-002',
          category: 'Utilities',
          description: 'Electricity bill',
          amount: 5000,
          paymentMethod: 'cash',
          date: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
          userName: 'Jane Manager',
          status: 'approved',
        },
        {
          expenseId: '3',
          expenseNumber: 'EXP-20241202-003',
          category: 'Supplies',
          description: 'Office supplies',
          amount: 2000,
          paymentMethod: 'card',
          date: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
          userName: 'Bob Staff',
          status: 'pending',
        },
      ];
      setData(mockData);
    } catch (e) {
      fail(e);
      toast.error('Failed to load expense report');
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
      (acc, e) => ({
        amount: acc.amount + e.amount,
        approved: acc.approved + (e.status === 'approved' ? e.amount : 0),
        pending: acc.pending + (e.status === 'pending' ? e.amount : 0),
        rejected: acc.rejected + (e.status === 'rejected' ? e.amount : 0),
      }),
      { amount: 0, approved: 0, pending: 0, rejected: 0 },
    );
  }, [data]);

  const columns = useMemo<ColumnDef<ExpenseData, unknown>[]>(
    () => [
      {
        accessorKey: 'expenseNumber',
        header: 'Expense #',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.expenseNumber}</p>
            <p className="text-xs text-muted-foreground">{formatDate(row.original.date)}</p>
          </div>
        ),
      },
      {
        accessorKey: 'category',
        header: 'Category',
        cell: ({ row }) => <span className="font-medium">{row.original.category}</span>,
      },
      {
        accessorKey: 'description',
        header: 'Description',
        cell: ({ row }) => <span className="text-sm">{row.original.description}</span>,
      },
      {
        accessorKey: 'amount',
        header: () => <span className="block text-right">Amount</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums font-medium">
            {formatCurrency(row.original.amount)}
          </span>
        ),
      },
      {
        accessorKey: 'paymentMethod',
        header: 'Payment Method',
        cell: ({ row }) => <span className="text-sm">{row.original.paymentMethod}</span>,
      },
      {
        accessorKey: 'userName',
        header: 'User',
        cell: ({ row }) => <span className="text-sm">{row.original.userName}</span>,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => {
          const status = row.original.status;
          const variant = status === 'approved' ? 'success' : status === 'pending' ? 'warning' : 'destructive';
          return <span className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${variant === 'success' ? 'bg-success/10 text-success' : variant === 'warning' ? 'bg-warning/10 text-warning' : 'bg-destructive/10 text-destructive'}`}>{status}</span>;
        },
      },
    ],
    [],
  );

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ['Expense Report', `${formatDate(from)} to ${formatDate(to)}`],
      [],
      ['Expense #', 'Category', 'Description', 'Amount', 'Payment Method', 'Date', 'User', 'Status'],
      ...data.map((e) => [
        e.expenseNumber,
        e.category,
        e.description,
        e.amount,
        e.paymentMethod,
        formatDate(e.date),
        e.userName,
        e.status,
      ]),
      [],
      ['TOTALS', '', '', totals.amount, '', '', '', ''],
    ];
    downloadCSV(`expense-report-${from}-${to}.csv`, rows);
    toast.success('Exported', 'Expense report downloaded.');
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Expense Report"
        description="Analyze business expenses by category, payment method, and status."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => printElement('expense-report')}>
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
          label="Total Expenses"
          value={formatCurrency(totals.amount)}
          icon={Wallet}
        />
        <StatCard
          label="Approved"
          value={formatCurrency(totals.approved)}
          icon={TrendingUp}
        />
        <StatCard
          label="Pending"
          value={formatCurrency(totals.pending)}
          icon={Wallet}
        />
        <StatCard
          label="Rejected"
          value={formatCurrency(totals.rejected)}
          icon={TrendingUp}
        />
      </div>

      <div id="expense-report">
        <DataTable
          columns={columns}
          data={data}
          loading={loading}
          emptyTitle="No expense data"
          emptyDescription="No expenses available for the selected period."
          page={1}
          pageSize={data.length}
          total={data.length}
          onPageChange={() => {}}
          getRowId={(e) => e.expenseId}
          error={error}
          onRetry={retry}
        />
      </div>
    </div>
  );
}
