import { api, qs } from '@/lib/api';
import type { FinanceService } from '../interfaces';
import { apiExpenseToDomain } from './mappers';
import { mockFinanceService } from '../mock/financeService';

type ApiObj = Record<string, unknown>;

// Expense categories are referenced by name in the UI; resolve to UUIDs.
let categoryCache: { id: string; name: string }[] | null = null;
async function expenseCategories() {
  if (!categoryCache) {
    const { data } = await api.get<ApiObj[]>('/expenses/categories');
    categoryCache = (data as ApiObj[]).map((c) => ({
      id: String(c.id),
      name: String(c.name ?? ''),
    }));
  }
  return categoryCache;
}
async function categoryIdFor(name: string | undefined) {
  if (!name) return undefined;
  const cats = await expenseCategories();
  return cats.find((c) => c.name.toLowerCase() === name.toLowerCase())?.id;
}

export const httpFinanceService: FinanceService = {
  async expenses(q = {}) {
    const categoryId = await categoryIdFor(q.category);
    const { data, meta } = await api.get<ApiObj[]>(
      `/expenses${qs({
        categoryId,
        from: q.from,
        to: q.to,
        page: q.page,
        pageSize: 20,
      })}`,
    );
    const items = (data as ApiObj[]).map(apiExpenseToDomain);
    return {
      items,
      total: meta?.total ?? items.length,
      page: meta?.page ?? q.page ?? 1,
      pageSize: meta?.pageSize ?? 20,
    };
  },

  async addExpense(input) {
    const categoryId = await categoryIdFor(input.category);
    if (!categoryId) throw new Error(`Unknown expense category: ${input.category}`);
    const { data } = await api.post<ApiObj>('/expenses', {
      categoryId,
      description: input.description,
      amount: input.amount,
      paymentMethod: input.paymentMethod,
    });
    return apiExpenseToDomain(data as ApiObj);
  },

  // No backend endpoints yet for cash drawer / day closing — keep demo data.
  cashMovements: (date) => mockFinanceService.cashMovements(date),
  openingCash: (date) => mockFinanceService.openingCash(date),
  setOpeningCash: (date, amount) => mockFinanceService.setOpeningCash(date, amount),
  dayClosing: (date) => mockFinanceService.dayClosing(date),
  closeDay: (input) => mockFinanceService.closeDay(input),
};
