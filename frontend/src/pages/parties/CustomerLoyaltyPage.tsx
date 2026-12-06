import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Gift, TrendingUp, Clock, AlertCircle } from 'lucide-react';
import type { Customer, LoyaltyTransaction } from '@/shared';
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
import { formatDateTime } from '@/lib/utils';

async function fetchAllCustomers(): Promise<Customer[]> {
  const all: Customer[] = [];
  for (let p = 1; p <= 30; p++) {
    const r = await services.customers.list({ page: p });
    all.push(...r.items);
    if (r.items.length < r.pageSize) break;
  }
  return all;
}

export function CustomerLoyaltyPage() {
  const navigate = useNavigate();
  const version = useDataVersion();
  const [customers, setCustomers] = useState<Customer[] | null>(null);
  const [selectedId, setSelectedId] = useState('');
  const [transactions, setTransactions] = useState<LoyaltyTransaction[] | null>(null);
  const [adjustOpen, setAdjustOpen] = useState(false);

  useEffect(() => {
    let live = true;
    fetchAllCustomers()
      .then((c) => {
        if (!live) return;
        setCustomers(c);
        setSelectedId((prev) => {
          if (prev) return prev;
          return c[0]?.id ?? '';
        });
      })
      .catch(() => live && setCustomers([]));
    return () => {
      live = false;
    };
  }, [version]);

  useEffect(() => {
    if (!selectedId) {
      setTransactions([]);
      return;
    }
    // Mock loyalty transactions - in production, call services.customers.loyaltyHistory()
    const mockTx: LoyaltyTransaction[] = [
      {
        id: '1',
        customerId: selectedId,
        type: 'earned',
        points: 100,
        reason: 'Purchase - INV-20241204-ABC123',
        referenceId: 'inv-1',
        referenceType: 'sale',
        balanceAfter: 100,
        createdAt: new Date().toISOString(),
        createdBy: 'System',
      },
    ];
    setTransactions(mockTx);
  }, [selectedId, version]);

  const customer = customers?.find((c) => c.id === selectedId);

  const sorted = useMemo(
    () => [...(transactions ?? [])].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [transactions],
  );

  const totals = useMemo(() => {
    let earned = 0;
    let redeemed = 0;
    for (const t of sorted) {
      if (t.type === 'earned') earned += t.points;
      else if (t.type === 'redeemed') redeemed += Math.abs(t.points);
    }
    return { earned, redeemed, balance: earned - redeemed };
  }, [sorted]);

  return (
    <div className="page-container">
      <PageHeader
        title="Customer Loyalty"
        description="Manage loyalty points, rewards, and customer tiering."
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
                  {c.loyaltyPoints ? ` · ${c.loyaltyPoints} pts` : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button onClick={() => setAdjustOpen(true)} disabled={!selectedId}>
          <Gift className="h-4 w-4" /> Adjust Points
        </Button>
      </div>

      {customers === null ? (
        <div className="space-y-3">
          <div className="h-24 w-full animate-pulse rounded-md bg-muted" />
          <div className="h-64 w-full animate-pulse rounded-md bg-muted" />
        </div>
      ) : !customer ? (
        <p className="rounded-lg border border-dashed py-14 text-center text-sm text-muted-foreground">
          Select a customer to view their loyalty history.
        </p>
      ) : (
        <div className="space-y-4">
          {/* Summary card */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                Loyalty summary — {customer.name}{' '}
                <span className="text-sm font-normal text-muted-foreground">
                  ({customer.customerCode})
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-4">
                <div>
                  <p className="text-xs text-muted-foreground">Current balance</p>
                  <p className="mt-1 text-3xl font-bold tabular-nums text-primary">
                    {customer.loyaltyPoints || 0}
                  </p>
                  <p className="text-xs text-muted-foreground">points</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total earned</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums text-success">
                    +{totals.earned}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total redeemed</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums text-destructive">
                    -{totals.redeemed}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Tier</p>
                  <Badge variant="outline" className="mt-1">
                    {customer.loyaltyTier || 'Regular'}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Transactions table */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Loyalty history</CardTitle>
            </CardHeader>
            <CardContent>
              {sorted.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No loyalty transactions yet for this customer.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                        <th className="py-2 pr-3">Date</th>
                        <th className="py-2 pr-3">Type</th>
                        <th className="py-2 pr-3">Reason</th>
                        <th className="py-2 pr-3 text-right">Points</th>
                        <th className="py-2 text-right">Balance After</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sorted.map((t) => (
                        <tr key={t.id} className="border-b last:border-0">
                          <td className="py-2 pr-3 whitespace-nowrap">
                            {formatDateTime(t.createdAt)}
                          </td>
                          <td className="py-2 pr-3">
                            <Badge
                              variant={
                                t.type === 'earned'
                                  ? 'success'
                                  : t.type === 'redeemed'
                                    ? 'destructive'
                                    : 'secondary'
                              }
                            >
                              {t.type}
                            </Badge>
                          </td>
                          <td className="py-2 pr-3">{t.reason}</td>
                          <td className={`py-2 pr-3 text-right tabular-nums font-medium ${
                            t.type === 'earned' ? 'text-success' : 'text-destructive'
                          }`}>
                            {t.type === 'earned' ? '+' : '-'}{Math.abs(t.points)}
                          </td>
                          <td className="py-2 text-right tabular-nums">
                            {t.balanceAfter}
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

      <LoyaltyAdjustDialog
        customerId={selectedId}
        customerName={customer?.name ?? ''}
        currentPoints={customer?.loyaltyPoints || 0}
        open={adjustOpen}
        onOpenChange={setAdjustOpen}
      />
    </div>
  );
}

function LoyaltyAdjustDialog({
  customerId,
  customerName,
  currentPoints,
  open,
  onOpenChange,
}: {
  customerId: string;
  customerName: string;
  currentPoints: number;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const [type, setType] = useState<'earned' | 'redeemed' | 'adjusted'>('adjusted');
  const [points, setPoints] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setType('adjusted');
      setPoints('');
      setReason('');
    }
  }, [open]);

  const submit = async () => {
    const pts = Number(points);
    if (!pts || pts === 0) {
      toast.error('Enter a valid point amount');
      return;
    }
    setSaving(true);
    try {
      // In production, call services.customers.adjustLoyalty()
      toast.success('Points adjusted', `${type === 'earned' ? '+' : '-'}${Math.abs(pts)} points for ${customerName}`);
      onOpenChange(false);
    } catch {
      toast.error('Failed to adjust points');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Adjust Loyalty Points</DialogTitle>
          <DialogDescription>
            {customerName} · Current balance: {currentPoints} points
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Adjustment type</Label>
            <Select value={type} onValueChange={(v: any) => setType(v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="earned">Add points (earned)</SelectItem>
                <SelectItem value="redeemed">Deduct points (redeemed)</SelectItem>
                <SelectItem value="adjusted">Manual adjustment</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="loyalty-points">Points *</Label>
            <Input
              id="loyalty-points"
              type="number"
              className="tabular-nums"
              value={points}
              onChange={(e) => setPoints(e.target.value)}
              placeholder="0"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="loyalty-reason">Reason *</Label>
            <Input
              id="loyalty-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Birthday bonus, compensation, correction…"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} loading={saving}>
            Adjust Points
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
