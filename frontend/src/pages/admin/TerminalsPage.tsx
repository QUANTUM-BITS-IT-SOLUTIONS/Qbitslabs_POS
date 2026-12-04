import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { Store, Terminal } from '@/shared';
import { MonitorSmartphone, Plus, Store as StoreIcon } from 'lucide-react';
import { services } from '@/services';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { StatCard } from '@/components/common/StatCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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

const ALL = 'all';

function statusBadge(status: Terminal['status']) {
  switch (status) {
    case 'online':
      return <Badge variant="success">Online</Badge>;
    case 'offline':
      return <Badge variant="destructive">Offline</Badge>;
    case 'maintenance':
      return <Badge variant="warning">Maintenance</Badge>;
  }
}

export function TerminalsPage() {
  const dataVersion = useDataVersion();
  const [terminals, setTerminals] = useState<Terminal[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>(ALL);
  const [loading, setLoading] = useState(true);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ name: '', code: '', storeId: '' });

  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [t, s] = await Promise.all([services.admin.terminals(), services.admin.stores()]);
      setTerminals(t);
      setStores(s);
      setForm((f) => (f.storeId ? f : { ...f, storeId: s[0]?.id ?? '' }));
    } catch (e) {
        fail(e);
      toast.error('Failed to load terminals');
    } finally {
      setLoading(false);
    }
  }, [reloadKey]);

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  const storeName = useMemo(() => {
    const m = new Map(stores.map((s) => [s.id, s.name]));
    return (id: string) => m.get(id) ?? id;
  }, [stores]);

  const filtered = useMemo(
    () => (statusFilter === ALL ? terminals : terminals.filter((t) => t.status === statusFilter)),
    [terminals, statusFilter],
  );

  const columns = useMemo<ColumnDef<Terminal, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Terminal',
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <MonitorSmartphone className="h-4 w-4 text-muted-foreground" />
            <span className="font-medium">{row.original.name}</span>
          </div>
        ),
      },
      {
        accessorKey: 'code',
        header: 'Code',
        cell: ({ row }) => <span className="tabular-nums">{row.original.code}</span>,
      },
      {
        accessorKey: 'storeId',
        header: 'Store',
        cell: ({ row }) => (
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <StoreIcon className="h-3.5 w-3.5" />
            {storeName(row.original.storeId)}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => statusBadge(row.original.status),
      },
      {
        accessorKey: 'lastSeenAt',
        header: 'Last Seen',
        cell: ({ row }) => formatDateTime(row.original.lastSeenAt),
      },
    ],
    [storeName],
  );

  const addTerminal = async () => {
    if (!form.name.trim() || !form.code.trim() || !form.storeId) {
      toast.error('Name, code and store are required');
      return;
    }
    try {
      await services.admin.createTerminal({
        name: form.name.trim(),
        code: form.code.trim(),
        storeId: form.storeId,
      });
      toast.success('Terminal created', `${form.name.trim()} is ready.`);
      setDialogOpen(false);
      setForm({ name: '', code: '', storeId: stores[0]?.id ?? '' });
      void load();
    } catch (err) {
      toast.error('Failed to create terminal', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Terminals"
        description="POS terminals and their connectivity status."
        actions={
          <Button
            size="sm"
            onClick={() => {
              setForm((f) => ({ ...f, storeId: f.storeId || stores[0]?.id || '' }));
              setDialogOpen(true);
            }}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Add Terminal
          </Button>
        }
      />

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
        <StatCard label="Total terminals" value={terminals.length} icon={MonitorSmartphone} />
        <StatCard label="Online" value={terminals.filter((t) => t.status === 'online').length} />
        <StatCard label="Offline" value={terminals.filter((t) => t.status === 'offline').length} />
        <StatCard
          label="Maintenance"
          value={terminals.filter((t) => t.status === 'maintenance').length}
        />
      </div>

      <div className="mb-4 w-52">
        <Label className="mb-1 text-xs">Status filter</Label>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All statuses</SelectItem>
            <SelectItem value="online">Online</SelectItem>
            <SelectItem value="offline">Offline</SelectItem>
            <SelectItem value="maintenance">Maintenance</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        loading={loading}
        getRowId={(t) => t.id}
        emptyTitle="No terminals"
        emptyDescription="Add a terminal to get started."
      
        error={error}
        onRetry={retry}/>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Terminal</DialogTitle>
            <DialogDescription>
              Registers a new terminal on the selected store.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div>
              <Label className="mb-1 text-xs">Terminal name</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Front Counter 2"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label className="mb-1 text-xs">Code</Label>
                <Input
                  value={form.code}
                  onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                  placeholder="e.g. T-02"
                />
              </div>
              <div>
                <Label className="mb-1 text-xs">Store</Label>
                <Select
                  value={form.storeId}
                  onValueChange={(v) => setForm((f) => ({ ...f, storeId: v }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select store" />
                  </SelectTrigger>
                  <SelectContent>
                    {stores.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={addTerminal}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
