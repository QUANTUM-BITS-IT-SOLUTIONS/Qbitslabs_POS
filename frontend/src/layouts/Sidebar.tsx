import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Check,
  ChevronsLeft,
  ChevronsRight,
  ChevronDown,
  Store,
  Zap,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useUiStore } from '@/stores/uiStore';
import { navigation, quickAccess, type NavGroup } from '@/app/navigation';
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
const GROUPS_KEY = 'qbitslabs.navGroups';

function loadGroupState(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(GROUPS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function isItemActive(pathname: string, path: string): boolean {
  return path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(path + '/');
}

function groupHasActive(group: NavGroup, pathname: string): boolean {
  return group.items.some((i) => isItemActive(pathname, i.path));
}

export function Sidebar() {
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggle = useUiStore((s) => s.toggleSidebar);
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [stores, setStores] = useState<StoreType[]>([]);
  const [storeId, setStoreId] = useState<string>(
    () => localStorage.getItem(STORE_KEY) ?? 'store-1',
  );
  const [groupState, setGroupState] = useState<Record<string, boolean>>(loadGroupState);

  useEffect(() => {
    void services.admin.stores().then(setStores).catch(() => undefined);
  }, []);

  const currentStore = stores.find((s) => s.id === storeId) ?? stores[0];

  const isGroupOpen = (label: string) => {
    if (label in groupState) return groupState[label];
    const group = navigation.find((g) => g.label === label);
    return group ? groupHasActive(group, pathname) : true;
  };

  const toggleGroup = (label: string) => {
    setGroupState((prev) => {
      const group = navigation.find((g) => g.label === label);
      const current = label in prev ? prev[label] : group ? groupHasActive(group, pathname) : true;
      const next = { ...prev, [label]: !current };
      try {
        localStorage.setItem(GROUPS_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const renderLink = (
    item: { label: string; path: string; icon: React.ComponentType<{ className?: string }> },
    showLabel: boolean,
  ) => {
    const active = isItemActive(pathname, item.path);
    const link = (
      <NavLink
        to={item.path}
        onClick={() => setMobileOpen(false)}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'group relative flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors',
          active
            ? 'bg-sidebar-accent text-sidebar-accent-foreground'
            : 'text-sidebar-foreground/80 hover:bg-white/5 hover:text-white',
          !showLabel && 'justify-center px-0',
        )}
      >
        {active && (
          <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-white" />
        )}
        <item.icon className="h-4 w-4 shrink-0" />
        {showLabel && <span className="truncate">{item.label}</span>}
      </NavLink>
    );
    if (!showLabel) {
      return (
        <Tooltip key={item.path} delayDuration={0}>
          <TooltipTrigger asChild>{link}</TooltipTrigger>
          <TooltipContent side="right">{item.label}</TooltipContent>
        </Tooltip>
      );
    }
    return <span key={item.path}>{link}</span>;
  };

  const showLabels = !collapsed || mobileOpen;

  const content = (
    <div className="flex h-full flex-col bg-gradient-to-b from-[#1e1b4b]/85 via-[#312e81]/75 to-[#1e3a8a]/85 text-sidebar-foreground backdrop-blur-xl">
      {/* Brand */}
      <div className="flex h-14 items-center gap-2.5 border-b border-sidebar-border px-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-accent">
          <Store className="h-4.5 w-4.5 text-sidebar-accent-foreground" />
        </div>
        {showLabels && (
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-bold tracking-wide text-white">Qbitslabs POS</p>
            <p className="truncate text-[10px] uppercase tracking-widest text-sidebar-foreground/60">
              by Qbits
            </p>
          </div>
        )}
      </div>

      {/* Store selector */}
      {showLabels && (
        <div className="border-b border-sidebar-border px-3 py-2.5">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex w-full items-center justify-between rounded-md border border-sidebar-border bg-white/5 px-2.5 py-1.5 text-xs hover:bg-white/10">
                <span className="truncate">{currentStore?.name ?? 'Select store'}</span>
                <span className="text-[10px] text-sidebar-foreground/60">▾</span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              {stores.map((s) => (
                <DropdownMenuItem
                  key={s.id}
                  onClick={() => {
                    setStoreId(s.id);
                    localStorage.setItem(STORE_KEY, s.id);
                    toast.success('Store switched', s.name);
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

      {/* Quick access */}
      <div className="border-b border-sidebar-border px-2 py-2">
        {showLabels && (
          <p className="mb-1 flex items-center gap-1 px-2.5 text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/50">
            <Zap className="h-3 w-3" /> Quick access
          </p>
        )}
        <ul className="space-y-0.5">
          {quickAccess.map((item) => (
            <li key={item.path}>{renderLink(item, showLabels)}</li>
          ))}
        </ul>
      </div>

      {/* Nav groups */}
      <ScrollArea className="flex-1">
        <nav className="px-2 py-3" aria-label="Main navigation">
          {navigation.map((group) => {
            const open = isGroupOpen(group.label);
            const hasActive = groupHasActive(group, pathname);
            return (
              <div key={group.label} className="mb-3">
                {showLabels ? (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.label)}
                    aria-expanded={open}
                    className={cn(
                      'mb-1 flex w-full items-center justify-between rounded px-2.5 py-1 text-[10px] font-semibold uppercase tracking-widest transition-colors',
                      hasActive
                        ? 'text-sidebar-accent-foreground'
                        : 'text-sidebar-foreground/50 hover:text-sidebar-foreground/80',
                    )}
                  >
                    <span>{group.label}</span>
                    <ChevronDown
                      className={cn('h-3 w-3 transition-transform', !open && '-rotate-90')}
                    />
                  </button>
                ) : (
                  <div className="mx-2 mb-1 border-t border-sidebar-border" />
                )}
                {(open || !showLabels) && (
                  <ul className="space-y-0.5">
                    {group.items.map((item) => (
                      <li key={item.path}>{renderLink(item, showLabels)}</li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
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
          aria-hidden
        />
      )}
      {/* Mobile drawer */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 transition-transform lg:hidden',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
        aria-label="Mobile navigation"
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
      <MobileMenuButton onClick={() => setMobileOpen((v) => !v)} open={mobileOpen} />
    </>
  );
}

function MobileMenuButton({ onClick, open }: { onClick: () => void; open: boolean }) {
  return (
    <button
      data-mobile-menu
      data-open={open}
      onClick={onClick}
      className="fixed left-3 top-3 z-50 flex h-9 w-9 items-center justify-center rounded-md border bg-card shadow-sm lg:hidden"
      aria-label={open ? 'Close menu' : 'Open menu'}
      aria-expanded={open}
    >
      <span className="sr-only">Menu</span>
      <svg
        viewBox="0 0 24 24"
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden
      >
        <path d="M4 6h16M4 12h16M4 18h16" />
      </svg>
    </button>
  );
}
