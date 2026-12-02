import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import type { Invoice, Supplier } from '@/shared';
import { services } from '@/services';
import { useDataVersion } from '@/stores/dataStore';
import { PageHeader } from '@/components/common/PageHeader';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatCurrency, formatDateTime } from '@/lib/utils';

type BadgeVariant = NonNullable<BadgeProps['variant']>;

const INV_STATUS: Record<string, { label: string; variant: BadgeVariant }> = {
  completed: { label: 'Completed', variant: 'success' },
  held: { label: 'Held', variant: 'warning' },
  returned: { label: 'Returned', variant: 'destructive' },
  cancelled: { label: 'Cancelled', variant: 'secondary' },
};

function InvStatusBadge({ status }: { status: string }) {
  const s = INV_STATUS[status] ?? { label: status, variant: 'secondary' as BadgeVariant };
  return <Badge variant={s.variant}>{s.label}</Badge>;
}

function Field({ label, value }: { label: string; value?: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm font-medium">{value || 'â€”'}</p>
    </div>
  );
}

async function fetchAllPurchaseInvoices(): Promise<Invoice[]> {
  const all: Invoice[] = [];
  for (let p = 1; p <= 30; p++) {
    const r = await services.purchases.invoices({ page: p });
    all.push(...r.items);
    if (r.items.length < r.pageSize) break;
  }
  return all;
}

interface PayableRow {
  id: string;
  ref: string;
  date: string;
  kind: 'Purchase invoice' | 'Purchase return';
  amount: number; // positive = we owe, negative = credit back
  status: string;
}

