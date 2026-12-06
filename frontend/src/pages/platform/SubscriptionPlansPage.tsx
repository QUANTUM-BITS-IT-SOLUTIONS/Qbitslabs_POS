import { useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus, CreditCard, TrendingUp, Users } from 'lucide-react';
import type { SubscriptionPlan, Subscription } from '@/shared';
import { services } from '@/services';
import { useDataVersion } from '@/stores/dataStore';
import { toast } from '@/stores/uiStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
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
import { formatCurrency, formatDate } from '@/lib/utils';

export function SubscriptionPlansPage() {
  const version = useDataVersion();
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);

  const { error, fail, retry, reloadKey } = useTableError();

  useEffect(() => {
    let live = true;
    setLoading(true);
    Promise.all([
      // Mock data - in production, call services.platform.plans()
      Promise.resolve([
        {
          id: '1',
          name: 'Starter',
          price: 999,
          billingCycle: 'monthly' as const,
          features: ['1 store', '2 terminals', '5 users', 'Basic reports'],
          limits: { stores: 1, terminals: 2, users: 5, products: 1000 },
          isActive: true,
        },
        {
          id: '2',
          name: 'Professional',
          price: 2999,
          billingCycle: 'monthly' as const,
          features: ['3 stores', '10 terminals', '20 users', 'Advanced reports', 'API access'],
          limits: { stores: 3, terminals: 10, users: 20, products: 10000 },
          isActive: true,
        },
        {
          id: '3',
          name: 'Enterprise',
          price: 9999,
          billingCycle: 'monthly' as const,
          features: ['Unlimited stores', 'Unlimited terminals', 'Unlimited users', 'Custom reports', 'Priority support'],
          limits: { stores: -1, terminals: -1, users: -1, products: -1 },
          isActive: true,
        },
      ]),
      // Mock subscriptions - in production, call services.platform.subscriptions()
      Promise.resolve([
        {
          id: '1',
          tenantId: '1',
          planId: '2',
          status: 'active' as const,
          currentPeriodStart: new Date().toISOString(),
          currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          createdAt: new Date().toISOString(),
        },
        {
          id: '2',
          tenantId: '2',
          planId: '1',
          status: 'trial' as const,
          trialEndsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          currentPeriodStart: new Date().toISOString(),
          currentPeriodEnd: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          createdAt: new Date().toISOString(),
        },
      ]),
    ])
      .then(([p, s]) => {
        if (!live) return;
        setPlans(p);
        setSubscriptions(s);
        setLoading(false);
      })
      .catch(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [version, reloadKey]);

  const columns = useMemo<ColumnDef<SubscriptionPlan>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Plan Name',
        cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
      },
      {
        accessorKey: 'price',
        header: () => <span className="block text-right">Price</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {formatCurrency(row.original.price)}/{row.original.billingCycle === 'monthly' ? 'mo' : 'yr'}
          </span>
        ),
      },
      {
        accessorKey: 'limits.stores',
        header: () => <span className="block text-right">Stores</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {row.original.limits.stores === -1 ? 'Unlimited' : row.original.limits.stores}
          </span>
        ),
      },
      {
        accessorKey: 'limits.terminals',
        header: () => <span className="block text-right">Terminals</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {row.original.limits.terminals === -1 ? 'Unlimited' : row.original.limits.terminals}
          </span>
        ),
      },
      {
        accessorKey: 'limits.users',
        header: () => <span className="block text-right">Users</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {row.original.limits.users === -1 ? 'Unlimited' : row.original.limits.users}
          </span>
        ),
      },
      {
        accessorKey: 'isActive',
        header: 'Status',
        cell: ({ row }) => (
          <Badge variant={row.original.isActive ? 'success' : 'secondary'}>
            {row.original.isActive ? 'Active' : 'Inactive'}
          </Badge>
        ),
      },
    ],
    [],
  );

  const subscriptionColumns = useMemo<ColumnDef<Subscription>[]>(
    () => [
      {
        accessorKey: 'tenantId',
        header: 'Tenant ID',
        cell: ({ row }) => <span className="tabular-nums">{row.original.tenantId}</span>,
      },
      {
        accessorKey: 'planId',
        header: 'Plan',
        cell: ({ row }) => {
          const plan = plans.find((p) => p.id === row.original.planId);
          return <span>{plan?.name ?? 'Unknown'}</span>;
        },
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => {
          const status = row.original.status;
          const variant = status === 'active' ? 'success' : status === 'trial' ? 'warning' : status === 'past_due' ? 'warning' : 'destructive';
          return <Badge variant={variant}>{status.replace('_', ' ')}</Badge>;
        },
      },
      {
        accessorKey: 'currentPeriodEnd',
        header: 'Period End',
        cell: ({ row }) => <span className="text-sm">{formatDate(row.original.currentPeriodEnd)}</span>,
      },
      {
        accessorKey: 'trialEndsAt',
        header: 'Trial Ends',
        cell: ({ row }) =>
          row.original.trialEndsAt ? (
            <span className="text-sm">{formatDate(row.original.trialEndsAt)}</span>
          ) : (
            <span className="text-sm text-muted-foreground">—</span>
          ),
      },
    ],
    [plans],
  );

  if (loading) {
    return (
      <div className="page-container">
        <Skeleton className="mb-4 h-8 w-56" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="page-container">
      <PageHeader
        title="Subscription Plans"
        description="Manage subscription plans, pricing, and feature limits."
        actions={
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" /> Add Plan
          </Button>
        }
      />

      {/* Summary cards */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Plans</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{plans.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Active Subscriptions</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-success">
              {subscriptions.filter((s) => s.status === 'active').length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Trial Subscriptions</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-warning">
              {subscriptions.filter((s) => s.status === 'trial').length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Past Due</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-destructive">
              {subscriptions.filter((s) => s.status === 'past_due').length}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Plans table */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-base">Subscription Plans</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={plans}
            loading={loading}
            emptyTitle="No plans found"
            emptyDescription="No subscription plans have been created yet."
            page={1}
            pageSize={plans.length}
            total={plans.length}
            onPageChange={() => {}}
            getRowId={(p) => p.id}
            error={error}
            onRetry={retry}
          />
        </CardContent>
      </Card>

      {/* Subscriptions table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Active Subscriptions</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={subscriptionColumns}
            data={subscriptions}
            loading={loading}
            emptyTitle="No subscriptions found"
            emptyDescription="No active subscriptions found."
            page={1}
            pageSize={subscriptions.length}
            total={subscriptions.length}
            onPageChange={() => {}}
            getRowId={(s) => s.id}
            error={error}
            onRetry={retry}
          />
        </CardContent>
      </Card>

      <AddPlanDialog open={addOpen} onOpenChange={setAddOpen} />
    </div>
  );
}

function AddPlanDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [stores, setStores] = useState('1');
  const [terminals, setTerminals] = useState('1');
  const [users, setUsers] = useState('1');
  const [products, setProducts] = useState('100');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName('');
      setPrice('');
      setBillingCycle('monthly');
      setStores('1');
      setTerminals('1');
      setUsers('1');
      setProducts('100');
    }
  }, [open]);

  const submit = async () => {
    if (!name.trim() || !price) {
      toast.error('Please fill all required fields');
      return;
    }
    setSaving(true);
    try {
      // In production, call services.platform.createPlan()
      toast.success('Plan created successfully');
      onOpenChange(false);
    } catch {
      toast.error('Failed to create plan');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Subscription Plan</DialogTitle>
          <DialogDescription>Create a new subscription plan with pricing and limits.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="plan-name">Plan Name *</Label>
            <Input
              id="plan-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Professional"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="plan-price">Price *</Label>
              <Input
                id="plan-price"
                type="number"
                min={0}
                step="any"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0.00"
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Billing Cycle</Label>
              <Select value={billingCycle} onValueChange={(v: any) => setBillingCycle(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="yearly">Yearly</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="plan-stores">Max Stores</Label>
              <Input
                id="plan-stores"
                type="number"
                min={-1}
                value={stores}
                onChange={(e) => setStores(e.target.value)}
                placeholder="-1 for unlimited"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="plan-terminals">Max Terminals</Label>
              <Input
                id="plan-terminals"
                type="number"
                min={-1}
                value={terminals}
                onChange={(e) => setTerminals(e.target.value)}
                placeholder="-1 for unlimited"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="plan-users">Max Users</Label>
              <Input
                id="plan-users"
                type="number"
                min={-1}
                value={users}
                onChange={(e) => setUsers(e.target.value)}
                placeholder="-1 for unlimited"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="plan-products">Max Products</Label>
              <Input
                id="plan-products"
                type="number"
                min={-1}
                value={products}
                onChange={(e) => setProducts(e.target.value)}
                placeholder="-1 for unlimited"
              />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} loading={saving}>
            Create Plan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
