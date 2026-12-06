import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, QrCode, Printer, Receipt } from 'lucide-react';
import type { Customer, Invoice } from '@/shared';
import { services } from '@/services';
import { useDataVersion } from '@/stores/dataStore';
import { toast } from '@/stores/uiStore';
import { PageHeader } from '@/components/common/PageHeader';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { printReceipt } from '@/lib/receipt';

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
      <p className="text-sm font-medium">{value || '—'}</p>
    </div>
  );
}

export function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const version = useDataVersion();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  const [sales, setSales] = useState<Invoice[]>([]);
  const [store, setStore] = useState<any>();
  const [terminals, setTerminals] = useState<any[]>([]);

  useEffect(() => {
    if (!id) return;
    let live = true;
    setLoading(true);
    Promise.all([
      services.customers.getById(id),
      services.invoices.listSales({ page: 1, pageSize: 100 }),
      services.admin.stores(),
      services.admin.terminals(),
    ])
      .then(([c, inv, s, t]) => {
        if (!live) return;
        setCustomer(c ?? null);
        setSales(inv.items.filter((i) => i.customerId === id && i.status !== 'held'));
        setStore(s[0]);
        setTerminals(t);
        setLoading(false);
      })
      .catch(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [id, version]);

  const totalSpending = sales.reduce((sum, s) => sum + s.grandTotal, 0);
  const totalOrders = sales.length;
  const avgOrderValue = totalOrders > 0 ? totalSpending / totalOrders : 0;
  const totalReturns = sales.filter((s) => s.type === 'sale_return').length;
  const totalItems = sales.reduce((sum, s) => sum + s.lines.reduce((ls, l) => ls + l.quantity, 0), 0);

  if (loading) {
    return (
      <div className="page-container">
        <Skeleton className="mb-4 h-8 w-56" />
        <Skeleton className="mb-6 h-36 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="page-container">
        <PageHeader title="Customer" description="Customer record not found." />
        <Button variant="outline" onClick={() => navigate('/parties/customers')}>
          <ArrowLeft className="h-4 w-4" /> Back to customers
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
        onClick={() => navigate('/parties/customers')}
      >
        <ArrowLeft className="h-4 w-4" /> Back to customers
      </Button>

      <PageHeader
        title={customer.name}
        description={`${customer.customerCode} · ${customer.phone}`}
      />

      {/* ── Header card ── */}
      <Card className="mb-5">
        <CardContent className="grid gap-6 pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Badge variant={customer.status === 'active' ? 'success' : 'secondary'}>
                {customer.status}
              </Badge>
              <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                <QrCode className="h-3 w-3" /> {customer.qrIdentifier ?? '—'}
              </span>
            </div>
            <Field label="Phone" value={customer.phone} />
            <Field label="Email" value={customer.email} />
            <Field label="Address" value={customer.address} />
            <Field label="GSTIN" value={customer.gstin} />
          </div>
          <div className="flex flex-col justify-center rounded-lg border p-4 sm:col-span-2 lg:col-span-1">
            <p className="text-xs text-muted-foreground">Outstanding balance</p>
            <p
              className={`mt-1 text-3xl font-bold tabular-nums ${
                customer.outstandingBalance > 0 ? 'text-destructive' : 'text-foreground'
              }`}
            >
              {formatCurrency(customer.outstandingBalance)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">positive = customer owes store</p>
          </div>
          <div className="space-y-3">
            <Field label="Total orders" value={String(totalOrders)} />
            <Field label="Avg order value" value={formatCurrency(avgOrderValue)} />
            <Field label="Total items" value={String(totalItems)} />
            <Field label="Returns" value={String(totalReturns)} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Purchase history</CardTitle>
        </CardHeader>
        <CardContent>
          {sales.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No purchase invoices found for this customer.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="py-2 pr-3">Invoice</th>
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3 text-right">Items</th>
                    <th className="py-2 pr-3 text-right">Total</th>
                    <th className="py-2 text-right">Status</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {sales.map((inv) => (
                    <tr key={inv.id} className="border-b last:border-0">
                      <td className="py-2 pr-3 font-medium">{inv.invoiceNumber}</td>
                      <td className="py-2 pr-3">{formatDateTime(inv.createdAt)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{inv.lines.length}</td>
                      <td className="py-2 pr-3 text-right font-medium tabular-nums">
                        {formatCurrency(inv.grandTotal)}
                      </td>
                      <td className="py-2 text-right">
                        <InvStatusBadge status={inv.status} />
                      </td>
                      <td className="py-2 text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => {
                              printReceipt(inv, store, inv.terminalName, 80);
                              toast.info('Receipt', 'Receipt sent to printer preview.');
                            }}
                          >
                            <Receipt className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
