import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { Customer } from '@/shared';
import { Download, Printer, Users, Wallet } from 'lucide-react';
import { services } from '@/services';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { StatCard } from '@/components/common/StatCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/stores/uiStore';
import { useDataVersion } from '@/stores/dataStore';
import { downloadCSV, formatCurrency, formatDate, printElement, toISODate } from '@/lib/utils';

export function CustomerReportPage() {
  const dataVersion = useDataVersion();
  const [total, setTotal] = useState(0);
  const [active, setActive] = useState(0);
  const [outstanding, setOutstanding] = useState(0);
  const [top, setTop] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);

  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await services.reports.customerReport();
      setTotal(res.total);
      setActive(res.active);
      setOutstanding(res.outstanding);
      setTop(res.top);
    } catch (e) {
        fail(e);
      toast.error('Failed to load customer report');
    } finally {
      setLoading(false);
    }
  }, [reloadKey]);

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  const columns = useMemo<ColumnDef<Customer, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Customer',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.name}</p>
            <p className="text-xs text-muted-foreground">{row.original.phone}</p>
          </div>
        ),
      },
      {
        accessorKey: 'customerCode',
        header: 'Code',
        cell: ({ row }) => <span className="tabular-nums">{row.original.customerCode}</span>,
      },
      {
        accessorKey: 'totalPurchases',
        header: 'Purchases',
        cell: ({ row }) => (
          <span className="tabular-nums">{formatCurrency(row.original.totalPurchases)}</span>
        ),
      },
      {
        accessorKey: 'outstandingBalance',
        header: () => <span className="block text-right">Outstanding</span>,
        cell: ({ row }) => (
          <span
            className={
              'block text-right tabular-nums ' +
              (row.original.outstandingBalance > 0
                ? 'font-medium text-destructive'
                : 'text-muted-foreground')
            }
          >
            {formatCurrency(row.original.outstandingBalance)}
          </span>
        ),
      },
      {
        accessorKey: 'lastPurchaseAt',
        header: 'Last Purchase',
        cell: ({ row }) => formatDate(row.original.lastPurchaseAt),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) =>
          row.original.status === 'active' ? (
            <Badge variant="success">Active</Badge>
          ) : (
            <Badge variant="secondary">Inactive</Badge>
          ),
      },
    ],
    [],
  );

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ['Top Customers'],
      [],
      ['Name', 'Code', 'Phone', 'Purchases', 'Outstanding', 'Last Purchase', 'Status'],
      ...top.map((c) => [
        c.name,
        c.customerCode,
        c.phone,
        c.totalPurchases,
        c.outstandingBalance,
        c.lastPurchaseAt ? formatDate(c.lastPurchaseAt) : '',
        c.status,
      ]),
    ];
    downloadCSV(`customer-report-${toISODate(new Date())}.csv`, rows);
    toast.success('CSV exported');
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Customer Report"
        description="Customer base and outstanding balances."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={loading}>
              <Download className="mr-1.5 h-4 w-4" />
              Export CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => printElement('customer-report-print')}
            >
              <Printer className="mr-1.5 h-4 w-4" />
              Print
            </Button>
          </>
        }
      />

      <div id="customer-report-print">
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
                label="Total customers"
                value={total}
                icon={Users}
                hint="Registered customers"
              />
              <StatCard
                label="Active customers"
                value={active}
                hint={`${total - active} inactive`}
              />
              <StatCard
                label="Outstanding receivable"
                value={formatCurrency(outstanding)}
                icon={Wallet}
                hint="Customer khata balances"
              />
            </div>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Top customers by purchases</CardTitle>
              </CardHeader>
              <CardContent>
                <DataTable columns={columns} data={top} dense emptyTitle="No customers" 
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
