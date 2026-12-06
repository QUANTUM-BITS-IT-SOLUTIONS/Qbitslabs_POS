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
  RefundService,
  ReportService,
  SupplierService,
} from './interfaces';
import { httpAdminService } from './http/adminService';
import { httpAuthService } from './http/authService';
import { httpBrandService, httpCategoryService } from './http/catalogueService';
import { httpCustomerService, httpSupplierService } from './http/partyService';
import { httpFinanceService } from './http/financeService';
import { httpInventoryService } from './http/inventoryService';
import { httpInvoiceService } from './http/invoiceService';
import { httpProductService } from './http/productService';
import { httpPurchaseService } from './http/purchaseService';
import { httpRefundService } from './http/refundService';
import { httpReportService } from './http/reportService';

// Single entry point — every domain is backed by the live Qbitslabs API
// (VITE_API_URL). There is no mock/demo fallback.
export const services = {
  auth: httpAuthService as AuthService,
  products: httpProductService as ProductService,
  categories: httpCategoryService as CategoryService,
  brands: httpBrandService as BrandService,
  invoices: httpInvoiceService as InvoiceService,
  refunds: httpRefundService as RefundService,
  inventory: httpInventoryService as InventoryService,
  customers: httpCustomerService as CustomerService,
  suppliers: httpSupplierService as SupplierService,
  purchases: httpPurchaseService as PurchaseService,
  finance: httpFinanceService as FinanceService,
  reports: httpReportService as ReportService,
  admin: httpAdminService as AdminService,
} as const;

export type Services = typeof services;
