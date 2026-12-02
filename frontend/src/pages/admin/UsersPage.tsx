import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { Role, User } from '@/shared';
import { KeyRound, Plus, ShieldCheck, UserPlus, Users } from 'lucide-react';
import { services } from '@/services';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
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
  // Local editable copies â€” admin service has no create/update, so mutations
  // are demo-only and live in component state.
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', role: '', status: 'active' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [u, r] = await Promise.all([services.admin.users(), services.admin.roles()]);
      setUsers(u);
      setRoles(r);
      setForm((f) => (f.role ? f : { ...f, role: r[0]?.name ?? '' }));
    } catch {
      toast.error('Failed to load users & roles');
    } finally {
      setLoading(false);
    }
  }, []);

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

  const addUser = () => {
    if (!form.name.trim() || !form.email.trim() || !form.role) {
      toast.error('Name, email and role are required');
      return;
    }
    const user: User = {
      id: `user-local-${Date.now()}`,
      name: form.name.trim(),
      email: form.email.trim(),
      role: form.role,
      status: form.status === 'active' ? 'active' : 'inactive',
    };
    setUsers((u) => [...u, user]);
    toast.success('User saved locally', 'Demo only â€” changes are not persisted to a backend.');
    setDialogOpen(false);
    setForm({ name: '', email: '', role: roles[0]?.name ?? '', status: 'active' });
  };

  const toggleStatus = (u: User) => {
    setUsers((list) =>
      list.map((x) =>
        x.id === u.id ? { ...x, status: x.status === 'active' ? 'inactive' : 'active' } : x,
      ),
    );
    toast.info('Status updated locally', 'Demo only â€” not persisted.');
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Users & Roles"
        description="Manage staff access. Changes here are local demo state only â€” no backend persistence yet."
        actions={
          <Button
            size="sm"
            onClick={() => {
              setForm((f) => ({ ...f, role: f.role || roles[0]?.name || '' }));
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
          />
          <p className="mt-2 text-xs text-muted-foreground">
            Click a row to toggle active/inactive (local demo state).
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
              Creates a local demo user only â€” nothing is persisted to a backend.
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
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="mb-1 text-xs">Role</Label>
                <Select
                  value={form.role}
                  onValueChange={(v) => setForm((f) => ({ ...f, role: v }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    {roles.map((r) => (
                      <SelectItem key={r.id} value={r.name}>
                        {r.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="mb-1 text-xs">Status</Label>
                <Select
                  value={form.status}
                  onValueChange={(v) => setForm((f) => ({ ...f, status: v }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={addUser}>
              <Plus className="mr-1.5 h-4 w-4" />
              Save (demo)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
