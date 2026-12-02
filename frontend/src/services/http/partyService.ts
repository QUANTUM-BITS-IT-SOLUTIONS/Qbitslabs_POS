import type { Customer, Supplier } from '@/shared';
import { api, qs } from '@/lib/api';
import type { CustomerService, PagedResult, SupplierService } from '../interfaces';
import type { KhataEntry } from '@/shared';
import { apiCustomerToDomain, apiSupplierToDomain } from './mappers';

type ApiObj = Record<string, unknown>;

export const httpCustomerService: CustomerService = {
  async list(q) {
    const { data, meta } = await api.get<ApiObj[]>(
      `/customers${qs({ search: q?.search, page: q?.page, pageSize: 50 })}`,
    );
    return {
      items: (data as ApiObj[]).map(apiCustomerToDomain),
      total: meta?.total ?? (data as ApiObj[]).length,
      page: meta?.page ?? 1,
      pageSize: meta?.pageSize ?? 50,
    } satisfies PagedResult<Customer>;
  },
  async getById(id: string) {
    try {
      const { data } = await api.get<ApiObj>(`/customers/${id}`);
      return apiCustomerToDomain(data as ApiObj);
    } catch {
      return undefined;
    }
  },
  async create(input: Partial<Customer>) {
    const { data } = await api.post<ApiObj>('/customers', {
      name: input.name,
      phone: input.phone,
      email: input.email,
      address: input.address,
      gstin: input.gstin,
      notes: input.notes,
      customerCode: input.customerCode,
    });
    return apiCustomerToDomain(data as ApiObj);
  },
  async update(id: string, input: Partial<Customer>) {
    const { data } = await api.patch<ApiObj>(`/customers/${id}`, {
      name: input.name,
      phone: input.phone,
      email: input.email,
      address: input.address,
      gstin: input.gstin,
      notes: input.notes,
      status: input.status,
    });
    return apiCustomerToDomain(data as ApiObj);
  },
  async khata(customerId: string): Promise<KhataEntry[]> {
    const { data, meta } = await api.get<ApiObj[]>(
      `/customer-ledger${qs({ customerId, pageSize: 200 })}`,
    );
    void meta;
    return (data as ApiObj[]).map((e) => ({
      id: String(e.id),
      customerId,
      type: e.type === 'credit' ? 'credit' : 'payment',
      amount: Number(e.amount),
      description: String(e.description ?? ''),
      referenceId: (e.referenceId as string) ?? undefined,
      createdAt: String(e.createdAt),
      createdBy: String((e.createdById as string) ?? ''),
    }));
  },
  async addKhataEntry(
    customerId: string,
    entry: Omit<KhataEntry, 'id' | 'customerId' | 'createdAt' | 'createdBy'>,
  ) {
    const { data } = await api.post<ApiObj>('/customer-ledger', {
      customerId,
      type: entry.type,
      amount: entry.amount,
      description: entry.description,
      referenceId: entry.referenceId,
    });
    return {
      id: String(data.id),
      customerId,
      type: entry.type,
      amount: entry.amount,
      description: entry.description ?? '',
      referenceId: entry.referenceId,
      createdAt: String(data.createdAt),
      createdBy: '',
    };
  },
};

export const httpSupplierService: SupplierService = {
  async list(q) {
    const { data, meta } = await api.get<ApiObj[]>(
      `/suppliers${qs({ search: q?.search, page: q?.page, pageSize: 50 })}`,
    );
    return {
      items: (data as ApiObj[]).map(apiSupplierToDomain),
      total: meta?.total ?? (data as ApiObj[]).length,
      page: meta?.page ?? 1,
      pageSize: meta?.pageSize ?? 50,
    };
  },
  async getById(id: string) {
    try {
      const { data } = await api.get<ApiObj>(`/suppliers/${id}`);
      return apiSupplierToDomain(data as ApiObj);
    } catch {
      return undefined;
    }
  },
  async create(input: Partial<Supplier>) {
    const { data } = await api.post<ApiObj>('/suppliers', {
      name: input.name,
      phone: input.phone,
      email: input.email,
      address: input.address,
      gstin: input.gstin,
      notes: input.notes,
      supplierCode: input.supplierCode,
    });
    return apiSupplierToDomain(data as ApiObj);
  },
  async update(id: string, input: Partial<Supplier>) {
    const { data } = await api.patch<ApiObj>(`/suppliers/${id}`, {
      name: input.name,
      phone: input.phone,
      email: input.email,
      address: input.address,
      gstin: input.gstin,
      notes: input.notes,
      status: input.status,
    });
    return apiSupplierToDomain(data as ApiObj);
  },
};
