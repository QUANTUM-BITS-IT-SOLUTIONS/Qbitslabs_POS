import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { GST_RATES } from '@/shared';
import type { Brand, Category, PackType, Product, ProductStatus } from '@/shared';
import { Eye, MoreHorizontal, Pencil, Plus, Trash2, Upload, Download } from 'lucide-react';
import { services } from '@/services';
import { useDataVersion } from '@/stores/dataStore';
import { toast } from '@/stores/uiStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { SearchInput } from '@/components/common/SearchInput';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { useTableError } from '@/hooks/useTableError';
import { ProductImage } from '@/components/common/ProductImage';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
import { formatCurrency, formatQty } from '@/lib/utils';

const PAGE_SIZE = 15;
const ALL = 'all';
const NO_BRAND = 'none';

interface ProductFormState {
  name: string;
  sku: string;
  barcode: string;
  categoryId: string;
  brandId: string;
  purchasePrice: string;
  sellingPrice: string;
  mrp: string;
  gstRate: string;
  unit: string;
  packType: PackType;
  stock: string;
  minStock: string;
  hsnCode: string;
  status: ProductStatus;
}

const emptyForm: ProductFormState = {
  name: '',
  sku: '',
  barcode: '',
  categoryId: '',
  brandId: NO_BRAND,
  purchasePrice: '',
  sellingPrice: '',
  mrp: '',
  gstRate: '0',
  unit: 'pcs',
  packType: 'packaged',
  stock: '0',
  minStock: '0',
  hsnCode: '',
  status: 'active',
};

function productStatusVariant(status: ProductStatus) {
  if (status === 'active') return 'success' as const;
  if (status === 'out_of_stock') return 'destructive' as const;
  return 'secondary' as const;
}

function productStatusLabel(status: ProductStatus) {
  if (status === 'active') return 'Active';
  if (status === 'out_of_stock') return 'Out of stock';
  return 'Inactive';
}

function stockBadgeVariant(product: Product) {
  if (product.stock <= 0) return 'destructive' as const;
  if (product.stock <= product.minStock) return 'warning' as const;
  return 'default' as const;
}

