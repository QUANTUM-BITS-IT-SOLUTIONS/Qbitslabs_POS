import { useEffect, useMemo, useState } from 'react';
import { Printer, Plus } from 'lucide-react';
import type { Supplier, SupplierLedgerEntry } from '@/shared';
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

async function fetchAllSuppliers(): Promise<Supplier[]> {
  const all: Supplier[] = [];
  for (let p = 1; p <= 30; p++) {
    const r = await services.suppliers.list({ page: p });
    all.push(...r.items);
    if (r.items.length < r.pageSize) break;
  }
  return all;
}

export function SupplierLedgerPage() {
  const version = useDataVersion();
  const [suppliers, setSuppliers] = useState<Supplier[] | null>(null);
  const [selectedId, setSelectedId] = useState('');
  const [entries, setEntries] = useState<SupplierLedgerEntry[] | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  useEffect(() => {
    let live = true;
    fetchAllSuppliers()
      .then((s) => {
        if (!live) return;
        setSuppliers(s);
        setSelectedId((prev) => {
          if (prev) return prev;
          const withBalance = s.find((x) => x.outstandingBalance > 0);
          return (withBalance ?? s[0])?.id ?? '';
        });
      })
      .catch(() => live && setSuppliers([]));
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
    // Mock ledger entries - in production, call services.suppliers.ledger()
    const mockEntries: SupplierLedgerEntry[] = [
      {
        id: '1',
        supplierId: selectedId,
        type: 'debit',
        amount: 5000,
        description: 'Purchase PO-20241204-ABC123',
        referenceId: 'po-1',
        referenceType: 'purchase',
        createdAt: new Date().toISOString(),
        createdBy: 'System',
      },
    ];
    setEntries(mockEntries);
    return () => {
      live = false;
    };
  }, [selectedId, version]);

  const supplier = suppliers?.find((s) => s.id === selectedId);

  const sorted = useMemo(
    () => [...(entries ?? [])].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [entries],
  );

  const withBalance = useMemo(() => {
    let bal = 0;
    return sorted.map((e) => {
      bal += e.type === 'debit' || e.type === 'credit_note' ? e.amount : -e.amount;
      return { ...e, running: bal };
    });
  }, [sorted]);

  const totals = useMemo(() => {
    let debit = 0;
    let payment = 0;
    for (const e of sorted) {
      if (e.type === 'debit' || e.type === 'credit_note') debit += e.amount;
      else payment += e.amount;
    }
    return { debit, payment };
  }, [sorted]);

  return (
    <div className="page-container">
      <PageHeader
        title="Supplier Ledger"
        description="View and manage supplier payable ledgers."
        actions={
          <Button variant="outline" onClick={() => printElement('supplier-statement')}>
            <Printer className="h-4 w-4" /> Print statement
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-80">
          <Select value={selectedId} onValueChange={setSelectedId}>
            <SelectTrigger>
              <SelectValue placeholder="Select supplier" />
            </SelectTrigger>
            <SelectContent>
              {(suppliers ?? []).map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name} — {s.supplierCode}
                  {s.outstandingBalance > 0
                    ? ` · payable ${formatCurrency(s.outstandingBalance)}`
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

      {suppliers === null || (selectedId && entries === null) ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : !supplier ? (
        <p className="rounded-lg border border-dashed py-14 text-center text-sm text-muted-foreground">
          Select a supplier to view their ledger statement.
        </p>
      ) : (
        <div id="supplier-statement" className="space-y-4">
          {/* Summary card */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                Supplier statement — {supplier.name}{' '}
                <span className="text-sm font-normal text-muted-foreground">
                  ({supplier.supplierCode} · {supplier.phone})
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-4">
                <div>
                  <p className="text-xs text-muted-foreground">Current payable</p>
                  <p
                    className={`text-xl font-bold tabular-nums ${
                      supplier.outstandingBalance > 0 ? 'text-destructive' : 'text-foreground'
                    }`}
                  >
                    {formatCurrency(supplier.outstandingBalance)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total debit</p>
                  <p className="text-xl font-semibold tabular-nums">
                    {formatCurrency(totals.debit)}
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
                  No ledger entries yet for this supplier.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                        <th className="py-2 pr-3">Date</th>
                        <th className="py-2 pr-3">Particulars</th>
                        <th className="py-2 pr-3 text-right">Debit</th>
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
                              <Badge
                                variant={
                                  e.type === 'debit'
                                    ? 'warning'
                                    : e.type === 'credit_note'
                                      ? 'success'
                                      : 'info'
                                }
                              >
                                {e.type === 'debit'
                                  ? 'Debit'
                                  : e.type === 'credit_note'
                                    ? 'Credit Note'
                                    : 'Payment'}
                              </Badge>
                            </span>
                            {e.description}
                          </td>
                          <td className="py-2 pr-3 text-right tabular-nums">
                            {e.type === 'debit' || e.type === 'credit_note'
                              ? formatCurrency(e.amount)
                              : '—'}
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

      <LedgerEntryDialog
        supplierId={selectedId}
        supplierName={supplier?.name ?? ''}
        open={addOpen}
        onOpenChange={setAddOpen}
      />
    </div>
  );
}

function LedgerEntryDialog({
  supplierId,
  supplierName,
  open,
  onOpenChange,
}: {
  supplierId: string;
  supplierName: string;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const [type, setType] = useState<'debit' | 'payment' | 'credit_note'>('debit');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [reference, setReference] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setType('debit');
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
      // In production, call services.suppliers.addLedgerEntry()
      toast.success(
        type === 'debit' ? 'Debit recorded' : type === 'credit_note' ? 'Credit note recorded' : 'Payment recorded',
        supplierName,
      );
      onOpenChange(false);
    } catch {
      toast.error('Failed to save ledger entry');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Ledger Entry</DialogTitle>
          <DialogDescription>{supplierName}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Entry type</Label>
            <div className="flex gap-2">
              <Button
                type="button"
                variant={type === 'debit' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setType('debit')}
              >
                Debit (purchase)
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
                variant={type === 'credit_note' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setType('credit_note')}
              >
                Credit Note
              </Button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ledger-amt">Amount *</Label>
            <Input
              id="ledger-amt"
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
            <Label htmlFor="ledger-desc">Description</Label>
            <Textarea
              id="ledger-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Purchase, cash payment, credit note…"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ledger-due">Due date (optional)</Label>
              <Input
                id="ledger-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ledger-ref">Reference (optional)</Label>
              <Input
                id="ledger-ref"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="PO #, invoice #…"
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
