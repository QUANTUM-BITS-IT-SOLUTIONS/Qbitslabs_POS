import { useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { RotateCcw } from 'lucide-react';
import type { Invoice, InvoiceLine } from '@/shared';
import { services } from '@/services';
import type { PagedResult } from '@/services/interfaces';
import { useDataVersion } from '@/stores/dataStore';
import { toast } from '@/stores/uiStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { formatCurrency, formatDateTime, formatQty } from '@/lib/utils';

const PAGE_SIZE = 15;

type BadgeVariant = NonNullable<BadgeProps['variant']>;

const INV_STATUS: Record<string, { label: string; variant: BadgeVariant }> = {
  completed: { label: 'Completed', variant: 'success' },
  held: { label: 'Held', variant: 'warning' },
  returned: { label: 'Returned', variant: 'destructive' },
  cancelled: { label: 'Cancelled', variant: 'secondary' },
};

function StatusBadge({ status }: { status: string }) {
  const s = INV_STATUS[status] ?? { label: status, variant: 'secondary' as BadgeVariant };
  return <Badge variant={s.variant}>{s.label}</Badge>;
}

function paymentTerms(inv: Invoice): string {
  const methods = inv.payments.map((p) => p.method);
  if (methods.length === 0) return '—';
  const labels: Record<string, string> = {
    cash: 'Cash',
    card: 'Card',
    upi: 'UPI',
    wallet: 'Wallet',
    credit: 'Credit',
    split: 'Split',
  };
  return methods.map((m) => labels[m] ?? m).join(' + ');
}

export function PurchaseInvoicesPage() {
  const version = useDataVersion();
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PagedResult<Invoice> | null>(null);
  const [loading, setLoading] = useState(true);
  const [supplierNames, setSupplierNames] = useState<Map<string, string>>(new Map());
  const [selected, setSelected] = useState<Invoice | null>(null);
  const [returnOpen, setReturnOpen] = useState(false);

  const { error, fail, retry, reloadKey } = useTableError();

  useEffect(() => {
    let live = true;
    setLoading(true);
    services.purchases
      .invoices({ page })
      .then((r) => {
        if (!live) return;
        setResult(r);
        setLoading(false);
      })
      .catch((e) => {
        fail(e);
        if (live) {
          setResult({ items: [], total: 0, page, pageSize: PAGE_SIZE });
          setLoading(false);
        }
      });
    return () => {
      live = false;
    };
  }, [page, version, reloadKey]);

  useEffect(() => {
    let live = true;
    services.suppliers.list({ page: 1 }).then((r) => {
      if (!live) return;
      setSupplierNames(new Map(r.items.map((s) => [s.id, s.name])));
    });
    return () => {
      live = false;
    };
  }, [version]);

  const columns = useMemo<ColumnDef<Invoice>[]>(
    () => [
      {
        accessorKey: 'invoiceNumber',
        header: 'PINV #',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.invoiceNumber}</p>
            <p className="text-xs text-muted-foreground">
              {formatDateTime(row.original.createdAt)}
            </p>
          </div>
        ),
      },
      {
        id: 'supplier',
        header: 'Supplier',
        cell: ({ row }) => (
          <span className="font-medium">
            {row.original.supplierId
              ? (supplierNames.get(row.original.supplierId) ?? 'Unknown supplier')
              : '—'}
          </span>
        ),
      },
      {
        id: 'items',
        header: 'Items',
        cell: ({ row }) => <span className="tabular-nums">{row.original.lines.length}</span>,
      },
      {
        id: 'taxable',
        header: () => <span className="block text-right">Taxable</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {formatCurrency(row.original.grandTotal - row.original.taxTotal)}
          </span>
        ),
      },
      {
        accessorKey: 'taxTotal',
        header: () => <span className="block text-right">Tax</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {formatCurrency(row.original.taxTotal)}
          </span>
        ),
      },
      {
        accessorKey: 'discountTotal',
        header: () => <span className="block text-right">Discount</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums text-success">
            -{formatCurrency(row.original.discountTotal)}
          </span>
        ),
      },
      {
        accessorKey: 'grandTotal',
        header: () => <span className="block text-right">Total</span>,
        cell: ({ row }) => (
          <span className="block text-right font-semibold tabular-nums">
            {formatCurrency(row.original.grandTotal)}
          </span>
        ),
      },
      {
        id: 'paymentStatus',
        header: 'Payment Status',
        cell: ({ row }) => {
 const isPaid = row.original.payments.length > 0 && row.original.payments.some((p) => p.method !== 'credit');
 return isPaid ? (
 <Badge variant="success">Paid</Badge>
 ) : (
 <Badge variant="warning">Pending</Badge>
 );
        },
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
    ],
    [supplierNames],
  );

  return (
    <div className="page-container">
      <PageHeader
        title="Purchase Invoices"
        description="Supplier invoices received against purchase orders."
      />

      <DataTable
        columns={columns}
        data={result?.items ?? []}
        loading={loading}
        emptyTitle="No purchase invoices"
        emptyDescription="Purchase invoices appear here when goods are billed by suppliers."
        page={page}
        pageSize={PAGE_SIZE}
        total={result?.total ?? 0}
        onPageChange={setPage}
        onRowClick={setSelected}
        getRowId={(r) => r.id}
      
        error={error}
        onRetry={retry}/>

      {/* ── Invoice detail dialog ────────────────────────────────────────── */}
      <Dialog open={selected !== null} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-3xl">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  {selected.invoiceNumber}
                  <StatusBadge status={selected.status} />
                </DialogTitle>
                <DialogDescription>
                  Supplier:{' '}
                  {selected.supplierId
                    ? (supplierNames.get(selected.supplierId) ?? 'Unknown supplier')
                    : '—'}{' '}
                  · {formatDateTime(selected.createdAt)}
                </DialogDescription>
              </DialogHeader>

              <div className="max-h-[50vh] overflow-y-auto rounded-md border">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="px-3 py-2">Product</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2 text-right">Rate</th>
                      <th className="px-3 py-2 text-right">GST</th>
                      <th className="px-3 py-2 text-right">Discount</th>
                      <th className="px-3 py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.lines.map((l: InvoiceLine) => (
                      <tr key={l.id} className="border-b last:border-0">
                        <td className="px-3 py-2 font-medium">{l.productName}</td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {formatQty(l.quantity)} {l.unit}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {formatCurrency(l.unitPrice)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{l.gstRate}%</td>
                        <td className="px-3 py-2 text-right tabular-nums text-success">
                          -{formatCurrency(l.discount)}
                        </td>
                        <td className="px-3 py-2 text-right font-medium tabular-nums">
                          {formatCurrency(l.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="tabular-nums">{formatCurrency(selected.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tax</span>
                  <span className="tabular-nums">{formatCurrency(selected.taxTotal)}</span>
                </div>
                <div className="flex justify-between border-t pt-1 text-base font-semibold">
                  <span>Total</span>
                  <span className="tabular-nums">{formatCurrency(selected.grandTotal)}</span>
                </div>
              </div>

              <DialogFooter className="gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setSelected(null);
                    setReturnOpen(true);
                  }}
                >
                  <RotateCcw className="h-4 w-4" /> Record Purchase Return
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Purchase return dialog ───────────────────────────────────────── */}
      <PurchaseReturnDialog
        invoice={returnOpen ? selected : null}
        open={returnOpen}
        onOpenChange={(o) => {
          setReturnOpen(o);
          if (!o) setSelected(null);
        }}
      />
    </div>
  );
}

function PurchaseReturnDialog({
  invoice,
  open,
  onOpenChange,
}: {
  invoice: Invoice | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const [qtys, setQtys] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (invoice) {
      const init: Record<string, string> = {};
      for (const l of invoice.lines) init[l.id] = '0';
      setQtys(init);
    }
  }, [invoice, open]);

  const lines = invoice?.lines ?? [];
  const hasSelection = lines.some((l) => (Number(qtys[l.id]) || 0) > 0);

  const totals = useMemo(() => {
    let subtotal = 0;
    let tax = 0;
    for (const l of lines) {
      const qty = Math.min(Number(qtys[l.id]) || 0, l.quantity);
      if (qty <= 0) continue;
      const taxable = l.unitPrice * qty - (l.discount * qty) / l.quantity;
      subtotal += taxable;
      tax += (taxable * l.gstRate) / 100;
    }
    return { subtotal, tax, grand: subtotal + tax };
  }, [lines, qtys]);

  const submit = async () => {
    if (!invoice || !hasSelection || saving) return;
    setSaving(true);
    try {
      const retLines = lines
        .map((l) => ({ lineId: l.id, quantity: Math.min(Number(qtys[l.id]) || 0, l.quantity) }))
        .filter((r) => r.quantity > 0);
      await services.purchases.createReturn(invoice.id, retLines);
      toast.success('Purchase return recorded', `${invoice.invoiceNumber} return created.`);
      onOpenChange(false);
    } catch {
      toast.error('Failed to record purchase return');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Record Purchase Return</DialogTitle>
          <DialogDescription>
            {invoice ? `Select quantities to return from ${invoice.invoiceNumber}.` : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[50vh] overflow-y-auto rounded-md border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-3 py-2">Product</th>
                <th className="px-3 py-2 text-right">Billed</th>
                <th className="px-3 py-2 text-right">Return qty</th>
                <th className="px-3 py-2 text-right">Rate</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.id} className="border-b last:border-0">
                  <td className="px-3 py-2 font-medium">{l.productName}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {formatQty(l.quantity)} {l.unit}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <Input
                      type="number"
                      min={0}
                      max={l.quantity}
                      step="any"
                      className="ml-auto h-8 w-24 text-right tabular-nums"
                      value={qtys[l.id] ?? '0'}
                      onChange={(e) => setQtys((prev) => ({ ...prev, [l.id]: e.target.value }))}
                    />
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {formatCurrency(l.unitPrice)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="space-y-1 rounded-md bg-muted/40 p-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Return subtotal</span>
            <span className="tabular-nums">{formatCurrency(totals.subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Tax</span>
            <span className="tabular-nums">{formatCurrency(totals.tax)}</span>
          </div>
          <div className="flex justify-between font-semibold">
            <span>Total credit</span>
            <span className="tabular-nums">{formatCurrency(totals.grand)}</span>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={!hasSelection} loading={saving}>
            <RotateCcw className="h-4 w-4" /> Create Return
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
