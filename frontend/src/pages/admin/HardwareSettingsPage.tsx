import { useState } from 'react';
import { Cable, Info, Printer, Save, ScanBarcode, Scale, MonitorSmartphone } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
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

interface Section {
  key: string;
  title: string;
  description: string;
  icon: LucideIcon;
  enabled: boolean;
  fields: {
    key: string;
    label: string;
    kind: 'select' | 'input';
    options?: string[];
    placeholder?: string;
  }[];
  values: Record<string, string>;
}

const INITIAL: Section[] = [
  {
    key: 'printer',
    title: 'Receipt Printer',
    description: 'Thermal receipt printer used for customer bills.',
    icon: Printer,
    enabled: true,
    fields: [
      {
        key: 'model',
        label: 'Model',
        kind: 'select',
        options: ['EPSON TM-T82', 'Bixolon SRP-350', 'Generic 80mm'],
      },
      { key: 'paper', label: 'Paper width', kind: 'select', options: ['58mm', '80mm'] },
      {
        key: 'autocut',
        label: 'Auto-cut after print',
        kind: 'select',
        options: ['Enabled', 'Disabled'],
      },
    ],
    values: { model: 'EPSON TM-T82', paper: '80mm', autocut: 'Enabled' },
  },
  {
    key: 'scanner',
    title: 'Barcode Scanner',
    description: 'USB/Bluetooth barcode scanner for product lookup.',
    icon: ScanBarcode,
    enabled: true,
    fields: [
      { key: 'prefix', label: 'Prefix char', kind: 'input', placeholder: 'e.g. STX' },
      { key: 'suffix', label: 'Suffix char', kind: 'input', placeholder: 'e.g. Enter / CR' },
    ],
    values: { prefix: '', suffix: 'Enter' },
  },
  {
    key: 'scale',
    title: 'Weighing Scale',
    description: 'Serial scale for loose-item weight capture at billing.',
    icon: Scale,
    enabled: false,
    fields: [
      { key: 'port', label: 'COM port', kind: 'select', options: ['COM1', 'COM2', 'COM3', 'COM4'] },
      {
        key: 'baud',
        label: 'Baud rate',
        kind: 'select',
        options: ['9600', '19200', '38400', '115200'],
      },
    ],
    values: { port: 'COM1', baud: '9600' },
  },
  {
    key: 'drawer',
    title: 'Cash Drawer',
    description: 'Cash drawer kicked open on cash payments.',
    icon: Cable,
    enabled: true,
    fields: [
      {
        key: 'trigger',
        label: 'Open on',
        kind: 'select',
        options: ['Cash payment', 'Cash + card'],
      },
    ],
    values: { trigger: 'Cash payment' },
  },
  {
    key: 'display',
    title: 'Customer Display',
    description: 'Pole/customer-facing display showing the running bill.',
    icon: MonitorSmartphone,
    enabled: false,
    fields: [{ key: 'lines', label: 'Lines visible', kind: 'select', options: ['2', '4', '8'] }],
    values: { lines: '4' },
  },
];

export function HardwareSettingsPage() {
  const [sections, setSections] = useState<Section[]>(INITIAL);

  const update = (key: string, patch: Partial<Section>) =>
    setSections((list) => list.map((s) => (s.key === key ? { ...s, ...patch } : s)));

  const setField = (key: string, field: string, value: string) =>
    setSections((list) =>
      list.map((s) => (s.key === key ? { ...s, values: { ...s.values, [field]: value } } : s)),
    );

  const saveSection = (s: Section) => {
    toast.success(
      'Demo setting saved',
      `${s.title} configuration is stored locally only — no hardware was contacted.`,
    );
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Hardware Settings"
        description="Configure receipt printer, scanner, scale, cash drawer and customer display."
        actions={<Badge variant="warning">Not connected — demo configuration</Badge>}
      />

      <div className="mb-4 flex items-start gap-2 rounded-lg border border-dashed bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          No hardware is connected in Phase 1. These settings are a demo configuration preview —
          they do not communicate with any physical device and are not persisted.
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {sections.map((s) => (
          <Card key={s.key}>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center justify-between text-base">
                <span className="flex items-center gap-2">
                  <s.icon className="h-4 w-4 text-primary" />
                  {s.title}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-normal text-muted-foreground">
                    {s.enabled ? 'Enabled' : 'Disabled'}
                  </span>
                  <Switch
                    checked={s.enabled}
                    onCheckedChange={(v) => update(s.key, { enabled: v })}
                    aria-label={`Enable ${s.title}`}
                  />
                </div>
              </CardTitle>
              <CardDescription>{s.description}</CardDescription>
            </CardHeader>
            <CardContent className={s.enabled ? 'grid gap-3' : 'grid gap-3 opacity-60'}>
              {s.fields.map((f) => (
                <div key={f.key}>
                  <Label className="mb-1 text-xs">{f.label}</Label>
                  {f.kind === 'select' ? (
                    <Select
                      value={s.values[f.key] ?? ''}
                      onValueChange={(v) => setField(s.key, f.key, v)}
                      disabled={!s.enabled}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(f.options ?? []).map((o) => (
                          <SelectItem key={o} value={o}>
                            {o}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      value={s.values[f.key] ?? ''}
                      placeholder={f.placeholder}
                      onChange={(e) => setField(s.key, f.key, e.target.value)}
                      disabled={!s.enabled}
                    />
                  )}
                </div>
              ))}
              <div className="pt-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => saveSection(s)}
                  disabled={!s.enabled}
                >
                  <Save className="mr-1.5 h-3.5 w-3.5" />
                  Save
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
