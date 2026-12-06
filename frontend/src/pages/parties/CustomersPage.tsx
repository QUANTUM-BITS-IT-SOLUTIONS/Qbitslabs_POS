import { useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { useNavigate } from 'react-router-dom';
import { Plus, AlertTriangle } from 'lucide-react';
import type { Customer, CustomerGroup } from '@/shared';
import { services } from '@/services';
import { useDataVersion } from '@/stores/dataStore';
import { toast } from '@/stores/uiStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { SearchInput } from '@/components/common/SearchInput';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatCurrency, formatDate } from '@/lib/utils';

const PAGE_SIZE = 15;

type BadgeVariant = NonNullable<BadgeProps['variant']>;

const STATUS_VARIANT: Record<string, BadgeVariant> = {
  active: 'success',
  inactive: 'secondary',
};

function StatusBadge({ status }: { status: string }) {
  return <Badge variant={STATUS_VARIANT[status] ?? 'secondary'}>{status}</Badge>;
}

// The customer service paginates at 15/page and has no pageSize param, so we
// walk the pages to get the full list for client-side filtering/pagination.
async function fetchAllCustomers(search: string): Promise<Customer[]> {
  const all: Customer[] = [];
  for (let p = 1; p <= 30; p++) {
    const r = await services.customers.list({ search: search || undefined, page: p });
    all.push(...r.items);
    if (r.items.length < r.pageSize) break;
  }
  return all;
}

export function CustomersPage() {
  const navigate = useNavigate();
  const version = useDataVersion();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [customers, setCustomers] = useState<Customer[] | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const { error, fail, retry, reloadKey } = useTableError();

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let live = true;
    fetchAllCustomers(debouncedSearch)
      .then((c) => live && setCustomers(c))
      .catch((e) => {
        fail(e);
        live && setCustomers([])
      });
    return () => {
      live = false;
    };
  }, [debouncedSearch, version, reloadKey]);

  const filtered = useMemo(() => {
    const list = customers ?? [];
    return status === 'all' ? list : list.filter((c) => c.status === status);
  }, [customers, status]);

  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);

  const columns = useMemo<ColumnDef<Customer>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Customer',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.name}</p>
            <p className="text-xs text-muted-foreground">{row.original.customerCode}</p>
          </div>
        ),
      },
      {
        accessorKey: 'phone',
        header: 'Phone',
        cell: ({ row }) => <span className="tabular-nums">{row.original.phone}</span>,
      },
      {
        accessorKey: 'totalPurchases',
        header: () => <span className="block text-right">Total purchases</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {formatCurrency(row.original.totalPurchases)}
          </span>
        ),
      },
      {
        accessorKey: 'outstandingBalance',
        header: () => <span className="block text-right">Outstanding</span>,
        cell: ({ row }) => (
          <span
            className={`block text-right tabular-nums ${
              row.original.outstandingBalance > 0 ? 'font-medium text-destructive' : ''
            }`}
          >
            {formatCurrency(row.original.outstandingBalance)}
          </span>
        ),
      },
      {
        accessorKey: 'lastPurchaseAt',
        header: 'Last purchase',
        cell: ({ row }) => formatDate(row.original.lastPurchaseAt),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: 'qrIdentifier',
        header: 'QR ID',
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.qrIdentifier ?? '—'}
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <div className="page-container">
      <PageHeader
        title="Customers"
        description="Customer directory, purchase history and balances."
        actions={
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" /> Add Customer
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search name, phone or code…"
          className="w-full sm:w-72"
        />
        <Tabs
          value={status}
          onValueChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
        >
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="inactive">Inactive</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <DataTable
        columns={columns}
        data={pageItems}
        loading={customers === null}
        emptyTitle="No customers found"
        emptyDescription="Try a different search or add a new customer."
        page={page}
        pageSize={pageSize}
        total={filtered.length}
        onPageChange={setPage}
        onPageSizeChange={(s) => {
          setPageSize(s);
          setPage(1);
        }}
        onRowClick={(c) => navigate(`/parties/customers/${c.id}`)}
        getRowId={(c) => c.id}
      
        error={error}
        onRetry={retry}/>

      <CustomerFormDialog open={addOpen} onOpenChange={setAddOpen} />
    </div>
  );
}

