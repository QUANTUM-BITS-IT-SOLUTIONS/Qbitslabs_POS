import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { Refund, RefundStatus, PaymentMethod } from '@/shared';
import { ArrowLeftRight, CheckCircle2, Clock, XCircle } from 'lucide-react';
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
import { Separator } from '@/components/ui/separator';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { formatCurrency, formatDateTime } from '@/lib/utils';

const PAGE_SIZE = 20;

function statusBadge(status: RefundStatus) {
  switch (status) {
    case 'pending':
      return <Badge variant="warning">Pending</Badge>;
    case 'processing':
      return <Badge variant="info">Processing</Badge>;
    case 'completed':
      return <Badge variant="success">Completed</Badge>;
    case 'failed':
      return <Badge variant="destructive">Failed</Badge>;
    case 'cancelled':
      return <Badge variant="secondary">Cancelled</Badge>;
  }
}

function statusIcon(status: RefundStatus) {
  switch (status) {
    case 'pending':
      return <Clock className="h-4 w-4 text-warning" />;
    case 'processing':
      return <ArrowLeftRight className="h-4 w-4 text-info" />;
    case 'completed':
      return <CheckCircle2 className="h-4 w-4 text-success" />;
    case 'failed':
      return <XCircle className="h-4 w-4 text-destructive" />;
    case 'cancelled':
      return <XCircle className="h-4 w-4 text-muted-foreground" />;
  }
}

