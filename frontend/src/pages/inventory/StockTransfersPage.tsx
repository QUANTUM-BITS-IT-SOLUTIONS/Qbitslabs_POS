import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { Product, StockTransfer, Store } from '@/shared';
import { ArrowRightLeft, Plus } from 'lucide-react';
import { services } from '@/services';
import { useDataVersion } from '@/stores/dataStore';
import { toast } from '@/stores/uiStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { SearchInput } from '@/components/common/SearchInput';
import { ProductImage } from '@/components/common/ProductImage';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { formatDate, formatQty } from '@/lib/utils';

interface TransferFormState {
  productId: string;
  fromStoreId: string;
  toStoreId: string;
  quantity: string;
}

const emptyForm: TransferFormState = {
  productId: '',
  fromStoreId: '',
  toStoreId: '',
  quantity: '',
};

function transferStatusVariant(status: StockTransfer['status']) {
  if (status === 'received') return 'success' as const;
  if (status === 'pending') return 'warning' as const;
  if (status === 'in_transit') return 'info' as const;
  return 'secondary' as const;
}

function transferStatusLabel(status: StockTransfer['status']) {
  if (status === 'in_transit') return 'In transit';
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function StockTransfersPage() {
  const dataVersion = useDataVersion();
  const [transfers, setTransfers] = useState<StockTransfer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<TransferFormState>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [receivingId, setReceivingId] = useState<string | null>(null);

  const { error, fail, retry, reloadKey } = useTableError();

  useEffect(() => {
    let live = true;
    setLoading(true);
    Promise.all([
      services.inventory.transfers(),
      services.products.list({ page: 1, pageSize: 100 }),
      services.admin.stores(),
    ])
      .then(([transferList, productPage, storeList]) => {
        if (!live) return;
        setTransfers([...transferList]);
        setProducts([...productPage.items]);
        setStores([...storeList]);
      })
      .catch((e) => {
        fail(e);
        if (live) toast.error('Failed to load stock transfers');
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [dataVersion, reloadKey]);

  const storeMap = useMemo(() => new Map(stores.map((s) => [s.id, s.name])), [stores]);
  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const filteredTransfers = useMemo(() => {
    const term = search.trim().toLowerCase();
    const filtered = term
      ? transfers.filter((t) => {
          const from = storeMap.get(t.fromStoreId) ?? '';
          const to = storeMap.get(t.toStoreId) ?? '';
          return (
            t.transferNumber.toLowerCase().includes(term) ||
            t.productName.toLowerCase().includes(term) ||
            from.toLowerCase().includes(term) ||
            to.toLowerCase().includes(term)
          );
        })
      : transfers;
    return [...filtered].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [transfers, search, storeMap]);

  const receiveTransfer = useCallback(
    async (id: string) => {
      const transfer = transfers.find((t) => t.id === id);
      if (!transfer || (transfer.status !== 'pending' && transfer.status !== 'in_transit')) return;
      setReceivingId(id);
      try {
        const received = await services.inventory.receiveTransfer(id);
        toast.success('Transfer received', `${received.transferNumber} marked as received`);
      } catch {
        toast.error('Failed to receive transfer');
      } finally {
        setReceivingId(null);
      }
    },
    [transfers],
  );

  const columns = useMemo<ColumnDef<StockTransfer, unknown>[]>(
    () => [
      {
        accessorKey: 'transferNumber',
        header: 'Transfer no',
        cell: ({ row }) => (
          <span className="font-medium tabular-nums">{row.original.transferNumber}</span>
        ),
      },
      {
        accessorKey: 'productName',
        header: 'Product',
        cell: ({ row }) => {
          const product = productMap.get(row.original.productId);
          return (
            <div className="flex min-w-[200px] items-center gap-3">
              <ProductImage name={row.original.productName} className="h-9 w-9 shrink-0" />
              <div className="min-w-0">
                <p className="truncate font-medium">{row.original.productName}</p>
                <p className="text-xs text-muted-foreground">{product?.sku ?? '—'}</p>
              </div>
            </div>
          );
        },
      },
      {
        id: 'route',
        header: 'From → To',
        cell: ({ row }) => (
          <span className="text-sm">
            {storeMap.get(row.original.fromStoreId) ?? row.original.fromStoreId}
            <span className="mx-1 text-muted-foreground">→</span>
            {storeMap.get(row.original.toStoreId) ?? row.original.toStoreId}
          </span>
        ),
      },
      {
        accessorKey: 'quantity',
        header: () => <span className="block text-right">Qty</span>,
        cell: ({ row }) => (
          <span className="block text-right font-medium tabular-nums">
            {formatQty(row.original.quantity)}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => (
          <Badge variant={transferStatusVariant(row.original.status)}>
            {transferStatusLabel(row.original.status)}
          </Badge>
        ),
      },
      {
        accessorKey: 'createdAt',
        header: 'Date',
        cell: ({ row }) => formatDate(row.original.createdAt),
      },
      {
        id: 'actions',
        header: 'Actions',
        cell: ({ row }) => {
          const t = row.original;
          if (t.status !== 'pending' && t.status !== 'in_transit')
            return <span className="text-xs text-muted-foreground">—</span>;
          return (
            <Button
              variant="outline"
              size="sm"
              loading={receivingId === t.id}
              onClick={() => void receiveTransfer(t.id)}
            >
              Receive
            </Button>
          );
        },
      },
    ],
    [productMap, receiveTransfer, receivingId, storeMap],
  );

  const openCreate = () => {
    setForm(emptyForm);
    setErrors({});
    setDialogOpen(true);
  };

  const saveTransfer = async () => {
    const nextErrors: Record<string, string> = {};
    const product = products.find((p) => p.id === form.productId);
    const quantity = Number(form.quantity);
    if (!form.productId || !product) nextErrors.productId = 'Select a product';
    if (!form.fromStoreId) nextErrors.fromStoreId = 'Select source store';
    if (!form.toStoreId) nextErrors.toStoreId = 'Select destination store';
    if (form.fromStoreId && form.toStoreId && form.fromStoreId === form.toStoreId) {
      nextErrors.toStoreId = 'Destination must differ from source';
    }
    if (!Number.isFinite(quantity) || quantity <= 0)
      nextErrors.quantity = 'Enter a quantity greater than zero';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !product) return;

    setSaving(true);
    try {
      const created = await services.inventory.createTransfer({
        productId: product.id,
        productName: product.name,
        fromStoreId: form.fromStoreId,
        toStoreId: form.toStoreId,
        quantity,
      });
      toast.success('Transfer created', `${created.transferNumber} is pending`);
      setDialogOpen(false);
    } catch {
      toast.error('Failed to create transfer');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Stock Transfers"
        description="Move stock between stores. Transfers start pending and can be received manually."
        actions={
          <Button onClick={openCreate}>
            <Plus className="mr-1.5 h-4 w-4" />
            New Transfer
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search transfer, product or store…"
          className="w-full sm:w-96"
        />
        <Badge variant="secondary">{filteredTransfers.length} transfers</Badge>
      </div>

      <DataTable
        columns={columns}
        data={filteredTransfers}
        loading={loading}
        getRowId={(t) => t.id}
        emptyTitle="No transfers found"
        emptyDescription="Create a new inter-store transfer to see it here."
      
        error={error}
        onRetry={retry}/>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>New Stock Transfer</DialogTitle>
            <DialogDescription>
              Inter-store movement. Status is created as pending automatically.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label>Product *</Label>
              <Select
                value={form.productId || 'none'}
                onValueChange={(v) => setForm((f) => ({ ...f, productId: v === 'none' ? '' : v }))}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select product" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Select product</SelectItem>
                  {products.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} · {p.sku}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.productId && (
                <p className="mt-1 text-xs text-destructive">{errors.productId}</p>
              )}
            </div>
            <div>
              <Label>From store *</Label>
              <Select
                value={form.fromStoreId || 'none'}
                onValueChange={(v) =>
                  setForm((f) => ({ ...f, fromStoreId: v === 'none' ? '' : v }))
                }
              >
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Source store" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Select store</SelectItem>
                  {stores.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.fromStoreId && (
                <p className="mt-1 text-xs text-destructive">{errors.fromStoreId}</p>
              )}
            </div>
            <div>
              <Label>To store *</Label>
              <Select
                value={form.toStoreId || 'none'}
                onValueChange={(v) => setForm((f) => ({ ...f, toStoreId: v === 'none' ? '' : v }))}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Destination store" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Select store</SelectItem>
                  {stores.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.toStoreId && (
                <p className="mt-1 text-xs text-destructive">{errors.toStoreId}</p>
              )}
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="transfer-qty">Quantity *</Label>
              <Input
                id="transfer-qty"
                className="mt-1"
                type="number"
                min="0"
                step="0.001"
                value={form.quantity}
                onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))}
                placeholder="0"
              />
              {errors.quantity && (
                <p className="mt-1 text-xs text-destructive">{errors.quantity}</p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void saveTransfer()} loading={saving}>
              <ArrowRightLeft className="mr-1.5 h-4 w-4" />
              Create transfer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
