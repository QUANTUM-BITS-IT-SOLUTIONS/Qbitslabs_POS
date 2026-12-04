import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import type { Brand, Category, Customer, PaymentMethod, Product, Store } from '@/shared';
import { PAYMENT_METHODS } from '@/shared';
import {
  Barcode,
  Banknote,
  CheckCircle2,
  ChevronUp,
  Minus,
  PauseCircle,
  Pencil,
  Plus,
  Printer,
  Scale,
  Star,
  ReceiptText,
  RotateCcw,
  Search,
  Trash2,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { services } from '@/services';
import { computeTotals, usePosStore, type CartLine } from '@/stores/posStore';
import { getFavorites, getFrequentIds, getRecentIds, isFavorite, recordRecent, toggleFavorite } from '@/lib/posPrefs';
import { connectScale, scaleSupported } from '@/lib/scale';
import { toast } from '@/stores/uiStore';
import { useDataVersion } from '@/stores/dataStore';
import { useAuthStore } from '@/stores/authStore';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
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
import { PageHeader } from '@/components/common/PageHeader';
import { ProductImage } from '@/components/common/ProductImage';
import { CustomerDialog } from '@/components/pos/CustomerDialog';
import { formatCurrency, formatDateTime, formatQty } from '@/lib/utils';
import { printReceipt, receiptCss, receiptFragment, type ReceiptWidth } from '@/lib/receipt';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 48;

const DISCOUNT_REASONS = ['Staff', 'Price match', 'Damaged goods', 'Bulk deal', 'Other'] as const;

type DiscoveryTab = 'all' | 'favorites' | 'frequent' | 'recent';

function canOverridePrice(role?: string): boolean {
  const r = (role ?? '').toLowerCase();
  return r === 'admin' || r === 'manager' || r === 'owner' || r === 'super_admin';
}

function stockBadge(p: Product): { label: string; cls: string } {
  if (p.stock <= 0 || p.status === 'out_of_stock')
    return { label: 'Out of stock', cls: 'bg-destructive/10 text-destructive' };
  if (p.stock <= p.minStock)
    return {
      label: `Low · ${formatQty(p.stock)} ${p.unit}`,
      cls: 'bg-warning/15 text-warning-foreground',
    };
  return { label: `${formatQty(p.stock)} ${p.unit}`, cls: 'bg-success/10 text-success' };
}

export function PosPage() {
  const version = useDataVersion();
  const user = useAuthStore((s) => s.user);
  const {
    lines,
    customer,
    billDiscount,
    paymentMethod,
    splits,
    lastInvoice,
    addProduct,
    updateQuantity,
    updateWeight,
    setLineDiscount,
    setLineDiscountReason,
    setLinePrice,
    removeLine,
    setBillDiscount,
    setBillDiscountReason,
    clear,
    setCustomer,
    setPaymentMethod,
    setSplits,
    holdBill,
    completeSale,
    resetAfterSale,
    billDiscountReason,
  } = usePosStore();

  // ── left panel state ──────────────────────────────────────────────
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedTerm, setDebouncedTerm] = useState('');
  const [categoryId, setCategoryId] = useState<string>('all');
  const [brandId, setBrandId] = useState<string>('all');
  const [brands, setBrands] = useState<Brand[]>([]);
  const [discoveryTab, setDiscoveryTab] = useState<DiscoveryTab>('all');
  const [discoveryProducts, setDiscoveryProducts] = useState<Product[]>([]);
  const [favTick, setFavTick] = useState(0);
  const [weightUnit, setWeightUnit] = useState<'kg' | 'g'>('kg');
  const [scaleOn, setScaleOn] = useState(false);
  const [cashReceived, setCashReceived] = useState('');
  const [clearConfirm, setClearConfirm] = useState(false);
  const [editingPriceKey, setEditingPriceKey] = useState<string | null>(null);
  const [priceInput, setPriceInput] = useState('');
  const [receiptWidth, setReceiptWidth] = useState<ReceiptWidth>(80);
  const scaleStop = useRef<(() => Promise<void>) | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [gridProducts, setGridProducts] = useState<Product[]>([]);
  const [gridLoading, setGridLoading] = useState(true);
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [store, setStore] = useState<Store>();
  const [terminalName, setTerminalName] = useState('POS-01');
  const [custDialogOpen, setCustDialogOpen] = useState(false);
  const [custDialogTab, setCustDialogTab] = useState<'existing' | 'new'>('existing');
  const [completing, setCompleting] = useState(false);
  const [holding, setHolding] = useState(false);
  const pendingCheckout = useRef(false);
  const [billDiscountInput, setBillDiscountInput] = useState('');
  const [billOpen, setBillOpen] = useState(false);
  const prevLineCount = useRef(0);
  const searchRef = useRef<HTMLInputElement>(null);

  const totals = useMemo(() => computeTotals(lines, billDiscount), [lines, billDiscount]);

  // Auto-open the bill sheet on small screens when the first item is added.
  useEffect(() => {
    if (lines.length > 0 && prevLineCount.current === 0) setBillOpen(true);
    prevLineCount.current = lines.length;
  }, [lines.length]);

  // Debounce search term.
  useEffect(() => {
    const t = setTimeout(() => setDebouncedTerm(searchTerm.trim()), 200);
    return () => clearTimeout(t);
  }, [searchTerm]);

  // Load categories + brands once (+ on data version bump).
  useEffect(() => {
    let live = true;
    services.categories
      .list()
      .then((c) => live && setCategories(c))
      .catch(() => undefined);
    services.brands
      .list()
      .then((b) => live && setBrands(b.filter((x) => x.status === 'active')))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [version]);

  // Load grid products.
  useEffect(() => {
    let live = true;
    setGridLoading(true);
    services.products
      .list({
        search: debouncedTerm || undefined,
        categoryId: categoryId === 'all' ? undefined : categoryId,
        brandId: brandId === 'all' ? undefined : brandId,
        pageSize: PAGE_SIZE,
      })
      .then((r) => live && setGridProducts(r.items))
      .catch(() => live && setGridProducts([]))
      .finally(() => live && setGridLoading(false));
    return () => {
      live = false;
    };
  }, [debouncedTerm, categoryId, brandId, version]);

  // Discovery tabs: favorites / frequent / recent — resolved to products by id.
  useEffect(() => {
    if (discoveryTab === 'all' || debouncedTerm) {
      setDiscoveryProducts([]);
      return;
    }
    const ids =
      discoveryTab === 'favorites'
        ? getFavorites()
        : discoveryTab === 'frequent'
          ? getFrequentIds()
          : getRecentIds();
    let live = true;
    void Promise.all(ids.slice(0, 48).map((id) => services.products.getById(id)))
      .then((ps) => {
        if (!live) return;
        const found = ps.filter((p): p is Product => Boolean(p));
        setDiscoveryProducts(
          categoryId === 'all' ? found : found.filter((p) => p.categoryId === categoryId),
        );
      })
      .catch(() => live && setDiscoveryProducts([]));
    return () => {
      live = false;
    };
  }, [discoveryTab, favTick, categoryId, debouncedTerm, version]);

  // Stop the scale stream on unmount.
  useEffect(
    () => () => {
      void scaleStop.current?.();
    },
    [],
  );

  // Dropdown quick-search results.
  useEffect(() => {
    if (!debouncedTerm) {
      setSearchResults([]);
      return;
    }
    let live = true;
    services.products
      .search(debouncedTerm, 8)
      .then((r) => live && setSearchResults(r))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [debouncedTerm]);

  // Load store + terminal for the receipt header.
  useEffect(() => {
    let live = true;
    services.admin
      .stores()
      .then((s) => live && setStore(s[0]))
      .catch(() => undefined);
    services.admin
      .terminals()
      .then((t) => {
        if (!live) return;
        const term = t.find((x) => x.id === useAuthStore.getState().terminalId) ?? t[0];
        if (term) setTerminalName(term.name);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  // ── helpers ───────────────────────────────────────────────────────
  const tryAddProduct = useCallback(
    (p: Product, qty = 1, weight?: number) => {
      if (p.stock <= 0 || p.status === 'out_of_stock') {
        toast.error('Out of stock', `${p.name} has no stock available.`);
        return;
      }
      const target = weight ?? qty;
      // Check aggregate stock against existing cart lines for same product.
      const existing = lines.filter((l) => l.productId === p.id);
      const already = existing.reduce((s, l) => s + l.quantity, 0);
      if (already + target > p.stock) {
        toast.warning(
          'Stock limit',
          `Only ${formatQty(Math.max(0, p.stock - already))} ${p.unit} of ${p.name} left.`,
        );
        return;
      }
      addProduct(p, qty, weight);
      recordRecent(p.id);
      setDropdownOpen(false);
    },
    [addProduct, lines],
  );

  const handleSearchKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const term = searchTerm.trim();
      if (/^\d{4,}$/.test(term)) {
        // Barcode mode.
        void services.products.getByBarcode(term).then((p) => {
          if (p) {
            tryAddProduct(p);
            setSearchTerm('');
          } else {
            toast.warning('Barcode not found', `No product matches "${term}".`);
          }
        });
        return;
      }
      const top = searchResults[0];
      if (top) {
        tryAddProduct(top);
        setSearchTerm('');
      }
    } else if (e.key === 'Escape') {
      setSearchTerm('');
      setDropdownOpen(false);
      searchRef.current?.blur();
    }
  };

  // Global shortcuts: F2 focus search, Ctrl+H hold, Ctrl+L clear.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchRef.current?.focus();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        if (usePosStore.getState().lines.length > 0) void usePosStore.getState().holdBill();
        else toast.warning('Nothing to hold', 'Add items to the bill first.');
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        if (lines.length > 0) setClearConfirm(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lines.length, clear]);

  const guardedSetQty = (line: CartLine, qty: number) => {
    if (qty <= 0) {
      removeLine(line.key);
      return;
    }
    if (line.packType === 'loose' || line.unit === 'kg') {
      if (qty > line.stock) {
        toast.warning('Stock limit', `Only ${formatQty(line.stock)} ${line.unit} available.`);
        return;
      }
      updateWeight(line.key, qty);
      return;
    }
    if (qty > line.stock) {
      toast.warning(
        'Stock limit',
        `Only ${formatQty(line.stock)} ${line.unit} of ${line.productName} available.`,
      );
      return;
    }
    updateQuantity(line.key, qty);
  };

  // Weight entry honours the kg/g toggle; stored internally as kg.
  const guardedSetWeight = (line: CartLine, value: number) => {
    const kg = weightUnit === 'g' ? value / 1000 : value;
    if (!Number.isFinite(kg) || kg <= 0) {
      removeLine(line.key);
      return;
    }
    if (kg > line.stock) {
      toast.warning('Stock limit', `Only ${formatQty(line.stock)} ${line.unit} available.`);
      return;
    }
    updateWeight(line.key, kg);
  };

  const weightDisplay = (line: CartLine) =>
    weightUnit === 'g' ? Math.round((line.weight ?? line.quantity) * 1000) : line.weight ?? line.quantity;

  const toggleScale = async () => {
    if (scaleOn) {
      await scaleStop.current?.();
      scaleStop.current = null;
      setScaleOn(false);
      toast.info('Scale disconnected');
      return;
    }
    if (!scaleSupported()) {
      toast.warning('Scale unavailable', 'This browser does not support Web Serial. Use manual weight entry.');
      return;
    }
    try {
      const stop = await connectScale((r) => {
        // Apply to the most recent loose/weight line.
        const target = [...usePosStore.getState().lines]
          .reverse()
          .find((l) => l.packType === 'loose' || l.unit === 'kg' || l.unit === 'g');
        if (!target) {
          toast.warning('No weight item', 'Add a loose-weight product first.');
          return;
        }
        if (r.weightKg > target.stock) {
          toast.warning('Stock limit', `Only ${formatQty(target.stock)} ${target.unit} of ${target.productName} available.`);
          return;
        }
        updateWeight(target.key, r.weightKg);
      });
      scaleStop.current = stop;
      setScaleOn(true);
      toast.success('Scale connected', 'Weight readings will fill the last weight line.');
    } catch {
      toast.error('Scale error', 'Could not open the serial port.');
    }
  };

  const commitPrice = (line: CartLine) => {
    const n = parseFloat(priceInput);
    if (Number.isFinite(n) && n >= 0) setLinePrice(line.key, n);
    setEditingPriceKey(null);
    setPriceInput('');
  };

  const onHold = async () => {
    if (lines.length === 0) {
      toast.warning('Nothing to hold', 'Add items to the bill first.');
      return;
    }
    setHolding(true);
    try {
      await holdBill();
    } finally {
      setHolding(false);
    }
  };

  const onComplete = async () => {
    if (lines.length === 0) {
      toast.warning('Empty bill', 'Add items before checkout.');
      return;
    }
    if (paymentMethod === 'split') {
      const sum = splits.reduce((s, x) => s + x.amount, 0);
      if (splits.length === 0 || Math.abs(sum - totals.grandTotal) > 0.01) {
        toast.warning(
          'Split payment incomplete',
          `Splits total ${formatCurrency(sum)} but grand total is ${formatCurrency(totals.grandTotal)}.`,
        );
        return;
      }
    }
    // Customer step — capture details before billing.
    if (!customer) {
      pendingCheckout.current = true;
      setCustDialogTab('existing');
      setCustDialogOpen(true);
      return;
    }
    setCompleting(true);
    try {
      const ok = await completeSale();
      if (ok) setCashReceived('');
    } finally {
      setCompleting(false);
    }
  };

  const onCustomerSelected = (c: Customer | null) => {
    setCustomer(c);
    if (pendingCheckout.current && c) {
      pendingCheckout.current = false;
      setCompleting(true);
      void completeSale()
        .then((ok) => {
          if (ok) setCashReceived('');
        })
        .finally(() => setCompleting(false));
    } else {
      pendingCheckout.current = false;
    }
  };

  const splitSum = splits.reduce((s, x) => s + x.amount, 0);
  const splitRemaining = Math.round((totals.grandTotal - splitSum) * 100) / 100;
  const canCheckout =
    lines.length > 0 &&
    (paymentMethod !== 'split' ||
      (splits.length > 0 && Math.abs(splitSum - totals.grandTotal) <= 0.01)) &&
    totals.grandTotal >= 0;

  const commitBillDiscount = () => {
    const n = parseFloat(billDiscountInput);
    setBillDiscount(Number.isFinite(n) ? n : 0);
    setBillDiscountInput('');
  };

  return (
    <div className="page-container">
      <PageHeader
        title="POS Billing"
        description={
          user?.name ? `Checkout screen · signed in as ${user.name}` : 'Checkout screen'
        }
        actions={
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Badge variant="secondary">Live billing</Badge>
          </div>
        }
      />

      {/* Mobile bill backdrop */}
      {billOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 xl:hidden"
          onClick={() => setBillOpen(false)}
          aria-hidden
        />
      )}

      {/* Mobile bill bar — visible below xl, opens the bill sheet */}
      <button
        type="button"
        onClick={() => setBillOpen((v) => !v)}
        className={cn(
          'fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t bg-card px-4 py-3 shadow-lg xl:hidden',
          billOpen && 'hidden',
        )}
        aria-label="Open current bill"
      >
        <span className="flex items-center gap-2 text-sm font-medium">
          <span className="relative">
            <ReceiptText className="h-5 w-5 text-primary" />
            {totals.itemCount > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground">
                {totals.itemCount}
              </span>
            )}
          </span>
          {totals.itemCount > 0 ? `${totals.itemCount} item${totals.itemCount === 1 ? '' : 's'}` : 'Bill is empty'}
        </span>
        <span className="flex items-center gap-2">
          <span className="text-base font-bold tabular-nums">{formatCurrency(totals.grandTotal)}</span>
          <ChevronUp className="h-4 w-4 text-muted-foreground" />
        </span>
      </button>

      <div className="grid gap-4 pb-24 xl:grid-cols-[minmax(0,1fr)_minmax(380px,40%)] xl:pb-0">
        {/* ── LEFT: product area ─────────────────────────────────── */}
        <div className="flex min-w-0 flex-col gap-3">
          <div className="relative">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                ref={searchRef}
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setDropdownOpen(true);
                }}
                onKeyDown={handleSearchKeyDown}
                onFocus={() => setDropdownOpen(true)}
                placeholder="Search product, SKU or scan barcode…"
                className="h-11 pl-9 pr-16 text-base"
                autoFocus
              />
              <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
                <kbd className="rounded border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                  F2
                </kbd>
                <kbd className="rounded border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                  Enter
                </kbd>
              </div>
            </div>

            {dropdownOpen && debouncedTerm && searchResults.length > 0 && (
              <div className="absolute left-0 right-0 top-full z-30 mt-1 overflow-hidden rounded-md border bg-popover shadow-lg">
                {searchResults.map((p) => {
                  const badge = stockBadge(p);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        tryAddProduct(p);
                        setSearchTerm('');
                        setDropdownOpen(false);
                      }}
                      className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-accent"
                    >
                      <ProductImage name={p.name} className="h-9 w-9 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{p.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {p.sku}
                          {p.barcode ? ` · ${p.barcode}` : ''}
                        </p>
                      </div>
                      <span className="text-sm font-semibold tabular-nums">
                        {formatCurrency(p.sellingPrice)}
                      </span>
                      <span
                        className={cn('rounded px-1.5 py-0.5 text-[10px] font-medium', badge.cls)}
                      >
                        {badge.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Discovery tabs */}
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {(
              [
                ['all', 'All'],
                ['favorites', 'Favorites'],
                ['frequent', 'Frequent'],
                ['recent', 'Recent'],
              ] as [DiscoveryTab, string][]
            ).map(([tab, label]) => (
              <button
                key={tab}
                type="button"
                onClick={() => setDiscoveryTab(tab)}
                className={cn(
                  'shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                  discoveryTab === tab
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'bg-card hover:bg-accent',
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Category chips */}
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setCategoryId('all')}
              className={cn(
                'shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                categoryId === 'all'
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'bg-card hover:bg-accent',
              )}
            >
              All
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategoryId(c.id)}
                className={cn(
                  'shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                  categoryId === c.id
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'bg-card hover:bg-accent',
                )}
              >
                {c.name}
              </button>
            ))}
          </div>

          {/* Brand chips */}
          {brands.length > 0 && (
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setBrandId('all')}
                className={cn(
                  'shrink-0 rounded-full border px-3 py-1 text-[11px] font-medium transition-colors',
                  brandId === 'all'
                    ? 'border-secondary bg-secondary text-secondary-foreground'
                    : 'bg-card text-muted-foreground hover:bg-accent',
                )}
              >
                All brands
              </button>
              {brands.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBrandId(b.id)}
                  className={cn(
                    'shrink-0 rounded-full border px-3 py-1 text-[11px] font-medium transition-colors',
                    brandId === b.id
                      ? 'border-secondary bg-secondary text-secondary-foreground'
                      : 'bg-card text-muted-foreground hover:bg-accent',
                  )}
                >
                  {b.name}
                </button>
              ))}
            </div>
          )}

          {/* Product grid */}
          {(() => {
            const showDiscovery = discoveryTab !== 'all' && !debouncedTerm;
            const gridData = showDiscovery ? discoveryProducts : gridProducts;
            const gridBusy = showDiscovery ? false : gridLoading;
            if (gridBusy) {
              return (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
                  {Array.from({ length: 12 }).map((_, i) => (
                    <Skeleton key={i} className="h-36 rounded-lg" />
                  ))}
                </div>
              );
            }
            if (gridData.length === 0) {
              return (
                <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16 text-center">
                  <Barcode className="h-8 w-8 text-muted-foreground" />
                  <p className="mt-3 text-sm font-medium">No products found</p>
                  <p className="text-xs text-muted-foreground">
                    {showDiscovery
                      ? 'Nothing in this list yet — sell more or star favorites.'
                      : 'Try a different search or category.'}
                  </p>
                </div>
              );
            }
            return (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
                {gridData.map((p) => {
                  const badge = stockBadge(p);
                  const out = p.stock <= 0 || p.status === 'out_of_stock';
                  const fav = isFavorite(p.id);
                  return (
                    <div key={p.id} className="relative">
                      <button
                        type="button"
                        disabled={out}
                        onClick={() => tryAddProduct(p)}
                        className={cn(
                          'group flex h-full w-full flex-col overflow-hidden rounded-lg border bg-card text-left shadow-sm transition-all hover:border-primary/50 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60',
                        )}
                      >
                        <ProductImage name={p.name} className="h-20 w-full rounded-none" />
                        <div className="flex flex-1 flex-col gap-1 p-2.5">
                          <p className="line-clamp-2 min-h-[2rem] text-xs font-medium leading-tight">
                            {p.name}
                          </p>
                          <div className="mt-auto flex items-center justify-between gap-1">
                            <span className="text-sm font-bold tabular-nums">
                              {formatCurrency(p.sellingPrice)}
                            </span>
                            <span
                              className={cn('rounded px-1 py-0.5 text-[10px] font-medium', badge.cls)}
                            >
                              {badge.label}
                            </span>
                          </div>
                          <p className="text-[10px] text-muted-foreground">
                            {p.unit} · GST {formatQty(p.gstRate)}%
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        aria-label={fav ? 'Remove from favorites' : 'Add to favorites'}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite(p.id);
                          setFavTick((t) => t + 1);
                        }}
                        className={cn(
                          'absolute right-1.5 top-1.5 rounded-full p-1 shadow-sm transition-colors',
                          fav
                            ? 'bg-warning/90 text-warning-foreground'
                            : 'bg-card/80 text-muted-foreground hover:text-warning-foreground',
                        )}
                      >
                        <Star className={cn('h-3.5 w-3.5', fav && 'fill-current')} />
                      </button>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>

        {/* ── RIGHT: bill panel — inline on xl+, bottom sheet below xl ── */}
        <div
          className={cn(
            'flex min-w-0 flex-col overflow-hidden rounded-t-2xl border bg-card shadow-2xl transition-transform duration-300',
            'fixed inset-x-0 bottom-0 z-40 max-h-[85dvh]',
            billOpen ? 'translate-y-0' : 'translate-y-full',
            'xl:static xl:z-auto xl:max-h-[calc(100vh-8.5rem)] xl:translate-y-0 xl:rounded-lg xl:shadow-none',
          )}
        >
          <div className="flex items-center justify-between border-b px-4 py-3">
            <h2 className="text-sm font-semibold">Current Bill</h2>
            <div className="flex items-center gap-1">
              <Badge variant="secondary">{totals.itemCount} items</Badge>
              {lines.length > 0 && (
                <Button variant="ghost" size="sm" onClick={clear} className="h-7 px-2 text-xs">
                  <Trash2 className="h-3.5 w-3.5" /> Clear
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 xl:hidden"
                onClick={() => setBillOpen(false)}
                aria-label="Close bill"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {/* Customer picker */}
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Customer</Label>
              <Button
                variant="outline"
                className="h-9 w-full justify-start gap-2 font-normal"
                onClick={() => {
                  setCustDialogTab('existing');
                  setCustDialogOpen(true);
                }}
              >
                <User className="h-4 w-4 text-muted-foreground" />
                {customer ? (
                  <span className="truncate">
                    {customer.name}{' '}
                    <span className="text-muted-foreground">· {customer.customerCode}</span>
                  </span>
                ) : (
                  <span className="text-muted-foreground">Walk-in customer — tap to add details</span>
                )}
                <span className="ml-auto text-xs text-primary">Change</span>
              </Button>
              {customer && (
                <div className="flex items-center gap-3 rounded-md border bg-muted/40 px-3 py-2 text-xs">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">
                      {customer.name}{' '}
                      <span className="font-normal text-muted-foreground">
                        {customer.customerCode}
                      </span>
                    </p>
                    <p className="truncate text-muted-foreground">
                      {customer.phone}
                      {customer.gstin ? ` · GSTIN ${customer.gstin}` : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-0.5">
                    <span className="tabular-nums text-muted-foreground">
                      {formatCurrency(customer.totalPurchases)} lifetime
                    </span>
                    {customer.outstandingBalance > 0 && (
                      <span className="font-semibold tabular-nums text-warning-foreground">
                        {formatCurrency(customer.outstandingBalance)} due
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Weight tools — shown when any weight-based line exists */}
            {lines.some((l) => l.packType === 'loose' || l.unit === 'kg' || l.unit === 'g') && (
              <div className="flex items-center justify-between rounded-md border border-dashed px-2.5 py-1.5">
                <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  Weight unit
                  {(['kg', 'g'] as const).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => setWeightUnit(u)}
                      className={cn(
                        'rounded px-1.5 py-0.5 font-medium',
                        weightUnit === u ? 'bg-primary text-primary-foreground' : 'hover:bg-accent',
                      )}
                    >
                      {u}
                    </button>
                  ))}
                </div>
                <Button
                  type="button"
                  variant={scaleOn ? 'default' : 'outline'}
                  size="sm"
                  className="h-6 px-2 text-[11px]"
                  onClick={() => void toggleScale()}
                >
                  <Scale className="h-3 w-3" /> {scaleOn ? 'Scale on' : 'Scale'}
                </Button>
              </div>
            )}

            {/* Lines */}
            <div className="space-y-2">
              {lines.length === 0 ? (
                <div className="rounded-md border border-dashed py-8 text-center">
                  <p className="text-sm text-muted-foreground">Bill is empty</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Scan a barcode or click a product to start.
                  </p>
                </div>
              ) : (
                lines.map((l) => {
                  const isWeight = l.packType === 'loose' || l.unit === 'kg';
                  return (
                    <div key={l.key} className="rounded-md border p-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{l.productName}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatCurrency(l.unitPrice)} / {l.unit}
                            {l.gstRate > 0 ? ` · GST ${formatQty(l.gstRate)}%` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          {isWeight ? (
                            <div className="flex items-center gap-1">
                              <Input
                                type="number"
                                min={0}
                                step={weightUnit === 'g' ? 1 : 0.001}
                                value={weightDisplay(l)}
                                onChange={(e) => {
                                  const v = parseFloat(e.target.value);
                                  if (Number.isFinite(v)) guardedSetWeight(l, v);
                                }}
                                className="h-7 w-20 px-1.5 text-right text-xs tabular-nums"
                                aria-label={`Weight in ${weightUnit}`}
                              />
                              <span className="text-xs text-muted-foreground">{weightUnit}</span>
                            </div>
                          ) : (
                            <div className="flex items-center rounded-md border">
                              <button
                                type="button"
                                className="px-1.5 py-1 hover:bg-accent"
                                onClick={() => guardedSetQty(l, l.quantity - 1)}
                                aria-label="Decrease quantity"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-8 text-center text-xs font-medium tabular-nums">
                                {formatQty(l.quantity)}
                              </span>
                              <button
                                type="button"
                                className="px-1.5 py-1 hover:bg-accent"
                                onClick={() => guardedSetQty(l, l.quantity + 1)}
                                aria-label="Increase quantity"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => removeLine(l.key)}
                            className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            aria-label={`Remove ${l.productName}`}
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                            Disc ₹
                          </span>
                          <LineDiscountInput line={l} onCommit={(v) => setLineDiscount(l.key, v)} />
                          {l.discount > 0 && (
                            <Select
                              value={l.discountReason ?? ''}
                              onValueChange={(v) => setLineDiscountReason(l.key, v || undefined)}
                            >
                              <SelectTrigger className="h-6 w-[92px] px-1 text-[10px]">
                                <SelectValue placeholder="Reason" />
                              </SelectTrigger>
                              <SelectContent>
                                {DISCOUNT_REASONS.map((r) => (
                                  <SelectItem key={r} value={r} className="text-xs">
                                    {r}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {canOverridePrice(user?.role) && editingPriceKey !== l.key && (
                            <button
                              type="button"
                              aria-label={`Edit price for ${l.productName}`}
                              onClick={() => {
                                setEditingPriceKey(l.key);
                                setPriceInput(String(l.unitPrice));
                              }}
                              className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {editingPriceKey === l.key ? (
                            <Input
                              type="number"
                              min={0}
                              step={0.01}
                              value={priceInput}
                              onChange={(e) => setPriceInput(e.target.value)}
                              onBlur={() => commitPrice(l)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitPrice(l);
                                if (e.key === 'Escape') {
                                  setEditingPriceKey(null);
                                  setPriceInput('');
                                }
                              }}
                              className="h-6 w-20 px-1.5 text-right text-[11px] tabular-nums"
                              autoFocus
                            />
                          ) : (
                            <span className="text-sm font-semibold tabular-nums">
                              {formatCurrency(Math.max(0, l.unitPrice * l.quantity - l.discount))}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <Separator />

            {/* Bill discount */}
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="bill-discount" className="text-xs text-muted-foreground">
                Bill discount (₹)
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  id="bill-discount"
                  value={billDiscountInput}
                  onChange={(e) => setBillDiscountInput(e.target.value)}
                  onBlur={commitBillDiscount}
                  onKeyDown={(e) => e.key === 'Enter' && commitBillDiscount()}
                  placeholder="0.00"
                  inputMode="decimal"
                  className="h-8 w-28 text-right text-xs tabular-nums"
                />
                {billDiscount > 0 && (
                  <>
                    <Select
                      value={billDiscountReason ?? ''}
                      onValueChange={(v) => setBillDiscountReason(v || undefined)}
                    >
                      <SelectTrigger className="h-8 w-[110px] px-2 text-[11px]">
                        <SelectValue placeholder="Reason" />
                      </SelectTrigger>
                      <SelectContent>
                        {DISCOUNT_REASONS.map((r) => (
                          <SelectItem key={r} value={r} className="text-xs">
                            {r}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <button
                      type="button"
                      className="text-xs text-muted-foreground underline hover:text-foreground"
                      onClick={() => {
                        setBillDiscount(0);
                        setBillDiscountReason(undefined);
                        setBillDiscountInput('');
                      }}
                    >
                      clear
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Totals */}
            <div className="space-y-1.5 rounded-md bg-muted/40 p-3 text-sm">
              <TotalRow label="Subtotal" value={totals.subtotal} />
              <TotalRow label="Discount" value={-totals.discountTotal} />
              <TotalRow label="Taxable" value={totals.taxable} />
              <TotalRow label="GST" value={totals.taxTotal} />
              <Separator className="my-1.5" />
              <div className="flex items-center justify-between text-base font-bold">
                <span>Grand Total</span>
                <span className="tabular-nums">{formatCurrency(totals.grandTotal)}</span>
              </div>
            </div>

            {/* Payment method */}
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Payment method</Label>
              <Select
                value={paymentMethod}
                onValueChange={(v) => setPaymentMethod(v as PaymentMethod)}
              >
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.filter((m) => m.value !== 'credit').map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Cash tendered + change */}
            {paymentMethod === 'cash' && lines.length > 0 && (
              <div className="space-y-1.5 rounded-md border p-3">
                <Label htmlFor="cash-received" className="text-xs text-muted-foreground">
                  Cash received
                </Label>
                <Input
                  id="cash-received"
                  type="number"
                  min={0}
                  step={0.01}
                  value={cashReceived}
                  onChange={(e) => setCashReceived(e.target.value)}
                  placeholder={totals.grandTotal.toFixed(2)}
                  className="h-8 text-right text-sm tabular-nums"
                />
                {cashReceived !== '' && Number.isFinite(parseFloat(cashReceived)) && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Change due</span>
                    <span
                      className={cn(
                        'font-semibold tabular-nums',
                        parseFloat(cashReceived) >= totals.grandTotal
                          ? 'text-success'
                          : 'text-destructive',
                      )}
                    >
                      {formatCurrency(parseFloat(cashReceived) - totals.grandTotal)}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Split payment */}
            {paymentMethod === 'split' && (
              <div className="space-y-2 rounded-md border p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium">Split payment</span>
                  <span
                    className={cn(
                      'text-xs font-semibold tabular-nums',
                      Math.abs(splitRemaining) <= 0.01 ? 'text-success' : 'text-warning-foreground',
                    )}
                  >
                    Remaining {formatCurrency(Math.max(0, splitRemaining))}
                  </span>
                </div>
                {splits.map((s, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <Select
                      value={s.method}
                      onValueChange={(v) => {
                        const next = splits.map((x, j) =>
                          j === i ? { ...x, method: v as PaymentMethod } : x,
                        );
                        setSplits(next);
                      }}
                    >
                      <SelectTrigger className="h-8 flex-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PAYMENT_METHODS.filter(
                          (m) => m.value !== 'split' && m.value !== 'credit',
                        ).map((m) => (
                          <SelectItem key={m.value} value={m.value}>
                            {m.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      type="number"
                      min={0}
                      step={0.01}
                      value={s.amount}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        const next = splits.map((x, j) =>
                          j === i ? { ...x, amount: Number.isFinite(v) ? v : 0 } : x,
                        );
                        setSplits(next);
                      }}
                      className="h-8 w-24 text-right text-xs tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => setSplits(splits.filter((_, j) => j !== i))}
                      className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      aria-label="Remove split"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => {
                    const methods: PaymentMethod[] = ['cash', 'upi', 'card'];
                    const used = new Set(splits.map((s) => s.method));
                    const method = methods.find((m) => !used.has(m)) ?? 'cash';
                    setSplits([...splits, { method, amount: Math.max(0, splitRemaining) }]);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" /> Add split
                </Button>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="space-y-2 border-t p-4">
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                onClick={() => void onHold()}
                loading={holding}
                disabled={lines.length === 0}
              >
                <PauseCircle className="h-4 w-4" /> Hold Bill
                <kbd className="ml-1 rounded border bg-muted px-1 text-[9px] text-muted-foreground">
                  Ctrl+H
                </kbd>
              </Button>
              <Button variant="outline" onClick={() => setClearConfirm(true)} disabled={lines.length === 0}>
                <RotateCcw className="h-4 w-4" /> Clear
              </Button>
            </div>
            <Button
              className="h-11 w-full text-base font-semibold"
              onClick={() => void onComplete()}
              loading={completing}
              disabled={!canCheckout}
            >
              <Banknote className="h-5 w-5" /> Complete Sale · {formatCurrency(totals.grandTotal)}
            </Button>
            <p className="pt-1 text-center text-[10px] text-muted-foreground">
              Enter adds top result · Esc clears search.
            </p>
          </div>
        </div>
      </div>

      {/* Clear bill confirmation */}
      <Dialog open={clearConfirm} onOpenChange={setClearConfirm}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Clear this bill?</DialogTitle>
            <DialogDescription>
              {lines.length} item(s) · {formatCurrency(totals.grandTotal)} will be removed from the
              current bill. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setClearConfirm(false)}>
              Keep bill
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                clear();
                setCashReceived('');
                setClearConfirm(false);
              }}
            >
              Clear bill
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Customer details — search existing or create new */}
      <CustomerDialog
        open={custDialogOpen}
        onOpenChange={(o) => {
          setCustDialogOpen(o);
          if (!o) pendingCheckout.current = false;
        }}
        onSelect={onCustomerSelected}
        defaultTab={custDialogTab}
        title={pendingCheckout.current ? 'Customer details required' : 'Customer details'}
        description={
          pendingCheckout.current
            ? 'Select an existing customer, choose walk-in, or create a new customer to complete this bill.'
            : 'Search an existing customer or create a new one for this bill.'
        }
      />

      {/* Success dialog */}
      <Dialog
        open={!!lastInvoice}
        onOpenChange={(o) => !o && usePosStore.setState({ lastInvoice: null })}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-success" /> Sale completed
            </DialogTitle>
            <DialogDescription>
              Invoice {lastInvoice?.invoiceNumber} · {formatDateTime(new Date().toISOString())}
            </DialogDescription>
          </DialogHeader>
          {lastInvoice && (
            <div className="max-h-[420px] overflow-auto rounded-md border bg-white p-3">
              <style>{receiptCss(receiptWidth)}</style>
              <div
                className="receipt mx-auto"
                style={{ maxWidth: '100%', overflowX: 'auto' }}
                dangerouslySetInnerHTML={{
                  __html: receiptFragment(lastInvoice, store, terminalName, receiptWidth),
                }}
              />
            </div>
          )}
          <DialogFooter className="gap-2">
            <div className="mr-auto flex items-center gap-1 text-xs text-muted-foreground">
              Width
              {([58, 80] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setReceiptWidth(w)}
                  className={cn(
                    'rounded border px-2 py-0.5 font-medium',
                    receiptWidth === w
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'hover:bg-accent',
                  )}
                >
                  {w}mm
                </button>
              ))}
            </div>
            <Button
              variant="outline"
              onClick={() => {
                if (lastInvoice) printReceipt(lastInvoice, store, terminalName, receiptWidth);
                toast.info('Receipt', 'Receipt sent to printer preview.');
              }}
            >
              <Printer className="h-4 w-4" /> Print Receipt
            </Button>
            <Button
              onClick={() => {
                resetAfterSale();
                usePosStore.setState({ lastInvoice: null });
                setSearchTerm('');
                searchRef.current?.focus();
              }}
            >
              New Bill
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TotalRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="tabular-nums">{formatCurrency(value)}</span>
    </div>
  );
}

function LineDiscountInput({ line, onCommit }: { line: CartLine; onCommit: (v: number) => void }) {
  const [val, setVal] = useState(line.discount > 0 ? String(line.discount) : '');
  const commit = () => {
    const n = parseFloat(val);
    onCommit(Number.isFinite(n) && n > 0 ? n : 0);
    setVal('');
  };
  return (
    <Input
      value={val}
      onChange={(e) => setVal(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && commit()}
      placeholder="0"
      inputMode="decimal"
      className="h-6 w-16 px-1.5 text-right text-[11px] tabular-nums"
    />
  );
}