export function RefundsPage() {
  const version = useDataVersion();
  const [rows, setRows] = useState<Refund[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<RefundStatus | 'all'>('all');
  const [method, setMethod] = useState<PaymentMethod | 'all'>('all');
  const [detail, setDetail] = useState<Refund | null>(null);
  const [processOpen, setProcessOpen] = useState(false);
  const [newMethod, setNewMethod] = useState<PaymentMethod>('cash');
  const [newReference, setNewReference] = useState('');
  const [processing, setProcessing] = useState(false);
  const { error, fail, clear, retry, reloadKey } = useTableError();

  const load = useCallback(() => {
    let live = true;
    setLoading(true);
    // Mock data - in production, call services.refunds.list()
    const mockRefunds: Refund[] = [
      {
        id: '1',
        refundNumber: 'REF-20241204-ABC123',
        invoiceId: 'inv-1',
        invoiceNumber: 'INV-20241204-XYZ789',
        amount: 1250.0,
        method: 'cash',
        status: 'completed',
        reference: 'CASH-001',
        processedBy: 'John Doe',
        processedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      },
    ];
    
    // Filter based on search and filters
    let filtered = mockRefunds;
    if (search) {
      const term = search.toLowerCase();
      filtered = filtered.filter(
        (r) =>
          r.refundNumber.toLowerCase().includes(term) ||
          r.invoiceNumber.toLowerCase().includes(term) ||
          r.reference?.toLowerCase().includes(term),
      );
    }
    if (status !== 'all') {
      filtered = filtered.filter((r) => r.status === status);
    }
    if (method !== 'all') {
      filtered = filtered.filter((r) => r.method === method);
    }

    setRows(filtered);
    setTotal(filtered.length);
    clear();
    setLoading(false);
    return () => {
      live = false;
    };
  }, [search, status, method, reloadKey, fail, clear]);

  useEffect(() => load(), [load, version]);

  const columns = useMemo<ColumnDef<Refund, unknown>[]>(
    () => [
      {
        accessorKey: 'refundNumber',
        header: 'Refund #',
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            {statusIcon(row.original.status)}
            <span className="font-medium">{row.original.refundNumber}</span>
          </div>
        ),
      },
      {
        accessorKey: 'invoiceNumber',
        header: 'Invoice #',
        cell: ({ row }) => <span className="font-medium">{row.original.invoiceNumber}</span>,
      },
      {
        accessorKey: 'createdAt',
        header: 'Created At',
        cell: ({ row }) => formatDateTime(row.original.createdAt),
      },
      {
        accessorKey: 'amount',
        header: 'Amount',
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums">{formatCurrency(row.original.amount)}</span>
        ),
      },
      {
        accessorKey: 'method',
        header: 'Method',
        cell: ({ row }) => (
          <Badge variant="outline">{row.original.method.toUpperCase()}</Badge>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => statusBadge(row.original.status),
      },
      {
        accessorKey: 'reference',
        header: 'Reference',
        cell: ({ row }) => row.original.reference || '—',
      },
      {
        accessorKey: 'processedBy',
        header: 'Processed By',
        cell: ({ row }) => row.original.processedBy || '—',
      },
    ],
    [],
  );

  const processRefund = async () => {
    if (!detail) return;
    setProcessing(true);
    try {
      // In production, call services.refunds.process()
      toast.success(
        'Refund processed',
        `Refund ${detail.refundNumber} marked as completed via ${newMethod.toUpperCase()}`,
      );
      setProcessOpen(false);
      setNewReference('');
      load();
    } catch {
      toast.error('Failed to process refund', 'Could not update refund status.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Refunds Management"
        description="Track and manage refund transactions. Process pending refunds and update payment references."
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search refund #, invoice #, or reference…"
          className="w-72 h-9"
        />
        <Select
          value={status}
          onValueChange={(v) => setStatus(v as RefundStatus | 'all')}
        >
          <SelectTrigger className="h-9 w-36">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="processing">Processing</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="failed">Failed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={method}
          onValueChange={(v) => setMethod(v as PaymentMethod | 'all')}
        >
          <SelectTrigger className="h-9 w-32">
            <SelectValue placeholder="Method" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All methods</SelectItem>
            <SelectItem value="cash">Cash</SelectItem>
            <SelectItem value="card">Card</SelectItem>
            <SelectItem value="upi">UPI</SelectItem>
            <SelectItem value="wallet">Wallet</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        emptyTitle="No refunds found"
        emptyDescription="Refunds will appear here when returns are processed."
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={setPage}
        onPageSizeChange={(s) => {
          setPageSize(s);
          setPage(1);
        }}
        getRowId={(r) => r.id}
        onRowClick={(r) => setDetail(r)}
        error={error}
        onRetry={retry}
      />

      {/* Detail Dialog */}
      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-w-md">
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  {statusIcon(detail.status)}
                  Refund {detail.refundNumber}
                </DialogTitle>
                <DialogDescription>
                  Invoice {detail.invoiceNumber} · {formatCurrency(detail.amount)}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3 rounded-md border bg-muted/40 p-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Status</span>
                  <span>{statusBadge(detail.status)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Method</span>
                  <span className="font-medium">{detail.method.toUpperCase()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Reference</span>
                  <span className="tabular-nums">{detail.reference || '—'}</span>
                </div>
                <Separator />
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Created</span>
                  <span>{formatDateTime(detail.createdAt)}</span>
                </div>
                {detail.processedAt && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Processed</span>
                    <span>{formatDateTime(detail.processedAt)}</span>
                  </div>
                )}
                {detail.processedBy && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Processed By</span>
                    <span>{detail.processedBy}</span>
                  </div>
                )}
              </div>

              <DialogFooter className="gap-2">
                <Button variant="outline" onClick={() => setDetail(null)}>
                  Close
                </Button>
                {(detail.status === 'pending' || detail.status === 'processing') && (
                  <Button onClick={() => setProcessOpen(true)}>
                    Process Refund
                  </Button>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Process Refund Dialog */}
      <Dialog open={processOpen} onOpenChange={setProcessOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Process Refund</DialogTitle>
            <DialogDescription>
              Update refund method and reference for {detail?.refundNumber}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="refund-method">Refund Method</Label>
              <Select value={newMethod} onValueChange={(v) => setNewMethod(v as PaymentMethod)}>
                <SelectTrigger id="refund-method">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="upi">UPI</SelectItem>
                  <SelectItem value="wallet">Wallet</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="refund-reference">Reference (optional)</Label>
              <Input
                id="refund-reference"
                value={newReference}
                onChange={(e) => setNewReference(e.target.value)}
                placeholder="e.g. Transaction ID, Receipt #"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setProcessOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void processRefund()} loading={processing}>
              Complete Refund
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
