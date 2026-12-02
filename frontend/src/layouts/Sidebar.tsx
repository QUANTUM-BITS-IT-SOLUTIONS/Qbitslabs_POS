import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Check, ChevronsLeft, ChevronsRight, Store } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useUiStore } from '@/stores/uiStore';
import { navigation } from '@/app/navigation';
import { services } from '@/services';
import { toast } from '@/stores/uiStore';
import type { Store as StoreType } from '@/shared';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

const STORE_KEY = 'reynav-store-id';

export function Sidebar() {
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggle = useUiStore((s) => s.toggleSidebar);
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [stores, setStores] = useState<StoreType[]>([]);
  const [storeId, setStoreId] = useState<string>(
    () => localStorage.getItem(STORE_KEY) ?? 'store-1',
  );

  useEffect(() => {
    void services.admin.stores().then(setStores);
  }, []);

  const currentStore = stores.find((s) => s.id === storeId) ?? stores[0];

  const content = (
    <div className="flex h-full flex-col bg-gradient-to-b from-[#1e1b4b]/85 via-[#312e81]/75 to-[#1e3a8a]/85 text-sidebar-foreground backdrop-blur-xl">
      {/* Brand */}
      <div className="flex h-14 items-center gap-2.5 border-b border-sidebar-border px-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-accent">
          <Store className="h-4.5 w-4.5 text-sidebar-accent-foreground" />
        </div>
        {(!collapsed || mobileOpen) && (
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-bold tracking-wide text-white">Qbitslabs POS</p>
            <p className="truncate text-[10px] uppercase tracking-widest text-sidebar-foreground/60">
              by Qbits
            </p>
          </div>
        )}
      </div>

      {/* Store selector */}
      {(!collapsed || mobileOpen) && (
        <div className="border-b border-sidebar-border px-3 py-2.5">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex w-full items-center justify-between rounded-md border border-sidebar-border bg-white/5 px-2.5 py-1.5 text-xs hover:bg-white/10">
                <span className="truncate">{currentStore?.name ?? 'Select store'}</span>
                <span className="text-[10px] text-sidebar-foreground/60">â–¾</span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              {stores.map((s) => (
                <DropdownMenuItem
                  key={s.id}
                  onClick={() => {
                    setStoreId(s.id);
                    localStorage.setItem(STORE_KEY, s.id);
                    toast.success('Store switched', `${s.name} â€” demo session`);
                  }}
                >
                  <span className="flex-1 truncate">{s.name}</span>
                  {s.id === currentStore?.id && <Check className="h-3.5 w-3.5 text-primary" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      {/* Nav */}
      <ScrollArea className="flex-1">
        <nav className="px-2 py-3">
          {navigation.map((group) => (
            <div key={group.label} className="mb-4">
              {(!collapsed || mobileOpen) && (
                <p className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/50">
                  {group.label}
                </p>
              )}
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active =
                    item.path === '/'
                      ? pathname === '/'
                      : pathname === item.path || pathname.startsWith(item.path + '/');
                  const link = (
                    <NavLink
                      to={item.path}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        'group flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors',
                        active
                          ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                          : 'text-sidebar-foreground/80 hover:bg-white/5 hover:text-white',
                        collapsed && !mobileOpen && 'justify-center px-0',
                      )}
                    >
                      <item.icon className="h-4 w-4 shrink-0" />
                      {(!collapsed || mobileOpen) && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  );
                  if (collapsed && !mobileOpen) {
                    return (
                      <li key={item.path}>
                        <Tooltip delayDuration={0}>
                          <TooltipTrigger asChild>{link}</TooltipTrigger>
                          <TooltipContent side="right">{item.label}</TooltipContent>
                        </Tooltip>
                      </li>
                    );
                  }
                  return <li key={item.path}>{link}</li>;
                })}
              </ul>
            </div>
          ))}
        </nav>
      </ScrollArea>

      {/* Collapse toggle (desktop) */}
      {!mobileOpen && (
        <button
          onClick={toggle}
          className="hidden h-10 items-center justify-center border-t border-sidebar-border text-sidebar-foreground/60 transition-colors hover:bg-white/5 hover:text-white lg:flex"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
        </button>
      )}
    </div>
  );

  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}
      {/* Mobile drawer */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 transition-transform lg:hidden',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        {content}
      </aside>
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'sticky top-0 hidden h-screen shrink-0 transition-[width] duration-200 lg:block',
          collapsed ? 'w-[60px]' : 'w-[248px]',
        )}
      >
        <TooltipProvider>{content}</TooltipProvider>
      </aside>
      {/* Mobile menu button rendered by header via custom event â€” expose state through DOM class instead */}
      <MobileMenuButton onClick={() => setMobileOpen((v) => !v)} open={mobileOpen} />
    </>
  );
}

// The header needs a way to open the mobile drawer; simplest is a tiny event.
function MobileMenuButton({ onClick, open }: { onClick: () => void; open: boolean }) {
  return (
    <button
      data-mobile-menu
      data-open={open}
      onClick={onClick}
      className="fixed left-3 top-3 z-50 hidden h-9 w-9 items-center justify-center rounded-md border bg-card shadow-sm lg:hidden"
      aria-label="Toggle menu"
    >
      <span className="sr-only">Menu</span>
      <svg
        viewBox="0 0 24 24"
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M4 6h16M4 12h16M4 18h16" />
      </svg>
    </button>
  );
}
