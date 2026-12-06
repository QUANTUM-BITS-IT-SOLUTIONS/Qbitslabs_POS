import { useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import type { Supplier } from '@/shared';
import { services } from '@/services';
import { useDataVersion } from '@/stores/dataStore';
import { toast } from '@/stores/uiStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { SearchInput } from '@/components/common/SearchInput';
import { Badge } from '@/components/ui/badge';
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

async function fetchAllSuppliers(search: string): Promise<Supplier[]> {
  const all: Supplier[] = [];
  for (let p = 1; p <= 30; p++) {
    const r = await services.suppliers.list({ search: search || undefined, page: p });
    all.push(...r.items);
    if (r.items.length < r.pageSize) break;
  }
  return all;
}

export function SuppliersPage() {
  const navigate = useNavigate();
  const version = useDataVersion();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [suppliers, setSuppliers] = useState<Supplier[] | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const { error, fail, retry, reloadKey } = useTableError();

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let live = true;
    fetchAllSuppliers(debouncedSearch)
      .then((s) => live && setSuppliers(s))
      .catch((e) => {
        fail(e);
        live && setSuppliers([])
      });
    return () => {
      live = false;
    };
  }, [debouncedSearch, version, reloadKey]);

  const filtered = useMemo(() => {
    const list = suppliers ?? [];
    return status === 'all' ? list : list.filter((s) => s.status === status);
  }, [suppliers, status]);

  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);

  const columns = useMemo<ColumnDef<Supplier>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Supplier',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.name}</p>
            <p className="text-xs text-muted-foreground">{row.original.supplierCode}</p>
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
        accessorKey: 'totalOrders',
        header: () => <span className="block text-right">Orders</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{row.original.totalOrders || 0}</span>
        ),
      },
      {
        accessorKey: 'outstandingBalance',
        header: () => <span className="block text-right">Payable</span>,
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
        cell: ({ row }) => (
          <Badge variant={row.original.status === 'active' ? 'success' : 'secondary'}>
            {row.original.status}
          </Badge>
        ),
      },
    ],
    [],
  );

  return (
    <div className="page-container">
      <PageHeader
        title="Suppliers"
        description="Supplier directory, purchase totals and payable balances."
        actions={
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" /> Add Supplier
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search name or phone…"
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
        loading={suppliers === null}
        emptyTitle="No suppliers found"
        emptyDescription="Try a different search or add a new supplier."
        page={page}
        pageSize={pageSize}
        total={filtered.length}
        onPageChange={setPage}
        onPageSizeChange={(s) => {
          setPageSize(s);
          setPage(1);
        }}
        onRowClick={(s) => navigate(`/parties/suppliers/${s.id}`)}
        getRowId={(s) => s.id}
      
        error={error}
        onRetry={retry}/>

      <SupplierFormDialog open={addOpen} onOpenChange={setAddOpen} />
    </div>
  );
}

export function SupplierFormDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const [form, setForm] = useState({
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    address: '',
    gstin: '',
    paymentTerms: '',
    creditLimit: 0,
    notes: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setForm({ name: '', contactPerson: '', phone: '', email: '', address: '', gstin: '', paymentTerms: '', creditLimit: 0, notes: '' });
      setErrors({});
    }
  }, [open]);

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async () => {
    const errs: Record<string, string> = {};
    if (!form.name.trim()) errs.name = 'Name is required';
    if (!form.phone.trim()) errs.phone = 'Phone is required';
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    setSaving(true);
    try {
      await services.suppliers.create({
        name: form.name.trim(),
        contactPerson: form.contactPerson.trim() || undefined,
        phone: form.phone.trim(),
        email: form.email.trim() || undefined,
        address: form.address.trim() || undefined,
        gstin: form.gstin.trim() || undefined,
        paymentTerms: form.paymentTerms.trim() || undefined,
        creditLimit: form.creditLimit,
        notes: form.notes.trim() || undefined,
        status: 'active',
      });
      toast.success('Supplier added', `${form.name.trim()} was added to the directory.`);
      onOpenChange(false);
    } catch {
      toast.error('Failed to add supplier');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Supplier</DialogTitle>
          <DialogDescription>Create a new supplier record.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="sup-name">Name *</Label>
            <Input
              id="sup-name"
              value={form.name}
              onChange={set('name')}
              placeholder="Business name"
            />
            {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sup-contact">Contact Person</Label>
            <Input
              id="sup-contact"
              value={form.contactPerson}
              onChange={set('contactPerson')}
              placeholder="Contact name"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sup-phone">Phone *</Label>
            <Input
              id="sup-phone"
              value={form.phone}
              onChange={set('phone')}
              placeholder="98xxx xxxxx"
            />
            {errors.phone && <p className="text-xs text-destructive">{errors.phone}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sup-email">Email</Label>
            <Input id="sup-email" type="email" value={form.email} onChange={set('email')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sup-terms">Payment Terms</Label>
            <Input
              id="sup-terms"
              value={form.paymentTerms}
              onChange={set('paymentTerms')}
              placeholder="e.g. Net 30, COD"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sup-credit-limit">Credit Limit</Label>
            <Input
              id="sup-credit-limit"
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
            <Label htmlFor="sup-address">Address</Label>
            <Input id="sup-address" value={form.address} onChange={set('address')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sup-gstin">GSTIN</Label>
            <Input id="sup-gstin" value={form.gstin} onChange={set('gstin')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sup-notes">Notes</Label>
            <Input id="sup-notes" value={form.notes} onChange={set('notes')} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} loading={saving}>
            Add Supplier
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
