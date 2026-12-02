import type { PaymentMethod } from './types';

export const ROUTES = {
  DASHBOARD: '/',
  ANALYTICS: '/analytics',
  POS: '/pos',
  SALES_HISTORY: '/sales/history',
  SALES_RETURNS: '/sales/returns',
  HELD_BILLS: '/sales/held',
  PRODUCTS: '/catalogue/products',
  CATEGORIES: '/catalogue/categories',
  BRANDS: '/catalogue/brands',
  BARCODE: '/catalogue/barcode',
  STOCK_OVERVIEW: '/inventory/overview',
  STOCK_LEDGER: '/inventory/ledger',
  STOCK_ADJUSTMENTS: '/inventory/adjustments',
  LOW_STOCK: '/inventory/low-stock',
  STOCK_TRANSFERS: '/inventory/transfers',
  PURCHASE_ORDERS: '/purchases/orders',
  PURCHASE_INVOICES: '/purchases/invoices',
  PURCHASE_RETURNS: '/purchases/returns',
  CUSTOMERS: '/parties/customers',
  CUSTOMER_PROFILES: '/parties/customer-profiles',
  CUSTOMER_KHATA: '/parties/khata',
  SUPPLIERS: '/parties/suppliers',
  SUPPLIER_PROFILES: '/parties/supplier-profiles',
  EXPENSES: '/finance/expenses',
  CASH_MANAGEMENT: '/finance/cash',
  DAY_CLOSING: '/finance/day-closing',
  REPORT_SALES: '/reports/sales',
  REPORT_PROFIT: '/reports/profit',
  REPORT_INVENTORY: '/reports/inventory',
  REPORT_GST: '/reports/gst',
  REPORT_CUSTOMERS: '/reports/customers',
  REPORT_SUPPLIERS: '/reports/suppliers',
  USERS: '/admin/users',
  TERMINALS: '/admin/terminals',
  STORE_SETTINGS: '/admin/store',
  HARDWARE: '/admin/hardware',
  BACKUP_SYNC: '/admin/backup',
} as const;

export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'upi', label: 'UPI' },
  { value: 'wallet', label: 'Wallet' },
  { value: 'credit', label: 'Credit / Khata' },
  { value: 'split', label: 'Split Payment' },
];

export const GST_RATES = [0, 5, 12, 18, 28];

export const EXPENSE_CATEGORIES = [
  'Rent',
  'Utilities',
  'Salaries',
  'Transport',
  'Packaging',
  'Miscellaneous',
];
