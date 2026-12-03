import { api } from '@/lib/api';
import type { AdminService } from '../interfaces';
import {
  apiNotificationToDomain,
  apiRoleToDomain,
  apiStoreToDomain,
  apiTerminalToDomain,
  apiUserToDomain,
} from './mappers';

type ApiObj = Record<string, unknown>;

async function listAll<T>(path: string, map: (x: ApiObj) => T): Promise<T[]> {
  const { data } = await api.get<ApiObj[]>(`${path}${path.includes('?') ? '&' : '?'}pageSize=200`);
  return (data as ApiObj[]).map(map);
}

export const httpAdminService: AdminService = {
  users: () => listAll('/users', apiUserToDomain),
  async createUser(input) {
    const { data } = await api.post<ApiObj>('/users', input);
    return apiUserToDomain(data as ApiObj);
  },
  async updateUser(id, input) {
    const { data } = await api.patch<ApiObj>(`/users/${id}`, input);
    return apiUserToDomain(data as ApiObj);
  },
  roles: async () => {
    const { data } = await api.get<ApiObj[]>('/roles');
    return (data as ApiObj[]).map(apiRoleToDomain);
  },
  terminals: () => listAll('/terminals', apiTerminalToDomain),
  async createTerminal(input) {
    const { data } = await api.post<ApiObj>('/terminals', input);
    return apiTerminalToDomain(data as ApiObj);
  },
  stores: async () => {
    const { data } = await api.get<ApiObj[]>('/stores');
    return (data as ApiObj[]).map(apiStoreToDomain);
  },

  async notifications() {
    const { data } = await api.get<ApiObj[]>('/notifications');
    return (data as ApiObj[]).map(apiNotificationToDomain);
  },
  async markNotificationRead(id) {
    await api.post(`/notifications/${id}/read`);
  },
};
