import { useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Shield, Users, Key, Plus } from 'lucide-react';
import type { PlatformAdmin } from '@/shared';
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

export function PlatformAdminsPage() {
  const version = useDataVersion();
  const [admins, setAdmins] = useState<PlatformAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);

  const { error, fail, retry, reloadKey } = useTableError();

  useEffect(() => {
    let live = true;
    setLoading(true);
    // Mock data - in production, call services.platform.admins()
    const mockAdmins: PlatformAdmin[] = [
      {
        id: '1',
        email: 'admin@qbitslabs.com',
        name: 'Platform Admin',
        role: 'super_admin',
        permissions: ['tenants.manage', 'subscriptions.manage', 'admins.manage', 'reports.view'],
        lastLoginAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      },
      {
        id: '2',
        email: 'support@qbitslabs.com',
        name: 'Support Team',
        role: 'support',
        permissions: ['tenants.view', 'reports.view'],
        lastLoginAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        createdAt: new Date().toISOString(),
      },
      {
        id: '3',
        email: 'billing@qbitslabs.com',
        name: 'Billing Team',
        role: 'billing',
        permissions: ['subscriptions.manage', 'reports.view'],
        lastLoginAt: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
        createdAt: new Date().toISOString(),
      },
    ];
    setAdmins(mockAdmins);
    setLoading(false);
    return () => {
      live = false;
    };
  }, [version, reloadKey]);

  const columns = useMemo<ColumnDef<PlatformAdmin>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Name',
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="font-medium">{row.original.name}</p>
              <p className="text-xs text-muted-foreground">{row.original.email}</p>
            </div>
          </div>
        ),
      },
      {
        accessorKey: 'role',
        header: 'Role',
        cell: ({ row }) => {
          const role = row.original.role;
          const variant = role === 'super_admin' ? 'destructive' : role === 'support' ? 'info' : 'warning';
          return <Badge variant={variant}>{role.replace('_', ' ')}</Badge>;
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
        accessorKey: 'lastLoginAt',
        header: 'Last Login',
        cell: ({ row }) =>
          row.original.lastLoginAt ? (
            <span className="text-sm">{formatDateTime(row.original.lastLoginAt)}</span>
          ) : (
            <span className="text-sm text-muted-foreground">Never</span>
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
        title="Platform Administrators"
        description="Manage platform-level administrators and their permissions."
        actions={
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" /> Add Admin
          </Button>
        }
      />

      {/* Summary cards */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Admins</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{admins.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Super Admins</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-destructive">
              {admins.filter((a) => a.role === 'super_admin').length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Support</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-info">
              {admins.filter((a) => a.role === 'support').length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Billing</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-warning">
              {admins.filter((a) => a.role === 'billing').length}
            </p>
          </CardContent>
        </Card>
      </div>

      <DataTable
        columns={columns}
        data={admins}
        loading={loading}
        emptyTitle="No administrators found"
        emptyDescription="No platform administrators have been created yet."
        page={1}
        pageSize={admins.length}
        total={admins.length}
        onPageChange={() => {}}
        getRowId={(a) => a.id}
        error={error}
        onRetry={retry}
      />

      <AddAdminDialog open={addOpen} onOpenChange={setAddOpen} />
    </div>
  );
}

function AddAdminDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'super_admin' | 'support' | 'billing'>('support');
  const [permissions, setPermissions] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const availablePermissions = [
    'tenants.manage',
    'tenants.view',
    'subscriptions.manage',
    'subscriptions.view',
    'admins.manage',
    'reports.view',
    'billing.manage',
  ];

  useEffect(() => {
    if (open) {
      setName('');
      setEmail('');
      setRole('support');
      setPermissions([]);
    }
  }, [open]);

  const togglePermission = (perm: string) => {
    setPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm],
    );
  };

  const submit = async () => {
    if (!name.trim() || !email.trim()) {
      toast.error('Please fill all required fields');
      return;
    }
    setSaving(true);
    try {
      // In production, call services.platform.createAdmin()
      toast.success('Administrator created successfully');
      onOpenChange(false);
    } catch {
      toast.error('Failed to create administrator');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Platform Administrator</DialogTitle>
          <DialogDescription>Create a new platform-level administrator.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="admin-name">Name *</Label>
            <Input
              id="admin-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. John Admin"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-email">Email *</Label>
            <Input
              id="admin-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@example.com"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Role</Label>
            <Select value={role} onValueChange={(v: any) => setRole(v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="super_admin">Super Admin</SelectItem>
                <SelectItem value="support">Support</SelectItem>
                <SelectItem value="billing">Billing</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Permissions</Label>
            <div className="grid gap-2 sm:grid-cols-2">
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
            Create Admin
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
