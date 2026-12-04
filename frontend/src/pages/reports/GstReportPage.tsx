import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Download, Landmark, Percent, Printer, Receipt } from 'lucide-react';
import { services } from '@/services';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { StatCard } from '@/components/common/StatCard';
import { DateRangePicker, type Preset } from '@/components/common/DateRangePicker';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/stores/uiStore';
import { useDataVersion } from '@/stores/dataStore';
import {
  downloadCSV,
  formatCurrency,
  formatDate,
  printElement,
  todayISO,
  daysAgoISO,
} from '@/lib/utils';

interface GstData {
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
  byRate: { rate: number; taxable: number; tax: number }[];
}

export function GstReportPage() {
  const dataVersion = useDataVersion();
  const [preset, setPreset] = useState<Preset>('30d');
  const [from, setFrom] = useState<string>(daysAgoISO(29));
  const [to, setTo] = useState<string>(todayISO());
  const [data, setData] = useState<GstData | null>(null);
  const [loading, setLoading] = useState(true);

  const { error, fail, retry, reloadKey } = useTableError();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await services.reports.gstReport(from, to));
    } catch (e) {
        fail(e);
      toast.error('Failed to load GST report');
    } finally {
      setLoading(false);
    }
  }, [from, to, reloadKey]);

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  const onRange = (p: Preset, f: string, t: string) => {
    setPreset(p);
    setFrom(f);
    setTo(t);
  };

  const columns = useMemo<ColumnDef<GstData['byRate'][number], unknown>[]>(
    () => [
      {
        accessorKey: 'rate',
        header: 'GST Rate',
        cell: ({ row }) => <span className="font-medium tabular-nums">{row.original.rate}%</span>,
      },
      {
        accessorKey: 'taxable',
        header: () => <span className="block text-right">Taxable Value</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">
            {formatCurrency(row.original.taxable)}
          </span>
        ),
      },
      {
        accessorKey: 'tax',
        header: () => <span className="block text-right">Tax Amount</span>,
        cell: ({ row }) => (
          <span className="block text-right font-medium tabular-nums">
            {formatCurrency(row.original.tax)}
          </span>
        ),
      },
    ],
    [],
  );

  const exportCsv = () => {
    if (!data) return;
    const rows: (string | number)[][] = [
      ['GST Report', `${formatDate(from)} to ${formatDate(to)}`],
      [],
      ['GST Rate %', 'Taxable Value', 'Tax Amount'],
      ...data.byRate.map((r) => [r.rate, r.taxable, r.tax]),
      [],
      ['Summary', 'Amount'],
      ['Taxable', data.taxable],
      ['CGST', data.cgst],
      ['SGST', data.sgst],
      ['IGST', data.igst],
      ['Total Tax', data.total],
    ];
    downloadCSV(`gst-report-${from}-to-${to}.csv`, rows);
    toast.success('CSV exported');
  };

  return (
    <div className="page-container">
      <PageHeader
        title="GST Report"
        description={`Tax collected for ${formatDate(from)} → ${formatDate(to)}. Assumes intra-state (CGST+SGST) sales only.`}
        actions={
          <>
            <DateRangePicker preset={preset} from={from} to={to} onChange={onRange} />
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={!data}>
              <Download className="mr-1.5 h-4 w-4" />
              Export CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => printElement('gst-report-print')}>
              <Printer className="mr-1.5 h-4 w-4" />
              Print
            </Button>
          </>
        }
      />

      <div id="gst-report-print">
        {loading || !data ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : (
          <>
            <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
              <StatCard label="Taxable value" value={formatCurrency(data.taxable)} icon={Receipt} />
              <StatCard
                label="CGST"
                value={formatCurrency(data.cgst)}
                icon={Percent}
                hint="Intra-state"
              />
              <StatCard
                label="SGST"
                value={formatCurrency(data.sgst)}
                icon={Percent}
                hint="Intra-state"
              />
              <StatCard
                label="IGST"
                value={formatCurrency(data.igst)}
                icon={Landmark}
                hint="Inter-state (none recorded)"
              />
              <StatCard
                label="Total tax"
                value={formatCurrency(data.total)}
                hint="CGST + SGST + IGST"
              />
            </div>

            <p className="mb-3 rounded-md border border-dashed bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              All sales are treated as intra-state, so tax is split equally into
              CGST and SGST. IGST is always ₹0.
            </p>

            <h2 className="mb-2 text-sm font-semibold">Tax by GST rate</h2>
            <DataTable
              columns={columns}
              data={data.byRate}
              dense
              emptyTitle="No taxable sales in period"
            
        error={error}
        onRetry={retry}/>
          </>
        )}
      </div>
    </div>
  );
}
