import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { Supplier } from '@/shared';
import { Download, HandCoins, Printer, Truck, Users } from 'lucide-react';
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

export function SupplierReportPage() {
  const dataVersion = useDataVersion();
  const [total, setTotal] = useState(0);
  const [active, setActive] = useState(0);
  const [payable, setPayable] = useState(0);
  const [top, setTop] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);

  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await services.reports.supplierReport();
      setTotal(res.total);
      setActive(res.active);
      setPayable(res.payable);
      setTop(res.top);
    } catch (e) {
        fail(e);
      toast.error('Failed to load supplier report');
    } finally {
      setLoading(false);
    }
  }, [reloadKey]);

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  const columns = useMemo<ColumnDef<Supplier, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Supplier',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.name}</p>
            <p className="text-xs text-muted-foreground">{row.original.phone}</p>
          </div>
        ),
      },
      {
        accessorKey: 'supplierCode',
        header: 'Code',
        cell: ({ row }) => <span className="tabular-nums">{row.original.supplierCode}</span>,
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
        header: () => <span className="block text-right">Payable</span>,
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
      ['Top Suppliers'],
      [],
      ['Name', 'Code', 'Phone', 'Purchases', 'Payable', 'Last Purchase', 'Status'],
      ...top.map((s) => [
        s.name,
        s.supplierCode,
        s.phone,
        s.totalPurchases,
        s.outstandingBalance,
        s.lastPurchaseAt ? formatDate(s.lastPurchaseAt) : '',
        s.status,
      ]),
    ];
    downloadCSV(`supplier-report-${toISODate(new Date())}.csv`, rows);
    toast.success('CSV exported');
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Supplier Report"
        description="Supplier base and payable balances."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={loading}>
              <Download className="mr-1.5 h-4 w-4" />
              Export CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => printElement('supplier-report-print')}
            >
              <Printer className="mr-1.5 h-4 w-4" />
              Print
            </Button>
          </>
        }
      />

      <div id="supplier-report-print">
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
                label="Total suppliers"
                value={total}
                icon={Truck}
                hint="Registered suppliers"
              />
              <StatCard
                label="Active suppliers"
                value={active}
                icon={Users}
                hint={`${total - active} inactive`}
              />
              <StatCard
                label="Outstanding payable"
                value={formatCurrency(payable)}
                icon={HandCoins}
                hint="Amounts owed to suppliers"
              />
            </div>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Top suppliers by purchases</CardTitle>
              </CardHeader>
              <CardContent>
                <DataTable columns={columns} data={top} dense emptyTitle="No suppliers" 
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
