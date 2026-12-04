import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { Role, User } from '@/shared';
import { KeyRound, Plus, ShieldCheck, UserPlus, Users } from 'lucide-react';
import { services } from '@/services';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { StatCard } from '@/components/common/StatCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from '@/stores/uiStore';
import { useDataVersion } from '@/stores/dataStore';
import { formatDateTime } from '@/lib/utils';

export function UsersPage() {
  const dataVersion = useDataVersion();
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', roleId: '' });

  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [u, r] = await Promise.all([services.admin.users(), services.admin.roles()]);
      setUsers(u);
      setRoles(r);
      setForm((f) => (f.roleId ? f : { ...f, roleId: r[0]?.id ?? '' }));
    } catch (e) {
        fail(e);
      toast.error('Failed to load users & roles');
    } finally {
      setLoading(false);
    }
  }, [reloadKey]);

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  const userColumns = useMemo<ColumnDef<User, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Name',
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
              {row.original.name
                .split(' ')
                .map((p) => p[0])
                .slice(0, 2)
                .join('')
                .toUpperCase()}
            </div>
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
        cell: ({ row }) => <Badge variant="info">{row.original.role}</Badge>,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) =>
          row.original.status === 'active' ? (
            <Badge variant="success">Active</Badge>
          ) : (
            <Badge variant="secondary">Inactive</Badge>
          ),
      },
      {
        accessorKey: 'lastLoginAt',
        header: 'Last Login',
        cell: ({ row }) => formatDateTime(row.original.lastLoginAt),
      },
    ],
    [],
  );

  const addUser = async () => {
    if (!form.name.trim() || !form.email.trim() || !form.roleId || form.password.length < 8) {
      toast.error('Name, email, role and a password (min 8 chars) are required');
      return;
    }
    try {
      await services.admin.createUser({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        roleIds: [form.roleId],
      });
      toast.success('User created', `${form.name.trim()} can now sign in.`);
      setDialogOpen(false);
      setForm({ name: '', email: '', password: '', roleId: roles[0]?.id ?? '' });
      void load();
    } catch (err) {
      toast.error('Failed to create user', err instanceof Error ? err.message : undefined);
    }
  };

  const toggleStatus = async (u: User) => {
    const next = u.status === 'active' ? 'inactive' : 'active';
    try {
      await services.admin.updateUser(u.id, { status: next });
      toast.info('Status updated', `${u.name} is now ${next}.`);
      void load();
    } catch (err) {
      toast.error('Failed to update user', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Users & Roles"
        description="Manage staff access, roles and permissions."
        actions={
          <Button
            size="sm"
            onClick={() => {
              setForm((f) => ({ ...f, roleId: f.roleId || roles[0]?.id || '' }));
              setDialogOpen(true);
            }}
          >
            <UserPlus className="mr-1.5 h-4 w-4" />
            Add User
          </Button>
        }
      />

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Total users" value={users.length} icon={Users} />
        <StatCard label="Active users" value={users.filter((u) => u.status === 'active').length} />
        <StatCard label="Roles" value={roles.length} icon={ShieldCheck} />
      </div>

      <Tabs defaultValue="users">
        <TabsList className="mb-4">
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="roles">Roles & Permissions</TabsTrigger>
        </TabsList>

        <TabsContent value="users">
          <DataTable
            columns={userColumns}
            data={users}
            loading={loading}
            getRowId={(u) => u.id}
            onRowClick={toggleStatus}
            emptyTitle="No users"
          
        error={error}
        onRetry={retry}/>
          <p className="mt-2 text-xs text-muted-foreground">
            Click a row to toggle active/inactive.
          </p>
        </TabsContent>

        <TabsContent value="roles">
          {loading ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Card key={i}>
                  <CardContent className="p-4">
                    <div className="h-5 w-32 animate-pulse rounded bg-muted" />
                    <div className="mt-3 h-4 w-full animate-pulse rounded bg-muted" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {roles.map((r) => (
                <Card key={r.id}>
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2">
                        <KeyRound className="h-4 w-4 text-primary" />
                        {r.name}
                      </span>
                      <Badge variant="secondary">{r.userCount} users</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-1.5">
                      {r.permissions.map((p) => (
                        <Badge key={p} variant="outline" className="text-[11px] font-normal">
                          {p}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add User</DialogTitle>
            <DialogDescription>
              Creates a new staff account. The user can sign in immediately with the password below.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div>
              <Label className="mb-1 text-xs">Full name</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Priya Verma"
              />
            </div>
            <div>
              <Label className="mb-1 text-xs">Email</Label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="name@qbitslabs.in"
              />
            </div>
            <div>
              <Label className="mb-1 text-xs">Password</Label>
              <Input
                type="password"
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                placeholder="Minimum 8 characters"
              />
            </div>
            <div>
              <Label className="mb-1 text-xs">Role</Label>
              <Select
                value={form.roleId}
                onValueChange={(v) => setForm((f) => ({ ...f, roleId: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={addUser}>
              <Plus className="mr-1.5 h-4 w-4" />
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
