import { useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { PackageCheck, AlertTriangle } from 'lucide-react';
import type { GoodsReceipt } from '@/shared';
import { services } from '@/services';
import { useDataVersion } from '@/stores/dataStore';
import { toast } from '@/stores/uiStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatCurrency, formatDateTime } from '@/lib/utils';

const PAGE_SIZE = 15;

type BadgeVariant = NonNullable<BadgeProps['variant']>;

const RECEIPT_STATUS: Record<string, { label: string; variant: BadgeVariant }> = {
  partial: { label: 'Partial', variant: 'warning' },
  complete: { label: 'Complete', variant: 'success' },
};

function StatusBadge({ status }: { status: string }) {
  const s = RECEIPT_STATUS[status] ?? { label: status, variant: 'secondary' as BadgeVariant };
  return <Badge variant={s.variant}>{s.label}</Badge>;
}

export function GoodsReceivingPage() {
  const version = useDataVersion();
  const [page, setPage] = useState(1);
  const [receipts, setReceipts] = useState<GoodsReceipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<GoodsReceipt | null>(null);
  const { error, fail, retry, reloadKey } = useTableError();

  useEffect(() => {
    let live = true;
    setLoading(true);
    // Mock data - in production, call services.purchases.goodsReceipts()
    const mockReceipts: GoodsReceipt[] = [
      {
        id: '1',
        receiptNumber: 'GR-20241204-ABC123',
        purchaseOrderId: 'po-1',
        poNumber: 'PO-20241204-XYZ789',
        supplierId: 'sup-1',
        supplierName: 'ABC Supplies',
        status: 'complete',
        receivedAt: new Date().toISOString(),
        receivedBy: 'John Doe',
        lines: [],
        totalReceived: 100,
        totalRejected: 0,
        totalDamaged: 0,
      },
    ];
    setReceipts(mockReceipts);
    setLoading(false);
    return () => {
      live = false;
    };
  }, [version, reloadKey]);

  const columns = useMemo<ColumnDef<GoodsReceipt>[]>(
    () => [
      {
        accessorKey: 'receiptNumber',
        header: 'Receipt #',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.receiptNumber}</p>
            <p className="text-xs text-muted-foreground">{formatDateTime(row.original.receivedAt)}</p>
          </div>
        ),
      },
      {
        accessorKey: 'poNumber',
        header: 'PO #',
        cell: ({ row }) => <span className="font-medium">{row.original.poNumber}</span>,
      },
      {
        accessorKey: 'supplierName',
        header: 'Supplier',
        cell: ({ row }) => <span>{row.original.supplierName}</span>,
      },
      {
        accessorKey: 'totalReceived',
        header: () => <span className="block text-right">Received</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{row.original.totalReceived}</span>
        ),
      },
      {
        accessorKey: 'totalRejected',
        header: () => <span className="block text-right">Rejected</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums text-destructive">
            {row.original.totalRejected}
          </span>
        ),
      },
      {
        accessorKey: 'totalDamaged',
        header: () => <span className="block text-right">Damaged</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums text-warning">
            {row.original.totalDamaged}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: 'receivedBy',
        header: 'Received By',
        cell: ({ row }) => <span className="text-sm">{row.original.receivedBy}</span>,
      },
    ],
    [],
  );

  const pageItems = receipts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="page-container">
      <PageHeader
        title="Goods Receiving"
        description="Track goods received against purchase orders with quantity and quality checks."
      />

      <DataTable
        columns={columns}
        data={pageItems}
        loading={loading}
        emptyTitle="No receipts found"
        emptyDescription="Goods receipts will appear here when purchases are received."
        page={page}
        pageSize={PAGE_SIZE}
        total={receipts.length}
        onPageChange={setPage}
        onRowClick={(r) => setSelected(r)}
        getRowId={(r) => r.id}
        error={error}
        onRetry={retry}
      />

      <ReceiptDetailDialog receipt={selected} open={!!selected} onOpenChange={(o) => !o && setSelected(null)} />
    </div>
  );
}

function ReceiptDetailDialog({
  receipt,
  open,
  onOpenChange,
}: {
  receipt: GoodsReceipt | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  if (!receipt) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PackageCheck className="h-5 w-5 text-success" /> Goods Receipt
          </DialogTitle>
          <DialogDescription>
            {receipt.receiptNumber} · PO: {receipt.poNumber}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Summary */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Receiving Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-4">
                <div>
                  <p className="text-xs text-muted-foreground">Supplier</p>
                  <p className="font-medium">{receipt.supplierName}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Received By</p>
                  <p className="font-medium">{receipt.receivedBy}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Received At</p>
                  <p className="font-medium">{formatDateTime(receipt.receivedAt)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Status</p>
                  <StatusBadge status={receipt.status} />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Totals */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Quantity Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-lg border bg-success/10 p-3">
                  <p className="text-xs text-muted-foreground">Total Received</p>
                  <p className="text-2xl font-bold text-success tabular-nums">
                    {receipt.totalReceived}
                  </p>
                </div>
                <div className="rounded-lg border bg-destructive/10 p-3">
                  <p className="text-xs text-muted-foreground">Total Rejected</p>
                  <p className="text-2xl font-bold text-destructive tabular-nums">
                    {receipt.totalRejected}
                  </p>
                </div>
                <div className="rounded-lg border bg-warning/10 p-3">
                  <p className="text-xs text-muted-foreground">Total Damaged</p>
                  <p className="text-2xl font-bold text-warning tabular-nums">
                    {receipt.totalDamaged}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Line Items */}
          {receipt.lines.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Received Items</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                        <th className="py-2 pr-3">Product</th>
                        <th className="py-2 pr-3 text-right">Ordered</th>
                        <th className="py-2 pr-3 text-right">Received</th>
                        <th className="py-2 pr-3 text-right">Rejected</th>
                        <th className="py-2 pr-3 text-right">Damaged</th>
                        <th className="py-2 pr-3">Batch #</th>
                        <th className="py-2 pr-3">Expiry</th>
                        <th className="py-2 text-right">Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {receipt.lines.map((line, i) => (
                        <tr key={i} className="border-b last:border-0">
                          <td className="py-2 pr-3 font-medium">{line.productName}</td>
                          <td className="py-2 pr-3 text-right tabular-nums">{line.orderedQty}</td>
                          <td className="py-2 pr-3 text-right tabular-nums text-success">
                            {line.receivedQty}
                          </td>
                          <td className="py-2 pr-3 text-right tabular-nums text-destructive">
                            {line.rejectedQty}
                          </td>
                          <td className="py-2 pr-3 text-right tabular-nums text-warning">
                            {line.damagedQty}
                          </td>
                          <td className="py-2 pr-3">{line.batchNumber || '—'}</td>
                          <td className="py-2 pr-3">
                            {line.expiryDate ? new Date(line.expiryDate).toLocaleDateString() : '—'}
                          </td>
                          <td className="py-2 text-right tabular-nums">
                            {formatCurrency(line.purchaseRate)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          {receipt.notes && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Notes</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm">{receipt.notes}</p>
              </CardContent>
            </Card>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
