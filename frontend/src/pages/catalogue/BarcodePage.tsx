import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { Product } from '@/shared';
import { Barcode, ChevronDown, Copy, Download, Printer, RefreshCw } from 'lucide-react';
import { services } from '@/services';
import { useDataVersion } from '@/stores/dataStore';
import { toast } from '@/stores/uiStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { useTableError } from '@/hooks/useTableError';
import { SearchInput } from '@/components/common/SearchInput';
import { ProductImage } from '@/components/common/ProductImage';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { downloadCSV, formatQty, printElement } from '@/lib/utils';

const PAGE_SIZE = 15;

function makeBarcodeCode(product: Product): string {
  let hash = 0;
  const source = `${product.id}-${product.sku}-${product.name}`;
  for (let i = 0; i < source.length; i++) hash = (hash * 31 + source.charCodeAt(i)) >>> 0;
  hash = (hash + Date.now()) >>> 0;
  return String(8_900_000_000_000 + (hash % 999_999_999));
}

function BarcodeBars({ code }: { code: string }) {
  const bars = useMemo(
    () =>
      Array.from({ length: 44 }, (_, i) => ({
        key: i,
        width: 1 + ((code.charCodeAt(i % code.length) + i * 7) % 4),
      })),
    [code],
  );
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'stretch',
        justifyContent: 'space-between',
        height: 56,
        gap: 1,
        padding: 4,
        background: '#fff',
        border: '1px solid #DDD6FE',
      }}
    >
      {bars.map((bar) => (
        <span key={bar.key} style={{ width: bar.width, background: '#111' }} />
      ))}
    </div>
  );
}

