import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import type { Supplier } from '@/shared';
import { services } from '@/services';
import { useDataVersion } from '@/stores/dataStore';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchInput } from '@/components/common/SearchInput';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { SupplierFormDialog } from './SuppliersPage';
import { formatCurrency, formatDate } from '@/lib/utils';

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}

async function fetchAllSuppliers(search: string): Promise<Supplier[]> {
  const all: Supplier[] = [];
  for (let p = 1; p <= 30; p++) {
    const r = await services.suppliers.list({ search: search || undefined, page: p });
    all.push(...r.items);
    if (r.items.length < r.pageSize) break;
  }
  return all;
}

export function SupplierProfilesPage() {
  const navigate = useNavigate();
  const version = useDataVersion();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [suppliers, setSuppliers] = useState<Supplier[] | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let live = true;
    fetchAllSuppliers(debouncedSearch)
      .then((s) => live && setSuppliers(s))
      .catch(() => live && setSuppliers([]));
    return () => {
      live = false;
    };
  }, [debouncedSearch, version]);

  const list = useMemo(() => suppliers ?? [], [suppliers]);

  return (
    <div className="page-container">
      <PageHeader
        title="Supplier Profiles"
        description="Visual directory of suppliers with purchase totals and payables."
        actions={
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" /> Add Supplier
          </Button>
        }
      />

      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="Search name or phoneâ€¦"
        className="mb-4 w-full sm:w-72"
      />

      {suppliers === null ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-44 w-full" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <p className="rounded-lg border border-dashed py-14 text-center text-sm text-muted-foreground">
          No suppliers found.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.map((s) => (
            <Card
              key={s.id}
              className="cursor-pointer transition-shadow hover:shadow-md"
              onClick={() => navigate(`/parties/suppliers/${s.id}`)}
            >
              <CardContent className="flex flex-col gap-3 pt-5">
                <div className="flex items-center gap-3">
                  <Avatar className="h-11 w-11">
                    <AvatarFallback>{initials(s.name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{s.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {s.supplierCode} Â· {s.phone}
                    </p>
                  </div>
                  <Badge
                    variant={s.status === 'active' ? 'success' : 'secondary'}
                    className="ml-auto"
                  >
                    {s.status}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Payable</p>
                    <p
                      className={`font-semibold tabular-nums ${
                        s.outstandingBalance > 0 ? 'text-destructive' : ''
                      }`}
                    >
                      {formatCurrency(s.outstandingBalance)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Total purchases</p>
                    <p className="font-semibold tabular-nums">{formatCurrency(s.totalPurchases)}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-xs text-muted-foreground">Last purchase</p>
                    <p className="tabular-nums">{formatDate(s.lastPurchaseAt)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <SupplierFormDialog open={addOpen} onOpenChange={setAddOpen} />
    </div>
  );
}
