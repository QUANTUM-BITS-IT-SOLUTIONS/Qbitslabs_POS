import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { Brand, Product } from '@/shared';
import { MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import { services } from '@/services';
import { useDataVersion } from '@/stores/dataStore';
import { toast } from '@/stores/uiStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { SearchInput } from '@/components/common/SearchInput';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

interface BrandFormState {
  name: string;
  status: Brand['status'];
}

const emptyForm: BrandFormState = { name: '', status: 'active' };

function statusVariant(status: Brand['status']) {
  return status === 'active' ? ('success' as const) : ('secondary' as const);
}

export function BrandsPage() {
  const dataVersion = useDataVersion();
  const [brands, setBrands] = useState<Brand[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Brand | null>(null);
  const [form, setForm] = useState<BrandFormState>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Brand | null>(null);
  const [deleting, setDeleting] = useState(false);

  const { error, fail, retry, reloadKey } = useTableError();

  useEffect(() => {
    let live = true;
    setLoading(true);
    Promise.all([services.brands.list(), Promise.resolve(services.products.all())])
      .then(([brs, prods]) => {
        if (!live) return;
        setBrands([...brs]);
        setProducts([...prods]);
      })
      .catch((e) => {
        fail(e);
        if (live) toast.error('Failed to load brands');
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [dataVersion, reloadKey]);

  const filteredBrands = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return brands;
    return brands.filter((b) => b.name.toLowerCase().includes(term));
  }, [brands, search]);

  const productCounts = useMemo(() => {
    const counts = new Map<string, number>();
    products.forEach((p) => {
      if (p.brandId) counts.set(p.brandId, (counts.get(p.brandId) ?? 0) + 1);
    });
    return counts;
  }, [products]);

  const openEdit = useCallback((brand: Brand) => {
    setEditing(brand);
    setForm({ name: brand.name, status: brand.status });
    setErrors({});
    setFormOpen(true);
  }, []);

  const columns = useMemo<ColumnDef<Brand, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Brand',
        cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
      },
      {
        id: 'productCount',
        header: () => <span className="block text-right">Products</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {productCounts.get(row.original.id) ?? 0}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => (
          <Badge variant={statusVariant(row.original.status)}>
            {row.original.status === 'active' ? 'Active' : 'Inactive'}
          </Badge>
        ),
      },
      {
        id: 'actions',
        header: 'Actions',
        cell: ({ row }) => {
          const brand = row.original;
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  aria-label={`Actions for ${brand.name}`}
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => openEdit(brand)}>
                  <Pencil className="mr-2 h-4 w-4" /> Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-destructive"
                  onSelect={() => setDeleteTarget(brand)}
                >
                  <Trash2 className="mr-2 h-4 w-4" /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
      },
    ],
    [openEdit, productCounts],
  );

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setErrors({});
    setFormOpen(true);
  };

  const saveBrand = async () => {
    const nextErrors: Record<string, string> = {};
    if (!form.name.trim()) nextErrors.name = 'Brand name is required';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const payload: Partial<Brand> = { name: form.name.trim(), status: form.status };
    setSaving(true);
    try {
      if (editing) await services.brands.update(editing.id, payload);
      else await services.brands.create(payload);
      toast.success(editing ? 'Brand updated' : 'Brand created', payload.name);
      setFormOpen(false);
    } catch {
      toast.error('Failed to save brand');
    } finally {
      setSaving(false);
    }
  };

  const deleteBrand = async () => {
    if (!deleteTarget) return;
    const count = productCounts.get(deleteTarget.id) ?? 0;
    if (count > 0) {
      toast.error(
        'Cannot delete brand',
        `${deleteTarget.name} still has ${count} product${count === 1 ? '' : 's'}.`,
      );
      setDeleteTarget(null);
      return;
    }
    setDeleting(true);
    try {
      await services.brands.remove(deleteTarget.id);
      toast.success('Brand deleted', deleteTarget.name);
      setDeleteTarget(null);
    } catch {
      toast.error('Failed to delete brand');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Brands"
        description="Manage product brands used across the catalogue."
        actions={
          <Button onClick={openCreate}>
            <Plus className="mr-1.5 h-4 w-4" />
            Add Brand
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search brands…"
          className="w-full sm:w-80"
        />
        <Badge variant="secondary">{filteredBrands.length} brands</Badge>
      </div>

      <DataTable
        columns={columns}
        data={filteredBrands}
        loading={loading}
        getRowId={(b) => b.id}
        emptyTitle="No brands found"
        emptyDescription="Try a different search or add a brand."
      
        error={error}
        onRetry={retry}/>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Brand' : 'Add Brand'}</DialogTitle>
            <DialogDescription>
              {editing ? `Update ${editing.name}` : 'Create a new product brand.'}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div>
              <Label htmlFor="brand-name">Name *</Label>
              <Input
                id="brand-name"
                className="mt-1"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
              {errors.name && <p className="mt-1 text-xs text-destructive">{errors.name}</p>}
            </div>
            <div className="flex items-center justify-between rounded-md border p-3">
              <div>
                <Label htmlFor="brand-active">Active</Label>
                <p className="text-xs text-muted-foreground">
                  Inactive brands remain on historical products.
                </p>
              </div>
              <Switch
                id="brand-active"
                checked={form.status === 'active'}
                onCheckedChange={(checked) =>
                  setForm((f) => ({ ...f, status: checked ? 'active' : 'inactive' }))
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveBrand} loading={saving}>
              {editing ? 'Save changes' : 'Create brand'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete brand?"
        description={
          deleteTarget
            ? `Delete ${deleteTarget.name}. Brands with products cannot be removed.`
            : undefined
        }
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={deleteBrand}
      />
    </div>
  );
}
