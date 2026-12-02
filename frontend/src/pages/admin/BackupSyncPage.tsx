import { useEffect, useState } from 'react';
import { CloudOff, DatabaseBackup, HardDriveDownload, RefreshCw, Server } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from '@/stores/uiStore';
import { formatDateTime, toISODate } from '@/lib/utils';

const LAST_BACKUP_KEY = 'reynav-demo-last-backup';

export function BackupSyncPage() {
  const [frequency, setFrequency] = useState('daily');
  const [keepCount, setKeepCount] = useState('7');
  const [lastBackup, setLastBackup] = useState<string | null>(null);
  const [backingUp, setBackingUp] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const stored = localStorage.getItem(LAST_BACKUP_KEY);
    setLastBackup(stored);
  }, []);

  const backupNow = () => {
    if (backingUp) return;
    setBackingUp(true);
    setProgress(0);
    let p = 0;
    const timer = setInterval(() => {
      p += 10 + Math.random() * 15;
      if (p >= 100) {
        clearInterval(timer);
        setProgress(100);
        const now = new Date().toISOString();
        localStorage.setItem(LAST_BACKUP_KEY, now);
        setLastBackup(now);
        setBackingUp(false);
        toast.success(
          'Demo backup simulated',
          `Backup timestamp recorded for ${formatDateTime(now)} â€” no real data was backed up.`,
        );
      } else {
        setProgress(Math.round(p));
      }
    }, 220);
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Backup & Sync"
        description="Local backup and cloud sync controls. All actions here are demo simulations â€” no real files or servers are involved."
        actions={<Badge variant="warning">Demo only</Badge>}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <HardDriveDownload className="h-4 w-4 text-primary" />
              Local Backup
            </CardTitle>
            <CardDescription>Create a point-in-time snapshot of demo data.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <div className="rounded-lg border bg-muted/30 px-3 py-2 text-sm">
              <p className="text-xs text-muted-foreground">Last backup</p>
              <p className="font-medium tabular-nums">
                {lastBackup ? formatDateTime(lastBackup) : 'Never (demo)'}
              </p>
            </div>
            {backingUp && (
              <div>
                <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                  <span>Simulating backupâ€¦</span>
                  <span className="tabular-nums">{progress}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-primary transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}
            <Button onClick={backupNow} disabled={backingUp}>
              <DatabaseBackup className="mr-1.5 h-4 w-4" />
              {backingUp ? 'Backing upâ€¦' : 'Backup Now'}
            </Button>
            <p className="text-xs text-muted-foreground">
              Simulated only â€” no real database file is created in Phase 1.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Scheduled Backup</CardTitle>
            <CardDescription>Automatic backup schedule (preview).</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <div>
              <Label className="mb-1 text-xs">Frequency</Label>
              <Select value={frequency} onValueChange={setFrequency}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="hourly">Hourly</SelectItem>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="mb-1 text-xs">Keep last N backups</Label>
              <Select value={keepCount} onValueChange={setKeepCount}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[3, 5, 7, 14, 30].map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n} backups
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              variant="outline"
              onClick={() =>
                toast.success(
                  'Schedule saved locally',
                  `Frequency: ${frequency}, keep ${keepCount} â€” configuration preview only.`,
                )
              }
            >
              Save schedule (demo)
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CloudOff className="h-4 w-4 text-muted-foreground" />
              Cloud Sync
            </CardTitle>
            <CardDescription>Sync demo data to a remote server.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <div className="flex items-center justify-between rounded-lg border px-3 py-2.5">
              <div>
                <p className="text-sm font-medium">Enable cloud sync</p>
                <p className="text-xs text-muted-foreground">Coming in Phase 2.</p>
              </div>
              <Switch checked={false} disabled aria-label="Enable cloud sync" />
            </div>
            <div>
              <Label className="mb-1 text-xs">Server URL</Label>
              <Input disabled placeholder="https://sync.qbitslabs.example" value="" />
            </div>
            <p className="text-xs text-muted-foreground">
              Cloud sync is disabled â€” it will be enabled in Phase 2 when a backend exists.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Server className="h-4 w-4 text-primary" />
            Sync Status
          </CardTitle>
          <CardDescription>
            Placeholder â€” real sync status arrives with Phase 2 backend.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2 text-sm sm:grid-cols-3">
            <div className="rounded-lg border px-3 py-2">
              <p className="text-xs text-muted-foreground">Last sync</p>
              <p className="font-medium">Never (demo)</p>
            </div>
            <div className="rounded-lg border px-3 py-2">
              <p className="text-xs text-muted-foreground">Pending changes</p>
              <p className="font-medium tabular-nums">0</p>
            </div>
            <div className="rounded-lg border px-3 py-2">
              <p className="text-xs text-muted-foreground">Next scheduled backup</p>
              <p className="font-medium tabular-nums">
                {frequency === 'daily'
                  ? `Tomorrow ${toISODate(new Date())} (demo)`
                  : frequency === 'weekly'
                    ? 'Next week (demo)'
                    : 'Next hour (demo)'}
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="mt-3"
            onClick={() =>
              toast.info('Sync status is a placeholder', 'No backend sync exists in Phase 1.')
            }
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            Refresh status
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
