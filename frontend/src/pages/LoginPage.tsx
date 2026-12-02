import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Lock, Store, User as UserIcon } from 'lucide-react';
import type { User } from '@/shared';
import { services } from '@/services';
import { useAuthStore } from '@/stores/authStore';
import { API_ENABLED, setTokens } from '@/lib/api';
import { toast } from '@/stores/uiStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export function LoginPage() {
  const setUser = useAuthStore((s) => s.setUser);
  const navigate = useNavigate();
  const [users, setUsers] = useState<User[]>([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Staff chips need the users endpoint, which requires auth â€” demo mode only.
    if (!API_ENABLED) void services.admin.users().then(setUsers);
  }, []);

  const signIn = (u: User) => {
    setUser(u);
    toast.success('Welcome back', `${u.name} Â· ${u.role}`);
    navigate('/', { replace: true });
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await services.auth.login(email, password);
      setTokens(res.accessToken, res.refreshToken);
      signIn(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed. Check your credentials.');
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#1e1b4b] via-[#4338ca] to-[#2563eb] p-4">
      <div className="grid w-full max-w-3xl gap-6 md:grid-cols-[1.2fr_1fr]">
        {/* Brand panel */}
        <div className="hidden flex-col justify-between rounded-2xl border border-white/10 bg-white/5 p-8 text-white backdrop-blur md:flex">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
              <Store className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-lg font-bold tracking-wide">Qbitslabs POS</p>
              <p className="text-xs uppercase tracking-widest text-white/60">by Qbits</p>
            </div>
          </div>
          <div>
            <h1 className="text-2xl font-semibold leading-snug">
              Dry fruits & chocolates,
              <br />
              billed beautifully.
            </h1>
            <p className="mt-3 text-sm text-white/70">
              Billing, inventory and customer records â€” all in one calm, fast counter
              experience.
            </p>
          </div>
          <p className="text-xs text-white/50">Demo build Â· local data only</p>
        </div>

        {/* Sign-in card */}
        <Card className="border-0 shadow-2xl">
          <CardHeader className="pb-4">
            <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-lg bg-primary md:hidden">
              <Store className="h-5 w-5 text-primary-foreground" />
            </div>
            <CardTitle className="text-xl">Sign in</CardTitle>
            <CardDescription>Use your staff account to open the till.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="login-email">Email</Label>
                <div className="relative">
                  <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@qbitslabs.in"
                    className="pl-9"
                    autoComplete="email"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="login-password">Password</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="login-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢"
                    className="pl-9"
                    autoComplete="current-password"
                  />
                </div>
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button type="submit" className="w-full" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Sign in
              </Button>
            </form>

            {!API_ENABLED && (
              <div className="mt-5">
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Demo staff â€” tap to autofill
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {users.slice(0, 6).map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        setEmail(u.email);
                        setPassword('demo1234');
                        setError('');
                      }}
                      className="rounded-full border px-2.5 py-1 text-xs transition-colors hover:border-primary hover:bg-accent"
                    >
                      {u.name.split(' ')[0]} Â· {u.role}
                    </button>
                  ))}
                </div>
                <Badge variant="secondary" className="mt-3">
                  Demo build â€” any password â‰¥ 4 characters works
                </Badge>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
