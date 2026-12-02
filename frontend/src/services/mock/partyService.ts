import type { Customer, KhataEntry, Supplier } from '@/shared';
import {
  customers as dbCustomers,
  khataEntries as dbKhata,
  suppliers as dbSuppliers,
  uid,
} from '@/mocks/db';
import { useAuthStore } from '@/stores/authStore';
import { useDataStore } from '@/stores/dataStore';
import type { CustomerService, PagedResult, SupplierService } from '../interfaces';

const bump = () => useDataStore.getState().bump();

function paginate<T>(items: T[], page = 1, pageSize = 15): PagedResult<T> {
  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    total: items.length,
    page,
    pageSize,
  };
}

export const mockCustomerService: CustomerService = {
  async list(q = {}) {
    let items = [...dbCustomers];
    if (q.search) {
      const s = q.search.toLowerCase();
      items = items.filter(
        (c) =>
          c.name.toLowerCase().includes(s) ||
          c.phone.includes(s) ||
          c.customerCode.toLowerCase().includes(s),
      );
    }
    return paginate(items, q.page);
  },
  async getById(id) {
    return dbCustomers.find((c) => c.id === id);
  },
  async create(input) {
    const c: Customer = {
      id: uid('cust'),
      name: input.name ?? 'New Customer',
      phone: input.phone ?? '',
      email: input.email,
      customerCode: `C-${1000 + dbCustomers.length + 1}`,
      qrIdentifier: `QR-${Math.floor(Math.random() * 90000) + 10000}`,
      totalPurchases: 0,
      outstandingBalance: 0,
      status: input.status ?? 'active',
      notes: input.notes,
      address: input.address,
      gstin: input.gstin,
    };
    dbCustomers.unshift(c);
    bump();
    return c;
  },
  async update(id, input) {
    const c = dbCustomers.find((x) => x.id === id);
    if (c) {
      Object.assign(c, input);
      bump();
    }
    return c as Customer;
  },
  async khata(customerId) {
    return dbKhata.filter((k) => k.customerId === customerId);
  },
  async addKhataEntry(customerId, entry) {
    const c = dbCustomers.find((x) => x.id === customerId);
    const kh: KhataEntry = {
      ...entry,
      id: uid('kh'),
      customerId,
      createdAt: new Date().toISOString(),
      createdBy: useAuthStore.getState().user?.name ?? 'System',
    };
    dbKhata.push(kh);
    if (c) {
      c.outstandingBalance += entry.type === 'credit' ? entry.amount : -entry.amount;
    }
    bump();
    return kh;
  },
};

export const mockSupplierService: SupplierService = {
  async list(q = {}) {
    let items = [...dbSuppliers];
    if (q.search) {
      const s = q.search.toLowerCase();
      items = items.filter((x) => x.name.toLowerCase().includes(s) || x.phone.includes(s));
    }
    return paginate(items, q.page);
  },
  async getById(id) {
    return dbSuppliers.find((s) => s.id === id);
  },
  async create(input) {
    const s: Supplier = {
      id: uid('sup'),
      name: input.name ?? 'New Supplier',
      phone: input.phone ?? '',
      email: input.email,
      supplierCode: `S-${600 + dbSuppliers.length + 1}`,
      totalPurchases: 0,
      outstandingBalance: 0,
      status: input.status ?? 'active',
      notes: input.notes,
      address: input.address,
      gstin: input.gstin,
    };
    dbSuppliers.unshift(s);
    bump();
    return s;
  },
  async update(id, input) {
    const s = dbSuppliers.find((x) => x.id === id);
    if (s) {
      Object.assign(s, input);
      bump();
    }
    return s as Supplier;
  },
};
