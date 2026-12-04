import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { CashMovement } from '@/shared';
import { Landmark, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { services } from '@/services';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { StatCard } from '@/components/common/StatCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from '@/stores/uiStore';
import { useDataVersion } from '@/stores/dataStore';
import { cn, formatCurrency, formatDateTime, formatDate, todayISO } from '@/lib/utils';

function typeBadge(type: CashMovement['type']) {
  switch (type) {
    case 'opening':
    case 'sale':
      return <Badge variant="success">{type}</Badge>;
    case 'expense':
    case 'withdrawal':
      return <Badge variant="destructive">{type}</Badge>;
    case 'deposit':
      return <Badge variant="info">{type}</Badge>;
    case 'closing':
      return <Badge variant="secondary">{type}</Badge>;
  }
}

function isOutflow(type: CashMovement['type']): boolean {
  return type === 'expense' || type === 'withdrawal' || type === 'closing';
}

// Movements are stored signed, but normalise to direction-by-type
// so display and totals are correct regardless of stored sign.
function signedAmount(m: CashMovement): number {
  const abs = Math.abs(m.amount);
  return isOutflow(m.type) ? -abs : abs;
}

export function CashManagementPage() {
  const dataVersion = useDataVersion();
  const [date, setDate] = useState<string>(todayISO());
  const [movements, setMovements] = useState<CashMovement[]>([]);
  const [opening, setOpening] = useState(0);
  const [loading, setLoading] = useState(true);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [openingInput, setOpeningInput] = useState('');

  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [movs, open] = await Promise.all([
        services.finance.cashMovements(date),
        services.finance.openingCash(date),
      ]);
      setMovements(movs);
      setOpening(open);
    } catch (e) {
        fail(e);
      toast.error('Failed to load cash movements');
    } finally {
      setLoading(false);
    }
  }, [date, reloadKey]);

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  const summary = useMemo(() => {
    let salesIn = 0;
    let expensesOut = 0;
    let deposits = 0;
    let withdrawals = 0;
    for (const m of movements) {
      const amt = Math.abs(signedAmount(m));
      if (m.type === 'sale') salesIn += amt;
      else if (m.type === 'expense') expensesOut += amt;
      else if (m.type === 'deposit') deposits += amt;
      else if (m.type === 'withdrawal') withdrawals += amt;
    }
    const cashIn = salesIn + deposits;
    const cashOut = expensesOut + withdrawals;
    const expected = opening + cashIn - cashOut;
    return { salesIn, expensesOut, deposits, withdrawals, cashIn, cashOut, expected };
  }, [movements, opening]);

  const columns = useMemo<ColumnDef<CashMovement, unknown>[]>(
    () => [
      {
        accessorKey: 'createdAt',
        header: 'Time',
        cell: ({ row }) => formatDateTime(row.original.createdAt),
      },
      {
        accessorKey: 'type',
        header: 'Type',
        cell: ({ row }) => typeBadge(row.original.type),
      },
      {
        accessorKey: 'description',
        header: 'Description',
        cell: ({ row }) => (
          <span className="text-muted-foreground">{row.original.description}</span>
        ),
      },
      {
        accessorKey: 'amount',
        header: () => <span className="block text-right">Amount</span>,
        cell: ({ row }) => {
          const signed = signedAmount(row.original);
          return (
            <span
              className={cn(
                'block text-right font-medium tabular-nums',
                signed >= 0 ? 'text-success' : 'text-destructive',
              )}
            >
              {signed >= 0 ? '+' : '−'}
              {formatCurrency(Math.abs(signed))}
            </span>
          );
        },
      },
    ],
    [],
  );

  const saveOpening = async () => {
    const amount = Number(openingInput);
    if (!Number.isFinite(amount) || amount < 0) {
      toast.error('Enter a valid opening cash amount');
      return;
    }
    setSaving(true);
    try {
      await services.finance.setOpeningCash(date, amount);
      toast.success('Opening cash set', `${formatCurrency(amount)} for ${formatDate(date)}`);
      setDialogOpen(false);
      setOpeningInput('');
    } catch {
      toast.error('Failed to set opening cash');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Cash Management"
        description={`Cash drawer movements for ${formatDate(date)}.`}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setOpeningInput(String(opening));
              setDialogOpen(true);
            }}
          >
            <Landmark className="mr-1.5 h-4 w-4" />
            Set Opening Cash
          </Button>
        }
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
        <p className="pb-2 text-xs text-muted-foreground">
          Expected closing is computed from cash movements for the selected date.
        </p>
      </div>

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Opening cash"
          value={formatCurrency(opening)}
          icon={Wallet}
          hint="Float at start of day"
        />
        <StatCard
          label="Cash sales in"
          value={formatCurrency(summary.salesIn)}
          icon={TrendingUp}
          hint={
            summary.deposits > 0
              ? `+ ${formatCurrency(summary.deposits)} deposits`
              : 'Cash sales received'
          }
        />
        <StatCard
          label="Cash expenses out"
          value={formatCurrency(summary.expensesOut)}
          icon={TrendingDown}
          hint={
            summary.withdrawals > 0
              ? `+ ${formatCurrency(summary.withdrawals)} withdrawals`
              : 'Cash expenses paid'
          }
        />
        <StatCard
          label="Expected closing"
          value={formatCurrency(summary.expected)}
          icon={Landmark}
          hint="Opening + in − out"
        />
      </div>

      <DataTable
        columns={columns}
        data={movements}
        loading={loading}
        emptyTitle="No cash movements"
        emptyDescription={`No cash movements recorded for ${formatDate(date)}.`}
      
        error={error}
        onRetry={retry}/>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Set Opening Cash</DialogTitle>
            <DialogDescription>
              Set the cash float for {formatDate(date)}.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Label className="mb-1 text-xs">Opening cash amount (₹)</Label>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={openingInput}
              onChange={(e) => setOpeningInput(e.target.value)}
              placeholder="0.00"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveOpening} loading={saving}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
