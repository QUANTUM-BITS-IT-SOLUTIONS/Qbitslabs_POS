import { useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { Product, StockMovement, StockMovementType, Store } from '@/shared';
import { Download } from 'lucide-react';
import { services } from '@/services';
import { useDataVersion } from '@/stores/dataStore';
import { toast } from '@/stores/uiStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { downloadCSV, formatDateTime, formatQty, toISODate } from '@/lib/utils';

const ALL = 'all';
const PAGE_SIZE = 25;

const MOVEMENT_TYPES: { value: StockMovementType; label: string }[] = [
  { value: 'purchase', label: 'Purchase' },
  { value: 'sale', label: 'Sale' },
  { value: 'sale_return', label: 'Sale return' },
  { value: 'supplier_return', label: 'Supplier return' },
  { value: 'adjustment', label: 'Adjustment' },
  { value: 'transfer_out', label: 'Transfer out' },
  { value: 'transfer_in', label: 'Transfer in' },
  { value: 'opening', label: 'Opening stock' },
  { value: 'damaged', label: 'Damaged' },
  { value: 'expired', label: 'Expired' },
  { value: 'stock_count', label: 'Stock count' },
];

function movementLabel(type: StockMovementType): string {
  return MOVEMENT_TYPES.find((t) => t.value === type)?.label ?? type.replaceAll('_', ' ');
}

function movementVariant(type: StockMovementType) {
  if (type === 'purchase' || type === 'transfer_in') return 'success' as const;
  if (type === 'sale') return 'info' as const;
  if (type === 'sale_return' || type === 'adjustment') return 'warning' as const;
  if (type === 'transfer_out' || type === 'supplier_return' || type === 'damaged' || type === 'expired')
    return 'destructive' as const;
  if (type === 'stock_count') return 'secondary' as const;
  return 'secondary' as const;
}

function signedQty(quantity: number): string {
  return quantity > 0 ? `+${formatQty(quantity)}` : formatQty(quantity);
}

export function StockLedgerPage() {
  const dataVersion = useDataVersion();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [productId, setProductId] = useState<string>(ALL);
  const [type, setType] = useState<StockMovementType | 'all'>(ALL);
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<StockMovement[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<Product[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [exporting, setExporting] = useState(false);

  const { error, fail, retry, reloadKey } = useTableError();

  useEffect(() => {
    let live = true;
    Promise.all([services.products.list({ page: 1, pageSize: 100 }), services.admin.stores()])
      .then(([productPage, storeList]) => {
        if (!live) return;
        setProducts([...productPage.items]);
        setStores([...storeList]);
      })
      .catch((e) => {
        fail(e);
        if (live) toast.error('Failed to load ledger filters');
      });
    return () => {
      live = false;
    };
  }, [dataVersion, reloadKey]);

  useEffect(() => {
    let live = true;
    setLoading(true);
    services.inventory
      .ledger({
        productId: productId === ALL ? undefined : productId,
        type: type === ALL ? undefined : type,
        from: from || undefined,
        to: to || undefined,
        page,
      })
      .then((res) => {
        if (!live) return;
        setItems(res.items);
        setTotal(res.total);
      })
      .catch((e) => {
        fail(e);
        if (live) toast.error('Failed to load stock ledger');
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [from, to, productId, type, page, dataVersion, reloadKey]);

  const storeMap = useMemo(() => new Map(stores.map((s) => [s.id, s.name])), [stores]);

  const columns = useMemo<ColumnDef<StockMovement, unknown>[]>(
    () => [
      {
        accessorKey: 'createdAt',
        header: 'Date & time',
        cell: ({ row }) => formatDateTime(row.original.createdAt),
      },
      {
        accessorKey: 'productName',
        header: 'Product',
        cell: ({ row }) => <span className="font-medium">{row.original.productName}</span>,
      },
      {
        accessorKey: 'type',
        header: 'Type',
        cell: ({ row }) => (
          <Badge variant={movementVariant(row.original.type)}>
            {movementLabel(row.original.type)}
          </Badge>
        ),
      },
      {
        accessorKey: 'quantity',
        header: () => <span className="block text-right">Qty</span>,
        cell: ({ row }) => (
          <span
            className={`block text-right font-medium tabular-nums ${
              row.original.quantity > 0
                ? 'text-success'
                : row.original.quantity < 0
                  ? 'text-destructive'
                  : 'text-muted-foreground'
            }`}
          >
            {signedQty(row.original.quantity)}
          </span>
        ),
      },
      {
        id: 'reason',
        header: 'Reason / Ref',
        cell: ({ row }) => {
          const m = row.original;
          const parts = [m.reason, m.referenceId].filter(Boolean);
          return (
            <span className="text-muted-foreground">
              {parts.length > 0 ? parts.join(' · ') : '—'}
            </span>
          );
        },
      },
      {
        accessorKey: 'storeId',
        header: 'Store',
        cell: ({ row }) =>
          row.original.storeId ? (storeMap.get(row.original.storeId) ?? '—') : '—',
      },
    ],
    [storeMap],
  );

  const exportCsv = async () => {
    setExporting(true);
    try {
      const query = {
        productId: productId === ALL ? undefined : productId,
        type: type === ALL ? undefined : type,
        from: from || undefined,
        to: to || undefined,
      };
      const all: StockMovement[] = [];
      let exportPage = 1;
      while (true) {
        const res = await services.inventory.ledger({ ...query, page: exportPage });
        all.push(...res.items);
        if (all.length >= res.total || res.items.length === 0) break;
        exportPage += 1;
      }
      const rows: (string | number)[][] = [
        ['Date', 'Product', 'Type', 'Quantity', 'Reason', 'Reference', 'Store'],
        ...all.map((m) => [
          formatDateTime(m.createdAt),
          m.productName,
          movementLabel(m.type),
          m.quantity,
          m.reason ?? '',
          m.referenceId ?? '',
          m.storeId ? (storeMap.get(m.storeId) ?? m.storeId) : '',
        ]),
      ];
      downloadCSV(`stock-ledger-${toISODate(new Date())}.csv`, rows);
      toast.success('CSV exported', `${all.length} ledger movements`);
    } catch {
      toast.error('Failed to export stock ledger');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Stock Ledger"
        description="Every stock movement recorded against inventory."
        actions={
          <Button variant="outline" onClick={() => void exportCsv()} loading={exporting}>
            <Download className="mr-1.5 h-4 w-4" />
            Export CSV
          </Button>
        }
      />

      <div className="mb-4 grid gap-3 rounded-lg border bg-card p-4 md:grid-cols-2 xl:grid-cols-5">
        <div>
          <Label className="mb-1 text-xs">From date</Label>
          <Input
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div>
          <Label className="mb-1 text-xs">To date</Label>
          <Input
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div>
          <Label className="mb-1 text-xs">Product</Label>
          <Select
            value={productId}
            onValueChange={(v) => {
              setProductId(v);
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="All products" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All products</SelectItem>
              {products.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="mb-1 text-xs">Movement type</Label>
          <Select
            value={type}
            onValueChange={(v) => {
              setType(v as StockMovementType | 'all');
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="All types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All types</SelectItem>
              {MOVEMENT_TYPES.map((t) => (
                <SelectItem key={t.value} value={t.value}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-end">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setFrom('');
              setTo('');
              setProductId(ALL);
              setType(ALL);
              setPage(1);
            }}
          >
            Clear filters
          </Button>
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
        getRowId={(m) => m.id}
        emptyTitle="No ledger movements"
        emptyDescription="Try widening the date range or clearing filters."
      
        error={error}
        onRetry={retry}/>
    </div>
  );
}
