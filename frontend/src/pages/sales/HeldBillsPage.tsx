import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { Invoice } from '@/shared';
import { Play, Search, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { services } from '@/services';
import { usePosStore, type CartLine } from '@/stores/posStore';
import { useDataVersion } from '@/stores/dataStore';
import { toast } from '@/stores/uiStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { SearchInput } from '@/components/common/SearchInput';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatCurrency, formatDateTime, formatQty } from '@/lib/utils';

function estimateTotal(inv: Invoice): number {
  return inv.lines.reduce((s, l) => s + l.unitPrice * l.quantity - l.discount, 0);
}

function itemCount(inv: Invoice): number {
  return inv.lines.reduce((s, l) => s + l.quantity, 0);
}

function heldToCartLines(inv: Invoice): CartLine[] {
  return inv.lines.map((l) => ({
    key: l.id,
    productId: l.productId ?? '',
    productName: l.productName,
    sku: l.sku,
    unitPrice: l.unitPrice,
    mrp: l.unitPrice,
    gstRate: l.gstRate,
    unit: l.unit,
    packType: l.unit === 'kg' ? 'loose' : 'packaged',
    quantity: l.quantity,
    weight: l.unit === 'kg' ? l.quantity : undefined,
    stock: 99,
    discount: l.discount,
  }));
}

export function HeldBillsPage() {
  const version = useDataVersion();
  const navigate = useNavigate();
  const [rows, setRows] = useState<Invoice[]>([]);
  const [filteredRows, setFilteredRows] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [resuming, setResuming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Invoice | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(() => {
    let live = true;
    setLoading(true);
    services.invoices
      .getHeldBills()
      .then((r) => {
        if (live) {
          setRows(r);
          setFilteredRows(r);
        }
      })
      .catch((e) => {
        if (live) {
          fail(e);
          toast.error('Failed to load held bills');
        }
      })
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [reloadKey, fail]);

  useEffect(() => load(), [load, version]);

  // Search filter
  useEffect(() => {
    if (!search.trim()) {
      setFilteredRows(rows);
      return;
    }
    const term = search.toLowerCase();
    setFilteredRows(
      rows.filter(
        (r) =>
          r.customerName?.toLowerCase().includes(term) ||
          r.cashierName?.toLowerCase().includes(term) ||
          r.terminalName?.toLowerCase().includes(term),
      ),
    );
  }, [search, rows]);

  const resume = async (inv: Invoice) => {
    setResuming(inv.id);
    try {
      const held = await services.invoices.resumeHeldBill(inv.id);
      if (!held) {
        toast.error('Bill not found', 'This held bill may have already been resumed.');
        return;
      }
      usePosStore.getState().loadHeldBill(heldToCartLines(held), null);
      toast.success('Bill resumed', 'Held items loaded into the POS cart.');
      navigate('/pos');
    } finally {
      setResuming(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      await services.invoices.deleteHeldBill(deleting.id);
      toast.success('Held bill deleted', 'The parked bill was removed.');
      setDeleting(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  const columns = useMemo<ColumnDef<Invoice, unknown>[]>(
    () => [
      {
        id: 'heldAt',
        header: 'Held At',
        cell: ({ row }) => formatDateTime(row.original.heldAt ?? row.original.createdAt),
      },
      {
        accessorKey: 'customerName',
        header: 'Customer',
        cell: ({ row }) => row.original.customerName ?? 'Walk-in',
      },
      {
        accessorKey: 'cashierName',
        header: 'Cashier',
        cell: ({ row }) => row.original.cashierName ?? '—',
      },
      {
        accessorKey: 'terminalName',
        header: 'Terminal',
        cell: ({ row }) => row.original.terminalName ?? '—',
      },
      {
        id: 'items',
        header: 'Items',
        cell: ({ row }) => formatQty(itemCount(row.original)),
      },
      {
        id: 'lines',
        header: 'Lines',
        cell: ({ row }) => row.original.lines.length,
      },
      {
        id: 'estimate',
        header: 'Estimated Total',
        cell: ({ row }) => (
          <span className="font-medium tabular-nums">
            {formatCurrency(estimateTotal(row.original))}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: () => <Badge variant="warning">Held</Badge>,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-1">
            <Button
              size="sm"
              variant="outline"
              loading={resuming === row.original.id}
              onClick={(e) => {
                e.stopPropagation();
                void resume(row.original);
              }}
            >
              <Play className="h-3.5 w-3.5" /> Resume
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-muted-foreground hover:text-destructive"
              onClick={(e) => {
                e.stopPropagation();
                setDeleting(row.original);
              }}
              aria-label="Delete held bill"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ),
      },
    ],
    [resuming],
  );

  return (
    <div className="page-container">
      <PageHeader
        title="Held Bills"
        description="Bills parked with Hold Bill on the POS screen. Resume one to continue billing."
      />

      <div className="mb-4">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search by customer, cashier, or terminal…"
          className="w-72"
        />
      </div>

      <DataTable
        columns={columns}
        data={filteredRows}
        loading={loading}
        emptyTitle="No held bills"
        emptyDescription={search ? 'No matching held bills found.' : 'Use Hold Bill (Ctrl+H) on the POS screen to park a bill here.'}
        getRowId={(r) => r.id}
        error={error}
        onRetry={retry}
      />

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete held bill?"
        description={
          deleting
            ? `This will permanently remove the held bill for ${deleting.customerName ?? 'walk-in customer'} (${formatCurrency(estimateTotal(deleting))}).`
            : undefined
        }
        confirmLabel="Delete"
        destructive
        loading={deleteLoading}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
