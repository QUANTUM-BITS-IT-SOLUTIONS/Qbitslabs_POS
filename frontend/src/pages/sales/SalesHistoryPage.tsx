import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { Invoice, InvoiceLine, Store, Terminal } from '@/shared';
import { Download, Printer, RotateCcw } from 'lucide-react';
import { services } from '@/services';
import { toast } from '@/stores/uiStore';
import { useDataVersion } from '@/stores/dataStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { SearchInput } from '@/components/common/SearchInput';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { formatCurrency, formatDateTime, formatQty } from '@/lib/utils';
import { cn } from '@/lib/utils';
import { printReceipt, receiptCss, receiptFragment, type ReceiptWidth } from '@/lib/receipt';

const PAGE_SIZE = 15;

function statusBadge(status: Invoice['status']) {
  switch (status) {
    case 'completed':
      return <Badge variant="success">Completed</Badge>;
    case 'held':
      return <Badge variant="warning">Held</Badge>;
    case 'returned':
      return <Badge variant="secondary">Returned</Badge>;
    case 'cancelled':
      return <Badge variant="destructive">Cancelled</Badge>;
  }
}

function typeBadge(type: Invoice['type']) {
  if (type === 'sale_return') return <Badge variant="info">Return</Badge>;
  return null;
}

