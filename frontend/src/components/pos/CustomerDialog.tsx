import { useEffect, useMemo, useState } from 'react';
import { Search, User, UserPlus, Wallet, X } from 'lucide-react';
import type { Customer } from '@/shared';
import { services } from '@/services';
import { toast } from '@/stores/uiStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn, formatCurrency } from '@/lib/utils';

type Tab = 'existing' | 'new';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called with the chosen customer, or null for walk-in. */
  onSelect: (customer: Customer | null) => void;
  /** Pre-select the "new customer" tab (e.g. checkout requires details). */
  defaultTab?: Tab;
  title?: string;
  description?: string;
}

export function CustomerDialog({
  open,
  onOpenChange,
  onSelect,
  defaultTab = 'existing',
  title = 'Customer details',
  description = 'Search an existing customer or create a new one for this bill.',
}: Props) {
  const [tab, setTab] = useState<Tab>(defaultTab);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);

  // New customer form
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [gstin, setGstin] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTab(defaultTab);
    setQuery('');
    setName('');
    setPhone('');
    setEmail('');
    setAddress('');
    setGstin('');
    let live = true;
    setLoading(true);
    services.customers
      .list({ page: 1 })
      .then((r) => live && setCustomers(r.items))
      .catch(() => live && setCustomers([]))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [open, defaultTab]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.customerCode.toLowerCase().includes(q) ||
        (c.gstin ?? '').toLowerCase().includes(q),
    );
  }, [customers, query]);

  const pick = (c: Customer | null) => {
    onSelect(c);
    onOpenChange(false);
  };

  const saveNew = async () => {
    const n = name.trim();
    const p = phone.trim();
    if (!n) {
      toast.error('Name required', 'Enter the customer name.');
      return;
    }
    if (p.replace(/\D/g, '').length < 10) {
      toast.error('Phone required', 'Enter a valid 10-digit mobile number.');
      return;
    }
    if (email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      toast.error('Invalid email', 'Enter a valid email address or leave it blank.');
      return;
    }
    setSaving(true);
    try {
      const created = await services.customers.create({
        name: n,
        phone: p,
        email: email.trim() || undefined,
        address: address.trim() || undefined,
        gstin: gstin.trim().toUpperCase() || undefined,
      });
      toast.success('Customer added', `${created.name} · ${created.customerCode}`);
      pick(created);
    } catch {
      toast.error('Failed to save customer', 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        {/* Tabs */}
        <div className="flex gap-1 rounded-lg bg-muted p-1">
          {(
            [
              ['existing', 'Existing customer'],
              ['new', 'New customer'],
            ] as [Tab, string][]
          ).map(([t, label]) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={cn(
                'flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                tab === t ? 'bg-card shadow-sm' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'existing' ? (
          <div className="space-y-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, phone, code or GSTIN…"
                className="pl-9"
                autoFocus
              />
            </div>
            <div className="max-h-72 overflow-y-auto rounded-md border">
              <button
                type="button"
                onClick={() => pick(null)}
                className="flex w-full items-center gap-3 border-b px-3 py-2.5 text-left hover:bg-accent"
              >
                <User className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Walk-in customer</span>
                <span className="ml-auto text-xs text-muted-foreground">No details needed</span>
              </button>
              {loading ? (
                <p className="px-3 py-6 text-center text-xs text-muted-foreground">Loading…</p>
              ) : filtered.length === 0 ? (
                <p className="px-3 py-6 text-center text-xs text-muted-foreground">
                  No customers match — switch to “New customer”.
                </p>
              ) : (
                filtered.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => pick(c)}
                    className="flex w-full items-center gap-3 border-b px-3 py-2.5 text-left last:border-b-0 hover:bg-accent"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {c.name}{' '}
                        <span className="text-xs font-normal text-muted-foreground">
                          {c.customerCode}
                        </span>
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {c.phone}
                        {c.gstin ? ` · GSTIN ${c.gstin}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-0.5">
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {formatCurrency(c.totalPurchases)} bought
                      </span>
                      {c.outstandingBalance > 0 && (
                        <Badge variant="secondary" className="gap-1 text-[10px]">
                          <Wallet className="h-3 w-3" />
                          {formatCurrency(c.outstandingBalance)} due
                        </Badge>
                      )}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 space-y-1.5">
                <Label htmlFor="cd-name">Full name *</Label>
                <Input
                  id="cd-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Rahul Verma"
                  autoFocus
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cd-phone">Mobile *</Label>
                <Input
                  id="cd-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit number"
                  inputMode="tel"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cd-email">Email</Label>
                <Input
                  id="cd-email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Optional"
                  inputMode="email"
                />
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label htmlFor="cd-address">Address</Label>
                <Input
                  id="cd-address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House no, street, area, city"
                />
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label htmlFor="cd-gstin">GSTIN</Label>
                <Input
                  id="cd-gstin"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  placeholder="15-character GSTIN (optional)"
                  className="uppercase"
                  maxLength={15}
                />
              </div>
            </div>
            <Separator />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setTab('existing')}>
                Back
              </Button>
              <Button onClick={() => void saveNew()} loading={saving}>
                <UserPlus className="h-4 w-4" /> Save &amp; select
              </Button>
            </div>
          </div>
        )}

        {tab === 'existing' && (
          <div className="flex justify-end">
            <Button variant="ghost" size="sm" onClick={() => setTab('new')}>
              <UserPlus className="h-4 w-4" /> New customer
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
