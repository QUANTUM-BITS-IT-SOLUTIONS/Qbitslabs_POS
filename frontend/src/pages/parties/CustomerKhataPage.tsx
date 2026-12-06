import { useEffect, useMemo, useState } from 'react';
import { Printer, Plus } from 'lucide-react';
import type { Customer, KhataEntry } from '@/shared';
import { services } from '@/services';
import { useDataVersion } from '@/stores/dataStore';
import { toast } from '@/stores/uiStore';
import { PageHeader } from '@/components/common/PageHeader';
import { Badge } from '@/components/ui/badge';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { formatCurrency, formatDateTime, printElement } from '@/lib/utils';

async function fetchAllCustomers(): Promise<Customer[]> {
  const all: Customer[] = [];
  for (let p = 1; p <= 30; p++) {
    const r = await services.customers.list({ page: p });
    all.push(...r.items);
    if (r.items.length < r.pageSize) break;
  }
  return all;
}

export function CustomerKhataPage() {
  const version = useDataVersion();
  const [customers, setCustomers] = useState<Customer[] | null>(null);
  const [selectedId, setSelectedId] = useState('');
  const [entries, setEntries] = useState<KhataEntry[] | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  useEffect(() => {
    let live = true;
    fetchAllCustomers()
      .then((c) => {
        if (!live) return;
        setCustomers(c);
        setSelectedId((prev) => {
          if (prev) return prev;
          const withBalance = c.find((x) => x.outstandingBalance > 0);
          return (withBalance ?? c[0])?.id ?? '';
        });
      })
      .catch(() => live && setCustomers([]));
    return () => {
      live = false;
    };
  }, [version]);

  useEffect(() => {
    if (!selectedId) {
      setEntries([]);
      return;
    }
    let live = true;
    setEntries(null);
    services.customers
      .khata(selectedId)
      .then((k) => live && setEntries(k))
      .catch(() => live && setEntries([]));
    return () => {
      live = false;
    };
  }, [selectedId, version]);

  const customer = customers?.find((c) => c.id === selectedId);

  const sorted = useMemo(
    () => [...(entries ?? [])].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [entries],
  );

  const withBalance = useMemo(() => {
    let bal = 0;
    return sorted.map((e) => {
      bal += e.type === 'credit' ? e.amount : -e.amount;
      return { ...e, running: bal };
    });
  }, [sorted]);

  const totals = useMemo(() => {
    let credit = 0;
    let payment = 0;
    for (const e of sorted) {
      if (e.type === 'credit') credit += e.amount;
      else payment += e.amount;
    }
    return { credit, payment };
  }, [sorted]);

  return (
    <div className="page-container">
      <PageHeader
        title="Customer Khata"
        description="View and manage customer credit (udhaar) ledgers."
        actions={
          <Button variant="outline" onClick={() => printElement('khata-statement')}>
            <Printer className="h-4 w-4" /> Print statement
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-80">
          <Select value={selectedId} onValueChange={setSelectedId}>
            <SelectTrigger>
              <SelectValue placeholder="Select customer" />
            </SelectTrigger>
            <SelectContent>
              {(customers ?? []).map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name} — {c.customerCode}
                  {c.outstandingBalance > 0
                    ? ` · owes ${formatCurrency(c.outstandingBalance)}`
                    : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button onClick={() => setAddOpen(true)} disabled={!selectedId}>
          <Plus className="h-4 w-4" /> Add Entry
        </Button>
      </div>

      {customers === null || (selectedId && entries === null) ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : !customer ? (
        <p className="rounded-lg border border-dashed py-14 text-center text-sm text-muted-foreground">
          Select a customer to view their khata statement.
        </p>
      ) : (
        <div id="khata-statement" className="space-y-4">
          {/* Summary card */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                Khata statement — {customer.name}{' '}
                <span className="text-sm font-normal text-muted-foreground">
                  ({customer.customerCode} · {customer.phone})
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-4">
                <div>
                  <p className="text-xs text-muted-foreground">Current balance</p>
                  <p
                    className={`text-xl font-bold tabular-nums ${
                      customer.outstandingBalance > 0 ? 'text-destructive' : 'text-foreground'
                    }`}
                  >
                    {formatCurrency(customer.outstandingBalance)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total credit</p>
                  <p className="text-xl font-semibold tabular-nums">
                    {formatCurrency(totals.credit)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total payments</p>
                  <p className="text-xl font-semibold tabular-nums">
                    {formatCurrency(totals.payment)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Entries</p>
                  <p className="text-xl font-semibold tabular-nums">{sorted.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Entries table */}
          <Card>
            <CardContent className="pt-5">
              {withBalance.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No khata entries yet for this customer.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                        <th className="py-2 pr-3">Date</th>
                        <th className="py-2 pr-3">Particulars</th>
                        <th className="py-2 pr-3 text-right">Credit</th>
                        <th className="py-2 pr-3 text-right">Payment</th>
                        <th className="py-2 text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {withBalance.map((e) => (
                        <tr key={e.id} className="border-b last:border-0">
                          <td className="py-2 pr-3 whitespace-nowrap">
                            {formatDateTime(e.createdAt)}
                          </td>
                          <td className="py-2 pr-3">
                            <span className="mr-2 inline-flex">
                              <Badge variant={e.type === 'credit' ? 'warning' : 'success'}>
                                {e.type === 'credit' ? 'Credit' : 'Payment'}
                              </Badge>
                            </span>
                            {e.description}
                          </td>
                          <td className="py-2 pr-3 text-right tabular-nums">
                            {e.type === 'credit' ? formatCurrency(e.amount) : '—'}
                          </td>
                          <td className="py-2 pr-3 text-right tabular-nums">
                            {e.type === 'payment' ? formatCurrency(e.amount) : '—'}
                          </td>
                          <td className="py-2 text-right font-medium tabular-nums">
                            {formatCurrency(e.running)}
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
      )}

      <KhataEntryDialog
        customerId={selectedId}
        customerName={customer?.name ?? ''}
        open={addOpen}
        onOpenChange={setAddOpen}
      />
    </div>
  );
}

function KhataEntryDialog({
  customerId,
  customerName,
  open,
  onOpenChange,
}: {
  customerId: string;
  customerName: string;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const [type, setType] = useState<'credit' | 'payment' | 'advance'>('credit');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [reference, setReference] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setType('credit');
      setAmount('');
      setDescription('');
      setDueDate('');
      setReference('');
    }
  }, [open]);

  const submit = async () => {
    const amt = Number(amount);
    if (!amt || amt <= 0) {
      toast.error('Enter a valid amount');
      return;
    }
    setSaving(true);
    try {
      await services.customers.addKhataEntry(customerId, {
        type,
        amount: amt,
        description: description.trim() || (type === 'credit' ? 'Credit sale' : type === 'advance' ? 'Advance payment' : 'Payment received'),
        dueDate: dueDate || undefined,
        referenceId: reference.trim() || undefined,
      });
      toast.success(type === 'credit' ? 'Credit recorded' : type === 'advance' ? 'Advance recorded' : 'Payment recorded', customerName);
      onOpenChange(false);
    } catch {
      toast.error('Failed to save khata entry');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Khata Entry</DialogTitle>
          <DialogDescription>{customerName}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Entry type</Label>
            <div className="flex gap-2">
              <Button
                type="button"
                variant={type === 'credit' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setType('credit')}
              >
                Credit (udhaar)
              </Button>
              <Button
                type="button"
                variant={type === 'payment' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setType('payment')}
              >
                Payment
              </Button>
              <Button
                type="button"
                variant={type === 'advance' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setType('advance')}
              >
                Advance
              </Button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="khata-amt">Amount *</Label>
            <Input
              id="khata-amt"
              type="number"
              min={0}
              step="any"
              className="tabular-nums"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="khata-desc">Description</Label>
            <Textarea
              id="khata-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Udhaar purchase, cash payment…"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="khata-due">Due date (optional)</Label>
              <Input
                id="khata-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="khata-ref">Reference (optional)</Label>
              <Input
                id="khata-ref"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="Invoice #, receipt #…"
              />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} loading={saving}>
            Add Entry
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
