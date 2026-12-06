import { useEffect, useMemo, useState } from 'react';
import { Plus, Clock, CheckCircle, XCircle } from 'lucide-react';
import type { CashierShift, User, Terminal } from '@/shared';
import { services } from '@/services';
import { useDataVersion } from '@/stores/dataStore';
import { toast } from '@/stores/uiStore';
import { PageHeader } from '@/components/common/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { Skeleton } from '@/components/ui/skeleton';
import { formatCurrency, formatDateTime } from '@/lib/utils';

export function CashierShiftsPage() {
  const version = useDataVersion();
  const [shifts, setShifts] = useState<CashierShift[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [terminals, setTerminals] = useState<Terminal[]>([]);
  const [loading, setLoading] = useState(true);
  const [openShift, setOpenShift] = useState(false);
  const [closeShift, setCloseShift] = useState<CashierShift | null>(null);

  useEffect(() => {
    let live = true;
    setLoading(true);
    Promise.all([
      // Mock data - in production, call services.shifts.list()
      Promise.resolve([
        {
          id: '1',
          shiftNumber: 'SH-20241204-001',
          cashierId: 'user-1',
          cashierName: 'John Doe',
          terminalId: 'term-1',
          terminalName: 'Terminal 1',
          status: 'open' as const,
          openingCash: 10000,
          openedAt: new Date().toISOString(),
          transactions: [],
        },
        {
          id: '2',
          shiftNumber: 'SH-20241203-002',
          cashierId: 'user-2',
          cashierName: 'Jane Smith',
          terminalId: 'term-2',
          terminalName: 'Terminal 2',
          status: 'closed' as const,
          openingCash: 8000,
          closingCash: 25000,
          expectedCash: 25000,
          variance: 0,
          openedAt: new Date(Date.now() - 86400000).toISOString(),
          closedAt: new Date().toISOString(),
          transactions: [],
        },
      ]),
      services.admin.users(),
      services.admin.terminals(),
    ])
      .then(([s, u, t]) => {
        if (!live) return;
        setShifts(s);
        setUsers(u);
        setTerminals(t);
        setLoading(false);
      })
      .catch(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [version]);

  const openShifts = useMemo(() => shifts.filter((s) => s.status === 'open'), [shifts]);
  const closedShifts = useMemo(() => shifts.filter((s) => s.status !== 'open'), [shifts]);

  if (loading) {
    return (
      <div className="page-container">
        <Skeleton className="mb-4 h-8 w-56" />
        <Skeleton className="mb-6 h-36 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="page-container">
      <PageHeader
        title="Cashier Shifts"
        description="Manage cashier shifts, opening/closing cash, and shift approvals."
        actions={
          <Button onClick={() => setOpenShift(true)}>
            <Plus className="h-4 w-4" /> Open Shift
          </Button>
        }
      />

      {/* Open shifts */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="h-4 w-4 text-warning" /> Open Shifts ({openShifts.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {openShifts.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No open shifts currently.
            </p>
          ) : (
            <div className="space-y-3">
              {openShifts.map((shift) => (
                <div
                  key={shift.id}
                  className="flex items-center justify-between rounded-lg border p-4"
                >
                  <div className="space-y-1">
                    <p className="font-medium">{shift.shiftNumber}</p>
                    <p className="text-sm text-muted-foreground">
                      {shift.cashierName} · {shift.terminalName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Opened: {formatDateTime(shift.openedAt)}
                    </p>
                  </div>
                  <div className="text-right space-y-2">
                    <p className="text-sm">
                      Opening: <span className="font-medium tabular-nums">{formatCurrency(shift.openingCash)}</span>
                    </p>
                    <Button size="sm" onClick={() => setCloseShift(shift)}>
                      Close Shift
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Closed shifts */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <CheckCircle className="h-4 w-4 text-success" /> Closed Shifts ({closedShifts.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {closedShifts.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No closed shifts yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="py-2 pr-3">Shift #</th>
                    <th className="py-2 pr-3">Cashier</th>
                    <th className="py-2 pr-3">Terminal</th>
                    <th className="py-2 pr-3 text-right">Opening</th>
                    <th className="py-2 pr-3 text-right">Closing</th>
                    <th className="py-2 pr-3 text-right">Expected</th>
                    <th className="py-2 pr-3 text-right">Variance</th>
                    <th className="py-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {closedShifts.map((shift) => (
                    <tr key={shift.id} className="border-b last:border-0">
                      <td className="py-2 pr-3 font-medium">{shift.shiftNumber}</td>
                      <td className="py-2 pr-3">{shift.cashierName}</td>
                      <td className="py-2 pr-3">{shift.terminalName}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {formatCurrency(shift.openingCash)}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {shift.closingCash ? formatCurrency(shift.closingCash) : '—'}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {shift.expectedCash ? formatCurrency(shift.expectedCash) : '—'}
                      </td>
                      <td
                        className={`py-2 pr-3 text-right tabular-nums font-medium ${
                          (shift.variance || 0) >= 0 ? 'text-success' : 'text-destructive'
                        }`}
                      >
                        {shift.variance ? formatCurrency(shift.variance) : '—'}
                      </td>
                      <td className="py-2 text-right">
                        <Badge
                          variant={
                            shift.status === 'approved'
                              ? 'success'
                              : shift.status === 'closed'
                                ? 'warning'
                                : 'secondary'
                          }
                        >
                          {shift.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <OpenShiftDialog open={openShift} onOpenChange={setOpenShift} users={users} terminals={terminals} />
      <CloseShiftDialog shift={closeShift} open={!!closeShift} onOpenChange={(o) => !o && setCloseShift(null)} />
    </div>
  );
}

function OpenShiftDialog({
  open,
  onOpenChange,
  users,
  terminals,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  users: User[];
  terminals: Terminal[];
}) {
  const [cashierId, setCashierId] = useState('');
  const [terminalId, setTerminalId] = useState('');
  const [openingCash, setOpeningCash] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setCashierId('');
      setTerminalId('');
      setOpeningCash('');
    }
  }, [open]);

  const submit = async () => {
    const amt = Number(openingCash);
    if (!cashierId || !terminalId || !amt || amt < 0) {
      toast.error('Please fill all required fields');
      return;
    }
    setSaving(true);
    try {
      // In production, call services.shifts.open()
      toast.success('Shift opened successfully');
      onOpenChange(false);
    } catch {
      toast.error('Failed to open shift');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Open New Shift</DialogTitle>
          <DialogDescription>Start a new cashier shift with opening cash.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Cashier *</Label>
            <Select value={cashierId} onValueChange={setCashierId}>
              <SelectTrigger>
                <SelectValue placeholder="Select cashier" />
              </SelectTrigger>
              <SelectContent>
                {users.map((u) => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Terminal *</Label>
            <Select value={terminalId} onValueChange={setTerminalId}>
              <SelectTrigger>
                <SelectValue placeholder="Select terminal" />
              </SelectTrigger>
              <SelectContent>
                {terminals.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="opening-cash">Opening Cash *</Label>
            <Input
              id="opening-cash"
              type="number"
              min={0}
              step="any"
              className="tabular-nums"
              value={openingCash}
              onChange={(e) => setOpeningCash(e.target.value)}
              placeholder="0.00"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} loading={saving}>
            Open Shift
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CloseShiftDialog({
  shift,
  open,
  onOpenChange,
}: {
  shift: CashierShift | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const [closingCash, setClosingCash] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && shift) {
      setClosingCash('');
      setNotes('');
    }
  }, [open, shift]);

  if (!shift) return null;

  const expectedCash = shift.openingCash + (shift.transactions?.reduce((sum, t) => sum + t.amount, 0) || 0);
  const actualCash = Number(closingCash);
  const variance = actualCash - expectedCash;

  const submit = async () => {
    if (!closingCash || !Number.isFinite(actualCash)) {
      toast.error('Enter the actual cash counted');
      return;
    }
    setSaving(true);
    try {
      // In production, call services.shifts.close()
      toast.success('Shift closed successfully');
      onOpenChange(false);
    } catch {
      toast.error('Failed to close shift');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Close Shift</DialogTitle>
          <DialogDescription>
            {shift.shiftNumber} · {shift.cashierName} · {shift.terminalName}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg border bg-muted/50 p-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Opening Cash</span>
              <span className="font-medium tabular-nums">{formatCurrency(shift.openingCash)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Expected Cash</span>
              <span className="font-medium tabular-nums">{formatCurrency(expectedCash)}</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="closing-cash">Actual Cash Counted *</Label>
            <Input
              id="closing-cash"
              type="number"
              min={0}
              step="any"
              className="tabular-nums"
              value={closingCash}
              onChange={(e) => setClosingCash(e.target.value)}
              placeholder="0.00"
            />
          </div>

          {closingCash && Number.isFinite(actualCash) && (
            <div className={`rounded-lg border p-3 text-sm ${
              variance >= 0 ? 'border-success/50 bg-success/10' : 'border-destructive/50 bg-destructive/10'
            }`}>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Variance</span>
                <span className={`font-medium tabular-nums ${variance >= 0 ? 'text-success' : 'text-destructive'}`}>
                  {formatCurrency(variance)}
                </span>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="shift-notes">Notes (optional)</Label>
            <Input
              id="shift-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any notes about this shift…"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} loading={saving}>
            Close Shift
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
