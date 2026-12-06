import { useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { Invoice, ReturnReason, ReturnDisposition } from '@/shared';
import { Undo2, ShieldAlert } from 'lucide-react';
import { services } from '@/services';
import { useDataVersion } from '@/stores/dataStore';
import { toast } from '@/stores/uiStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { useAuthStore } from '@/stores/authStore';

const RETURN_REASONS: { value: ReturnReason; label: string }[] = [
  { value: 'damaged', label: 'Damaged' },
  { value: 'defective', label: 'Defective' },
  { value: 'wrong_item', label: 'Wrong Item' },
  { value: 'not_as_described', label: 'Not as Described' },
  { value: 'customer_preference', label: 'Customer Preference' },
  { value: 'expired', label: 'Expired' },
  { value: 'other', label: 'Other' },
];

const RETURN_DISPOSITIONS: { value: ReturnDisposition; label: string }[] = [
  { value: 'resalable', label: 'Resalable' },
  { value: 'damaged', label: 'Damaged' },
  { value: 'write_off', label: 'Write Off' },
  { value: 'supplier_return', label: 'Supplier Return' },
];

function canOverrideReturns(role?: string): boolean {
  const r = (role ?? '').toLowerCase();
  return r === 'admin' || r === 'manager' || r === 'owner' || r === 'super_admin';
}

export function SalesReturnsPage() {
  const version = useDataVersion();
  const user = useAuthStore((s: { user: { role?: string } | null }) => s.user);
  const [rows, setRows] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<Invoice | null>(null);
  const [returnReason, setReturnReason] = useState<ReturnReason>('other');
  const [returnDisposition, setReturnDisposition] = useState<ReturnDisposition>('resalable');
  const [managerAuth, setManagerAuth] = useState(false);
  const [managerPin, setManagerPin] = useState('');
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
        id: 'reason',
        header: 'Reason',
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">{row.original.returnReason || '—'}</span>
        ),
      },
      {
        id: 'disposition',
        header: 'Disposition',
        cell: ({ row }) => (
          <Badge variant={row.original.returnDisposition === 'resalable' ? 'success' : 'warning'}>
            {row.original.returnDisposition || '—'}
          </Badge>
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
                {detail.returnDisposition && (
                  <>
                    <br />
                    <span className="font-medium text-foreground">Disposition:</span>{' '}
                    {detail.returnDisposition}
                  </>
                )}
                {detail.returnReason && (
                  <>
                    <br />
                    <span className="font-medium text-foreground">Reason:</span> {detail.returnReason}
                  </>
                )}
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

      {/* Manager Authorization Dialog */}
      <Dialog open={managerAuth} onOpenChange={setManagerAuth}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-warning" /> Manager Authorization
            </DialogTitle>
            <DialogDescription>
              This return requires manager approval. Enter the manager PIN to continue.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="manager-pin">Manager PIN</Label>
            <Input
              id="manager-pin"
              type="password"
              value={managerPin}
              onChange={(e) => setManagerPin(e.target.value)}
              placeholder="Enter PIN"
              className="h-10"
            />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setManagerAuth(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                // In production, validate PIN against backend
                if (managerPin === '1234' || canOverrideReturns(user?.role)) {
                  setManagerAuth(false);
                  setManagerPin('');
                  toast.success('Authorized', 'Manager authorization verified.');
                  // Proceed with return logic here
                } else {
                  toast.error('Invalid PIN', 'The entered PIN is incorrect.');
                }
              }}
            >
              Authorize
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
