import { useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { Category, Product } from '@/shared';
import { AlertTriangle, Package, ShoppingCart, XCircle } from 'lucide-react';
import { services } from '@/services';
import { useDataVersion } from '@/stores/dataStore';
import { toast } from '@/stores/uiStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { SearchInput } from '@/components/common/SearchInput';
import { StatCard } from '@/components/common/StatCard';
import { ProductImage } from '@/components/common/ProductImage';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { formatNumber, formatQty } from '@/lib/utils';

function severityRatio(product: Product): number {
  if (product.minStock <= 0) return product.stock <= 0 ? 0 : 1;
  return product.stock / product.minStock;
}

function severity(product: Product): {
  label: string;
  variant: 'destructive' | 'warning' | 'info';
} {
  const ratio = severityRatio(product);
  if (product.stock <= 0 || ratio <= 0.25) return { label: 'Critical', variant: 'destructive' };
  if (ratio <= 0.6) return { label: 'High', variant: 'warning' };
  return { label: 'Watch', variant: 'info' };
}

function deficit(product: Product): number {
  return Math.max(0, product.minStock - product.stock);
}

export function LowStockPage() {
  const dataVersion = useDataVersion();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const { error, fail, retry, reloadKey } = useTableError();

  useEffect(() => {
    let live = true;
    setLoading(true);
    Promise.all([services.inventory.lowStock(), services.categories.list()])
      .then(([lowStock, cats]) => {
        if (!live) return;
        setProducts(lowStock);
        setCategories([...cats]);
      })
      .catch((e) => {
        fail(e);
        if (live) toast.error('Failed to load low stock items');
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [dataVersion, reloadKey]);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  const sortedProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    const filtered = term
      ? products.filter(
          (p) =>
            p.name.toLowerCase().includes(term) ||
            p.sku.toLowerCase().includes(term) ||
            (categoryMap.get(p.categoryId) ?? '').toLowerCase().includes(term),
        )
      : products;
    return [...filtered].sort((a, b) => {
      const ratioDiff = severityRatio(a) - severityRatio(b);
      if (ratioDiff !== 0) return ratioDiff;
      return a.name.localeCompare(b.name);
    });
  }, [products, search, categoryMap]);

  const summary = useMemo(() => {
    const outOfStock = products.filter((p) => p.stock <= 0).length;
    const totalDeficit = products.reduce((sum, p) => sum + deficit(p), 0);
    const affectedCategories = new Set(products.map((p) => p.categoryId)).size;
    return { total: products.length, outOfStock, totalDeficit, affectedCategories };
  }, [products]);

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
        accessorKey: 'categoryId',
        header: 'Category',
        cell: ({ row }) => categoryMap.get(row.original.categoryId) ?? 'Uncategorised',
      },
      {
        accessorKey: 'stock',
        header: () => <span className="block text-right">Current</span>,
        cell: ({ row }) => (
          <span
            className={`block text-right font-medium tabular-nums ${row.original.stock <= 0 ? 'text-destructive' : ''}`}
          >
            {formatQty(row.original.stock)}
          </span>
        ),
      },
      {
        accessorKey: 'minStock',
        header: () => <span className="block text-right">Min stock</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{formatQty(row.original.minStock)}</span>
        ),
      },
      {
        id: 'deficit',
        header: () => <span className="block text-right">Deficit</span>,
        cell: ({ row }) => (
          <span className="block text-right font-medium tabular-nums text-warning">
            {formatQty(deficit(row.original))}
          </span>
        ),
      },
      {
        id: 'severity',
        header: 'Severity',
        cell: ({ row }) => {
          const s = severity(row.original);
          return <Badge variant={s.variant}>{s.label}</Badge>;
        },
      },
    ],
    [categoryMap],
  );

  return (
    <div className="page-container">
      <PageHeader
        title="Low Stock"
        description="Items at or below minimum stock, sorted by restock urgency."
      />

      {loading ? (
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-lg" />
          ))}
        </div>
      ) : (
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatCard
            label="Items needing restock"
            value={formatNumber(summary.total)}
            icon={AlertTriangle}
          />
          <StatCard label="Out of stock" value={formatNumber(summary.outOfStock)} icon={XCircle} />
          <StatCard label="Total deficit" value={formatQty(summary.totalDeficit)} icon={Package} />
          <StatCard
            label="Categories affected"
            value={formatNumber(summary.affectedCategories)}
            icon={ShoppingCart}
          />
        </div>
      )}

      <div className="mb-4">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search product, SKU or category…"
          className="w-full sm:w-96"
        />
      </div>

      <DataTable
        columns={columns}
        data={sortedProducts}
        loading={loading}
        getRowId={(p) => p.id}
        emptyTitle="No low-stock items"
        emptyDescription="Try a different search or restock items to clear low-stock alerts."
      
        error={error}
        onRetry={retry}/>
    </div>
  );
}
