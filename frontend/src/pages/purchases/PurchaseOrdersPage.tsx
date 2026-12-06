import { useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { FileText, PackageCheck, Plus, Trash2 } from 'lucide-react';
import type { InvoiceLine, Product, PurchaseOrder } from '@/shared';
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
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatCurrency, formatDate, formatDateTime, formatQty } from '@/lib/utils';

const PAGE_SIZE = 15;

type PoStatus = PurchaseOrder['status'];
type BadgeVariant = NonNullable<BadgeProps['variant']>;

const PO_STATUS: Record<PoStatus, { label: string; variant: BadgeVariant }> = {
  draft: { label: 'Draft', variant: 'secondary' },
  pending: { label: 'Pending', variant: 'info' },
  approved: { label: 'Approved', variant: 'success' },
  partial: { label: 'Partial', variant: 'warning' },
  received: { label: 'Received', variant: 'success' },
  cancelled: { label: 'Cancelled', variant: 'destructive' },
};

const STATUS_TABS: { value: string; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'draft', label: 'Draft' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'partial', label: 'Partial' },
  { value: 'received', label: 'Received' },
  { value: 'cancelled', label: 'Cancelled' },
];

function StatusBadge({ status }: { status: PoStatus }) {
  const s = PO_STATUS[status];
  return <Badge variant={s.variant}>{s.label}</Badge>;
}

