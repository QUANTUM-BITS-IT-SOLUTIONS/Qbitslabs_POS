import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Download, Printer, Users, Wallet } from 'lucide-react';
import { services } from '@/services';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { StatCard } from '@/components/common/StatCard';
import { Button } from '@/components/ui/button';
import { toast } from '@/stores/uiStore';
import { useDataVersion } from '@/stores/dataStore';
import { downloadCSV, formatCurrency, formatDate, printElement } from '@/lib/utils';

interface CustomerOutstanding {
  customerId: string;
  customerName: string;
  customerCode: string;
  phone: string;
  totalPurchases: number;
  totalPayments: number;
  outstandingBalance: number;
  creditLimit: number;
  lastPurchaseDate: string;
  daysOverdue: number;
  status: 'current' | 'overdue' | 'critical';
}

export function CustomerOutstandingReportPage() {
  const dataVersion = useDataVersion();
  const [data, setData] = useState<CustomerOutstanding[]>([]);
  const [loading, setLoading] = useState(true);

  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Mock data - in production, call services.reports.customerOutstanding()
      const mockData: CustomerOutstanding[] = [
        {
          customerId: '1',
          customerName: 'John Customer',
          customerCode: 'CUST-001',
          phone: '9876543210',
          totalPurchases: 50000,
          totalPayments: 30000,
          outstandingBalance: 20000,
          creditLimit: 50000,
          lastPurchaseDate: new Date().toISOString(),
          daysOverdue: 0,
          status: 'current',
        },
        {
          customerId: '2',
          customerName: 'Jane Customer',
          customerCode: 'CUST-002',
          phone: '9876543211',
          totalPurchases: 30000,
          totalPayments: 10000,
          outstandingBalance: 20000,
          creditLimit: 30000,
          lastPurchaseDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
          daysOverdue: 30,
          status: 'overdue',
        },
        {
          customerId: '3',
          customerName: 'Bob Customer',
          customerCode: 'CUST-003',
          phone: '9876543212',
          totalPurchases: 10000,
          totalPayments: 0,
          outstandingBalance: 10000,
          creditLimit: 20000,
          lastPurchaseDate: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
          daysOverdue: 60,
          status: 'critical',
        },
      ];
      setData(mockData);
    } catch (e) {
      fail(e);
      toast.error('Failed to load customer outstanding report');
    } finally {
      setLoading(false);
    }
  }, [reloadKey]);

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  const totals = useMemo(() => {
    return data.reduce(
      (acc, c) => ({
        totalPurchases: acc.totalPurchases + c.totalPurchases,
        totalPayments: acc.totalPayments + c.totalPayments,
        outstandingBalance: acc.outstandingBalance + c.outstandingBalance,
        creditLimit: acc.creditLimit + c.creditLimit,
      }),
      { totalPurchases: 0, totalPayments: 0, outstandingBalance: 0, creditLimit: 0 },
    );
  }, [data]);

  const columns = useMemo<ColumnDef<CustomerOutstanding, unknown>[]>(
    () => [
      {
        accessorKey: 'customerName',
        header: 'Customer',
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="font-medium">{row.original.customerName}</p>
              <p className="text-xs text-muted-foreground">{row.original.customerCode}</p>
            </div>
          </div>
        ),
      },
      {
        accessorKey: 'phone',
        header: 'Phone',
        cell: ({ row }) => <span className="tabular-nums">{row.original.phone}</span>,
      },
      {
        accessorKey: 'totalPurchases',
        header: () => <span className="block text-right">Total Purchases</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {formatCurrency(row.original.totalPurchases)}
          </span>
        ),
      },
      {
        accessorKey: 'totalPayments',
        header: () => <span className="block text-right">Total Payments</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {formatCurrency(row.original.totalPayments)}
          </span>
        ),
      },
      {
        accessorKey: 'outstandingBalance',
        header: () => <span className="block text-right">Outstanding</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums font-medium text-destructive">
            {formatCurrency(row.original.outstandingBalance)}
          </span>
        ),
      },
      {
        accessorKey: 'creditLimit',
        header: () => <span className="block text-right">Credit Limit</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {formatCurrency(row.original.creditLimit)}
          </span>
        ),
      },
      {
        accessorKey: 'lastPurchaseDate',
        header: 'Last Purchase',
        cell: ({ row }) => (
          <span className="text-sm">{formatDate(row.original.lastPurchaseDate)}</span>
        ),
      },
      {
        accessorKey: 'daysOverdue',
        header: () => <span className="block text-right">Days Overdue</span>,
        cell: ({ row }) => (
          <span className={`block text-right tabular-nums ${
            row.original.daysOverdue > 30 ? 'text-destructive' : row.original.daysOverdue > 0 ? 'text-warning' : ''
          }`}>
            {row.original.daysOverdue}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => {
          const status = row.original.status;
          const variant = status === 'current' ? 'success' : status === 'overdue' ? 'warning' : 'destructive';
          return <span className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${variant === 'success' ? 'bg-success/10 text-success' : variant === 'warning' ? 'bg-warning/10 text-warning' : 'bg-destructive/10 text-destructive'}`}>{status}</span>;
        },
      },
    ],
    [],
  );

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ['Customer Outstanding Report', formatDate(new Date().toISOString())],
      [],
      ['Customer', 'Code', 'Phone', 'Total Purchases', 'Total Payments', 'Outstanding', 'Credit Limit', 'Last Purchase', 'Days Overdue', 'Status'],
      ...data.map((c) => [
        c.customerName,
        c.customerCode,
        c.phone,
        c.totalPurchases,
        c.totalPayments,
        c.outstandingBalance,
        c.creditLimit,
        formatDate(c.lastPurchaseDate),
        c.daysOverdue,
        c.status,
      ]),
      [],
      ['TOTALS', '', '', totals.totalPurchases, totals.totalPayments, totals.outstandingBalance, totals.creditLimit, '', '', ''],
    ];
    downloadCSV(`customer-outstanding-${formatDate(new Date().toISOString())}.csv`, rows);
    toast.success('Exported', 'Customer outstanding report downloaded.');
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Customer Outstanding Report"
        description="Track customer outstanding balances, credit limits, and overdue amounts."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => printElement('customer-outstanding')}>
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
          label="Total Outstanding"
          value={formatCurrency(totals.outstandingBalance)}
          icon={Wallet}
        />
        <StatCard
          label="Total Purchases"
          value={formatCurrency(totals.totalPurchases)}
          icon={Users}
        />
        <StatCard
          label="Total Payments"
          value={formatCurrency(totals.totalPayments)}
          icon={Wallet}
        />
        <StatCard
          label="Credit Limit Used"
          value={`${((totals.outstandingBalance / totals.creditLimit) * 100).toFixed(1)}%`}
          icon={Users}
        />
      </div>

      <div id="customer-outstanding">
        <DataTable
          columns={columns}
          data={data}
          loading={loading}
          emptyTitle="No outstanding data"
          emptyDescription="No customer outstanding balances found."
          page={1}
          pageSize={data.length}
          total={data.length}
          onPageChange={() => {}}
          getRowId={(c) => c.customerId}
          error={error}
          onRetry={retry}
        />
      </div>
    </div>
  );
}
