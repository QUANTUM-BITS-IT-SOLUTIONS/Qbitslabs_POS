import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  ChevronRight,
  Circle,
  MonitorSmartphone,
  Search,
  Store,
} from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { services } from '@/services';
import { toast } from '@/stores/uiStore';
import { useDataVersion } from '@/stores/dataStore';
import { findNavLabel, navigation } from '@/app/navigation';
import { cn, formatDateTime } from '@/lib/utils';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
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
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { Notification, Terminal } from '@/shared';

function Breadcrumbs() {
  const { pathname } = useLocation();
  const nav = findNavLabel(pathname);
  return (
    <nav
      className="hidden items-center gap-1 text-sm text-muted-foreground md:flex"
      aria-label="Breadcrumb"
    >
      <Link to="/" className="hover:text-foreground">
        Home
      </Link>
      {nav && (
        <>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="text-muted-foreground/70">{nav.group}</span>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-medium text-foreground">{nav.label}</span>
        </>
      )}
    </nav>
  );
}

function GlobalSearch() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<{ label: string; path: string; group: string }[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  // Ctrl/Cmd+K or "/" focuses search from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      } else if (e.key === '/' && !typing) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const allItems = useMemo(
    () =>
      navigation.flatMap((g) =>
        g.items.map((i) => ({ label: i.label, path: i.path, group: g.label })),
      ),
    [],
  );

  useEffect(() => {
    if (!q.trim()) {
      setResults([]);
      return;
    }
    const s = q.toLowerCase();
    setResults(allItems.filter((i) => i.label.toLowerCase().includes(s)).slice(0, 8));
  }, [q, allItems]);

  return (
    <div className="relative w-full max-w-xs">
      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <input
        ref={inputRef}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && results[0]) {
            navigate(results[0].path);
            setQ('');
            setResults([]);
          }
          if (e.key === 'Escape') setResults([]);
        }}
        placeholder="Search or press Ctrl+K"
        className="h-9 w-full rounded-md border bg-card pl-8 pr-3 text-sm shadow-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        aria-label="Global search"
      />
      {results.length > 0 && (
        <div className="absolute left-0 right-0 top-11 z-50 overflow-hidden rounded-md border bg-popover shadow-lg">
          {results.map((r) => (
            <button
              key={r.path}
              className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-accent"
              onClick={() => {
                navigate(r.path);
                setQ('');
                setResults([]);
              }}
            >
              <span>{r.label}</span>
              <span className="text-xs text-muted-foreground">{r.group}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function NotificationCenter() {
  const [items, setItems] = useState<Notification[]>([]);
  const version = useDataVersion();
  const navigate = useNavigate();

  useEffect(() => {
    void services.admin.notifications().then(setItems).catch(() => undefined);
  }, [version]);

  const unread = items.filter((n) => !n.read).length;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative h-9 w-9" aria-label="Notifications">
          <Bell className="h-4.5 w-4.5" />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
              {unread}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel className="flex items-center justify-between">
          Notifications
          {unread > 0 && (
            <button
              className="flex items-center gap-1 text-xs font-normal text-primary hover:underline"
              onClick={() =>
                items
                  .filter((n) => !n.read)
                  .forEach((n) => void services.admin.markNotificationRead(n.id))
              }
            >
              <CheckCheck className="h-3.5 w-3.5" /> Mark all read
            </button>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {items.length === 0 && (
          <div className="px-3 py-6 text-center text-sm text-muted-foreground">
            No notifications
          </div>
        )}
        {items.slice(0, 8).map((n) => (
          <DropdownMenuItem
            key={n.id}
            className={cn(
              'flex cursor-pointer flex-col items-start gap-0.5 px-3 py-2.5',
              !n.read && 'bg-accent/50',
            )}
            onClick={async () => {
              await services.admin.markNotificationRead(n.id);
              setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
            }}
          >
            <span className="flex items-center gap-2 text-sm font-medium">
              <Circle
                className={cn('h-2 w-2 fill-current', n.read ? 'text-transparent' : 'text-primary')}
              />
              {n.title}
            </span>
            <span className="pl-4 text-xs text-muted-foreground">{n.body}</span>
            <span className="pl-4 text-[10px] text-muted-foreground/70">
              {formatDateTime(n.createdAt)}
            </span>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="justify-center text-xs text-primary"
          onClick={() => navigate('/')}
        >
          View all activity
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function TerminalChip() {
  const terminalId = useAuthStore((s) => s.terminalId);
  const [terminals, setTerminals] = useState<Terminal[]>([]);

  useEffect(() => {
    void services.admin.terminals().then(setTerminals).catch(() => undefined);
  }, []);

  const term = terminals.find((t) => t.id === terminalId) ?? terminals[0];
  const statusColor =
    term?.status === 'online'
      ? 'text-success'
      : term?.status === 'offline'
        ? 'text-destructive'
        : 'text-warning';

  return (
    <div className="hidden items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs text-muted-foreground xl:flex">
      <MonitorSmartphone className="h-3.5 w-3.5" />
      <span>{term?.name ?? 'No terminal'}</span>
      <span className={cn('flex items-center gap-1', statusColor)}>
        <span className="h-1.5 w-1.5 rounded-full bg-current" />
        {term ? term.status[0].toUpperCase() + term.status.slice(1) : 'Unknown'}
      </span>
    </div>
  );
}

function UserMenu() {
  const user = useAuthStore((s) => s.user);
  const setTerminal = useAuthStore((s) => s.setTerminal);
  const setUser = useAuthStore((s) => s.setUser);
  const navigate = useNavigate();
  const [terminals, setTerminals] = useState<Terminal[]>([]);
  const [profileOpen, setProfileOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const terminalId = useAuthStore((s) => s.terminalId);

  useEffect(() => {
    void services.admin.terminals().then(setTerminals).catch(() => undefined);
  }, []);

  const initials = (user?.name ?? 'U')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const confirmSignOut = () => {
    void services.auth.logout().catch(() => undefined);
    setUser(null);
    setSignOutOpen(false);
    toast.info('Signed out', 'You have been signed out.');
    navigate('/');
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="flex items-center gap-2 rounded-md px-1.5 py-1 hover:bg-accent">
            <Avatar className="h-8 w-8">
              <AvatarFallback className="bg-primary text-xs text-primary-foreground">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="hidden text-left leading-tight lg:block">
              <p className="text-xs font-semibold">{user?.name ?? 'Guest'}</p>
              <p className="text-[10px] text-muted-foreground">{user?.role ?? '—'}</p>
            </div>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>
            <p className="text-sm">{user?.name ?? 'Guest'}</p>
            <p className="text-xs font-normal text-muted-foreground">{user?.email ?? ''}</p>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setProfileOpen(true)}>Profile</DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>Change terminal</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              {terminals.map((t) => (
                <DropdownMenuItem
                  key={t.id}
                  onClick={() => {
                    setTerminal(t.id);
                    toast.success('Terminal switched', `${t.name} (${t.code})`);
                  }}
                >
                  <span className="flex-1">
                    {t.name} <span className="text-xs text-muted-foreground">{t.code}</span>
                  </span>
                  {t.id === terminalId && <CheckCheck className="h-3.5 w-3.5 text-primary" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="text-destructive" onClick={() => setSignOutOpen(true)}>
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Profile</DialogTitle>
            <DialogDescription>Signed-in user details.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 text-sm">
            <div className="flex items-center gap-3">
              <Avatar className="h-12 w-12">
                <AvatarFallback className="bg-primary text-sm text-primary-foreground">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="font-semibold">{user?.name ?? 'Guest'}</p>
                <p className="text-xs text-muted-foreground">{user?.email ?? '—'}</p>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg border p-3">
              <dt className="text-muted-foreground">Role</dt>
              <dd>{user?.role ?? '—'}</dd>
              <dt className="text-muted-foreground">Status</dt>
              <dd className="capitalize">{user?.status ?? '—'}</dd>
              <dt className="text-muted-foreground">Terminal</dt>
              <dd>{terminals.find((t) => t.id === terminalId)?.name ?? '—'}</dd>
              <dt className="text-muted-foreground">Last login</dt>
              <dd>{user?.lastLoginAt ? formatDateTime(user.lastLoginAt) : '—'}</dd>
            </dl>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setProfileOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={signOutOpen} onOpenChange={setSignOutOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Sign out?</DialogTitle>
            <DialogDescription>
              This ends your current session. You will need to sign in again to continue.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSignOutOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmSignOut}>
              Sign out
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function Header() {
  const [date] = useState(() => new Date());
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-white/50 bg-white/55 px-4 shadow-sm shadow-indigo-950/5 backdrop-blur-xl lg:pl-6">
      <Breadcrumbs />
      <div className="ml-auto flex items-center gap-1.5">
        <div className="hidden w-full max-w-xs md:block">
          <GlobalSearch />
        </div>
        {/* Terminal status */}
        <TerminalChip />
        <div className="hidden items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs text-muted-foreground md:flex">
          <Store className="h-3.5 w-3.5" />
          {date.toLocaleDateString('en-IN', {
            weekday: 'short',
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })}
        </div>
        <NotificationCenter />
        <UserMenu />
      </div>
    </header>
  );
}