export function SalesHistoryPage() {
  const version = useDataVersion();
  const [rows, setRows] = useState<Invoice[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [status, setStatus] = useState('all');
  const [paymentMethod, setPaymentMethod] = useState('all');
  const [cashierId, setCashierId] = useState('all');
  const [terminalId, setTerminalId] = useState('all');
  const [customerId, setCustomerId] = useState('all');
  const [detail, setDetail] = useState<Invoice | null>(null);
  const [store, setStore] = useState<Store>();
  const [terminals, setTerminals] = useState<Terminal[]>([]);
  const [receiptWidth, setReceiptWidth] = useState<ReceiptWidth>(80);
  const [returnOpen, setReturnOpen] = useState(false);
  const [returnQty, setReturnQty] = useState<Record<string, number>>({});
  const [returnReason, setReturnReason] = useState('');
  const [returning, setReturning] = useState(false);
  const { error, fail, clear, retry, reloadKey } = useTableError();

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(() => {
    let live = true;
    setLoading(true);
    services.invoices
      .listSales({
        search: debouncedSearch || undefined,
        from: from || undefined,
        to: to || undefined,
        status: status === 'all' ? undefined : status,
        paymentMethod: paymentMethod === 'all' ? undefined : paymentMethod,
        cashierId: cashierId === 'all' ? undefined : cashierId,
        terminalId: terminalId === 'all' ? undefined : terminalId,
        customerId: customerId === 'all' ? undefined : customerId,
        page,
        pageSize,
      })
      .then((r) => {
        if (!live) return;
        setRows(r.items);
        setTotal(r.total);
        clear();
      })
      .catch((e) => {
        if (live) {
          fail(e);
          toast.error('Failed to load sales');
        }
      })
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [debouncedSearch, from, to, status, paymentMethod, cashierId, terminalId, customerId, page, pageSize, reloadKey, fail, clear]);

  useEffect(() => load(), [load, version]);

  // Load store and terminals for receipt reprint
  useEffect(() => {
    let live = true;
    services.admin
      .stores()
      .then((s) => live && setStore(s[0]))
      .catch(() => undefined);
    services.admin
      .terminals()
      .then((t) => live && setTerminals(t))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  const columns = useMemo<ColumnDef<Invoice, unknown>[]>(
    () => [
      {
        accessorKey: 'invoiceNumber',
        header: 'Invoice #',
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <span className="font-medium">{row.original.invoiceNumber || '—'}</span>
            {typeBadge(row.original.type)}
          </div>
        ),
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
        header: 'Subtotal',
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
        header: 'Grand Total',
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums">
            {formatCurrency(row.original.grandTotal)}
          </span>
        ),
      },
      {
        id: 'payments',
        header: 'Payment(s)',
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.payments.length > 0
              ? row.original.payments
                  .map((p) => `${p.method}${p.amount ? ` ${formatCurrency(p.amount)}` : ''}`)
                  .join(' + ')
              : '—'}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => statusBadge(row.original.status),
      },
      {
        accessorKey: 'cashierName',
        header: 'Cashier',
        cell: ({ row }) => row.original.cashierName ?? '—',
      },
      {
        accessorKey: 'terminalName',
        header: 'Terminal',
        cell: ({ row }) => row.original.terminalName ?? '—',
      },
    ],
    [],
  );

  const openDetail = async (inv: Invoice) => {
    const full = await services.invoices.getById(inv.id);
    setDetail(full ?? inv);
  };

  const openReturn = (inv: Invoice) => {
    const qty: Record<string, number> = {};
    for (const l of inv.lines) qty[l.id] = 0;
    setReturnQty(qty);
    setReturnReason('');
    setReturnOpen(true);
  };

  const submitReturn = async () => {
    if (!detail) return;
    const lines = detail.lines
      .map((l) => ({ lineId: l.id, quantity: Math.min(returnQty[l.id] ?? 0, l.quantity) }))
      .filter((l) => l.quantity > 0);
    if (lines.length === 0) {
      toast.warning('Nothing selected', 'Enter a quantity for at least one line.');
      return;
    }
    setReturning(true);
    try {
      const ret = await services.invoices.returnSale(detail.id, lines, returnReason || undefined);
      toast.success(
        'Return processed',
        `${ret.invoiceNumber} · ${formatCurrency(ret.grandTotal)}`,
      );
      setReturnOpen(false);
      setDetail(null);
    } catch {
      toast.error('Return failed', 'Could not process the return.');
    } finally {
      setReturning(false);
    }
  };

  const canReturn = detail && detail.type === 'sale' && detail.status === 'completed';

  return (
    <div className="page-container">
      <PageHeader
        title="Sales History"
        description="Browse completed sales, held bills and returns."
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search invoice # or customer…"
          className="w-72"
        />
        <Select
          value={paymentMethod}
          onValueChange={(v) => {
            setPaymentMethod(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="h-9 w-32">
            <SelectValue placeholder="Payment" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All payments</SelectItem>
            <SelectItem value="cash">Cash</SelectItem>
            <SelectItem value="card">Card</SelectItem>
            <SelectItem value="upi">UPI</SelectItem>
            <SelectItem value="wallet">Wallet</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2">
          <Label htmlFor="from" className="text-xs text-muted-foreground">
            From
          </Label>
          <Input
            id="from"
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
            className="h-9 w-40"
          />
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="to" className="text-xs text-muted-foreground">
            To
          </Label>
          <Input
            id="to"
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
            className="h-9 w-40"
          />
        </div>
        <Select
          value={status}
          onValueChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="h-9 w-36">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="held">Held</SelectItem>
            <SelectItem value="returned">Returned</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            const csv = [
              ['Invoice #', 'Date', 'Customer', 'Cashier', 'Terminal', 'Items', 'Subtotal', 'Discount', 'Tax', 'Total', 'Payment', 'Status'],
              ...rows.map((r) => [
                r.invoiceNumber,
                formatDateTime(r.createdAt),
                r.customerName || 'Walk-in',
                r.cashierName || '—',
                r.terminalName || '—',
                r.lines.reduce((s, l) => s + l.quantity, 0),
                r.subtotal.toFixed(2),
                r.discountTotal.toFixed(2),
                r.taxTotal.toFixed(2),
                r.grandTotal.toFixed(2),
                r.payments.map((p) => p.method).join(' + '),
                r.status,
              ]),
            ]
              .map((row) => row.map((cell) => `"${cell}"`).join(','))
              .join('\n');
            const blob = new Blob([csv], { type: 'text/csv' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `sales-export-${new Date().toISOString().slice(0, 10)}.csv`;
            a.click();
            URL.revokeObjectURL(url);
            toast.info('Export', 'Sales data exported to CSV.');
          }}
        >
          <Download className="h-4 w-4" /> Export
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        emptyTitle="No sales found"
        emptyDescription="Try widening the date range or clearing filters."
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={setPage}
        onPageSizeChange={(s) => {
          setPageSize(s);
          setPage(1);
        }}
        getRowId={(r) => r.id}
        onRowClick={(r) => void openDetail(r)}
        error={error}
        onRetry={retry}
      />

      {/* Detail dialog */}
      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-w-2xl">
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  Invoice {detail.invoiceNumber || '(held bill)'}
                  {typeBadge(detail.type)}
                  {statusBadge(detail.status)}
                </DialogTitle>
                <DialogDescription>
                  {formatDateTime(detail.createdAt)}
                  {detail.customerName ? ` · ${detail.customerName}` : ' · Walk-in'}
                  {detail.cashierName ? ` · Cashier: ${detail.cashierName}` : ''}
                </DialogDescription>
              </DialogHeader>

              <div className="max-h-72 overflow-y-auto rounded-md border">
                <table className="w-full text-sm">
                  <thead className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2">Item</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2 text-right">Price</th>
                      <th className="px-3 py-2 text-right">Disc</th>
                      <th className="px-3 py-2 text-right">GST</th>
                      <th className="px-3 py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.lines.map((l: InvoiceLine) => (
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
                          {formatCurrency(l.discount)}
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
                  <span className="text-muted-foreground">Discount</span>
                  <span className="tabular-nums">{formatCurrency(detail.discountTotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tax</span>
                  <span className="tabular-nums">{formatCurrency(detail.taxTotal)}</span>
                </div>
                <Separator className="my-1" />
                <div className="flex justify-between text-base font-bold">
                  <span>Grand Total</span>
                  <span className="tabular-nums">{formatCurrency(detail.grandTotal)}</span>
                </div>
                {detail.payments.length > 0 && (
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Paid via</span>
                    <span>
                      {detail.payments
                        .map((p) => `${p.method} ${formatCurrency(p.amount)}`)
                        .join(' + ')}
                    </span>
                  </div>
                )}
              </div>

              <DialogFooter className="gap-2">
                <Button variant="outline" onClick={() => setDetail(null)}>
                  Close
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    if (detail) {
                      printReceipt(detail, store, detail.terminalName, receiptWidth);
                      toast.info('Receipt', 'Receipt sent to printer preview.');
                    }
                  }}
                >
                  <Printer className="h-4 w-4" /> Reprint
                </Button>
                {canReturn && (
                  <Button onClick={() => openReturn(detail!)}>
                    <RotateCcw className="h-4 w-4" /> Process Return
                  </Button>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Return dialog */}
      <Dialog open={returnOpen} onOpenChange={setReturnOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Process Return — {detail?.invoiceNumber}</DialogTitle>
            <DialogDescription>
              Select quantities to return. Stock will be restored automatically.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-64 space-y-2 overflow-y-auto">
            {(detail?.lines ?? []).map((l: InvoiceLine) => (
              <div
                key={l.id}
                className="flex items-center justify-between gap-3 rounded-md border px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{l.productName}</p>
                  <p className="text-xs text-muted-foreground">
                    Sold {formatQty(l.quantity)} {l.unit} @ {formatCurrency(l.unitPrice)}
                  </p>
                </div>
                <Input
                  type="number"
                  min={0}
                  max={l.quantity}
                  step={l.unit === 'kg' ? 0.25 : 1}
                  value={returnQty[l.id] ?? 0}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    setReturnQty((s) => ({
                      ...s,
                      [l.id]: Number.isFinite(v) ? Math.min(v, l.quantity) : 0,
                    }));
                  }}
                  className={cn(
                    'h-8 w-20 text-right tabular-nums',
                    (returnQty[l.id] ?? 0) > l.quantity && 'border-destructive',
                  )}
                />
              </div>
            ))}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="return-reason" className="text-xs text-muted-foreground">
              Reason (optional)
            </Label>
            <Input
              id="return-reason"
              value={returnReason}
              onChange={(e) => setReturnReason(e.target.value)}
              placeholder="e.g. Damaged item, wrong product…"
            />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setReturnOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void submitReturn()} loading={returning}>
              Confirm Return
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
