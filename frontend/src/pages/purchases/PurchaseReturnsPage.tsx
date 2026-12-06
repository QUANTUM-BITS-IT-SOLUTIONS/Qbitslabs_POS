import { useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { Invoice, InvoiceLine, ReturnDisposition } from '@/shared';
import { services } from '@/services';
import { useDataVersion } from '@/stores/dataStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatCurrency, formatDateTime, formatQty } from '@/lib/utils';

const PAGE_SIZE = 15;

const RETURN_DISPOSITIONS: { value: ReturnDisposition; label: string }[] = [
  { value: 'resalable', label: 'Resalable' },
  { value: 'damaged', label: 'Damaged' },
  { value: 'write_off', label: 'Write Off' },
  { value: 'supplier_return', label: 'Return to Supplier' },
];

export function PurchaseReturnsPage() {
  const version = useDataVersion();
  const [returns, setReturns] = useState<Invoice[] | null>(null);
  const [page, setPage] = useState(1);
  const [supplierNames, setSupplierNames] = useState<Map<string, string>>(new Map());
  const [selected, setSelected] = useState<Invoice | null>(null);

  const { error, fail, retry, reloadKey } = useTableError();

  useEffect(() => {
    let live = true;
    services.purchases
      .returns()
      .then((r) => live && setReturns(r))
      .catch((e) => {
        fail(e);
        live && setReturns([])
      });
    return () => {
      live = false;
    };
  }, [version, reloadKey]);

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

  const sorted = useMemo(
    () => [...(returns ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [returns],
  );
  const pageItems = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const columns = useMemo<ColumnDef<Invoice>[]>(
    () => [
      {
        accessorKey: 'invoiceNumber',
        header: 'PRET #',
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
        id: 'qty',
        header: 'Qty returned',
        cell: ({ row }) => (
          <span className="tabular-nums">
            {formatQty(row.original.lines.reduce((s, l) => s + l.quantity, 0))}
          </span>
        ),
      },
      {
        accessorKey: 'returnDisposition',
        header: 'Disposition',
        cell: ({ row }) => {
          const disp = row.original.returnDisposition;
          const label = RETURN_DISPOSITIONS.find((d) => d.value === disp)?.label || disp;
          return <Badge variant="outline">{label}</Badge>;
        },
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
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <Badge variant="success">{row.original.status}</Badge>,
      },
    ],
    [supplierNames],
  );

  return (
    <div className="page-container">
      <PageHeader
        title="Purchase Returns"
        description="Goods returned to suppliers against purchase invoices."
      />

      <DataTable
        columns={columns}
        data={pageItems}
        loading={returns === null}
        emptyTitle="No purchase returns"
        emptyDescription="Purchase returns will appear here once recorded."
        page={page}
        pageSize={PAGE_SIZE}
        total={sorted.length}
        onPageChange={setPage}
        onRowClick={setSelected}
        getRowId={(r) => r.id}
      
        error={error}
        onRetry={retry}/>

      <Dialog open={selected !== null} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-2xl">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  {selected.invoiceNumber}
                  <Badge variant="success">{selected.status}</Badge>
                </DialogTitle>
                <DialogDescription>
                  Supplier:{' '}
                  {selected.supplierId
                    ? (supplierNames.get(selected.supplierId) ?? 'Unknown supplier')
                    : '—'}{' '}
                  · {formatDateTime(selected.createdAt)}
                  {selected.originalInvoiceId && (
                    <> · Original: {selected.originalInvoiceId}</>
                  )}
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
                      <th className="px-3 py-2 text-right">Amount</th>
                      <th className="px-3 py-2">Reason</th>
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
                        <td className="px-3 py-2 text-right font-medium tabular-nums">
                          {formatCurrency(l.total)}
                        </td>
                        <td className="px-3 py-2 text-xs text-muted-foreground">
                          {l.discountReason || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Return Reason</span>
                  <span className="font-medium">{selected.returnReason || '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Disposition</span>
                  <span>{
                    RETURN_DISPOSITIONS.find((d) => d.value === selected.returnDisposition)
                      ?.label || selected.returnDisposition || '—'
                  }</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="tabular-nums">{formatCurrency(selected.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tax</span>
                  <span className="tabular-nums">{formatCurrency(selected.taxTotal)}</span>
                </div>
                <div className="flex justify-between border-t pt-1 text-base font-semibold">
                  <span>Total returned</span>
                  <span className="tabular-nums">{formatCurrency(selected.grandTotal)}</span>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
