import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Download, Printer, CreditCard, Banknote, Smartphone, Wallet } from 'lucide-react';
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

interface PaymentMethodData {
  method: string;
  transactions: number;
  amount: number;
  share: number;
  refunds: number;
  netAmount: number;
}

export function PaymentMethodReportPage() {
  const dataVersion = useDataVersion();
  const [preset, setPreset] = useState<Preset>('30d');
  const [from, setFrom] = useState<string>(daysAgoISO(29));
  const [to, setTo] = useState<string>(todayISO());
  const [data, setData] = useState<PaymentMethodData[]>([]);
  const [loading, setLoading] = useState(true);

  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Mock data - in production, call services.reports.paymentMethodReport(from, to)
      const mockData: PaymentMethodData[] = [
        {
          method: 'Cash',
          transactions: 500,
          amount: 250000,
          share: 50,
          refunds: 5000,
          netAmount: 245000,
        },
        {
          method: 'Card',
          transactions: 300,
          amount: 150000,
          share: 30,
          refunds: 3000,
          netAmount: 147000,
        },
        {
          method: 'UPI',
          transactions: 200,
          amount: 100000,
          share: 20,
          refunds: 2000,
          netAmount: 98000,
        },
      ];
      setData(mockData);
    } catch (e) {
      fail(e);
      toast.error('Failed to load payment method report');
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
        transactions: acc.transactions + p.transactions,
        amount: acc.amount + p.amount,
        refunds: acc.refunds + p.refunds,
        netAmount: acc.netAmount + p.netAmount,
      }),
      { transactions: 0, amount: 0, refunds: 0, netAmount: 0 },
    );
  }, [data]);

  const getMethodIcon = (method: string) => {
    switch (method.toLowerCase()) {
      case 'cash':
        return <Banknote className="h-4 w-4" />;
      case 'card':
        return <CreditCard className="h-4 w-4" />;
      case 'upi':
        return <Smartphone className="h-4 w-4" />;
      case 'wallet':
        return <Wallet className="h-4 w-4" />;
      default:
        return <CreditCard className="h-4 w-4" />;
    }
  };

  const columns = useMemo<ColumnDef<PaymentMethodData, unknown>[]>(
    () => [
      {
        accessorKey: 'method',
        header: 'Payment Method',
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            {getMethodIcon(row.original.method)}
            <span className="font-medium">{row.original.method}</span>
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
        accessorKey: 'amount',
        header: () => <span className="block text-right">Gross Amount</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {formatCurrency(row.original.amount)}
          </span>
        ),
      },
      {
        accessorKey: 'refunds',
        header: () => <span className="block text-right">Refunds</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums text-destructive">
            {formatCurrency(row.original.refunds)}
          </span>
        ),
      },
      {
        accessorKey: 'netAmount',
        header: () => <span className="block text-right">Net Amount</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums font-medium">
            {formatCurrency(row.original.netAmount)}
          </span>
        ),
      },
      {
        accessorKey: 'share',
        header: () => <span className="block text-right">Share</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{row.original.share}%</span>
        ),
      },
    ],
    [],
  );

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ['Payment Method Report', `${formatDate(from)} to ${formatDate(to)}`],
      [],
      ['Payment Method', 'Transactions', 'Gross Amount', 'Refunds', 'Net Amount', 'Share %'],
      ...data.map((p) => [
        p.method,
        p.transactions,
        p.amount,
        p.refunds,
        p.netAmount,
        p.share,
      ]),
      [],
      ['TOTALS', totals.transactions, totals.amount, totals.refunds, totals.netAmount, ''],
    ];
    downloadCSV(`payment-methods-${from}-${to}.csv`, rows);
    toast.success('Exported', 'Payment method report downloaded.');
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Payment Method Report"
        description="Analyze payment method usage, refunds, and net amounts."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => printElement('payment-methods')}>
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
          icon={CreditCard}
        />
        <StatCard
          label="Gross Amount"
          value={formatCurrency(totals.amount)}
          icon={Banknote}
        />
        <StatCard
          label="Total Refunds"
          value={formatCurrency(totals.refunds)}
          icon={CreditCard}
        />
        <StatCard
          label="Net Amount"
          value={formatCurrency(totals.netAmount)}
          icon={Wallet}
        />
      </div>

      <div id="payment-methods">
        <DataTable
          columns={columns}
          data={data}
          loading={loading}
          emptyTitle="No payment data"
          emptyDescription="No payment transactions available for the selected period."
          page={1}
          pageSize={data.length}
          total={data.length}
          onPageChange={() => {}}
          getRowId={(p) => p.method}
          error={error}
          onRetry={retry}
        />
      </div>
    </div>
  );
}
