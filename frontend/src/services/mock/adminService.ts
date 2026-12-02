import {
  notifications as dbNotifications,
  roles as dbRoles,
  stores as dbStores,
  terminals as dbTerminals,
  users as dbUsers,
} from '@/mocks/db';
import { useDataStore } from '@/stores/dataStore';
import type { AdminService } from '../interfaces';

const bump = () => useDataStore.getState().bump();

export const mockAdminService: AdminService = {
  async users() {
    return dbUsers;
  },
  async roles() {
    return dbRoles;
  },
  async terminals() {
    return dbTerminals;
  },
  async stores() {
    return dbStores;
  },
  async notifications() {
    return dbNotifications;
  },
  async markNotificationRead(id) {
    const n = dbNotifications.find((x) => x.id === id);
    if (n) {
      n.read = true;
      bump();
    }
  },
};
