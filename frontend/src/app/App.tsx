import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/layouts/AppLayout';
import { LoginPage } from '@/pages/LoginPage';
import { useAuthStore } from '@/stores/authStore';
import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { AnalyticsPage } from '@/pages/dashboard/AnalyticsPage';
import { PosPage } from '@/pages/pos/PosPage';
import { SalesHistoryPage } from '@/pages/sales/SalesHistoryPage';
import { SalesReturnsPage } from '@/pages/sales/SalesReturnsPage';
import { HeldBillsPage } from '@/pages/sales/HeldBillsPage';
import { ProductsPage } from '@/pages/catalogue/ProductsPage';
import { CategoriesPage } from '@/pages/catalogue/CategoriesPage';
import { BrandsPage } from '@/pages/catalogue/BrandsPage';
import { BarcodePage } from '@/pages/catalogue/BarcodePage';
import { StockOverviewPage } from '@/pages/inventory/StockOverviewPage';
import { StockLedgerPage } from '@/pages/inventory/StockLedgerPage';
import { StockAdjustmentsPage } from '@/pages/inventory/StockAdjustmentsPage';
import { StockTransfersPage } from '@/pages/inventory/StockTransfersPage';
import { StockCountsPage } from '@/pages/inventory/StockCountsPage';
import { LowStockPage } from '@/pages/inventory/LowStockPage';
import { PurchaseOrdersPage } from '@/pages/purchases/PurchaseOrdersPage';
import { PurchaseInvoicesPage } from '@/pages/purchases/PurchaseInvoicesPage';
import { PurchaseReturnsPage } from '@/pages/purchases/PurchaseReturnsPage';
import { CustomersPage } from '@/pages/parties/CustomersPage';
import { CustomerDetailPage } from '@/pages/parties/CustomerDetailPage';
import { CustomerKhataPage } from '@/pages/parties/CustomerKhataPage';
import { SuppliersPage } from '@/pages/parties/SuppliersPage';
import { SupplierDetailPage } from '@/pages/parties/SupplierDetailPage';
import { ExpensesPage } from '@/pages/finance/ExpensesPage';
import { CashManagementPage } from '@/pages/finance/CashManagementPage';
import { DayClosingPage } from '@/pages/finance/DayClosingPage';
import { SalesReportPage } from '@/pages/reports/SalesReportPage';
import { InventoryReportPage } from '@/pages/reports/InventoryReportPage';
import { GstReportPage } from '@/pages/reports/GstReportPage';
import { ProfitReportPage } from '@/pages/reports/ProfitReportPage';
import { CustomerReportPage } from '@/pages/reports/CustomerReportPage';
import { SupplierReportPage } from '@/pages/reports/SupplierReportPage';
import { UsersPage } from '@/pages/admin/UsersPage';
import { TerminalsPage } from '@/pages/admin/TerminalsPage';
import { StoreSettingsPage } from '@/pages/admin/StoreSettingsPage';
import { HardwareSettingsPage } from '@/pages/admin/HardwareSettingsPage';
import { BackupSyncPage } from '@/pages/admin/BackupSyncPage';

export default function App() {
  const user = useAuthStore((s) => s.user);
  if (!user) return <LoginPage />;

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="pos" element={<PosPage />} />
        <Route path="sales/history" element={<SalesHistoryPage />} />
        <Route path="sales/returns" element={<SalesReturnsPage />} />
        <Route path="sales/held" element={<HeldBillsPage />} />
        <Route path="catalogue/products" element={<ProductsPage />} />
        <Route path="catalogue/categories" element={<CategoriesPage />} />
        <Route path="catalogue/brands" element={<BrandsPage />} />
        <Route path="catalogue/barcodes" element={<BarcodePage />} />
        <Route path="inventory/overview" element={<StockOverviewPage />} />
        <Route path="inventory/ledger" element={<StockLedgerPage />} />
        <Route path="inventory/adjustments" element={<StockAdjustmentsPage />} />
        <Route path="inventory/transfers" element={<StockTransfersPage />} />
        <Route path="inventory/stock-counts" element={<StockCountsPage />} />
        <Route path="inventory/low-stock" element={<LowStockPage />} />
        <Route path="purchases/orders" element={<PurchaseOrdersPage />} />
        <Route path="purchases/invoices" element={<PurchaseInvoicesPage />} />
        <Route path="purchases/returns" element={<PurchaseReturnsPage />} />
        <Route path="parties/customers" element={<CustomersPage />} />
        <Route path="parties/customers/:id" element={<CustomerDetailPage />} />
        <Route path="parties/khata" element={<CustomerKhataPage />} />
        <Route path="parties/suppliers" element={<SuppliersPage />} />
        <Route path="parties/suppliers/:id" element={<SupplierDetailPage />} />
        <Route path="finance/expenses" element={<ExpensesPage />} />
        <Route path="finance/cash" element={<CashManagementPage />} />
        <Route path="finance/day-closing" element={<DayClosingPage />} />
        <Route path="reports/analytics" element={<AnalyticsPage />} />
        <Route path="reports/sales" element={<SalesReportPage />} />
        <Route path="reports/inventory" element={<InventoryReportPage />} />
        <Route path="reports/gst" element={<GstReportPage />} />
        <Route path="reports/profit" element={<ProfitReportPage />} />
        <Route path="reports/customers" element={<CustomerReportPage />} />
        <Route path="reports/suppliers" element={<SupplierReportPage />} />
        <Route path="admin/users" element={<UsersPage />} />
        <Route path="admin/terminals" element={<TerminalsPage />} />
        <Route path="admin/store" element={<StoreSettingsPage />} />
        <Route path="admin/hardware" element={<HardwareSettingsPage />} />
        <Route path="admin/backup" element={<BackupSyncPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
