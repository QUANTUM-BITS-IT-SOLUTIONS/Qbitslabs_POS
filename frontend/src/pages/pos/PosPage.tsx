import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import type { Category, Customer, PaymentMethod, Product, Store } from '@/shared';
import { PAYMENT_METHODS } from '@/shared';
import {
  Barcode,
  Banknote,
  CheckCircle2,
  ChevronUp,
  Minus,
  PauseCircle,
  Plus,
  Printer,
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
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { PageHeader } from '@/components/common/PageHeader';
import { ProductImage } from '@/components/common/ProductImage';
import { formatCurrency, formatDateTime, formatQty } from '@/lib/utils';
import { printReceipt, RECEIPT_CSS, receiptFragment } from '@/lib/receipt';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 48;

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
    removeLine,
    setBillDiscount,
    clear,
    setCustomer,
    setPaymentMethod,
    setSplits,
    holdBill,
    completeSale,
    resetAfterSale,
  } = usePosStore();

  // ── left panel state ──────────────────────────────────────────────
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedTerm, setDebouncedTerm] = useState('');
  const [categoryId, setCategoryId] = useState<string>('all');
  const [categories, setCategories] = useState<Category[]>([]);
  const [gridProducts, setGridProducts] = useState<Product[]>([]);
  const [gridLoading, setGridLoading] = useState(true);
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [store, setStore] = useState<Store>();
  const [terminalName, setTerminalName] = useState('POS-01');
  const [customerQuery, setCustomerQuery] = useState('');
  const [customerOpen, setCustomerOpen] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [holding, setHolding] = useState(false);
  const [newCustOpen, setNewCustOpen] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustSaving, setNewCustSaving] = useState(false);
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

  // Load categories once (+ on data version bump).
  useEffect(() => {
    let live = true;
    services.categories
      .list()
      .then((c) => live && setCategories(c))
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
        pageSize: PAGE_SIZE,
      })
      .then((r) => live && setGridProducts(r.items))
      .catch(() => live && setGridProducts([]))
      .finally(() => live && setGridLoading(false));
    return () => {
      live = false;
    };
  }, [debouncedTerm, categoryId, version]);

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

  // Load customers lazily for the picker (first page is enough).
  useEffect(() => {
    let live = true;
    services.customers
      .list({ page: 1 })
      .then((r) => live && setCustomers(r.items))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [version]);

  const filteredCustomers = useMemo(() => {
    const q = customerQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.customerCode.toLowerCase().includes(q),
    );
  }, [customers, customerQuery]);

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
        if (lines.length > 0) clear();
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

  const guardedSetWeight = (line: CartLine, kg: number) => {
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
    // Walk-in customer — capture details before billing.
    if (!customer) {
      pendingCheckout.current = true;
      setNewCustOpen(true);
      return;
    }
    setCompleting(true);
    try {
      await completeSale();
    } finally {
      setCompleting(false);
    }
  };

  const saveNewCustomer = async () => {
    const name = newCustName.trim();
    const phone = newCustPhone.trim();
    if (!name) {
      toast.error('Name required', 'Enter the customer name to continue.');
      return;
    }
    if (phone.replace(/\D/g, '').length < 10) {
      toast.error('Phone required', 'Enter a valid 10-digit phone number.');
      return;
    }
    setNewCustSaving(true);
    try {
      const created = await services.customers.create({ name, phone });
      setCustomer(created);
      setNewCustOpen(false);
      setNewCustName('');
      setNewCustPhone('');
      toast.success('Customer added', `${created.name} · ${created.customerCode}`);
      if (pendingCheckout.current) {
        pendingCheckout.current = false;
        setCompleting(true);
        try {
          await completeSale();
        } finally {
          setCompleting(false);
        }
      }
    } catch {
      toast.error('Failed to save customer', 'Please try again.');
    } finally {
      setNewCustSaving(false);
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

          {/* Product grid */}
          {gridLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
              {Array.from({ length: 12 }).map((_, i) => (
                <Skeleton key={i} className="h-36 rounded-lg" />
              ))}
            </div>
          ) : gridProducts.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16 text-center">
              <Barcode className="h-8 w-8 text-muted-foreground" />
              <p className="mt-3 text-sm font-medium">No products found</p>
              <p className="text-xs text-muted-foreground">Try a different search or category.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
              {gridProducts.map((p) => {
                const badge = stockBadge(p);
                const out = p.stock <= 0 || p.status === 'out_of_stock';
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={out}
                    onClick={() => tryAddProduct(p)}
                    className={cn(
                      'group flex flex-col overflow-hidden rounded-lg border bg-card text-left shadow-sm transition-all hover:border-primary/50 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60',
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
                );
              })}
            </div>
          )}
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
              <Popover open={customerOpen} onOpenChange={setCustomerOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="h-9 w-full justify-start gap-2 font-normal">
                    <User className="h-4 w-4 text-muted-foreground" />
                    {customer ? (
                      <span className="truncate">
                        {customer.name}{' '}
                        <span className="text-muted-foreground">· {customer.customerCode}</span>
                      </span>
                    ) : (
                      <span className="text-muted-foreground">Walk-in customer</span>
                    )}
                    {customer && (
                      <span
                        role="button"
                        tabIndex={0}
                        className="ml-auto rounded-sm p-0.5 hover:bg-accent"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCustomer(null);
                        }}
                        onKeyDown={(e) =>
                          e.key === 'Enter' && (e.stopPropagation(), setCustomer(null))
                        }
                      >
                        <X className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[320px] p-2" align="start">
                  <Input
                    value={customerQuery}
                    onChange={(e) => setCustomerQuery(e.target.value)}
                    placeholder="Search customer name / phone…"
                    className="mb-2 h-8"
                    autoFocus
                  />
                  <div className="max-h-56 overflow-y-auto">
                    <button
                      type="button"
                      className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent"
                      onClick={() => {
                        setCustomer(null);
                        setCustomerOpen(false);
                        setCustomerQuery('');
                      }}
                    >
                      <User className="h-4 w-4 text-muted-foreground" /> Walk-in customer
                    </button>
                    {filteredCustomers.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent"
                        onClick={() => {
                          setCustomer(c);
                          setCustomerOpen(false);
                          setCustomerQuery('');
                        }}
                      >
                        <span className="truncate">
                          {c.name}{' '}
                          <span className="text-xs text-muted-foreground">{c.customerCode}</span>
                        </span>
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {c.phone}
                        </span>
                      </button>
                    ))}
                    {filteredCustomers.length === 0 && (
                      <p className="px-2 py-3 text-center text-xs text-muted-foreground">
                        No customers match.
                      </p>
                    )}
                    <Separator className="my-1" />
                    <button
                      type="button"
                      className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm font-medium text-primary hover:bg-accent"
                      onClick={() => {
                        setCustomerOpen(false);
                        setNewCustOpen(true);
                      }}
                    >
                      <UserPlus className="h-4 w-4" /> New customer
                    </button>
                  </div>
                </PopoverContent>
              </Popover>
            </div>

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
                                step={0.25}
                                value={l.weight ?? l.quantity}
                                onChange={(e) => {
                                  const v = parseFloat(e.target.value);
                                  if (Number.isFinite(v)) guardedSetWeight(l, v);
                                }}
                                className="h-7 w-20 px-1.5 text-right text-xs tabular-nums"
                                aria-label="Weight in kg"
                              />
                              <span className="text-xs text-muted-foreground">{l.unit}</span>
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
                        </div>
                        <span className="text-sm font-semibold tabular-nums">
                          {formatCurrency(Math.max(0, l.unitPrice * l.quantity - l.discount))}
                        </span>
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
                  <button
                    type="button"
                    className="text-xs text-muted-foreground underline hover:text-foreground"
                    onClick={() => {
                      setBillDiscount(0);
                      setBillDiscountInput('');
                    }}
                  >
                    clear
                  </button>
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
              <Button variant="outline" onClick={clear} disabled={lines.length === 0}>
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

      {/* New customer — required before billing a walk-in */}
      <Dialog open={newCustOpen} onOpenChange={setNewCustOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>New customer</DialogTitle>
            <DialogDescription>
              Enter the customer details to attach this bill to their record.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="pos-cust-name">Name *</Label>
              <Input
                id="pos-cust-name"
                value={newCustName}
                onChange={(e) => setNewCustName(e.target.value)}
                placeholder="e.g. Rahul Verma"
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pos-cust-phone">Phone *</Label>
              <Input
                id="pos-cust-phone"
                value={newCustPhone}
                onChange={(e) => setNewCustPhone(e.target.value)}
                placeholder="10-digit mobile number"
                inputMode="tel"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                pendingCheckout.current = false;
                setNewCustOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button onClick={() => void saveNewCustomer()} loading={newCustSaving}>
              Save &amp; Bill
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
            <div className="max-h-[420px] overflow-y-auto rounded-md border bg-white p-3">
              <style>{RECEIPT_CSS}</style>
              <div
                className="receipt mx-auto"
                dangerouslySetInnerHTML={{
                  __html: receiptFragment(lastInvoice, store, terminalName),
                }}
              />
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => {
                if (lastInvoice) printReceipt(lastInvoice, store, terminalName);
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
