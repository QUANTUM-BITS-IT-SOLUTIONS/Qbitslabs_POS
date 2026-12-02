import type {
  AdminService,
  AuthService,
  BrandService,
  CategoryService,
  CustomerService,
  FinanceService,
  InventoryService,
  InvoiceService,
  ProductService,
  PurchaseService,
  ReportService,
  SupplierService,
} from './interfaces';
import { API_ENABLED } from '@/lib/api';
import { mockAdminService } from './mock/adminService';
import { mockAuthService } from './mock/authService';
import { mockBrandService, mockCategoryService } from './mock/catalogueService';
import { mockCustomerService, mockSupplierService } from './mock/partyService';
import { mockFinanceService } from './mock/financeService';
import { mockInventoryService } from './mock/inventoryService';
import { mockInvoiceService } from './mock/invoiceService';
import { mockProductService } from './mock/productService';
import { mockPurchaseService } from './mock/purchaseService';
import { mockReportService } from './mock/reportService';
import { httpAdminService } from './http/adminService';
import { httpAuthService } from './http/authService';
import { httpBrandService, httpCategoryService } from './http/catalogueService';
import { httpCustomerService, httpSupplierService } from './http/partyService';
import { httpFinanceService } from './http/financeService';
import { httpInventoryService } from './http/inventoryService';
import { httpInvoiceService } from './http/invoiceService';
import { httpProductService } from './http/productService';
import { httpPurchaseService } from './http/purchaseService';

// Single entry point. When VITE_API_URL is configured, every domain uses its
// HTTP-backed service; otherwise deterministic mocks are used. A few methods
// without backend endpoints yet (notifications, cash/day closing, reports)
// delegate to mocks inside the HTTP implementations.
export const services = {
  auth: (API_ENABLED ? httpAuthService : mockAuthService) as AuthService,
  products: (API_ENABLED ? httpProductService : mockProductService) as ProductService,
  categories: (API_ENABLED ? httpCategoryService : mockCategoryService) as CategoryService,
  brands: (API_ENABLED ? httpBrandService : mockBrandService) as BrandService,
  invoices: (API_ENABLED ? httpInvoiceService : mockInvoiceService) as InvoiceService,
  inventory: (API_ENABLED ? httpInventoryService : mockInventoryService) as InventoryService,
  customers: (API_ENABLED ? httpCustomerService : mockCustomerService) as CustomerService,
  suppliers: (API_ENABLED ? httpSupplierService : mockSupplierService) as SupplierService,
  purchases: (API_ENABLED ? httpPurchaseService : mockPurchaseService) as PurchaseService,
  finance: (API_ENABLED ? httpFinanceService : mockFinanceService) as FinanceService,
  reports: mockReportService as ReportService,
  admin: (API_ENABLED ? httpAdminService : mockAdminService) as AdminService,
} as const;

export type Services = typeof services;