const columns: ColumnDef<PurchaseOrder>[] = [
  {
    accessorKey: 'poNumber',
    header: 'PO #',
    cell: ({ row }) => (
      <div>
        <p className="font-medium">{row.original.poNumber}</p>
        <p className="text-xs text-muted-foreground">{formatDateTime(row.original.createdAt)}</p>
      </div>
    ),
  },
  {
    accessorKey: 'supplierName',
    header: 'Supplier',
    cell: ({ row }) => <span className="font-medium">{row.original.supplierName}</span>,
  },
  {
    accessorKey: 'expectedAt',
    header: 'Expected',
    cell: ({ row }) => formatDate(row.original.expectedAt),
  },
  {
    id: 'items',
    header: 'Items',
    cell: ({ row }) => <span className="tabular-nums">{row.original.lines.length}</span>,
  },
  {
    accessorKey: 'subtotal',
    header: () => <span className="block text-right">Subtotal</span>,
    cell: ({ row }) => (
      <span className="block text-right tabular-nums">{formatCurrency(row.original.subtotal)}</span>
    ),
  },
  {
    accessorKey: 'taxTotal',
    header: () => <span className="block text-right">Tax</span>,
    cell: ({ row }) => (
      <span className="block text-right tabular-nums">{formatCurrency(row.original.taxTotal)}</span>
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
    accessorKey: 'status',
    header: 'Status',
    cell: ({ row }) => <StatusBadge status={row.original.status} />,
  },
];

interface LineDraft {
  productId: string;
  productName: string;
  unit: string;
  quantity: string;
  unitPrice: string;
  gstRate: number;
}

function emptyLine(): LineDraft {
  return { productId: '', productName: '', unit: 'pcs', quantity: '1', unitPrice: '0', gstRate: 0 };
}

export function PurchaseOrdersPage() {
  const version = useDataVersion();
  const [status, setStatus] = useState<string>('all');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PagedResult<PurchaseOrder> | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<PurchaseOrder | null>(null);
  const [receiving, setReceiving] = useState(false);
  const [newOpen, setNewOpen] = useState(false);

  const { error, fail, retry, reloadKey } = useTableError();

  useEffect(() => {
    let live = true;
    setLoading(true);
    services.purchases
      .orders({ status: status === 'all' ? undefined : status, page })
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
  }, [status, page, version, reloadKey]);

  const markReceived = async () => {
    if (!selected) return;
    setReceiving(true);
    try {
      await services.purchases.receiveGoods(selected.id);
      toast.success('Goods received', `${selected.poNumber} marked as received and stock updated.`);
      setSelected(null);
    } catch {
      toast.error('Failed to receive goods', 'Please try again.');
    } finally {
      setReceiving(false);
    }
  };

  const canReceive =
    selected !== null &&
    (selected.status === 'draft' || selected.status === 'pending' || selected.status === 'approved' || selected.status === 'partial');

  return (
    <div className="page-container">
      <PageHeader
        title="Purchase Orders"
        description="Create and track purchase orders to your suppliers."
        actions={
          <Button onClick={() => setNewOpen(true)}>
            <Plus className="h-4 w-4" /> New Purchase Order
          </Button>
        }
      />

      <Tabs
        value={status}
        onValueChange={(v) => {
          setStatus(v);
          setPage(1);
        }}
        className="mb-4"
      >
        <TabsList className="flex-wrap">
          {STATUS_TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value}>
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <DataTable
        columns={columns}
        data={result?.items ?? []}
        loading={loading}
        emptyTitle="No purchase orders"
        emptyDescription="Create a purchase order to start buying stock from suppliers."
        page={page}
        pageSize={PAGE_SIZE}
        total={result?.total ?? 0}
        onPageChange={setPage}
        onRowClick={setSelected}
        getRowId={(r) => r.id}
      
        error={error}
        onRetry={retry}/>

      {/* ── PO detail dialog ─────────────────────────────────────────────── */}
      <Dialog open={selected !== null} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-3xl">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  {selected.poNumber}
                  <StatusBadge status={selected.status} />
                </DialogTitle>
                <DialogDescription>
                  Supplier: {selected.supplierName} · Created {formatDateTime(selected.createdAt)}
                  {selected.expectedAt ? ` · Expected ${formatDate(selected.expectedAt)}` : ''}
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
                    </tr>
                  </thead>
                  <tbody>
                    {selected.lines.map((l: InvoiceLine) => (
                      <tr key={l.id} className="border-b last:border-0">
                        <td className="px-3 py-2">
                          <p className="font-medium">{l.productName}</p>
                          <p className="text-xs text-muted-foreground">{l.sku ?? l.unit}</p>
                        </td>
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
                    toast.info(
                      'Not available yet',
                      'Purchase invoice creation from a PO is not wired yet.',
                    );
                  }}
                >
                  <FileText className="h-4 w-4" /> Create Invoice
                </Button>
                <Button onClick={markReceived} disabled={!canReceive} loading={receiving}>
                  <PackageCheck className="h-4 w-4" /> Mark Received
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* ── New PO dialog ────────────────────────────────────────────────── */}
      <NewPurchaseOrderDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        onCreated={() => {
          setPage(1);
          setStatus('all');
        }}
      />
    </div>
  );
}

function NewPurchaseOrderDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onCreated: () => void;
}) {
  const version = useDataVersion();
  const [suppliers, setSuppliers] = useState<{ id: string; name: string }[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [supplierId, setSupplierId] = useState('');
  const [expectedAt, setExpectedAt] = useState('');
  const [lines, setLines] = useState<LineDraft[]>([emptyLine()]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    let live = true;
    services.suppliers
      .list({ page: 1 })
      .then((r) => live && setSuppliers(r.items.map((s) => ({ id: s.id, name: s.name }))));
    services.products.list({ page: 1, pageSize: 100 }).then((r) => live && setProducts(r.items));
    return () => {
      live = false;
    };
  }, [open, version]);

  const totals = useMemo(() => {
    let subtotal = 0;
    let tax = 0;
    for (const l of lines) {
      const qty = Number(l.quantity) || 0;
      const price = Number(l.unitPrice) || 0;
      subtotal += qty * price;
      tax += (qty * price * l.gstRate) / 100;
    }
    return { subtotal, tax, grand: subtotal + tax };
  }, [lines]);

  const setLine = (i: number, patch: Partial<LineDraft>) =>
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));

  const pickProduct = (i: number, productId: string) => {
    const p = products.find((x) => x.id === productId);
    if (!p) return;
    setLine(i, {
      productId: p.id,
      productName: p.name,
      unit: p.unit,
      unitPrice: String(p.purchasePrice),
      gstRate: p.gstRate,
    });
  };

  const valid =
    supplierId !== '' && lines.some((l) => l.productId !== '' && (Number(l.quantity) || 0) > 0);

  const submit = async () => {
    if (!valid || saving) return;
    const supplier = suppliers.find((s) => s.id === supplierId);
    if (!supplier) return;
    setSaving(true);
    try {
      const poLines: InvoiceLine[] = lines
        .filter((l) => l.productId !== '' && (Number(l.quantity) || 0) > 0)
        .map((l, i) => {
          const qty = Number(l.quantity);
          const price = Number(l.unitPrice) || 0;
          const taxable = qty * price;
          const taxAmt = (taxable * l.gstRate) / 100;
          return {
            id: `po-line-${Date.now()}-${i}`,
            productId: l.productId,
            productName: l.productName,
            quantity: qty,
            unit: l.unit,
            unitPrice: price,
            discount: 0,
            gstRate: l.gstRate,
            total: Math.round((taxable + taxAmt) * 100) / 100,
          };
        });
      await services.purchases.createOrder({
        supplierId,
        supplierName: supplier.name,
        expectedAt: expectedAt || undefined,
        lines: poLines,
        subtotal: Math.round(totals.subtotal * 100) / 100,
        taxTotal: Math.round(totals.tax * 100) / 100,
        discountTotal: 0,
        grandTotal: Math.round(totals.grand * 100) / 100,
      });
      toast.success('Purchase order created', 'The new PO has been saved as a draft.');
      onOpenChange(false);
      onCreated();
      setSupplierId('');
      setExpectedAt('');
      setLines([emptyLine()]);
    } catch {
      toast.error('Failed to create purchase order');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>New Purchase Order</DialogTitle>
          <DialogDescription>Create a draft purchase order for a supplier.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Supplier *</Label>
            <Select value={supplierId} onValueChange={setSupplierId}>
              <SelectTrigger>
                <SelectValue placeholder="Select supplier" />
              </SelectTrigger>
              <SelectContent>
                {suppliers.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Expected date</Label>
            <Input type="date" value={expectedAt} onChange={(e) => setExpectedAt(e.target.value)} />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Line items</Label>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setLines((prev) => [...prev, emptyLine()])}
            >
              <Plus className="h-3.5 w-3.5" /> Add line
            </Button>
          </div>

          <div className="space-y-2">
            {lines.map((l, i) => (
              <div
                key={i}
                className="grid grid-cols-[1fr_1fr_28px] items-end gap-2 rounded-md border p-2 sm:grid-cols-[1fr_72px_96px_72px_28px]"
              >
                <div className="col-span-2 space-y-1 sm:col-span-1">
                  <Label className="text-xs text-muted-foreground">Product</Label>
                  <Select value={l.productId} onValueChange={(v) => pickProduct(i, v)}>
                    <SelectTrigger className="h-8">
                      <SelectValue placeholder="Select product" />
                    </SelectTrigger>
                    <SelectContent>
                      {products.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name} — {formatCurrency(p.purchasePrice)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Qty</Label>
                  <Input
                    type="number"
                    min={0}
                    step="any"
                    className="h-8 tabular-nums"
                    value={l.quantity}
                    onChange={(e) => setLine(i, { quantity: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Price</Label>
                  <Input
                    type="number"
                    min={0}
                    step="any"
                    className="h-8 tabular-nums"
                    value={l.unitPrice}
                    onChange={(e) => setLine(i, { unitPrice: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">GST %</Label>
                  <Input
                    type="number"
                    min={0}
                    className="h-8 tabular-nums"
                    value={String(l.gstRate)}
                    onChange={(e) => setLine(i, { gstRate: Number(e.target.value) || 0 })}
                  />
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="col-span-2 h-8 w-7 justify-self-end sm:col-span-1"
                  disabled={lines.length <= 1}
                  onClick={() => setLines((prev) => prev.filter((_, idx) => idx !== i))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-1 rounded-md bg-muted/40 p-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Subtotal</span>
            <span className="tabular-nums">{formatCurrency(totals.subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Tax</span>
            <span className="tabular-nums">{formatCurrency(totals.tax)}</span>
          </div>
          <div className="flex justify-between font-semibold">
            <span>Total</span>
            <span className="tabular-nums">{formatCurrency(totals.grand)}</span>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={!valid} loading={saving}>
            Create Purchase Order
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
