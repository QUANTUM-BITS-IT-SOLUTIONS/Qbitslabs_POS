import type { Category, Brand } from '@/shared';
import { uid, brands as dbBrands, categories as dbCategories } from '@/mocks/db';
import { useDataStore } from '@/stores/dataStore';
import type { BrandService, CategoryService } from '../interfaces';

const bump = () => useDataStore.getState().bump();

export const mockCategoryService: CategoryService = {
  async list() {
    return dbCategories;
  },
  async create(input) {
    const cat: Category = {
      id: uid('cat'),
      name: input.name ?? 'New Category',
      description: input.description,
      parentId: input.parentId ?? null,
      status: input.status ?? 'active',
    };
    dbCategories.push(cat);
    bump();
    return cat;
  },
  async update(id, input) {
    const cat = dbCategories.find((c) => c.id === id);
    if (cat) Object.assign(cat, input);
    bump();
    return cat as Category;
  },
  async remove(id) {
    const i = dbCategories.findIndex((c) => c.id === id);
    if (i >= 0) dbCategories.splice(i, 1);
    bump();
  },
};

export const mockBrandService: BrandService = {
  async list() {
    return dbBrands;
  },
  async create(input) {
    const brand: Brand = {
      id: uid('brand'),
      name: input.name ?? 'New Brand',
      status: input.status ?? 'active',
    };
    dbBrands.push(brand);
    bump();
    return brand;
  },
  async update(id, input) {
    const b = dbBrands.find((x) => x.id === id);
    if (b) Object.assign(b, input);
    bump();
    return b as Brand;
  },
  async remove(id) {
    const i = dbBrands.findIndex((x) => x.id === id);
    if (i >= 0) dbBrands.splice(i, 1);
    bump();
  },
};