export function SupplierDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const version = useDataVersion();
  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [loading, setLoading] = useState(true);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [returns, setReturns] = useState<Invoice[]>([]);

  useEffect(() => {
    if (!id) return;
    let live = true;
    setLoading(true);
    Promise.all([
      services.suppliers.getById(id),
      fetchAllPurchaseInvoices(),
      services.purchases.returns(),
    ])
      .then(([s, inv, ret]) => {
        if (!live) return;
        setSupplier(s ?? null);
        setInvoices(inv.filter((i) => i.supplierId === id));
        setReturns(ret.filter((i) => i.supplierId === id));
        setLoading(false);
      })
      .catch(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [id, version]);

  const payables = useMemo<PayableRow[]>(() => {
    const rows: PayableRow[] = [
      ...invoices.map((i) => ({
        id: i.id,
        ref: i.invoiceNumber,
        date: i.createdAt,
        kind: 'Purchase invoice' as const,
        amount: i.grandTotal,
        status: i.status,
      })),
      ...returns.map((i) => ({
        id: i.id,
        ref: i.invoiceNumber,
        date: i.createdAt,
        kind: 'Purchase return' as const,
        amount: -i.grandTotal,
        status: i.status,
      })),
    ];
    return rows.sort((a, b) => b.date.localeCompare(a.date));
  }, [invoices, returns]);

  if (loading) {
    return (
      <div className="page-container">
        <Skeleton className="mb-4 h-8 w-56" />
        <Skeleton className="mb-6 h-36 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!supplier) {
    return (
      <div className="page-container">
        <PageHeader title="Supplier" description="Supplier record not found." />
        <Button variant="outline" onClick={() => navigate('/parties/suppliers')}>
          <ArrowLeft className="h-4 w-4" /> Back to suppliers
        </Button>
      </div>
    );
  }

  return (
    <div className="page-container">
      <Button
        variant="ghost"
        size="sm"
        className="mb-3 -ml-2"
        onClick={() => navigate('/parties/suppliers')}
      >
        <ArrowLeft className="h-4 w-4" /> Back to suppliers
      </Button>

      <PageHeader
        title={supplier.name}
        description={`${supplier.supplierCode} Â· ${supplier.phone}`}
      />

      {/* â”€â”€ Header card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <Card className="mb-5">
        <CardContent className="grid gap-6 pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <Badge variant={supplier.status === 'active' ? 'success' : 'secondary'}>
              {supplier.status}
            </Badge>
            <Field label="Phone" value={supplier.phone} />
            <Field label="Email" value={supplier.email} />
            <Field label="Address" value={supplier.address} />
            <Field label="GSTIN" value={supplier.gstin} />
          </div>
          <div className="flex flex-col justify-center rounded-lg border p-4 sm:col-span-2 lg:col-span-1">
            <p className="text-xs text-muted-foreground">Payable balance</p>
            <p
              className={`mt-1 text-3xl font-bold tabular-nums ${
                supplier.outstandingBalance > 0 ? 'text-destructive' : 'text-foreground'
              }`}
            >
              {formatCurrency(supplier.outstandingBalance)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">positive = store owes supplier</p>
          </div>
          <div className="space-y-3">
            <Field label="Total purchases" value={formatCurrency(supplier.totalPurchases)} />
            <Field label="Last purchase" value={formatDateTime(supplier.lastPurchaseAt)} />
            <Field label="Purchase invoices" value={String(invoices.length)} />
            <Field label="Returns" value={String(returns.length)} />
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="history">
        <TabsList>
          <TabsTrigger value="history">Purchase History</TabsTrigger>
          <TabsTrigger value="payables">Payments / Payables</TabsTrigger>
          <TabsTrigger value="profile">Profile / Notes</TabsTrigger>
        </TabsList>

        <TabsContent value="history">
          <Card>
            <CardContent className="pt-5">
              {invoices.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No purchase invoices found for this supplier.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                        <th className="py-2 pr-3">Invoice</th>
                        <th className="py-2 pr-3">Date</th>
                        <th className="py-2 pr-3 text-right">Items</th>
                        <th className="py-2 pr-3 text-right">Taxable</th>
                        <th className="py-2 pr-3 text-right">Total</th>
                        <th className="py-2 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoices.map((inv) => (
                        <tr key={inv.id} className="border-b last:border-0">
                          <td className="py-2 pr-3 font-medium">{inv.invoiceNumber}</td>
                          <td className="py-2 pr-3">{formatDateTime(inv.createdAt)}</td>
                          <td className="py-2 pr-3 text-right tabular-nums">{inv.lines.length}</td>
                          <td className="py-2 pr-3 text-right tabular-nums">
                            {formatCurrency(inv.grandTotal - inv.taxTotal)}
                          </td>
                          <td className="py-2 pr-3 text-right font-medium tabular-nums">
                            {formatCurrency(inv.grandTotal)}
                          </td>
                          <td className="py-2 text-right">
                            <InvStatusBadge status={inv.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payables">
          <Card>
            <CardContent className="pt-5">
              {payables.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No payable transactions for this supplier.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                        <th className="py-2 pr-3">Reference</th>
                        <th className="py-2 pr-3">Date</th>
                        <th className="py-2 pr-3">Type</th>
                        <th className="py-2 pr-3 text-right">Amount</th>
                        <th className="py-2 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payables.map((r) => (
                        <tr key={r.id} className="border-b last:border-0">
                          <td className="py-2 pr-3 font-medium">{r.ref}</td>
                          <td className="py-2 pr-3">{formatDateTime(r.date)}</td>
                          <td className="py-2 pr-3">
                            <Badge variant={r.kind === 'Purchase return' ? 'warning' : 'info'}>
                              {r.kind}
                            </Badge>
                          </td>
                          <td
                            className={`py-2 pr-3 text-right font-medium tabular-nums ${
                              r.amount < 0 ? 'text-success' : ''
                            }`}
                          >
                            {r.amount < 0
                              ? `âˆ’${formatCurrency(Math.abs(r.amount))}`
                              : formatCurrency(r.amount)}
                          </td>
                          <td className="py-2 text-right">
                            <InvStatusBadge status={r.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="profile">
          <Card>
            <CardContent className="grid gap-4 pt-5 sm:grid-cols-2">
              <Field label="Supplier code" value={supplier.supplierCode} />
              <Field label="Phone" value={supplier.phone} />
              <Field label="Email" value={supplier.email} />
              <Field label="GSTIN" value={supplier.gstin} />
              <Field label="Address" value={supplier.address} />
              <div className="sm:col-span-2">
                <p className="text-xs text-muted-foreground">Notes</p>
                <p className="mt-1 whitespace-pre-wrap text-sm">
                  {supplier.notes || 'No notes for this supplier.'}
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