export function CustomerFormDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
    gstin: '',
    notes: '',
    group: 'regular' as CustomerGroup,
    creditLimit: 0,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [checkingPhone, setCheckingPhone] = useState(false);
  const [phoneWarning, setPhoneWarning] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setForm({ name: '', phone: '', email: '', address: '', gstin: '', notes: '', group: 'regular', creditLimit: 0 });
      setErrors({});
      setPhoneWarning(null);
    }
  }, [open]);

  // Check for duplicate phone number
  useEffect(() => {
    if (!form.phone || form.phone.length < 3) {
      setPhoneWarning(null);
      return;
    }
    const timer = setTimeout(async () => {
      setCheckingPhone(true);
      try {
        const existing = await services.customers.list({ search: form.phone, page: 1 });
        const match = existing.items.find((c) => c.phone === form.phone);
        if (match) {
          setPhoneWarning(`A customer with this phone number already exists: ${match.name} (${match.customerCode})`);
        } else {
          setPhoneWarning(null);
        }
      } catch {
        // Ignore check errors
      } finally {
        setCheckingPhone(false);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [form.phone]);

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async () => {
    const errs: Record<string, string> = {};
    if (!form.name.trim()) errs.name = 'Name is required';
    if (!form.phone.trim()) errs.phone = 'Phone is required';
    if (phoneWarning) errs.phone = 'Duplicate phone number';
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    setSaving(true);
    try {
      await services.customers.create({
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim() || undefined,
        address: form.address.trim() || undefined,
        gstin: form.gstin.trim() || undefined,
        notes: form.notes.trim() || undefined,
        group: form.group,
        creditLimit: form.creditLimit,
        status: 'active',
      });
      toast.success('Customer added', `${form.name.trim()} was added to the directory.`);
      onOpenChange(false);
    } catch {
      toast.error('Failed to add customer');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Customer</DialogTitle>
          <DialogDescription>Create a new customer record.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="cust-name">Name *</Label>
            <Input
              id="cust-name"
              value={form.name}
              onChange={set('name')}
              placeholder="Full name"
            />
            {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cust-phone">Phone *</Label>
            <Input
              id="cust-phone"
              value={form.phone}
              onChange={set('phone')}
              placeholder="98xxx xxxxx"
            />
            {errors.phone && <p className="text-xs text-destructive">{errors.phone}</p>}
            {phoneWarning && (
              <p className="flex items-center gap-1 text-xs text-warning">
                <AlertTriangle className="h-3 w-3" /> {phoneWarning}
              </p>
            )}
            {checkingPhone && <p className="text-xs text-muted-foreground">Checking...</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cust-email">Email</Label>
            <Input id="cust-email" type="email" value={form.email} onChange={set('email')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cust-group">Customer Group</Label>
            <Input
              id="cust-group"
              value={form.group}
              onChange={(e) => setForm((f) => ({ ...f, group: e.target.value as CustomerGroup }))}
              placeholder="regular"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cust-credit-limit">Credit Limit</Label>
            <Input
              id="cust-credit-limit"
              type="number"
              min={0}
              step="any"
              value={form.creditLimit}
              onChange={(e) => setForm((f) => ({ ...f, creditLimit: Number(e.target.value) }))}
              placeholder="0.00"
              className="tabular-nums"
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="cust-address">Address</Label>
            <Input id="cust-address" value={form.address} onChange={set('address')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cust-gstin">GSTIN</Label>
            <Input id="cust-gstin" value={form.gstin} onChange={set('gstin')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cust-notes">Notes</Label>
            <Input id="cust-notes" value={form.notes} onChange={set('notes')} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} loading={saving}>
            Add Customer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
