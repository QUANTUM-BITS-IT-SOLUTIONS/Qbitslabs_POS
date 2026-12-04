import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from '@/shared';
import type { Expense, PaymentMethod } from '@/shared';
import { Plus, Download, Wallet } from 'lucide-react';
import { services } from '@/services';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { StatCard } from '@/components/common/StatCard';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from '@/stores/uiStore';
import { useDataVersion } from '@/stores/dataStore';
import { formatCurrency, formatDate, downloadCSV, toISODate } from '@/lib/utils';

const PAGE_SIZE = 15;
const ALL = 'all';

function paymentLabel(method: string): string {
  return PAYMENT_METHODS.find((m) => m.value === method)?.label ?? method;
}

export function ExpensesPage() {
  const dataVersion = useDataVersion();
  const [category, setCategory] = useState<string>(ALL);
  const [from, setFrom] = useState<string>('');
  const [to, setTo] = useState<string>('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Expense[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [monthTotal, setMonthTotal] = useState<number | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    category: EXPENSE_CATEGORIES[0],
    description: '',
    amount: '',
    paymentMethod: 'cash',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await services.finance.expenses({
        category: category === ALL ? undefined : category,
        from: from || undefined,
        to: to || undefined,
        page,
      });
      setData(res.items);
      setTotal(res.total);
    } catch {
      toast.error('Failed to load expenses');
    } finally {
      setLoading(false);
    }
  }, [category, from, to, page]);

  const { error, fail, retry, reloadKey } = useTableError();

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  // Month total: fetch current month's expenses (first page) and sum client-side.
  useEffect(() => {
    const now = new Date();
    const monthFrom = toISODate(new Date(now.getFullYear(), now.getMonth(), 1));
    const monthTo = toISODate(now);
    let live = true;
    services.finance
      .expenses({ from: monthFrom, to: monthTo, page: 1 })
      .then((res) => {
        if (!live) return;
        const sum = res.items.reduce((s, e) => s + e.amount, 0);
        setMonthTotal(sum);
      })
      .catch((e) => {
        fail(e);
        live && setMonthTotal(null)
      });
    return () => {
      live = false;
    };
  }, [dataVersion, reloadKey]);

  const columns = useMemo<ColumnDef<Expense, unknown>[]>(
    () => [
      {
        accessorKey: 'expenseNumber',
        header: 'Expense No',
        cell: ({ row }) => (
          <span className="font-medium tabular-nums">{row.original.expenseNumber}</span>
        ),
      },
      {
        accessorKey: 'createdAt',
        header: 'Date',
        cell: ({ row }) => formatDate(row.original.createdAt),
      },
      {
        accessorKey: 'category',
        header: 'Category',
        cell: ({ row }) => <Badge variant="secondary">{row.original.category}</Badge>,
      },
      {
        accessorKey: 'description',
        header: 'Description',
        cell: ({ row }) => (
          <span className="block max-w-[280px] truncate" title={row.original.description}>
            {row.original.description}
          </span>
        ),
      },
      {
        accessorKey: 'amount',
        header: () => <span className="block text-right">Amount</span>,
        cell: ({ row }) => (
          <span className="block text-right font-medium tabular-nums text-destructive">
            {formatCurrency(row.original.amount)}
          </span>
        ),
      },
      {
        accessorKey: 'paymentMethod',
        header: 'Payment',
        cell: ({ row }) => (
          <Badge variant="outline">{paymentLabel(row.original.paymentMethod)}</Badge>
        ),
      },
      {
        accessorKey: 'createdBy',
        header: 'Created By',
        cell: ({ row }) => row.original.createdBy,
      },
    ],
    [],
  );

  const resetForm = () =>
    setForm({
      category: EXPENSE_CATEGORIES[0],
      description: '',
      amount: '',
      paymentMethod: 'cash',
    });

  const submit = async () => {
    const amount = Number(form.amount);
    if (!form.description.trim()) {
      toast.error('Description is required');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error('Enter a valid amount');
      return;
    }
    setSaving(true);
    try {
      const created = await services.finance.addExpense({
        category: form.category,
        description: form.description.trim(),
        amount,
        paymentMethod: form.paymentMethod as PaymentMethod,
      });
      toast.success('Expense added', `${created.expenseNumber} recorded`);
      setDialogOpen(false);
      resetForm();
      setPage(1);
    } catch {
      toast.error('Failed to add expense');
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ['Expense No', 'Date', 'Category', 'Description', 'Amount', 'Payment Method', 'Created By'],
      ...data.map((e) => [
        e.expenseNumber,
        formatDate(e.createdAt),
        e.category,
        e.description,
        e.amount,
        paymentLabel(e.paymentMethod),
        e.createdBy,
      ]),
    ];
    downloadCSV(`expenses-${toISODate(new Date())}.csv`, rows);
    toast.success('CSV exported', 'Current page of expenses');
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Expenses"
        description="Track store expenses by category."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="mr-1.5 h-4 w-4" />
              Export CSV
            </Button>
            <Button
              size="sm"
              onClick={() => {
                resetForm();
                setDialogOpen(true);
              }}
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Add Expense
            </Button>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Total this month"
          value={monthTotal === null ? '—' : formatCurrency(monthTotal)}
          icon={Wallet}
          hint="Sum of this page"
        />
        <StatCard label="Filtered records" value={total} hint="Matching current filters" />
        <StatCard
          label="Categories"
          value={EXPENSE_CATEGORIES.length}
          hint="Supported expense heads"
        />
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-48">
          <Label className="mb-1 text-xs">Category</Label>
          <Select
            value={category}
            onValueChange={(v) => {
              setCategory(v);
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All categories</SelectItem>
              {EXPENSE_CATEGORIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="mb-1 text-xs">From</Label>
          <Input
            type="date"
            className="h-9 w-40"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div>
          <Label className="mb-1 text-xs">To</Label>
          <Input
            type="date"
            className="h-9 w-40"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
          />
        </div>
        {(category !== ALL || from || to) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setCategory(ALL);
              setFrom('');
              setTo('');
              setPage(1);
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={data}
        loading={loading}
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        onPageChange={setPage}
        emptyTitle="No expenses found"
        emptyDescription="Try changing filters or add a new expense."
      
        error={error}
        onRetry={retry}/>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Expense</DialogTitle>
            <DialogDescription>
              Record an expense. Cash-paid expenses appear in Cash Management.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div>
              <Label className="mb-1 text-xs">Category</Label>
              <Select
                value={form.category}
                onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EXPENSE_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="mb-1 text-xs">Description</Label>
              <Input
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="e.g. Monthly electricity bill"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label className="mb-1 text-xs">Amount (₹)</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.amount}
                  onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                  placeholder="0.00"
                />
              </div>
              <div>
                <Label className="mb-1 text-xs">Payment Method</Label>
                <Select
                  value={form.paymentMethod}
                  onValueChange={(v) => setForm((f) => ({ ...f, paymentMethod: v }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYMENT_METHODS.map((m) => (
                      <SelectItem key={m.value} value={m.value}>
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submit} loading={saving}>
              Save Expense
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
