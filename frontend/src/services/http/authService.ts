import { api, clearTokens, getRefreshToken, setTokens } from '@/lib/api';
import type { AuthService } from '../interfaces';
import { apiMeToUser } from './mappers';

type ApiObj = Record<string, unknown>;

export const httpAuthService: AuthService = {
  async login(email, password) {
    const { data } = await api.post<ApiObj>('/auth/login', { email: email.trim(), password });
    const tokens = data as { accessToken: string; refreshToken: string };
    setTokens(tokens.accessToken, tokens.refreshToken);
    const me = await api.get<ApiObj>('/auth/me');
    return { user: apiMeToUser(me.data as ApiObj), accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
  },

  async logout() {
    const refreshToken = getRefreshToken();
    try {
      if (refreshToken) await api.post('/auth/logout', { refreshToken });
    } finally {
      clearTokens();
    }
  },
};
