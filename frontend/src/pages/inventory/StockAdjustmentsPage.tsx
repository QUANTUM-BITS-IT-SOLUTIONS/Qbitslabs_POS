import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Product, StockMovement, Supplier } from '@/shared';
import { ArrowDown, ArrowUp, Package, Trash2, Truck } from 'lucide-react';
import { services } from '@/services';
import { useDataVersion } from '@/stores/dataStore';
import { toast } from '@/stores/uiStore';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchInput } from '@/components/common/SearchInput';
import { ProductImage } from '@/components/common/ProductImage';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { Textarea } from '@/components/ui/textarea';
import { formatDateTime, formatQty } from '@/lib/utils';

const NONE = 'none';
type AdjustmentDirection = 'add' | 'remove';
type MovementKind = 'adjustment' | 'damaged' | 'expired' | 'supplier_return';

interface AdjustmentErrors {
  product?: string;
  quantity?: string;
  reason?: string;
  supplier?: string;
}

export function StockAdjustmentsPage() {
  const dataVersion = useDataVersion();
  const [searchParams, setSearchParams] = useSearchParams();
  const productParam = searchParams.get('productId');

  const [productSearch, setProductSearch] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [direction, setDirection] = useState<AdjustmentDirection>('add');
  const [movementKind, setMovementKind] = useState<MovementKind>('adjustment');
  const [supplierId, setSupplierId] = useState<string>(NONE);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<AdjustmentErrors>({});
  const [saving, setSaving] = useState(false);
  const [recent, setRecent] = useState<StockMovement[]>([]);
  const [recentLoading, setRecentLoading] = useState(true);

  useEffect(() => {
    let live = true;
    const term = productSearch.trim();
    const request = services.products.list({ search: term || undefined, page: 1, pageSize: 100 });
    request
      .then((res) => {
        if (live) setProducts(res.items);
      })
      .catch(() => {
        if (live) toast.error('Failed to load products');
      });
    return () => {
      live = false;
    };
  }, [productSearch, dataVersion]);

  useEffect(() => {
    if (productParam === null) return;
    let live = true;
    services.products
      .getById(productParam)
      .then((product) => {
        if (!live) return;
        setSelectedProduct(product ?? null);
        setSearchParams({}, { replace: true });
      })
      .catch(() => {
        if (live) toast.error('Failed to load selected product');
      });
    return () => {
      live = false;
    };
  }, [productParam, dataVersion, setSearchParams]);

  useEffect(() => {
    if (movementKind !== 'supplier_return') return;
    let live = true;
    services.suppliers
      .list({ page: 1 })
      .then((res) => {
        if (live) setSuppliers(res.items);
      })
      .catch(() => {
        if (live) toast.error('Failed to load suppliers');
      });
    return () => {
      live = false;
    };
  }, [movementKind, dataVersion]);

  useEffect(() => {
    let live = true;
    setRecentLoading(true);
    services.inventory
      .ledger({ page: 1 })
      .then((res) => {
        if (live) setRecent(res.items.slice(0, 15));
      })
      .catch(() => {
        if (live) toast.error('Failed to load recent adjustments');
      })
      .finally(() => {
        if (live) setRecentLoading(false);
      });
    return () => {
      live = false;
    };
  }, [dataVersion]);

  const productOptions = useMemo(() => {
    if (selectedProduct && !products.some((p) => p.id === selectedProduct.id)) {
      return [selectedProduct, ...products];
    }
    return products;
  }, [products, selectedProduct]);

  useEffect(() => {
    if (!selectedProduct) return;
    const latest = products.find((p) => p.id === selectedProduct.id);
    if (latest && latest !== selectedProduct) setSelectedProduct(latest);
  }, [products, selectedProduct]);

  const parsedQuantity = Number(quantity);
  const quantityValid =
    quantity.trim() !== '' && Number.isFinite(parsedQuantity) && parsedQuantity > 0;
  const signedQuantity = direction === 'add' ? parsedQuantity : -parsedQuantity;
  const previewStock =
    selectedProduct && quantityValid
      ? Math.max(0, selectedProduct.stock + signedQuantity)
      : undefined;
  const exceedsStock = Boolean(
    selectedProduct &&
    direction === 'remove' &&
    quantityValid &&
    parsedQuantity > selectedProduct.stock,
  );

  const selectProduct = async (value: string) => {
    if (value === NONE) {
      setSelectedProduct(null);
      return;
    }
    const found = productOptions.find((p) => p.id === value);
    if (found) {
      setSelectedProduct(found);
      return;
    }
    try {
      const product = await services.products.getById(value);
      setSelectedProduct(product ?? null);
    } catch {
      toast.error('Failed to load product');
    }
  };

  const submitAdjustment = async () => {
    const nextErrors: AdjustmentErrors = {};
    if (!selectedProduct) nextErrors.product = 'Select a product';
    if (!quantityValid) nextErrors.quantity = 'Enter a quantity greater than zero';
    if (!reason.trim()) nextErrors.reason = 'Reason is required';
    if (movementKind === 'supplier_return' && supplierId === NONE)
      nextErrors.supplier = 'Select a supplier';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !selectedProduct || exceedsStock) return;

    const adjustedProduct = selectedProduct;
    setSaving(true);
    try {
      let movement: StockMovement;
      if (movementKind === 'damaged' || movementKind === 'expired') {
        const result = await services.inventory.writeOff({
          productId: adjustedProduct.id,
          quantity: parsedQuantity,
          type: movementKind,
          reason: reason.trim(),
        });
        movement = result;
      } else if (movementKind === 'supplier_return') {
        const result = await services.inventory.supplierReturn({
          productId: adjustedProduct.id,
          quantity: parsedQuantity,
          supplierId,
          reason: reason.trim(),
        });
        movement = result;
      } else {
        movement = await services.inventory.adjust({
          productId: adjustedProduct.id,
          quantity: signedQuantity,
          reason: reason.trim(),
        });
      }
      const refreshed = await services.products.getById(adjustedProduct.id).catch(() => undefined);
      setSelectedProduct((current) => {
        if (current?.id !== adjustedProduct.id) return current;
        if (refreshed) return { ...refreshed };
        const newStock = Math.max(0, adjustedProduct.stock + movement.quantity);
        return {
          ...adjustedProduct,
          stock: newStock,
          status: newStock <= 0 ? 'out_of_stock' : 'active',
        };
      });
      const kindLabel =
        movementKind === 'damaged'
          ? 'Damaged write-off'
          : movementKind === 'expired'
            ? 'Expired write-off'
            : movementKind === 'supplier_return'
              ? 'Supplier return'
              : 'Stock adjusted';
      toast.success(
        kindLabel,
        `${adjustedProduct.name}: ${formatQty(Math.abs(movement.quantity))}`,
      );
      setQuantity('');
      setReason('');
      setErrors({});
    } catch {
      toast.error('Failed to process stock movement');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Stock Adjustments"
        description="Correct inventory quantities with a reason."
      />

      <div className="grid gap-4 xl:grid-cols-[420px_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">New adjustment</CardTitle>
            <CardDescription>Choose a product, direction and quantity.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label className="mb-1 text-xs">Product search</Label>
              <SearchInput
                value={productSearch}
                onChange={setProductSearch}
                placeholder="Search products…"
              />
            </div>
            <div>
              <Label className="mb-1 text-xs">Product</Label>
              <Select
                value={selectedProduct?.id ?? NONE}
                onValueChange={(v) => void selectProduct(v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select product" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>Select product</SelectItem>
                  {productOptions.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} · {p.sku}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.product && <p className="mt-1 text-xs text-destructive">{errors.product}</p>}
            </div>

            {selectedProduct && (
              <div className="flex items-center gap-3 rounded-md border p-3">
                <ProductImage name={selectedProduct.name} className="h-11 w-11" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{selectedProduct.name}</p>
                  <p className="text-xs text-muted-foreground">{selectedProduct.sku}</p>
                </div>
                <Badge
                  variant={
                    selectedProduct.stock <= 0
                      ? 'destructive'
                      : selectedProduct.stock <= selectedProduct.minStock
                        ? 'warning'
                        : 'success'
                  }
                >
                  {formatQty(selectedProduct.stock)}
                </Badge>
              </div>
            )}

            <div>
              <Label className="mb-1 text-xs">Movement type</Label>
              <Select
                value={movementKind}
                onValueChange={(v) => {
                  setMovementKind(v as MovementKind);
                  if (v !== 'adjustment') setDirection('remove');
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="adjustment">Stock adjustment</SelectItem>
                  <SelectItem value="damaged">Damaged write-off</SelectItem>
                  <SelectItem value="expired">Expired write-off</SelectItem>
                  <SelectItem value="supplier_return">Supplier return</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {movementKind === 'supplier_return' && (
              <div>
                <Label className="mb-1 text-xs">Supplier *</Label>
                <Select value={supplierId} onValueChange={setSupplierId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select supplier" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>Select supplier</SelectItem>
                    {suppliers.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.supplier && (
                  <p className="mt-1 text-xs text-destructive">{errors.supplier}</p>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {movementKind === 'adjustment' && (
                <div>
                  <Label className="mb-1 text-xs">Type</Label>
                  <Select
                    value={direction}
                    onValueChange={(v) => setDirection(v as AdjustmentDirection)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="add">Add stock</SelectItem>
                      <SelectItem value="remove">Remove stock</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className={movementKind === 'adjustment' ? '' : 'sm:col-span-2'}>
                <Label htmlFor="adjust-qty" className="mb-1 text-xs">
                  Quantity
                </Label>
                <Input
                  id="adjust-qty"
                  type="number"
                  min="0"
                  step="0.001"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="0"
                />
                {errors.quantity && (
                  <p className="mt-1 text-xs text-destructive">{errors.quantity}</p>
                )}
                {exceedsStock && (
                  <p className="mt-1 text-xs text-warning">
                    Cannot remove more than the current stock.
                  </p>
                )}
              </div>
            </div>

            <div>
              <Label htmlFor="adjust-reason" className="mb-1 text-xs">
                Reason *
              </Label>
              <Textarea
                id="adjust-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Stock take correction, damaged goods, found stock"
              />
              {errors.reason && <p className="mt-1 text-xs text-destructive">{errors.reason}</p>}
            </div>

            {selectedProduct && (
              <div className="grid grid-cols-3 gap-2 rounded-md bg-muted/50 p-3 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Current</p>
                  <p className="font-medium tabular-nums">{formatQty(selectedProduct.stock)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Change</p>
                  <p
                    className={`font-medium tabular-nums ${quantityValid ? (signedQuantity >= 0 ? 'text-success' : 'text-destructive') : 'text-muted-foreground'}`}
                  >
                    {quantityValid
                      ? `${signedQuantity > 0 ? '+' : ''}${formatQty(signedQuantity)}`
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">New stock</p>
                  <p className="font-medium tabular-nums">
                    {previewStock === undefined ? '—' : formatQty(previewStock)}
                  </p>
                </div>
              </div>
            )}

            <Button className="w-full" onClick={() => void submitAdjustment()} loading={saving}>
              {movementKind === 'damaged' ? (
                <Trash2 className="mr-1.5 h-4 w-4" />
              ) : movementKind === 'expired' ? (
                <Trash2 className="mr-1.5 h-4 w-4" />
              ) : movementKind === 'supplier_return' ? (
                <Truck className="mr-1.5 h-4 w-4" />
              ) : direction === 'add' ? (
                <ArrowUp className="mr-1.5 h-4 w-4" />
              ) : (
                <ArrowDown className="mr-1.5 h-4 w-4" />
              )}
              {movementKind === 'damaged'
                ? 'Write off damaged'
                : movementKind === 'expired'
                  ? 'Write off expired'
                  : movementKind === 'supplier_return'
                    ? 'Return to supplier'
                    : 'Submit adjustment'}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent movements</CardTitle>
            <CardDescription>Latest 15 stock movements.</CardDescription>
          </CardHeader>
          <CardContent>
            {recentLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-14 w-full" />
                ))}
              </div>
            ) : recent.length === 0 ? (
              <div className="flex flex-col items-center rounded-md border border-dashed py-10 text-center text-sm text-muted-foreground">
                <Package className="mb-2 h-6 w-6" />
                No movements recorded yet.
              </div>
            ) : (
              <div className="divide-y rounded-md border">
                {recent.map((movement) => (
                  <div key={movement.id} className="flex items-center gap-3 px-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{movement.productName}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {formatDateTime(movement.createdAt)} · {movement.reason || movement.type.replace('_', ' ')}
                      </p>
                    </div>
                    <Badge variant="outline" className="text-[10px]">
                      {movement.type.replace('_', ' ')}
                    </Badge>
                    <span
                      className={`text-sm font-medium tabular-nums ${movement.quantity > 0 ? 'text-success' : movement.quantity < 0 ? 'text-destructive' : 'text-muted-foreground'}`}
                    >
                      {movement.quantity > 0 ? '+' : ''}
                      {formatQty(movement.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
