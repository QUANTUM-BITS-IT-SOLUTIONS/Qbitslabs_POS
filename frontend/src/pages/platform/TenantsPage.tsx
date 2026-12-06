import { useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus, Building2, Users, CreditCard } from 'lucide-react';
import type { Tenant, SubscriptionPlan } from '@/shared';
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

export function TenantsPage() {
  const version = useDataVersion();
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);

  const { error, fail, retry, reloadKey } = useTableError();

  useEffect(() => {
    let live = true;
    setLoading(true);
    Promise.all([
      // Mock data - in production, call services.platform.tenants()
      Promise.resolve([
        {
          id: '1',
          name: 'Demo Business',
          slug: 'demo-business',
          status: 'active' as const,
          subscriptionPlan: 'Professional',
          billingStatus: 'active' as const,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          id: '2',
          name: 'Test Store',
          slug: 'test-store',
          status: 'trial' as const,
          subscriptionPlan: 'Starter',
          trialEndsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          billingStatus: 'active' as const,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ]),
      // Mock plans - in production, call services.platform.plans()
      Promise.resolve([
        {
          id: '1',
          name: 'Starter',
          price: 999,
          billingCycle: 'monthly' as const,
          features: ['1 store', '2 terminals', '5 users'],
          limits: { stores: 1, terminals: 2, users: 5, products: 1000 },
          isActive: true,
        },
        {
          id: '2',
          name: 'Professional',
          price: 2999,
          billingCycle: 'monthly' as const,
          features: ['3 stores', '10 terminals', '20 users'],
          limits: { stores: 3, terminals: 10, users: 20, products: 10000 },
          isActive: true,
        },
      ]),
    ])
      .then(([t, p]) => {
        if (!live) return;
        setTenants(t);
        setPlans(p);
        setLoading(false);
      })
      .catch(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [version, reloadKey]);

  const columns = useMemo<ColumnDef<Tenant>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Business Name',
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="font-medium">{row.original.name}</p>
              <p className="text-xs text-muted-foreground">{row.original.slug}</p>
            </div>
          </div>
        ),
      },
      {
        accessorKey: 'subscriptionPlan',
        header: 'Plan',
        cell: ({ row }) => <Badge variant="info">{row.original.subscriptionPlan}</Badge>,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => {
          const status = row.original.status;
          const variant = status === 'active' ? 'success' : status === 'trial' ? 'warning' : 'destructive';
          return <Badge variant={variant}>{status}</Badge>;
        },
      },
      {
        accessorKey: 'billingStatus',
        header: 'Billing',
        cell: ({ row }) => {
          const status = row.original.billingStatus;
          const variant = status === 'active' ? 'success' : status === 'past_due' ? 'warning' : 'destructive';
          return <Badge variant={variant}>{status.replace('_', ' ')}</Badge>;
        },
      },
      {
        accessorKey: 'createdAt',
        header: 'Created',
        cell: ({ row }) => <span className="text-sm">{formatDate(row.original.createdAt)}</span>,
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
    [],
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
        title="Tenants"
        description="Manage business tenants, subscriptions, and platform access."
        actions={
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" /> Add Tenant
          </Button>
        }
      />

      {/* Summary cards */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Tenants</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{tenants.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Active</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-success">
              {tenants.filter((t) => t.status === 'active').length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Trial</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-warning">
              {tenants.filter((t) => t.status === 'trial').length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Suspended</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-destructive">
              {tenants.filter((t) => t.status === 'suspended').length}
            </p>
          </CardContent>
        </Card>
      </div>

      <DataTable
        columns={columns}
        data={tenants}
        loading={loading}
        emptyTitle="No tenants found"
        emptyDescription="No business tenants have been created yet."
        page={1}
        pageSize={tenants.length}
        total={tenants.length}
        onPageChange={() => {}}
        getRowId={(t) => t.id}
        error={error}
        onRetry={retry}
      />

      <AddTenantDialog open={addOpen} onOpenChange={setAddOpen} plans={plans} />
    </div>
  );
}

function AddTenantDialog({
  open,
  onOpenChange,
  plans,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  plans: SubscriptionPlan[];
}) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [planId, setPlanId] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName('');
      setSlug('');
      setPlanId(plans[0]?.id ?? '');
    }
  }, [open, plans]);

  const submit = async () => {
    if (!name.trim() || !slug.trim() || !planId) {
      toast.error('Please fill all required fields');
      return;
    }
    setSaving(true);
    try {
      // In production, call services.platform.createTenant()
      toast.success('Tenant created successfully');
      onOpenChange(false);
    } catch {
      toast.error('Failed to create tenant');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add New Tenant</DialogTitle>
          <DialogDescription>Create a new business tenant with subscription plan.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="tenant-name">Business Name *</Label>
            <Input
              id="tenant-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Demo Business"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tenant-slug">Slug *</Label>
            <Input
              id="tenant-slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="e.g. demo-business"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Subscription Plan *</Label>
            <Select value={planId} onValueChange={setPlanId}>
              <SelectTrigger>
                <SelectValue placeholder="Select plan" />
              </SelectTrigger>
              <SelectContent>
                {plans.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name} — {formatCurrency(p.price)}/{p.billingCycle === 'monthly' ? 'mo' : 'yr'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} loading={saving}>
            Create Tenant
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
