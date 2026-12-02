import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, QrCode } from 'lucide-react';
import type { Customer } from '@/shared';
import { services } from '@/services';
import { useDataVersion } from '@/stores/dataStore';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchInput } from '@/components/common/SearchInput';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CustomerFormDialog } from './CustomersPage';
import { formatCurrency, formatDate } from '@/lib/utils';

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}

async function fetchAllCustomers(search: string): Promise<Customer[]> {
  const all: Customer[] = [];
  for (let p = 1; p <= 30; p++) {
    const r = await services.customers.list({ search: search || undefined, page: p });
    all.push(...r.items);
    if (r.items.length < r.pageSize) break;
  }
  return all;
}

export function CustomerProfilesPage() {
  const navigate = useNavigate();
  const version = useDataVersion();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [customers, setCustomers] = useState<Customer[] | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let live = true;
    fetchAllCustomers(debouncedSearch)
      .then((c) => live && setCustomers(c))
      .catch(() => live && setCustomers([]));
    return () => {
      live = false;
    };
  }, [debouncedSearch, version]);

  const list = useMemo(() => customers ?? [], [customers]);

  return (
    <div className="page-container">
      <PageHeader
        title="Customer Profiles"
        description="Visual directory of customers with balances and purchase stats."
        actions={
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" /> Add Customer
          </Button>
        }
      />

      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="Search name, phone or codeâ€¦"
        className="mb-4 w-full sm:w-72"
      />

      {customers === null ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-44 w-full" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <p className="rounded-lg border border-dashed py-14 text-center text-sm text-muted-foreground">
          No customers found.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.map((c) => (
            <Card
              key={c.id}
              className="cursor-pointer transition-shadow hover:shadow-md"
              onClick={() => navigate(`/parties/customers/${c.id}`)}
            >
              <CardContent className="flex flex-col gap-3 pt-5">
                <div className="flex items-center gap-3">
                  <Avatar className="h-11 w-11">
                    <AvatarFallback>{initials(c.name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{c.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {c.customerCode} Â· {c.phone}
                    </p>
                  </div>
                  <Badge
                    variant={c.status === 'active' ? 'success' : 'secondary'}
                    className="ml-auto"
                  >
                    {c.status}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Outstanding</p>
                    <p
                      className={`font-semibold tabular-nums ${
                        c.outstandingBalance > 0 ? 'text-destructive' : ''
                      }`}
                    >
                      {formatCurrency(c.outstandingBalance)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Total purchases</p>
                    <p className="font-semibold tabular-nums">{formatCurrency(c.totalPurchases)}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-xs text-muted-foreground">Last purchase</p>
                    <p className="tabular-nums">{formatDate(c.lastPurchaseAt)}</p>
                  </div>
                </div>

                <p className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground">
                  <QrCode className="h-3 w-3" /> {c.qrIdentifier ?? 'â€”'}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <CustomerFormDialog open={addOpen} onOpenChange={setAddOpen} />
    </div>
  );
}
