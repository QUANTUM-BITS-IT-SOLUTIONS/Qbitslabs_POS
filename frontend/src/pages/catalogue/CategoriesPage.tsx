import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { Category, Product } from '@/shared';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';

const NONE = 'none';

type CategoryStatus = Category['status'];

interface CategoryFormState {
  name: string;
  description: string;
  parentId: string;
  status: CategoryStatus;
}

const emptyForm: CategoryFormState = {
  name: '',
  description: '',
  parentId: NONE,
  status: 'active',
};

function statusVariant(status: CategoryStatus) {
  return status === 'active' ? ('success' as const) : ('secondary' as const);
}

export function CategoriesPage() {
  const dataVersion = useDataVersion();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState<CategoryFormState>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);

  const { error, fail, retry, reloadKey } = useTableError();

  useEffect(() => {
    let live = true;
    setLoading(true);
    Promise.all([services.categories.list(), Promise.resolve(services.products.all())])
      .then(([cats, prods]) => {
        if (!live) return;
        setCategories([...cats]);
        setProducts([...prods]);
      })
      .catch((e) => {
        fail(e);
        if (live) toast.error('Failed to load categories');
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [dataVersion, reloadKey]);

  const filteredCategories = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return categories;
    return categories.filter(
      (c) =>
        c.name.toLowerCase().includes(term) || (c.description ?? '').toLowerCase().includes(term),
    );
  }, [categories, search]);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);
  const productCounts = useMemo(() => {
    const counts = new Map<string, number>();
    products.forEach((p) => counts.set(p.categoryId, (counts.get(p.categoryId) ?? 0) + 1));
    return counts;
  }, [products]);

  const openEdit = useCallback((category: Category) => {
    setEditing(category);
    setForm({
      name: category.name,
      description: category.description ?? '',
      parentId: category.parentId ?? NONE,
      status: category.status,
    });
    setErrors({});
    setFormOpen(true);
  }, []);

  const columns = useMemo<ColumnDef<Category, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Category',
        cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
      },
      {
        accessorKey: 'description',
        header: 'Description',
        cell: ({ row }) => (
          <span
            className="block max-w-[320px] truncate text-muted-foreground"
            title={row.original.description}
          >
            {row.original.description || '—'}
          </span>
        ),
      },
      {
        accessorKey: 'parentId',
        header: 'Parent',
        cell: ({ row }) =>
          row.original.parentId ? (categoryMap.get(row.original.parentId) ?? '—') : '—',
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
          const category = row.original;
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  aria-label={`Actions for ${category.name}`}
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => openEdit(category)}>
                  <Pencil className="mr-2 h-4 w-4" /> Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-destructive"
                  onSelect={() => setDeleteTarget(category)}
                >
                  <Trash2 className="mr-2 h-4 w-4" /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
      },
    ],
    [categoryMap, openEdit, productCounts],
  );

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setErrors({});
    setFormOpen(true);
  };

  const saveCategory = async () => {
    const nextErrors: Record<string, string> = {};
    if (!form.name.trim()) nextErrors.name = 'Category name is required';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const payload: Partial<Category> = {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      parentId: form.parentId === NONE ? null : form.parentId,
      status: form.status,
    };
    setSaving(true);
    try {
      if (editing) await services.categories.update(editing.id, payload);
      else await services.categories.create(payload);
      toast.success(editing ? 'Category updated' : 'Category created', payload.name);
      setFormOpen(false);
    } catch {
      toast.error('Failed to save category');
    } finally {
      setSaving(false);
    }
  };

  const deleteCategory = async () => {
    if (!deleteTarget) return;
    const count = productCounts.get(deleteTarget.id) ?? 0;
    if (count > 0) {
      toast.error(
        'Cannot delete category',
        `${deleteTarget.name} still has ${count} product${count === 1 ? '' : 's'}.`,
      );
      setDeleteTarget(null);
      return;
    }
    setDeleting(true);
    try {
      await services.categories.remove(deleteTarget.id);
      toast.success('Category deleted', deleteTarget.name);
      setDeleteTarget(null);
    } catch {
      toast.error('Failed to delete category');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Categories"
        description="Organise products into catalogue categories."
        actions={
          <Button onClick={openCreate}>
            <Plus className="mr-1.5 h-4 w-4" />
            Add Category
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search categories…"
          className="w-full sm:w-80"
        />
        <Badge variant="secondary">{filteredCategories.length} categories</Badge>
      </div>

      <DataTable
        columns={columns}
        data={filteredCategories}
        loading={loading}
        getRowId={(c) => c.id}
        emptyTitle="No categories found"
        emptyDescription="Try a different search or add a category."
      
        error={error}
        onRetry={retry}/>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Category' : 'Add Category'}</DialogTitle>
            <DialogDescription>
              {editing ? `Update ${editing.name}` : 'Create a new product category.'}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div>
              <Label htmlFor="category-name">Name *</Label>
              <Input
                id="category-name"
                className="mt-1"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
              {errors.name && <p className="mt-1 text-xs text-destructive">{errors.name}</p>}
            </div>
            <div>
              <Label htmlFor="category-description">Description</Label>
              <Textarea
                id="category-description"
                className="mt-1"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Optional category description"
              />
            </div>
            <div>
              <Label>Parent category</Label>
              <Select
                value={form.parentId}
                onValueChange={(v) => setForm((f) => ({ ...f, parentId: v }))}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>None</SelectItem>
                  {categories
                    .filter((c) => c.id !== editing?.id)
                    .map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between rounded-md border p-3">
              <div>
                <Label htmlFor="category-active">Active</Label>
                <p className="text-xs text-muted-foreground">
                  Inactive categories stay in history but are hidden from new selections.
                </p>
              </div>
              <Switch
                id="category-active"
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
            <Button onClick={saveCategory} loading={saving}>
              {editing ? 'Save changes' : 'Create category'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete category?"
        description={
          deleteTarget
            ? `Delete ${deleteTarget.name}. Categories with products cannot be removed.`
            : undefined
        }
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={deleteCategory}
      />
    </div>
  );
}
