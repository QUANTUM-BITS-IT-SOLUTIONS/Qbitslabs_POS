import { users as dbUsers } from '@/mocks/db';
import type { AuthService } from '../interfaces';

export const mockAuthService: AuthService = {
  async login(email, _password) {
    const u = dbUsers.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
    if (!u) throw new Error('No account found for this email.');
    return { user: u, accessToken: 'demo-access', refreshToken: 'demo-refresh' };
  },
  async logout() {
    // Demo mode — session is cleared by the caller.
  },
};
