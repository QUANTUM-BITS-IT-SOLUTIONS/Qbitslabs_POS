import type { Brand, Category } from '@/shared';
import { api, qs } from '@/lib/api';
import type { BrandService, CategoryService } from '../interfaces';
import { apiBrandToDomain, apiCategoryToDomain } from './mappers';

type ApiObj = Record<string, unknown>;

export const httpCategoryService: CategoryService = {
  async list() {
    const { data } = await api.get<ApiObj[]>(`/categories${qs({ pageSize: 200 })}`);
    return (data as ApiObj[]).map(apiCategoryToDomain);
  },
  async create(input: Partial<Category>) {
    const { data } = await api.post<ApiObj>('/categories', {
      name: input.name,
      description: input.description,
      parentId: input.parentId,
      status: input.status,
    });
    return apiCategoryToDomain(data as ApiObj);
  },
  async update(id: string, input: Partial<Category>) {
    const { data } = await api.patch<ApiObj>(`/categories/${id}`, {
      name: input.name,
      description: input.description,
      parentId: input.parentId,
      status: input.status,
    });
    return apiCategoryToDomain(data as ApiObj);
  },
  async remove(id: string) {
    await api.delete(`/categories/${id}`);
  },
};

export const httpBrandService: BrandService = {
  async list() {
    const { data } = await api.get<ApiObj[]>(`/brands${qs({ pageSize: 200 })}`);
    return (data as ApiObj[]).map(apiBrandToDomain);
  },
  async create(input: Partial<Brand>) {
    const { data } = await api.post<ApiObj>('/brands', { name: input.name, status: input.status });
    return apiBrandToDomain(data as ApiObj);
  },
  async update(id: string, input: Partial<Brand>) {
    const { data } = await api.patch<ApiObj>(`/brands/${id}`, {
      name: input.name,
      status: input.status,
    });
    return apiBrandToDomain(data as ApiObj);
  },
  async remove(id: string) {
    await api.delete(`/brands/${id}`);
  },
};
