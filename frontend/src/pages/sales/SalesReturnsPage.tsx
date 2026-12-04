import { useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { Invoice } from '@/shared';
import { Undo2 } from 'lucide-react';
import { services } from '@/services';
import { useDataVersion } from '@/stores/dataStore';
import { toast } from '@/stores/uiStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatCurrency, formatDateTime, formatQty } from '@/lib/utils';

export function SalesReturnsPage() {
  const version = useDataVersion();
  const [rows, setRows] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<Invoice | null>(null);
  const { error, fail, retry, reloadKey } = useTableError();

  useEffect(() => {
    let live = true;
    setLoading(true);
    // listSales already includes sale_return invoices; fetch a generous page
    // and filter client-side for the returns register.
    services.invoices
      .listSales({ page: 1, pageSize: 100 })
      .then((r) => {
        if (!live) return;
        setRows(r.items.filter((i) => i.type === 'sale_return'));
      })
      .catch((e) => {
        if (live) {
          fail(e);
          toast.error('Failed to load returns');
        }
      })
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [version, reloadKey, fail]);

  const columns = useMemo<ColumnDef<Invoice, unknown>[]>(
    () => [
      {
        accessorKey: 'invoiceNumber',
        header: 'Return #',
        cell: ({ row }) => <span className="font-medium">{row.original.invoiceNumber}</span>,
      },
      {
        accessorKey: 'createdAt',
        header: 'Date / Time',
        cell: ({ row }) => formatDateTime(row.original.createdAt),
      },
      {
        accessorKey: 'customerName',
        header: 'Customer',
        cell: ({ row }) => row.original.customerName ?? 'Walk-in',
      },
      {
        id: 'items',
        header: 'Items',
        cell: ({ row }) => formatQty(row.original.lines.reduce((s, l) => s + l.quantity, 0)),
      },
      {
        accessorKey: 'subtotal',
        header: 'Refund Subtotal',
        cell: ({ row }) => (
          <span className="tabular-nums">{formatCurrency(row.original.subtotal)}</span>
        ),
      },
      {
        accessorKey: 'taxTotal',
        header: 'Tax',
        cell: ({ row }) => (
          <span className="tabular-nums">{formatCurrency(row.original.taxTotal)}</span>
        ),
      },
      {
        accessorKey: 'grandTotal',
        header: 'Refund Total',
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums">
            {formatCurrency(row.original.grandTotal)}
          </span>
        ),
      },
      {
        id: 'refundVia',
        header: 'Refund Via',
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.payments.map((p) => p.method).join(' + ') || '—'}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <Badge variant="info">{row.original.status}</Badge>,
      },
    ],
    [],
  );

  const openDetail = async (inv: Invoice) => {
    const full = await services.invoices.getById(inv.id);
    setDetail(full ?? inv);
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Returns & Refunds"
        description="Register of processed sale returns. Returned stock is restored automatically."
      />

      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        emptyTitle="No returns yet"
        emptyDescription="Process a return from Sales History to see it here."
        getRowId={(r) => r.id}
        onRowClick={(r) => void openDetail(r)}
        error={error}
        onRetry={retry}
      />

      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-w-2xl">
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Undo2 className="h-5 w-5 text-info" /> Return {detail.invoiceNumber}
                </DialogTitle>
                <DialogDescription>
                  {formatDateTime(detail.createdAt)}
                  {detail.customerName ? ` · ${detail.customerName}` : ' · Walk-in'}
                </DialogDescription>
              </DialogHeader>

              <div className="rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">Restock note:</span> quantities on
                this return were added back to stock when the return was processed.
              </div>

              <div className="max-h-64 overflow-y-auto rounded-md border">
                <table className="w-full text-sm">
                  <thead className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2">Item</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2 text-right">Unit Price</th>
                      <th className="px-3 py-2 text-right">GST</th>
                      <th className="px-3 py-2 text-right">Line Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.lines.map((l) => (
                      <tr key={l.id} className="border-b last:border-0">
                        <td className="px-3 py-2">
                          <p className="font-medium">{l.productName}</p>
                          {l.sku && <p className="text-xs text-muted-foreground">{l.sku}</p>}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {formatQty(l.quantity)} {l.unit}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {formatCurrency(l.unitPrice)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {formatQty(l.gstRate)}%
                        </td>
                        <td className="px-3 py-2 text-right font-medium tabular-nums">
                          {formatCurrency(l.total || l.unitPrice * l.quantity - l.discount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-1 rounded-md bg-muted/40 p-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="tabular-nums">{formatCurrency(detail.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tax</span>
                  <span className="tabular-nums">{formatCurrency(detail.taxTotal)}</span>
                </div>
                <Separator className="my-1" />
                <div className="flex justify-between text-base font-bold">
                  <span>Refund Total</span>
                  <span className="tabular-nums">{formatCurrency(detail.grandTotal)}</span>
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setDetail(null)}>
                  Close
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
