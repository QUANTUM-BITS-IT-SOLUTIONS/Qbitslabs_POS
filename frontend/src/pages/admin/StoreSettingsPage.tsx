import { useEffect, useState } from 'react';
import type { Store } from '@/shared';
import { GST_RATES } from '@/shared';
import { Info, Save } from 'lucide-react';
import { services } from '@/services';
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
import { useDataVersion } from '@/stores/dataStore';

interface StoreForm {
  name: string;
  code: string;
  address: string;
  phone: string;
  gstin: string;
  defaultGstRate: string;
  invoicePrefix: string;
  enableGst: boolean;
  receiptHeader: string;
  receiptFooter: string;
  showLogo: boolean;
  paperWidth: string;
}

const EMPTY: StoreForm = {
  name: '',
  code: '',
  address: '',
  phone: '',
  gstin: '',
  defaultGstRate: '18',
  invoicePrefix: 'INV-',
  enableGst: true,
  receiptHeader: '',
  receiptFooter: '',
  showLogo: true,
  paperWidth: '80mm',
};

export function StoreSettingsPage() {
  const dataVersion = useDataVersion();
  const [store, setStore] = useState<Store | null>(null);
  const [form, setForm] = useState<StoreForm>(EMPTY);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    setLoading(true);
    services.admin
      .stores()
      .then((stores) => {
        if (!live) return;
        const s = stores[0] ?? null;
        setStore(s);
        if (s) {
          setForm({
            name: s.name,
            code: s.code,
            address: s.address,
            phone: s.phone,
            gstin: s.gstin,
            defaultGstRate: '18',
            invoicePrefix: 'INV-',
            enableGst: true,
            receiptHeader: s.name,
            receiptFooter: 'Thank you for shopping with us!',
            showLogo: true,
            paperWidth: '80mm',
          });
        }
      })
      .catch(() => live && toast.error('Failed to load store settings'))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [dataVersion]);

  const set = <K extends keyof StoreForm>(key: K, value: StoreForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const save = () => {
    toast.success(
      'Settings saved locally',
      'Configuration preview — changes are not persisted (Phase 2).',
    );
  };

  if (loading) {
    return (
      <div className="page-container">
        <PageHeader title="Store Settings" description="Loading…" />
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <div className="h-40 animate-pulse rounded bg-muted" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="page-container">
      <PageHeader
        title="Store Settings"
        description="Store profile, tax and receipt configuration. Configuration preview — applied in Phase 2."
        actions={
          <>
            <Badge variant="warning">Preview — not persisted</Badge>
            <Button size="sm" onClick={save}>
              <Save className="mr-1.5 h-4 w-4" />
              Save
            </Button>
          </>
        }
      />

      <div className="mb-4 flex items-start gap-2 rounded-lg border border-dashed bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          These settings are a configuration preview only. Values are editable but are not written
          to any backend or applied to receipts yet (Phase 2).
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Store Profile</CardTitle>
            <CardDescription>
              Identity shown on invoices and reports (current store: {store?.name ?? '—'}).
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <div>
              <Label className="mb-1 text-xs">Store name</Label>
              <Input value={form.name} onChange={(e) => set('name', e.target.value)} />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label className="mb-1 text-xs">Store code</Label>
                <Input value={form.code} onChange={(e) => set('code', e.target.value)} />
              </div>
              <div>
                <Label className="mb-1 text-xs">Phone</Label>
                <Input value={form.phone} onChange={(e) => set('phone', e.target.value)} />
              </div>
            </div>
            <div>
              <Label className="mb-1 text-xs">Address</Label>
              <Input value={form.address} onChange={(e) => set('address', e.target.value)} />
            </div>
            <div>
              <Label className="mb-1 text-xs">GSTIN</Label>
              <Input
                value={form.gstin}
                onChange={(e) => set('gstin', e.target.value)}
                placeholder="e.g. 24ABCDE1234F1Z5"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tax Settings</CardTitle>
            <CardDescription>Defaults applied to new items and invoices.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label className="mb-1 text-xs">Default GST rate</Label>
                <Select value={form.defaultGstRate} onValueChange={(v) => set('defaultGstRate', v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {GST_RATES.map((r) => (
                      <SelectItem key={r} value={String(r)}>
                        {r}%
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="mb-1 text-xs">Tax invoice prefix</Label>
                <Input
                  value={form.invoicePrefix}
                  onChange={(e) => set('invoicePrefix', e.target.value)}
                />
              </div>
            </div>
            <div className="flex items-center justify-between rounded-lg border px-3 py-2.5">
              <div>
                <p className="text-sm font-medium">Enable GST</p>
                <p className="text-xs text-muted-foreground">
                  Show tax breakup on receipts and invoices.
                </p>
              </div>
              <Switch checked={form.enableGst} onCheckedChange={(v) => set('enableGst', v)} />
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Receipt Settings</CardTitle>
            <CardDescription>Text and layout for printed receipts.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label className="mb-1 text-xs">Receipt header</Label>
                <Input
                  value={form.receiptHeader}
                  onChange={(e) => set('receiptHeader', e.target.value)}
                />
              </div>
              <div>
                <Label className="mb-1 text-xs">Receipt footer</Label>
                <Input
                  value={form.receiptFooter}
                  onChange={(e) => set('receiptFooter', e.target.value)}
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label className="mb-1 text-xs">Paper width</Label>
                <Select value={form.paperWidth} onValueChange={(v) => set('paperWidth', v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="58mm">58mm</SelectItem>
                    <SelectItem value="80mm">80mm</SelectItem>
                    <SelectItem value="A4">A4</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-between self-end rounded-lg border px-3 py-2.5">
                <div>
                  <p className="text-sm font-medium">Show store logo</p>
                  <p className="text-xs text-muted-foreground">Print logo at top of receipt.</p>
                </div>
                <Switch checked={form.showLogo} onCheckedChange={(v) => set('showLogo', v)} />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
