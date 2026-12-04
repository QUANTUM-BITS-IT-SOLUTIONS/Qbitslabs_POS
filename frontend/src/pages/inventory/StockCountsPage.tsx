import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { StockCount, StockCountItem, Store } from '@/shared';
import { ClipboardList, Play, CheckCircle2, XCircle, Plus } from 'lucide-react';
import { services } from '@/services';
import { useDataVersion } from '@/stores/dataStore';
import { toast } from '@/stores/uiStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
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
import { Textarea } from '@/components/ui/textarea';
import { formatDate, formatDateTime, formatQty } from '@/lib/utils';

const PAGE_SIZE = 20;

function statusVariant(status: StockCount['status']) {
  if (status === 'completed') return 'success' as const;
  if (status === 'in_progress') return 'info' as const;
  if (status === 'cancelled') return 'secondary' as const;
  return 'warning' as const;
}

function statusLabel(status: StockCount['status']) {
  return status.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function StockCountsPage() {
  const dataVersion = useDataVersion();
  const [counts, setCounts] = useState<StockCount[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [stores, setStores] = useState<Store[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Create dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [createStoreId, setCreateStoreId] = useState('');
  const [createNotes, setCreateNotes] = useState('');
  const [creating, setCreating] = useState(false);

  // Detail dialog
  const [detail, setDetail] = useState<StockCount | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [countedValues, setCountedValues] = useState<Record<string, string>>({});
  const [savingItem, setSavingItem] = useState<string | null>(null);
  const [completing, setCompleting] = useState(false);

  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(() => {
    let live = true;
    setLoading(true);
    services.inventory
      .stockCounts({
        status: statusFilter === 'all' ? undefined : statusFilter,
        page,
      })
      .then((res) => {
        if (!live) return;
        setCounts(res.items);
        setTotal(res.total);
      })
      .catch((e) => {
        fail(e);
        if (live) toast.error('Failed to load stock counts');
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [statusFilter, page, dataVersion, reloadKey, fail]);

  useEffect(() => load(), [load]);

  useEffect(() => {
    let live = true;
    services.admin
      .stores()
      .then((s) => {
        if (live) setStores(s);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  const storeMap = useMemo(() => new Map(stores.map((s) => [s.id, s.name])), [stores]);

  const openDetail = async (id: string) => {
    try {
      const c = await services.inventory.getStockCount(id);
      setDetail(c);
      const vals: Record<string, string> = {};
      for (const item of c.items ?? []) {
        vals[item.productId] = item.countedQty !== undefined ? String(item.countedQty) : '';
      }
      setCountedValues(vals);
      setDetailOpen(true);
    } catch {
      toast.error('Failed to load stock count');
    }
  };

  const handleCreate = async () => {
    if (!createStoreId) {
      toast.error('Select a store', 'Choose which store to count.');
      return;
    }
    setCreating(true);
    try {
      const c = await services.inventory.createStockCount({
        storeId: createStoreId,
        notes: createNotes.trim() || undefined,
      });
      toast.success('Stock count started', `${c.itemCount} items snapshotted`);
      setCreateOpen(false);
      setCreateNotes('');
      setCreateStoreId('');
      void openDetail(c.id);
      load();
    } catch {
      toast.error('Failed to create stock count');
    } finally {
      setCreating(false);
    }
  };

  const saveCountedQty = async (item: StockCountItem) => {
    if (!detail) return;
    const raw = countedValues[item.productId];
    const qty = raw === '' ? undefined : Number(raw);
    if (qty !== undefined && (!Number.isFinite(qty) || qty < 0)) {
      toast.error('Invalid quantity', 'Enter a non-negative number.');
      return;
    }
    setSavingItem(item.productId);
    try {
      await services.inventory.updateStockCountItem(detail.id, item.productId, qty ?? 0);
      // Update local state
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items?.map((i) =>
                i.productId === item.productId
                  ? { ...i, countedQty: qty, variance: qty !== undefined ? qty - i.systemQty : undefined }
                  : i,
              ),
            }
          : prev,
      );
    } catch {
      toast.error('Failed to save count');
    } finally {
      setSavingItem(null);
    }
  };

  const handleComplete = async () => {
    if (!detail) return;
    const items = (detail.items ?? [])
      .filter((i) => i.countedQty !== undefined)
      .map((i) => ({ productId: i.productId, countedQty: i.countedQty! }));
    if (items.length === 0) {
      toast.error('No counts entered', 'Enter counted quantities before completing.');
      return;
    }
    setCompleting(true);
    try {
      await services.inventory.completeStockCount(detail.id, items);
      toast.success('Stock count completed', 'Variances applied to inventory.');
      setDetailOpen(false);
      setDetail(null);
      load();
    } catch {
      toast.error('Failed to complete stock count');
    } finally {
      setCompleting(false);
    }
  };

  const handleCancel = async () => {
    if (!detail) return;
    try {
      await services.inventory.cancelStockCount(detail.id);
      toast.success('Stock count cancelled');
      setDetailOpen(false);
      setDetail(null);
      load();
    } catch {
      toast.error('Failed to cancel stock count');
    }
  };

  const columns = useMemo<ColumnDef<StockCount, unknown>[]>(
    () => [
      {
        accessorKey: 'createdAt',
        header: 'Date',
        cell: ({ row }) => formatDate(row.original.createdAt),
      },
      {
        accessorKey: 'storeName',
        header: 'Store',
        cell: ({ row }) => row.original.storeName || storeMap.get(row.original.storeId) || '—',
      },
      {
        accessorKey: 'itemCount',
        header: 'Items',
        cell: ({ row }) => <span className="tabular-nums">{row.original.itemCount}</span>,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => (
          <Badge variant={statusVariant(row.original.status)}>{statusLabel(row.original.status)}</Badge>
        ),
      },
      {
        accessorKey: 'completedAt',
        header: 'Completed',
        cell: ({ row }) => (row.original.completedAt ? formatDateTime(row.original.completedAt) : '—'),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <Button variant="outline" size="sm" onClick={() => void openDetail(row.original.id)}>
            <ClipboardList className="mr-1 h-3.5 w-3.5" /> View
          </Button>
        ),
      },
    ],
    [storeMap],
  );

  const varianceItems = useMemo(
    () => (detail?.items ?? []).filter((i) => i.variance !== undefined && i.variance !== 0),
    [detail],
  );

  return (
    <div className="page-container">
      <PageHeader
        title="Stock Counts"
        description="Physical stock counts with variance tracking."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" /> New count
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Label className="text-xs text-muted-foreground">Status</Label>
        <Select
          value={statusFilter}
          onValueChange={(v) => {
            setStatusFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="in_progress">In progress</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <DataTable
        columns={columns}
        data={counts}
        loading={loading}
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        onPageChange={setPage}
        getRowId={(c) => c.id}
        emptyTitle="No stock counts"
        emptyDescription="Start a new stock count to reconcile physical inventory."
        error={error}
        onRetry={retry}
      />

      {/* Create dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>New stock count</DialogTitle>
            <DialogDescription>
              Snapshot current system quantities for a store, then enter physical counts.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="mb-1 text-xs">Store *</Label>
              <Select value={createStoreId} onValueChange={setCreateStoreId}>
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
            <div>
              <Label className="mb-1 text-xs">Notes</Label>
              <Textarea
                value={createNotes}
                onChange={(e) => setCreateNotes(e.target.value)}
                placeholder="e.g. Monthly stock take, cycle count for aisle 3…"
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void handleCreate()} loading={creating}>
              <Play className="mr-1.5 h-4 w-4" /> Start count
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detail dialog */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              Stock count — {detail?.storeName}
            </DialogTitle>
            <DialogDescription>
              {detail ? `${detail.itemCount} items · ${statusLabel(detail.status)}` : ''}
            </DialogDescription>
          </DialogHeader>

          {detail && (
            <div className="max-h-[60vh] overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-card">
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="pb-2 pr-3 font-medium">Product</th>
                    <th className="pb-2 pr-3 font-medium text-right">System</th>
                    <th className="pb-2 pr-3 font-medium text-right">Counted</th>
                    <th className="pb-2 font-medium text-right">Variance</th>
                  </tr>
                </thead>
                <tbody>
                  {(detail.items ?? []).map((item) => {
                    const counted = countedValues[item.productId];
                    const countedNum = counted === '' ? undefined : Number(counted);
                    const variance =
                      countedNum !== undefined && Number.isFinite(countedNum)
                        ? countedNum - item.systemQty
                        : undefined;
                    return (
                      <tr key={item.id} className="border-b last:border-0">
                        <td className="py-2 pr-3">
                          <p className="font-medium">{item.productName}</p>
                          <p className="text-xs text-muted-foreground">
                            {item.sku} · {item.unitCode}
                          </p>
                        </td>
                        <td className="py-2 pr-3 text-right tabular-nums">
                          {formatQty(item.systemQty)}
                        </td>
                        <td className="py-2 pr-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Input
                              type="number"
                              min="0"
                              step="0.001"
                              value={counted ?? ''}
                              onChange={(e) =>
                                setCountedValues((prev) => ({
                                  ...prev,
                                  [item.productId]: e.target.value,
                                }))
                              }
                              onBlur={() => void saveCountedQty(item)}
                              onKeyDown={(e) => e.key === 'Enter' && void saveCountedQty(item)}
                              className="h-8 w-24 text-right text-xs"
                              placeholder="—"
                              disabled={detail.status !== 'in_progress'}
                            />
                            {savingItem === item.productId && (
                              <span className="text-xs text-muted-foreground">…</span>
                            )}
                          </div>
                        </td>
                        <td className="py-2 text-right">
                          {variance !== undefined ? (
                            <span
                              className={`tabular-nums font-medium ${
                                variance > 0
                                  ? 'text-success'
                                  : variance < 0
                                    ? 'text-destructive'
                                    : 'text-muted-foreground'
                              }`}
                            >
                              {variance > 0 ? '+' : ''}
                              {formatQty(variance)}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {varianceItems.length > 0 && (
            <div className="rounded-md border bg-muted/40 p-3 text-sm">
              <p className="mb-1 font-medium">{varianceItems.length} item(s) with variance</p>
              <div className="max-h-32 overflow-y-auto space-y-0.5 text-xs text-muted-foreground">
                {varianceItems.slice(0, 10).map((i) => (
                  <p key={i.productId}>
                    {i.productName}: {formatQty(i.systemQty)} → {formatQty(i.countedQty ?? 0)} (
                    {i.variance! > 0 ? '+' : ''}
                    {formatQty(i.variance!)})
                  </p>
                ))}
                {varianceItems.length > 10 && <p>…and {varianceItems.length - 10} more</p>}
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            {detail?.status === 'in_progress' && (
              <>
                <Button variant="outline" onClick={() => void handleCancel()}>
                  <XCircle className="mr-1.5 h-4 w-4" /> Cancel count
                </Button>
                <Button onClick={() => void handleComplete()} loading={completing}>
                  <CheckCircle2 className="mr-1.5 h-4 w-4" /> Complete & apply
                </Button>
              </>
            )}
            {detail?.status !== 'in_progress' && (
              <Button variant="outline" onClick={() => setDetailOpen(false)}>
                Close
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
