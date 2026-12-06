import { useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Shield, Users, Key, Plus } from 'lucide-react';
import type { TenantMembership } from '@/shared';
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
import { formatDateTime } from '@/lib/utils';

export function TenantMembershipsPage() {
  const version = useDataVersion();
  const [memberships, setMemberships] = useState<TenantMembership[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);

  const { error, fail, retry, reloadKey } = useTableError();

  useEffect(() => {
    let live = true;
    setLoading(true);
    // Mock data - in production, call services.platform.memberships()
    const mockMemberships: TenantMembership[] = [
      {
        id: '1',
        tenantId: '1',
        userId: 'user-1',
        role: 'owner',
        permissions: ['*'],
        storeIds: ['store-1', 'store-2'],
        terminalIds: ['term-1', 'term-2'],
        createdAt: new Date().toISOString(),
      },
      {
        id: '2',
        tenantId: '1',
        userId: 'user-2',
        role: 'manager',
        permissions: ['sales.view', 'sales.create', 'inventory.view', 'reports.view'],
        storeIds: ['store-1'],
        terminalIds: ['term-1'],
        createdAt: new Date().toISOString(),
      },
      {
        id: '3',
        tenantId: '1',
        userId: 'user-3',
        role: 'cashier',
        permissions: ['sales.create', 'sales.view'],
        storeIds: ['store-1'],
        terminalIds: ['term-1'],
        createdAt: new Date().toISOString(),
      },
    ];
    setMemberships(mockMemberships);
    setLoading(false);
    return () => {
      live = false;
    };
  }, [version, reloadKey]);

  const columns = useMemo<ColumnDef<TenantMembership>[]>(
    () => [
      {
        accessorKey: 'userId',
        header: 'User ID',
        cell: ({ row }) => <span className="tabular-nums">{row.original.userId}</span>,
      },
      {
        accessorKey: 'tenantId',
        header: 'Tenant ID',
        cell: ({ row }) => <span className="tabular-nums">{row.original.tenantId}</span>,
      },
      {
        accessorKey: 'role',
        header: 'Role',
        cell: ({ row }) => {
          const role = row.original.role;
          const variant = role === 'owner' ? 'destructive' : role === 'manager' ? 'warning' : 'info';
          return <Badge variant={variant}>{role}</Badge>;
        },
      },
      {
        accessorKey: 'permissions',
        header: 'Permissions',
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-1">
            {row.original.permissions.slice(0, 3).map((p) => (
              <Badge key={p} variant="secondary" className="text-xs">
                {p}
              </Badge>
            ))}
            {row.original.permissions.length > 3 && (
              <Badge variant="secondary" className="text-xs">
                +{row.original.permissions.length - 3}
              </Badge>
            )}
          </div>
        ),
      },
      {
        accessorKey: 'storeIds',
        header: 'Stores',
        cell: ({ row }) => (
          <span className="text-sm">
            {row.original.storeIds?.length ?? 0} store(s)
          </span>
        ),
      },
      {
        accessorKey: 'terminalIds',
        header: 'Terminals',
        cell: ({ row }) => (
          <span className="text-sm">
            {row.original.terminalIds?.length ?? 0} terminal(s)
          </span>
        ),
      },
      {
        accessorKey: 'createdAt',
        header: 'Created',
        cell: ({ row }) => <span className="text-sm">{formatDateTime(row.original.createdAt)}</span>,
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
        title="Tenant Memberships"
        description="Manage user memberships, roles, and permissions across tenants."
        actions={
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" /> Add Membership
          </Button>
        }
      />

      {/* Summary cards */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Memberships</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{memberships.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Owners</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-destructive">
              {memberships.filter((m) => m.role === 'owner').length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Managers</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-warning">
              {memberships.filter((m) => m.role === 'manager').length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Cashiers</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-info">
              {memberships.filter((m) => m.role === 'cashier').length}
            </p>
          </CardContent>
        </Card>
      </div>

      <DataTable
        columns={columns}
        data={memberships}
        loading={loading}
        emptyTitle="No memberships found"
        emptyDescription="No tenant memberships have been created yet."
        page={1}
        pageSize={memberships.length}
        total={memberships.length}
        onPageChange={() => {}}
        getRowId={(m) => m.id}
        error={error}
        onRetry={retry}
      />

      <AddMembershipDialog open={addOpen} onOpenChange={setAddOpen} />
    </div>
  );
}

function AddMembershipDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const [tenantId, setTenantId] = useState('');
  const [userId, setUserId] = useState('');
  const [role, setRole] = useState<'owner' | 'manager' | 'cashier' | 'inventory' | 'accountant' | 'auditor'>('cashier');
  const [permissions, setPermissions] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const availablePermissions = [
    'sales.view',
    'sales.create',
    'sales.edit',
    'sales.delete',
    'inventory.view',
    'inventory.edit',
    'reports.view',
    'reports.export',
    'expenses.view',
    'expenses.create',
    'expenses.approve',
    'day_closing.view',
    'day_closing.create',
    'day_closing.approve',
    'users.manage',
    'settings.manage',
  ];

  useEffect(() => {
    if (open) {
      setTenantId('');
      setUserId('');
      setRole('cashier');
      setPermissions([]);
    }
  }, [open]);

  const togglePermission = (perm: string) => {
    setPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm],
    );
  };

  const submit = async () => {
    if (!tenantId.trim() || !userId.trim()) {
      toast.error('Please fill all required fields');
      return;
    }
    setSaving(true);
    try {
      // In production, call services.platform.createMembership()
      toast.success('Membership created successfully');
      onOpenChange(false);
    } catch {
      toast.error('Failed to create membership');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Tenant Membership</DialogTitle>
          <DialogDescription>Assign a user to a tenant with specific role and permissions.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="membership-tenant">Tenant ID *</Label>
            <Input
              id="membership-tenant"
              value={tenantId}
              onChange={(e) => setTenantId(e.target.value)}
              placeholder="e.g. tenant-1"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="membership-user">User ID *</Label>
            <Input
              id="membership-user"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              placeholder="e.g. user-1"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Role</Label>
            <Select value={role} onValueChange={(v: any) => setRole(v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="owner">Owner</SelectItem>
                <SelectItem value="manager">Manager</SelectItem>
                <SelectItem value="cashier">Cashier</SelectItem>
                <SelectItem value="inventory">Inventory Manager</SelectItem>
                <SelectItem value="accountant">Accountant</SelectItem>
                <SelectItem value="auditor">Auditor</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Permissions</Label>
            <div className="grid gap-2 sm:grid-cols-2 max-h-48 overflow-y-auto">
              {availablePermissions.map((perm) => (
                <label key={perm} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={permissions.includes(perm)}
                    onChange={() => togglePermission(perm)}
                    className="rounded border-gray-300"
                  />
                  {perm}
                </label>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} loading={saving}>
            Create Membership
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
