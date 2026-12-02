import { api } from '@/lib/api';
import type { AdminService } from '../interfaces';
import {
  apiRoleToDomain,
  apiStoreToDomain,
  apiTerminalToDomain,
  apiUserToDomain,
} from './mappers';
import { mockAdminService } from '../mock/adminService';

type ApiObj = Record<string, unknown>;

async function listAll<T>(path: string, map: (x: ApiObj) => T): Promise<T[]> {
  const { data } = await api.get<ApiObj[]>(`${path}${path.includes('?') ? '&' : '?'}pageSize=200`);
  return (data as ApiObj[]).map(map);
}

export const httpAdminService: AdminService = {
  users: () => listAll('/users', apiUserToDomain),
  roles: async () => {
    const { data } = await api.get<ApiObj[]>('/roles');
    return (data as ApiObj[]).map(apiRoleToDomain);
  },
  terminals: () => listAll('/terminals', apiTerminalToDomain),
  stores: async () => {
    const { data } = await api.get<ApiObj[]>('/stores');
    return (data as ApiObj[]).map(apiStoreToDomain);
  },

  // Notifications have no backend endpoint yet — keep demo notifications.
  notifications: () => mockAdminService.notifications(),
  markNotificationRead: (id) => mockAdminService.markNotificationRead(id),
};
