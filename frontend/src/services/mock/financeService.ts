import type { DayClosing, Expense } from '@/shared';
import {
  cashMovements as dbCash,
  dayClosings as dbClosings,
  expenses as dbExpenses,
  uid,
  currentDateISO,
} from '@/mocks/db';
import { useAuthStore } from '@/stores/authStore';
import { useDataStore } from '@/stores/dataStore';
import type { FinanceService } from '../interfaces';

const bump = () => useDataStore.getState().bump();
let expSeq = 5200;

export const mockFinanceService: FinanceService = {
  async expenses(q = {}) {
    let items = [...dbExpenses];
    if (q.category) items = items.filter((e) => e.category === q.category);
    if (q.from) items = items.filter((e) => e.createdAt.slice(0, 10) >= q.from!);
    if (q.to) items = items.filter((e) => e.createdAt.slice(0, 10) <= q.to!);
    const page = q.page ?? 1;
    const pageSize = 15;
    return {
      items: items.slice((page - 1) * pageSize, page * pageSize),
      total: items.length,
      page,
      pageSize,
    };
  },
  async addExpense(input) {
    const e: Expense = {
      ...input,
      id: uid('exp'),
      expenseNumber: `EXP-${expSeq++}`,
      createdAt: new Date().toISOString(),
      createdBy: useAuthStore.getState().user?.name ?? 'System',
    };
    dbExpenses.unshift(e);
    // Record cash outflow if paid by cash.
    if (input.paymentMethod === 'cash') {
      dbCash.unshift({
        id: uid('cm'),
        type: 'expense',
        amount: -input.amount,
        description: e.expenseNumber,
        createdAt: e.createdAt,
      });
    }
    bump();
    return e;
  },
  async cashMovements(date) {
    const items = date ? dbCash.filter((m) => m.createdAt.startsWith(date)) : dbCash;
    return items.slice(0, 100);
  },
  async openingCash(date) {
    const opening = dbCash.find((m) => m.type === 'opening' && m.createdAt.startsWith(date));
    return opening?.amount ?? 0;
  },
  async setOpeningCash(date, amount) {
    const existing = dbCash.find((m) => m.type === 'opening' && m.createdAt.startsWith(date));
    if (existing) existing.amount = amount;
    else
      dbCash.push({
        id: uid('cm'),
        type: 'opening',
        amount,
        description: 'Opening cash float',
        createdAt: `${date}T08:55:00`,
      });
    bump();
  },
  async dayClosing(date) {
    const d = date ?? currentDateISO();
    const existing = dbClosings.find((c) => c.date === d);
    if (existing) return existing;
    // Compute expected cash from movements for the day.
    const dayMovements = dbCash.filter((m) => m.createdAt.startsWith(d));
    const expected = dayMovements.reduce((s, m) => s + m.amount, 0);
    return {
      id: uid('dc'),
      storeId: 'store-1',
      date: d,
      openingCash: dayMovements.find((m) => m.type === 'opening')?.amount ?? 0,
      expectedCash: Math.round(expected * 100) / 100,
      actualCash: 0,
      difference: 0,
      totalSales: 0,
      totalExpenses: 0,
      status: 'open' as const,
    };
  },
  async closeDay(input) {
    const closing = await this.dayClosing(input.date);
    const idx = dbClosings.findIndex((c) => c.date === input.date);
    const finalized: DayClosing = {
      ...closing,
      actualCash: input.actualCash,
      difference: Math.round((input.actualCash - closing.expectedCash) * 100) / 100,
      status: 'closed',
      closedBy: input.closedBy,
      closedAt: new Date().toISOString(),
    };
    if (idx >= 0) dbClosings[idx] = finalized;
    else dbClosings.push(finalized);
    dbCash.unshift({
      id: uid('cm'),
      type: 'closing',
      amount: -input.actualCash,
      description: `Day closing ${input.date}`,
      createdAt: new Date().toISOString(),
    });
    bump();
    return finalized;
  },
};
