import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { DayClosing } from '@/shared';
import { CalendarCheck, Lock, Unlock } from 'lucide-react';
import { services } from '@/services';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { StatCard } from '@/components/common/StatCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { toast } from '@/stores/uiStore';
import { useAuthStore } from '@/stores/authStore';
import { useDataVersion } from '@/stores/dataStore';
import { cn, formatCurrency, formatDate, formatDateTime, todayISO, daysAgoISO } from '@/lib/utils';

const HISTORY_DAYS = 10;

function statusBadge(status: DayClosing['status']) {
  return status === 'closed' ? (
    <Badge variant="success" className="gap-1">
      <Lock className="h-3 w-3" /> Closed
    </Badge>
  ) : (
    <Badge variant="warning" className="gap-1">
      <Unlock className="h-3 w-3" /> Open
    </Badge>
  );
}

export function DayClosingPage() {
  const dataVersion = useDataVersion();
  const user = useAuthStore((s) => s.user);
  const [date, setDate] = useState<string>(todayISO());
  const [closing, setClosing] = useState<DayClosing | null>(null);
  const [history, setHistory] = useState<DayClosing[]>([]);
  const [loading, setLoading] = useState(true);

  const [actualCash, setActualCash] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [dc, ...past] = await Promise.all([
        services.finance.dayClosing(date),
        ...Array.from({ length: HISTORY_DAYS }, (_, i) =>
          services.finance.dayClosing(daysAgoISO(i + 1)),
        ),
      ]);
      setClosing(dc);
      setActualCash(dc.status === 'closed' ? String(dc.actualCash) : '');
      setHistory(past.filter((c) => c.status === 'closed'));
    } catch (e) {
        fail(e);
      toast.error('Failed to load day closing');
    } finally {
      setLoading(false);
    }
  }, [date, reloadKey]);

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  const actual = Number(actualCash);
  const hasActual = actualCash.trim() !== '' && Number.isFinite(actual);
  const difference =
    closing && hasActual ? Math.round((actual - closing.expectedCash) * 100) / 100 : null;

  const doClose = async () => {
    if (!closing || !hasActual) {
      toast.error('Enter the actual cash counted');
      return;
    }
    setIsClosing(true);
    try {
      const result = await services.finance.closeDay({
        date: closing.date,
        actualCash: actual,
        closedBy: user?.name ?? 'Admin',
      });
      toast.success('Day closed', `${formatDate(result.date)} closed by ${result.closedBy ?? 'admin'}`);
      setConfirmOpen(false);
    } catch {
      toast.error('Failed to close day');
    } finally {
      setIsClosing(false);
    }
  };

  const historyColumns = useMemo<ColumnDef<DayClosing, unknown>[]>(
    () => [
      {
        accessorKey: 'date',
        header: 'Date',
        cell: ({ row }) => formatDate(row.original.date),
      },
      {
        accessorKey: 'openingCash',
        header: () => <span className="block text-right">Opening</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {formatCurrency(row.original.openingCash)}
          </span>
        ),
      },
      {
        accessorKey: 'expectedCash',
        header: () => <span className="block text-right">Expected</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {formatCurrency(row.original.expectedCash)}
          </span>
        ),
      },
      {
        accessorKey: 'actualCash',
        header: () => <span className="block text-right">Actual</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {formatCurrency(row.original.actualCash)}
          </span>
        ),
      },
      {
        accessorKey: 'difference',
        header: () => <span className="block text-right">Difference</span>,
        cell: ({ row }) => {
          const d = row.original.difference;
          return (
            <span
              className={cn(
                'block text-right font-medium tabular-nums',
                d > 0 ? 'text-success' : d < 0 ? 'text-destructive' : 'text-muted-foreground',
              )}
            >
              {d > 0 ? '+' : ''}
              {formatCurrency(d)}
            </span>
          );
        },
      },
      {
        accessorKey: 'closedBy',
        header: 'Closed By',
        cell: ({ row }) => row.original.closedBy ?? '—',
      },
      {
        accessorKey: 'closedAt',
        header: 'Closed At',
        cell: ({ row }) => formatDateTime(row.original.closedAt),
      },
    ],
    [],
  );

  return (
    <div className="page-container">
      <PageHeader
        title="Day Closing"
        description="End-of-day cash reconciliation."
      />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div>
          <Label className="mb-1 text-xs">Date</Label>
          <Input
            type="date"
            className="h-9 w-44"
            value={date}
            onChange={(e) => setDate(e.target.value || todayISO())}
          />
        </div>
      </div>

      {loading ? (
        <Card>
          <CardContent className="p-6">
            <div className="h-24 animate-pulse rounded bg-muted" />
          </CardContent>
        </Card>
      ) : closing ? (
        <Card className="mb-6">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarCheck className="h-5 w-5 text-primary" />
              Day summary — {formatDate(closing.date)}
            </CardTitle>
            {statusBadge(closing.status)}
          </CardHeader>
          <CardContent>
            <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatCard label="Opening cash" value={formatCurrency(closing.openingCash)} />
              <StatCard
                label="Expected cash"
                value={formatCurrency(closing.expectedCash)}
                hint="Computed from cash movements"
              />
              <StatCard label="Total sales" value={formatCurrency(closing.totalSales)} />
              <StatCard label="Total expenses" value={formatCurrency(closing.totalExpenses)} />
            </div>

            {closing.status === 'closed' ? (
              <div className="rounded-lg border bg-muted/30 p-4 text-sm">
                <p>
                  This day was closed by{' '}
                  <span className="font-medium">{closing.closedBy ?? '—'}</span> on{' '}
                  {formatDateTime(closing.closedAt)}.
                </p>
                <p className="mt-1 text-muted-foreground">
                  Actual cash counted:{' '}
                  <span className="font-medium tabular-nums">
                    {formatCurrency(closing.actualCash)}
                  </span>{' '}
                  · Difference:{' '}
                  <span
                    className={cn(
                      'font-medium tabular-nums',
                      closing.difference > 0
                        ? 'text-success'
                        : closing.difference < 0
                          ? 'text-destructive'
                          : '',
                    )}
                  >
                    {closing.difference > 0 ? '+' : ''}
                    {formatCurrency(closing.difference)}
                  </span>
                </p>
              </div>
            ) : (
              <div className="rounded-lg border p-4">
                <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
                  <div>
                    <Label className="mb-1 text-xs">Actual cash counted (₹)</Label>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      className="h-9 w-48"
                      value={actualCash}
                      onChange={(e) => setActualCash(e.target.value)}
                      placeholder="0.00"
                    />
                  </div>
                  <Button onClick={() => setConfirmOpen(true)} disabled={!hasActual}>
                    Close Day
                  </Button>
                </div>
                {hasActual && difference !== null && (
                  <p className="mt-3 text-sm">
                    Difference vs expected:{' '}
                    <span
                      className={cn(
                        'font-semibold tabular-nums',
                        difference > 0
                          ? 'text-success'
                          : difference < 0
                            ? 'text-destructive'
                            : 'text-muted-foreground',
                      )}
                    >
                      {difference > 0 ? '+' : ''}
                      {formatCurrency(difference)}
                    </span>
                    <span className="ml-2 text-xs text-muted-foreground">
                      {difference === 0
                        ? '— cash matches exactly'
                        : difference > 0
                          ? '(overage)'
                          : '(shortage)'}
                    </span>
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      <h2 className="mb-2 text-sm font-semibold">Recently closed days</h2>
      <DataTable
        columns={historyColumns}
        data={history}
        loading={loading}
        dense
        emptyTitle="No closed days yet"
        emptyDescription="Closed day records will appear here once a day is closed."
      
        error={error}
        onRetry={retry}/>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Close this day?"
        description={`This will record actual cash of ${hasActual ? formatCurrency(actual) : '—'} against expected ${formatCurrency(closing?.expectedCash ?? 0)} for ${closing ? formatDate(closing.date) : date}.`}
        confirmLabel="Close Day"
        loading={isClosing}
        onConfirm={doClose}
      />
    </div>
  );
}