function BarcodeLabel({ id, product, code }: { id: string; product: Product; code: string }) {
  return (
    <div id={id} style={{ width: 320, margin: '0 auto' }}>
      <div
        style={{
          width: 320,
          margin: '0 auto',
          padding: 16,
          background: '#fff',
          color: '#111',
          border: '1px solid #DDD6FE',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <div style={{ textAlign: 'center', fontSize: 14, fontWeight: 'bold' }}>{product.name}</div>
        <div style={{ marginTop: 2, textAlign: 'center', fontSize: 11, color: '#6B5B45' }}>
          {product.sku}
        </div>
        <div style={{ marginTop: 10 }}>
          <BarcodeBars code={code} />
        </div>
        <div
          style={{
            marginTop: 8,
            textAlign: 'center',
            fontFamily: 'monospace',
            fontSize: 13,
            letterSpacing: '2px',
          }}
        >
          {code}
        </div>
      </div>
    </div>
  );
}

export function BarcodePage() {
  const dataVersion = useDataVersion();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [barcodeTarget, setBarcodeTarget] = useState<Product | null>(null);
  const [barcodeCode, setBarcodeCode] = useState('');
  const [savingBarcode, setSavingBarcode] = useState(false);

  const { error, fail, retry, reloadKey } = useTableError();

  useEffect(() => {
    let live = true;
    setLoading(true);
    Promise.resolve(services.products.all())
      .then((all) => {
        if (live) setProducts([...all]);
      })
      .catch((e) => {
        fail(e);
        if (live) toast.error('Failed to load barcodes');
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [dataVersion, reloadKey]);

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    const filtered = term
      ? products.filter(
          (p) =>
            p.name.toLowerCase().includes(term) ||
            p.sku.toLowerCase().includes(term) ||
            (p.barcode ?? '').includes(term),
        )
      : products;
    return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
  }, [products, search]);

  const pageItems = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredProducts.slice(start, start + pageSize);
  }, [filteredProducts, page, pageSize]);

  const copyBarcode = useCallback(async (product: Product) => {
    if (!product.barcode) {
      toast.warning('No barcode', `${product.name} does not have a barcode yet.`);
      return;
    }
    try {
      await navigator.clipboard.writeText(product.barcode);
      toast.success('Barcode copied', product.barcode);
    } catch {
      toast.error('Copy failed', 'Clipboard is unavailable in this browser.');
    }
  }, []);

  const openBarcodeDialog = useCallback((product: Product) => {
    setBarcodeTarget(product);
    setBarcodeCode(makeBarcodeCode(product));
  }, []);

  const regenerateBarcode = () => {
    if (!barcodeTarget) return;
    setBarcodeCode(makeBarcodeCode(barcodeTarget));
  };

  const applyBarcode = async () => {
    if (!barcodeTarget || !barcodeCode.trim()) return;
    setSavingBarcode(true);
    try {
      const saved = await services.products.update(barcodeTarget.id, {
        barcode: barcodeCode.trim(),
      });
      toast.success('Barcode saved', `${saved.name}: ${saved.barcode ?? barcodeCode}`);
      setBarcodeTarget(null);
    } catch {
      toast.error('Failed to save barcode');
    } finally {
      setSavingBarcode(false);
    }
  };

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ['Product', 'SKU', 'Barcode'],
      ...filteredProducts.map((p) => [p.name, p.sku, p.barcode ?? '']),
    ];
    downloadCSV(`product-barcodes-${new Date().toISOString().slice(0, 10)}.csv`, rows);
    toast.success('CSV exported', `${filteredProducts.length} barcode rows`);
  };

  const columns = useMemo<ColumnDef<Product, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Product',
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div className="flex min-w-[220px] items-center gap-3">
              <ProductImage name={p.name} className="h-10 w-10 shrink-0" />
              <div className="min-w-0">
                <p className="truncate font-medium">{p.name}</p>
                <p className="text-xs text-muted-foreground">{p.sku}</p>
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: 'barcode',
        header: 'Barcode',
        cell: ({ row }) => (
          <span className="font-mono text-xs">{row.original.barcode ?? '—'}</span>
        ),
      },
      {
        accessorKey: 'stock',
        header: 'Stock',
        cell: ({ row }) => <Badge variant="secondary">{formatQty(row.original.stock)}</Badge>,
      },
      {
        id: 'actions',
        header: 'Actions',
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void copyBarcode(p)}
                disabled={!p.barcode}
              >
                <Copy className="mr-1.5 h-3.5 w-3.5" />
                Copy
              </Button>
              <Button variant="secondary" size="sm" onClick={() => openBarcodeDialog(p)}>
                <Barcode className="mr-1.5 h-3.5 w-3.5" />
                Generate
              </Button>
            </div>
          );
        },
      },
    ],
    [copyBarcode, openBarcodeDialog],
  );

  return (
    <div className="page-container">
      <PageHeader
        title="Barcode Management"
        description="Review product barcodes, copy values, print labels and export CSV."
        actions={
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                Import / Export
                <ChevronDown className="ml-1.5 h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={exportCsv}>
                <Download className="mr-2 h-4 w-4" /> Export CSV
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => toast.info('Import unavailable', 'Barcode import is not connected yet.')}
              >
                Import barcodes
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search product, SKU or barcode…"
          className="w-full sm:w-96"
        />
        <Badge variant="secondary">{filteredProducts.length} products</Badge>
      </div>

      <DataTable
        columns={columns}
        data={pageItems}
        loading={loading}
        page={page}
        pageSize={pageSize}
        total={filteredProducts.length}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
        getRowId={(p) => p.id}
        emptyTitle="No products found"
        emptyDescription="Try a different search or generate a barcode for a product."
      
        error={error}
        onRetry={retry}/>

      <Dialog open={!!barcodeTarget} onOpenChange={(open) => !open && setBarcodeTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Barcode label</DialogTitle>
            <DialogDescription>
              Barcode preview. Saving updates the product barcode.
            </DialogDescription>
          </DialogHeader>
          {barcodeTarget && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 rounded-md border p-3">
                <ProductImage name={barcodeTarget.name} className="h-12 w-12" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{barcodeTarget.name}</p>
                  <p className="text-xs text-muted-foreground">{barcodeTarget.sku}</p>
                </div>
              </div>
              <BarcodeLabel id="barcode-print-area" product={barcodeTarget} code={barcodeCode} />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button variant="outline" size="sm" onClick={regenerateBarcode}>
                  <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                  Regenerate
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    printElement('barcode-print-area');
                    toast.info('Print preview opened');
                  }}
                >
                  <Printer className="mr-1.5 h-3.5 w-3.5" />
                  Print label
                </Button>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setBarcodeTarget(null)}>
              Cancel
            </Button>
            <Button onClick={() => void applyBarcode()} loading={savingBarcode}>
              Use barcode
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
