import { useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { Category, Product, StockStatus } from '@/shared';
import {
  AlertTriangle,
  CheckCircle2,
  Package,
  Wallet,
  XCircle,
} from 'lucide-react';
import { services } from '@/services';
import { useDataVersion } from '@/stores/dataStore';
import { toast } from '@/stores/uiStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { SearchInput } from '@/components/common/SearchInput';
import { StatCard, MoneyStat } from '@/components/common/StatCard';
import { ProductImage } from '@/components/common/ProductImage';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { formatNumber, formatQty } from '@/lib/utils';

const ALL = 'all';
const PAGE_SIZE = 20;

interface Valuation {
  totalValue: number;
  totalCost: number;
  items: number;
}

function stockStatus(product: Product): StockStatus {
  if (product.stock <= 0) return 'out_of_stock';
  if (product.stock <= product.minStock) return 'low_stock';
  return 'in_stock';
}

function stockStatusVariant(status: StockStatus) {
  if (status === 'in_stock') return 'success' as const;
  if (status === 'low_stock') return 'warning' as const;
  return 'destructive' as const;
}

function stockStatusLabel(status: StockStatus) {
  if (status === 'in_stock') return 'In stock';
  if (status === 'low_stock') return 'Low stock';
  return 'Out of stock';
}

function stockProgress(product: Product): number {
  if (product.stock <= 0) return 0;
  if (product.minStock <= 0) return 100;
  return Math.min(100, Math.round((product.stock / Math.max(product.minStock * 2, 1)) * 100));
}

function progressColor(status: StockStatus) {
  if (status === 'in_stock') return 'bg-success';
  if (status === 'low_stock') return 'bg-warning';
  return 'bg-destructive';
}

export function StockOverviewPage() {
  const dataVersion = useDataVersion();
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState<string>(ALL);
  const [status, setStatus] = useState<StockStatus | 'all'>(ALL);
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [valuation, setValuation] = useState<Valuation | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);

  const { error, fail, retry, reloadKey } = useTableError();

  useEffect(() => {
    let live = true;
    setSummaryLoading(true);
    Promise.all([
      services.categories.list(),
      Promise.resolve(services.products.all()),
      Promise.resolve(services.inventory.valuation()),
    ])
      .then(([cats, allProducts, val]) => {
        if (!live) return;
        setCategories([...cats]);
        setProducts([...allProducts]);
        setValuation(val);
      })
      .catch((e) => {
        fail(e);
        if (live) toast.error('Failed to load stock summary');
      })
      .finally(() => {
        if (live) setSummaryLoading(false);
      });
    return () => {
      live = false;
    };
  }, [dataVersion, reloadKey]);

  useEffect(() => {
    let live = true;
    setLoading(true);
    services.inventory
      .stockOverview({
        search: search || undefined,
        categoryId: categoryId === ALL ? undefined : categoryId,
        status: status === ALL ? undefined : status,
        page,
      })
      .then((res) => {
        if (!live) return;
        setItems(res.items);
        setTotal(res.total);
      })
      .catch((e) => {
        fail(e);
        if (live) toast.error('Failed to load stock overview');
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [search, categoryId, status, page, dataVersion, reloadKey]);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);
  const counts = useMemo(() => {
    const result = { inStock: 0, lowStock: 0, outOfStock: 0 };
    products.forEach((p) => {
      const s = stockStatus(p);
      if (s === 'in_stock') result.inStock += 1;
      else if (s === 'low_stock') result.lowStock += 1;
      else result.outOfStock += 1;
    });
    return result;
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
        header: 'Stock',
        cell: ({ row }) => {
          const p = row.original;
          const s = stockStatus(p);
          return (
            <div className="w-32">
              <Badge variant={stockStatusVariant(s)} className="tabular-nums">
                {formatQty(p.stock)}
              </Badge>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full rounded-full ${progressColor(s)}`}
                  style={{ width: `${stockProgress(p)}%` }}
                />
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: 'minStock',
        header: 'Min stock',
        cell: ({ row }) => <span className="tabular-nums">{formatQty(row.original.minStock)}</span>,
      },
      {
        accessorKey: 'unit',
        header: 'Unit',
        cell: ({ row }) => <Badge variant="outline">{row.original.unit}</Badge>,
      },
      {
        id: 'stockStatus',
        header: 'Status',
        cell: ({ row }) => {
          const s = stockStatus(row.original);
          return <Badge variant={stockStatusVariant(s)}>{stockStatusLabel(s)}</Badge>;
        },
      },
    ],
    [categoryMap],
  );

  return (
    <div className="page-container">
      <PageHeader
        title="Stock Overview"
        description="Current inventory levels, thresholds and valuation."
      />

      {summaryLoading ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-lg" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          <StatCard label="Total SKUs" value={formatNumber(products.length)} icon={Package} />
          <StatCard label="In stock" value={formatNumber(counts.inStock)} icon={CheckCircle2} />
          <StatCard label="Low stock" value={formatNumber(counts.lowStock)} icon={AlertTriangle} />
          <StatCard label="Out of stock" value={formatNumber(counts.outOfStock)} icon={XCircle} />
          <MoneyStat label="Inventory value" value={valuation?.totalValue ?? 0} icon={Wallet} />
        </div>
      )}

      <div className="mb-4 mt-5 flex flex-wrap items-end gap-3">
        <div>
          <Label className="mb-1 text-xs">Search</Label>
          <SearchInput
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Product or SKU…"
            className="w-72"
          />
        </div>
        <div>
          <Label className="mb-1 text-xs">Category</Label>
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
        </div>
        <div>
          <Label className="mb-1 text-xs">Stock status</Label>
          <Select
            value={status}
            onValueChange={(v) => {
              setStatus(v as StockStatus | 'all');
              setPage(1);
            }}
          >
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All statuses</SelectItem>
              <SelectItem value="in_stock">In stock</SelectItem>
              <SelectItem value="low_stock">Low stock</SelectItem>
              <SelectItem value="out_of_stock">Out of stock</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={items}
        loading={loading}
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        onPageChange={setPage}
        getRowId={(p) => p.id}
        emptyTitle="No stock records"
        emptyDescription="Try changing the search or filters."
      
        error={error}
        onRetry={retry}/>
    </div>
  );
}
