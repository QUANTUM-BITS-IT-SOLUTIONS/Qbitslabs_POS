import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/layouts/AppLayout';
import { LoginPage } from '@/pages/LoginPage';
import { useAuthStore } from '@/stores/authStore';
import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { PosPage } from '@/pages/pos/PosPage';
import { SalesHistoryPage } from '@/pages/sales/SalesHistoryPage';
import { SalesReturnsPage } from '@/pages/sales/SalesReturnsPage';
import { HeldBillsPage } from '@/pages/sales/HeldBillsPage';
import { ProductsPage } from '@/pages/catalogue/ProductsPage';
import { CategoriesPage } from '@/pages/catalogue/CategoriesPage';
import { StockOverviewPage } from '@/pages/inventory/StockOverviewPage';
import { LowStockPage } from '@/pages/inventory/LowStockPage';
import { PurchaseOrdersPage } from '@/pages/purchases/PurchaseOrdersPage';
import { PurchaseInvoicesPage } from '@/pages/purchases/PurchaseInvoicesPage';
import { CustomersPage } from '@/pages/parties/CustomersPage';
import { CustomerDetailPage } from '@/pages/parties/CustomerDetailPage';
import { ExpensesPage } from '@/pages/finance/ExpensesPage';
import { DayClosingPage } from '@/pages/finance/DayClosingPage';

// Core POS build — billing, catalogue, stock, purchases, expenses,
// day closing and customers. Other modules remain in the codebase
// but are not routed in this build.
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
        <Route path="inventory/overview" element={<StockOverviewPage />} />
        <Route path="inventory/low-stock" element={<LowStockPage />} />
        <Route path="purchases/orders" element={<PurchaseOrdersPage />} />
        <Route path="purchases/invoices" element={<PurchaseInvoicesPage />} />
        <Route path="parties/customers" element={<CustomersPage />} />
        <Route path="parties/customers/:id" element={<CustomerDetailPage />} />
        <Route path="finance/expenses" element={<ExpensesPage />} />
        <Route path="finance/day-closing" element={<DayClosingPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