function numberOrNull(value: string): number | null {
  if (value.trim() === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function ProductsPage() {
  const dataVersion = useDataVersion();
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState<string>(ALL);
  const [brandId, setBrandId] = useState<string>(ALL);
  const [status, setStatus] = useState<ProductStatus | 'all'>(ALL);
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [items, setItems] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [detailsProduct, setDetailsProduct] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const { error, fail, clear, retry, reloadKey } = useTableError();

  useEffect(() => {
    let live = true;
    Promise.all([services.categories.list(), services.brands.list()])
      .then(([cats, brs]) => {
        if (!live) return;
        setCategories([...cats]);
        setBrands([...brs]);
      })
      .catch(() => toast.error('Failed to load catalogue filters'));
    return () => {
      live = false;
    };
  }, [dataVersion]);

  useEffect(() => {
    let live = true;
    setLoading(true);
    services.products
      .list({
        search: search || undefined,
        categoryId: categoryId === ALL ? undefined : categoryId,
        brandId: brandId === ALL ? undefined : brandId,
        status: status === ALL ? undefined : status,
        lowStock: lowStockOnly || undefined,
        page,
        pageSize,
      })
      .then((res) => {
        if (!live) return;
        setItems(res.items);
        setTotal(res.total);
        clear();
      })
      .catch((e) => {
        if (!live) return;
        fail(e);
        toast.error('Failed to load products');
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [search, categoryId, brandId, status, lowStockOnly, page, pageSize, dataVersion, reloadKey, fail, clear]);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);
  const brandMap = useMemo(() => new Map(brands.map((b) => [b.id, b.name])), [brands]);

  const openEdit = useCallback((product: Product) => {
    setEditingProduct(product);
    setForm({
      name: product.name,
      sku: product.sku,
      barcode: product.barcode ?? '',
      categoryId: product.categoryId,
      brandId: product.brandId ?? NO_BRAND,
      purchasePrice: String(product.purchasePrice),
      sellingPrice: String(product.sellingPrice),
      mrp: String(product.mrp),
      gstRate: String(product.gstRate),
      unit: product.unit,
      packType: product.packType,
      stock: String(product.stock),
      minStock: String(product.minStock),
      hsnCode: product.hsnCode ?? '',
      status: product.status,
    });
    setErrors({});
    setFormOpen(true);
  }, []);

  const columns = useMemo<ColumnDef<Product, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Product',
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div className="flex min-w-[220px] items-center gap-3">
              <ProductImage name={p.name} className="h-10 w-10 shrink-0" />
              <div className="min-w-0">
                <p className="truncate font-medium">{p.name}</p>
                <p className="text-xs text-muted-foreground">{p.sku}</p>
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: 'barcode',
        header: 'Barcode',
        cell: ({ row }) => (
          <span className="font-mono text-xs">{row.original.barcode ?? '—'}</span>
        ),
      },
      {
        accessorKey: 'categoryId',
        header: 'Category',
        cell: ({ row }) => categoryMap.get(row.original.categoryId) ?? 'Uncategorised',
      },
      {
        accessorKey: 'brandId',
        header: 'Brand',
        cell: ({ row }) =>
          row.original.brandId ? (brandMap.get(row.original.brandId) ?? '—') : '—',
      },
      {
        accessorKey: 'purchasePrice',
        header: () => <span className="block text-right">Purchase</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {formatCurrency(row.original.purchasePrice)}
          </span>
        ),
      },
      {
        accessorKey: 'sellingPrice',
        header: () => <span className="block text-right">Selling</span>,
        cell: ({ row }) => (
          <span className="block text-right font-medium tabular-nums">
            {formatCurrency(row.original.sellingPrice)}
          </span>
        ),
      },
      {
        accessorKey: 'mrp',
        header: () => <span className="block text-right">MRP</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatCurrency(row.original.mrp)}</span>
        ),
      },
      {
        accessorKey: 'gstRate',
        header: () => <span className="block text-right">GST</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{row.original.gstRate}%</span>
        ),
      },
      {
        accessorKey: 'stock',
        header: 'Stock',
        cell: ({ row }) => {
          const p = row.original;
          return (
            <Badge variant={stockBadgeVariant(p)} className="tabular-nums">
              {formatQty(p.stock)} / min {formatQty(p.minStock)}
            </Badge>
          );
        },
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => (
          <Badge variant={productStatusVariant(row.original.status)}>
            {productStatusLabel(row.original.status)}
          </Badge>
        ),
      },
      {
        id: 'actions',
        header: 'Actions',
        cell: ({ row }) => {
          const p = row.original;
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  aria-label={`Actions for ${p.name}`}
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => setDetailsProduct(p)}>
                  <Eye className="mr-2 h-4 w-4" /> View details
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => openEdit(p)}>
                  <Pencil className="mr-2 h-4 w-4" /> Edit
                </DropdownMenuItem>
                <DropdownMenuItem className="text-destructive" onSelect={() => setDeleteTarget(p)}>
                  <Trash2 className="mr-2 h-4 w-4" /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
      },
    ],
    [brandMap, categoryMap, openEdit],
  );

  const openCreate = () => {
    setEditingProduct(null);
    setForm(emptyForm);
    setErrors({});
    setFormOpen(true);
  };

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = 'Product name is required';
    if (!form.sku.trim()) next.sku = 'SKU is required';
    if (!form.categoryId) next.categoryId = 'Category is required';
    for (const key of ['purchasePrice', 'sellingPrice', 'mrp'] as const) {
      const value = numberOrNull(form[key]);
      if (value === null || value < 0) next[key] = 'Enter a valid amount';
    }
    for (const key of ['stock', 'minStock'] as const) {
      const value = numberOrNull(form[key]);
      if (value === null || value < 0) next[key] = 'Enter a valid quantity';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const saveProduct = async () => {
    if (!validate()) return;
    const payload: Partial<Product> = {
      name: form.name.trim(),
      sku: form.sku.trim(),
      barcode: form.barcode.trim() || undefined,
      categoryId: form.categoryId,
      brandId: form.brandId === NO_BRAND ? undefined : form.brandId,
      purchasePrice: Number(form.purchasePrice),
      sellingPrice: Number(form.sellingPrice),
      mrp: Number(form.mrp),
      gstRate: Number(form.gstRate),
      unit: form.unit.trim() || 'pcs',
      packType: form.packType,
      stock: Number(form.stock || '0'),
      minStock: Number(form.minStock || '0'),
      hsnCode: form.hsnCode.trim() || undefined,
      status: form.status,
    };
    const stockChanged = editingProduct ? Number(form.stock) !== editingProduct.stock : false;
    const statusChanged = editingProduct ? form.status !== editingProduct.status : false;
    if (editingProduct && !stockChanged) {
      delete payload.stock;
    }
    setSaving(true);
    try {
      let saved = editingProduct
        ? await services.products.update(editingProduct.id, payload)
        : await services.products.create(payload);
      if (
        editingProduct &&
        stockChanged &&
        saved.status !== form.status &&
        (statusChanged || form.status === 'inactive')
      ) {
        saved = await services.products.update(saved.id, { status: form.status });
      }
      toast.success(editingProduct ? 'Product updated' : 'Product created', saved.name);
      if (detailsProduct?.id === saved.id) setDetailsProduct(saved);
      setFormOpen(false);
      if (!editingProduct) setPage(1);
    } catch {
      toast.error('Failed to save product');
    } finally {
      setSaving(false);
    }
  };

  const deleteProduct = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await services.products.remove(deleteTarget.id);
      toast.success('Product deleted', deleteTarget.name);
      setDeleteTarget(null);
      const remaining = Math.max(0, total - 1);
      if (items.length === 1) setPage(remaining === 0 ? 1 : Math.ceil(remaining / pageSize));
      if (detailsProduct?.id === deleteTarget.id) setDetailsProduct(null);
    } catch {
      toast.error('Failed to delete product');
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const result = await services.products.exportAll();
      const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `products-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Export complete', `${result.count} products exported`);
    } catch {
      toast.error('Export failed');
    } finally {
      setExporting(false);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImporting(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { products?: Record<string, unknown>[] };
      const rows = Array.isArray(parsed) ? parsed : (parsed.products ?? []);
      if (rows.length === 0) {
        toast.error('No products found', 'The file does not contain a products array.');
        return;
      }
      const result = await services.products.importMany(rows);
      toast.success(
        'Import complete',
        `${result.created} created, ${result.updated} updated, ${result.skipped} skipped`,
      );
      if (result.errors.length > 0) {
        console.warn('Import errors:', result.errors);
      }
    } catch {
      toast.error('Import failed', 'Invalid JSON file.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Products"
        description="Manage catalogue items, pricing, GST and stock thresholds."
        actions={
          <div className="flex items-center gap-2">
            <input
              type="file"
              accept=".json"
              className="hidden"
              id="product-import"
              onChange={(e) => void handleImport(e)}
            />
            <Button
              variant="outline"
              onClick={() => document.getElementById('product-import')?.click()}
              loading={importing}
            >
              <Upload className="mr-1.5 h-4 w-4" />
              Import
            </Button>
            <Button variant="outline" onClick={() => void handleExport()} loading={exporting}>
              <Download className="mr-1.5 h-4 w-4" />
              Export
            </Button>
            <Button onClick={openCreate}>
              <Plus className="mr-1.5 h-4 w-4" />
              Add Product
            </Button>
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search name, SKU or barcode…"
          className="w-full sm:w-72"
        />
        <Select
          value={categoryId}
          onValueChange={(v) => {
            setCategoryId(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-52">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All categories</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={brandId}
          onValueChange={(v) => {
            setBrandId(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Brand" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All brands</SelectItem>
            {brands.map((b) => (
              <SelectItem key={b.id} value={b.id}>
                {b.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={status}
          onValueChange={(v) => {
            setStatus(v as ProductStatus | 'all');
            setPage(1);
          }}
        >
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
            <SelectItem value="out_of_stock">Out of stock</SelectItem>
          </SelectContent>
        </Select>
        <label
          htmlFor="low-stock-only"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Checkbox
            id="low-stock-only"
            checked={lowStockOnly}
            onCheckedChange={(checked) => {
              setLowStockOnly(checked === true);
              setPage(1);
            }}
          />
          Low stock only
        </label>
      </div>

      <DataTable
        columns={columns}
        data={items}
        loading={loading}
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
        getRowId={(p) => p.id}
        emptyTitle="No products found"
        emptyDescription="Try changing filters or add a new product."
        error={error}
        onRetry={retry}
      />

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingProduct ? 'Edit Product' : 'Add Product'}</DialogTitle>
            <DialogDescription>
              {editingProduct ? `Update ${editingProduct.name}` : 'Create a new catalogue item.'}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="product-name">Name *</Label>
              <Input
                id="product-name"
                className="mt-1"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
              {errors.name && <p className="mt-1 text-xs text-destructive">{errors.name}</p>}
            </div>
            <div>
              <Label htmlFor="product-sku">SKU *</Label>
              <Input
                id="product-sku"
                className="mt-1"
                value={form.sku}
                onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
              />
              {errors.sku && <p className="mt-1 text-xs text-destructive">{errors.sku}</p>}
            </div>
            <div>
              <Label htmlFor="product-barcode">Barcode</Label>
              <Input
                id="product-barcode"
                className="mt-1 font-mono"
                value={form.barcode}
                onChange={(e) => setForm((f) => ({ ...f, barcode: e.target.value }))}
              />
            </div>
            <div>
              <Label>Category *</Label>
              <Select
                value={form.categoryId || 'none'}
                onValueChange={(v) => setForm((f) => ({ ...f, categoryId: v === 'none' ? '' : v }))}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Select category</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.categoryId && (
                <p className="mt-1 text-xs text-destructive">{errors.categoryId}</p>
              )}
            </div>
            <div>
              <Label>Brand</Label>
              <Select
                value={form.brandId}
                onValueChange={(v) => setForm((f) => ({ ...f, brandId: v }))}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select brand" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_BRAND}>No brand</SelectItem>
                  {brands.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="purchase-price">Purchase price (₹)</Label>
              <Input
                id="purchase-price"
                className="mt-1"
                type="number"
                min="0"
                step="0.01"
                value={form.purchasePrice}
                onChange={(e) => setForm((f) => ({ ...f, purchasePrice: e.target.value }))}
              />
              {errors.purchasePrice && (
                <p className="mt-1 text-xs text-destructive">{errors.purchasePrice}</p>
              )}
            </div>
            <div>
              <Label htmlFor="selling-price">Selling price (₹)</Label>
              <Input
                id="selling-price"
                className="mt-1"
                type="number"
                min="0"
                step="0.01"
                value={form.sellingPrice}
                onChange={(e) => setForm((f) => ({ ...f, sellingPrice: e.target.value }))}
              />
              {errors.sellingPrice && (
                <p className="mt-1 text-xs text-destructive">{errors.sellingPrice}</p>
              )}
            </div>
            <div>
              <Label htmlFor="mrp">MRP (₹)</Label>
              <Input
                id="mrp"
                className="mt-1"
                type="number"
                min="0"
                step="0.01"
                value={form.mrp}
                onChange={(e) => setForm((f) => ({ ...f, mrp: e.target.value }))}
              />
              {errors.mrp && <p className="mt-1 text-xs text-destructive">{errors.mrp}</p>}
            </div>
            <div>
              <Label>GST rate</Label>
              <Select
                value={form.gstRate}
                onValueChange={(v) => setForm((f) => ({ ...f, gstRate: v }))}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {GST_RATES.map((rate) => (
                    <SelectItem key={rate} value={String(rate)}>
                      {rate}%
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="unit">Unit</Label>
              <Input
                id="unit"
                className="mt-1"
                value={form.unit}
                onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))}
                placeholder="pcs, kg, L…"
              />
            </div>
            <div>
              <Label>Pack type</Label>
              <Select
                value={form.packType}
                onValueChange={(v) => setForm((f) => ({ ...f, packType: v as PackType }))}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="packaged">Packaged</SelectItem>
                  <SelectItem value="loose">Loose</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="stock">Stock</Label>
              <Input
                id="stock"
                className="mt-1"
                type="number"
                min="0"
                step="0.001"
                value={form.stock}
                onChange={(e) => setForm((f) => ({ ...f, stock: e.target.value }))}
              />
              {errors.stock && <p className="mt-1 text-xs text-destructive">{errors.stock}</p>}
            </div>
            <div>
              <Label htmlFor="min-stock">Minimum stock</Label>
              <Input
                id="min-stock"
                className="mt-1"
                type="number"
                min="0"
                step="0.001"
                value={form.minStock}
                onChange={(e) => setForm((f) => ({ ...f, minStock: e.target.value }))}
              />
              {errors.minStock && (
                <p className="mt-1 text-xs text-destructive">{errors.minStock}</p>
              )}
            </div>
            <div>
              <Label htmlFor="hsn">HSN code</Label>
              <Input
                id="hsn"
                className="mt-1"
                value={form.hsnCode}
                onChange={(e) => setForm((f) => ({ ...f, hsnCode: e.target.value }))}
              />
            </div>
            <div>
              <Label>Status</Label>
              <Select
                value={form.status}
                onValueChange={(v) => setForm((f) => ({ ...f, status: v as ProductStatus }))}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                  <SelectItem value="out_of_stock">Out of stock</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveProduct} loading={saving}>
              {editingProduct ? 'Save changes' : 'Create product'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!detailsProduct} onOpenChange={(open) => !open && setDetailsProduct(null)}>
        <DialogContent className="max-w-lg">
          {detailsProduct && (
            <>
              <DialogHeader>
                <DialogTitle>{detailsProduct.name}</DialogTitle>
                <DialogDescription>Product details</DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 sm:grid-cols-[96px_1fr]">
                <ProductImage name={detailsProduct.name} className="h-24 w-24" />
                <div className="grid gap-2 text-sm">
                  <div className="flex justify-between gap-4">
                    <span className="text-muted-foreground">SKU</span>
                    <span className="font-medium">{detailsProduct.sku}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-muted-foreground">Barcode</span>
                    <span className="font-mono">{detailsProduct.barcode ?? '—'}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-muted-foreground">Category</span>
                    <span>{categoryMap.get(detailsProduct.categoryId) ?? '—'}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-muted-foreground">Brand</span>
                    <span>
                      {detailsProduct.brandId
                        ? (brandMap.get(detailsProduct.brandId) ?? '—')
                        : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-muted-foreground">Stock</span>
                    <Badge variant={stockBadgeVariant(detailsProduct)}>
                      {formatQty(detailsProduct.stock)} / min {formatQty(detailsProduct.minStock)}
                    </Badge>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-muted-foreground">Unit / pack</span>
                    <span>
                      {detailsProduct.unit} · {detailsProduct.packType}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-muted-foreground">HSN</span>
                    <span className="font-mono">{detailsProduct.hsnCode ?? '—'}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-muted-foreground">Status</span>
                    <Badge variant={productStatusVariant(detailsProduct.status)}>
                      {productStatusLabel(detailsProduct.status)}
                    </Badge>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 rounded-lg border p-3 text-sm sm:grid-cols-3">
                <div>
                  <p className="text-xs text-muted-foreground">Purchase</p>
                  <p className="font-medium tabular-nums">
                    {formatCurrency(detailsProduct.purchasePrice)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Selling</p>
                  <p className="font-medium tabular-nums">
                    {formatCurrency(detailsProduct.sellingPrice)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">MRP / GST</p>
                  <p className="font-medium tabular-nums">
                    {formatCurrency(detailsProduct.mrp)} / {detailsProduct.gstRate}%
                  </p>
                </div>
              </div>

              {detailsProduct.productSuppliers && detailsProduct.productSuppliers.length > 0 && (
                <div>
                  <p className="mb-1 text-xs font-medium text-muted-foreground">Suppliers</p>
                  <div className="space-y-1">
                    {detailsProduct.productSuppliers.map((ps) => (
                      <div
                        key={ps.id}
                        className="flex items-center justify-between rounded border px-2 py-1 text-sm"
                      >
                        <span>
                          {ps.supplierName}
                          {ps.isPreferred && (
                            <Badge variant="secondary" className="ml-1.5 text-[10px]">
                              Preferred
                            </Badge>
                          )}
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          {formatCurrency(ps.purchasePrice)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {detailsProduct.sellingUnits && detailsProduct.sellingUnits.length > 0 && (
                <div>
                  <p className="mb-1 text-xs font-medium text-muted-foreground">Selling units</p>
                  <div className="space-y-1">
                    {detailsProduct.sellingUnits.map((su) => (
                      <div
                        key={su.id}
                        className="flex items-center justify-between rounded border px-2 py-1 text-sm"
                      >
                        <span>
                          {su.quantity} {su.unitCode}
                          {su.isDefault && (
                            <Badge variant="secondary" className="ml-1.5 text-[10px]">
                              Default
                            </Badge>
                          )}
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          {formatCurrency(su.sellingPrice)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {detailsProduct.batches && detailsProduct.batches.length > 0 && (
                <div>
                  <p className="mb-1 text-xs font-medium text-muted-foreground">Batches</p>
                  <div className="space-y-1">
                    {detailsProduct.batches.map((b) => (
                      <div
                        key={b.id}
                        className="flex items-center justify-between rounded border px-2 py-1 text-sm"
                      >
                        <span>
                          {b.batchNumber}
                          {b.expiryDate && (
                            <span className="ml-1.5 text-xs text-muted-foreground">
                              exp {b.expiryDate}
                            </span>
                          )}
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          {formatQty(b.quantity)} · {formatCurrency(b.purchasePrice)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete product?"
        description={
          deleteTarget
            ? `This will remove ${deleteTarget.name} from the catalogue.`
            : undefined
        }
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={deleteProduct}
      />
    </div>
  );
}
