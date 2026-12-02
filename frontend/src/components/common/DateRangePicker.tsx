import { Button } from '@/components/ui/button';
import { CalendarDays } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn, toISODate } from '@/lib/utils';

export type Preset = 'today' | 'yesterday' | '7d' | '30d' | 'custom';

const presets: { value: Preset; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'custom', label: 'Custom' },
];

function rangeFor(preset: Preset): { from: string; to: string } {
  const today = new Date();
  const iso = toISODate(today);
  const minus = (n: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() - n);
    return toISODate(d);
  };
  switch (preset) {
    case 'today':
      return { from: iso, to: iso };
    case 'yesterday':
      return { from: minus(1), to: minus(1) };
    case '7d':
      return { from: minus(6), to: iso };
    case '30d':
      return { from: minus(29), to: iso };
    default:
      return { from: minus(6), to: iso };
  }
}

export function DateRangePicker({
  preset,
  from,
  to,
  onChange,
  className,
}: {
  preset: Preset;
  from: string;
  to: string;
  onChange: (preset: Preset, from: string, to: string) => void;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', className)}>
      {presets.map((p) => (
        <Button
          key={p.value}
          size="sm"
          variant={preset === p.value ? 'default' : 'outline'}
          className="h-8 px-2.5 text-xs"
          onClick={() => {
            const r = rangeFor(p.value);
            onChange(p.value, r.from, r.to);
          }}
        >
          {p.label}
        </Button>
      ))}
      {preset === 'custom' && (
        <Popover>
          <PopoverTrigger asChild>
            <Button size="sm" variant="outline" className="h-8 px-2.5 text-xs">
              <CalendarDays className="mr-1 h-3.5 w-3.5" />
              {from} → {to}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-3" align="end">
            <div className="flex flex-col gap-2 text-sm">
              <label className="flex items-center gap-2">
                <span className="w-10 text-muted-foreground">From</span>
                <input
                  type="date"
                  className="h-8 rounded-md border border-input bg-card px-2 text-sm"
                  value={from}
                  onChange={(e) => onChange('custom', e.target.value, to)}
                />
              </label>
              <label className="flex items-center gap-2">
                <span className="w-10 text-muted-foreground">To</span>
                <input
                  type="date"
                  className="h-8 rounded-md border border-input bg-card px-2 text-sm"
                  value={to}
                  onChange={(e) => onChange('custom', from, e.target.value)}
                />
              </label>
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}
