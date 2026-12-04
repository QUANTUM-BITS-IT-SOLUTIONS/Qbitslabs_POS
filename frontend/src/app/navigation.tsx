import {
  LayoutDashboard,
  ShoppingCart,
  ReceiptText,
  Undo2,
  PauseCircle,
  Package,
  Tags,
  Barcode,
  Award,
  Boxes,
  ArrowLeftRight,
  ClipboardList,
  AlertTriangle,
  ShoppingBag,
  FileText,
  RotateCcw,
  Truck,
  Users,
  BookOpen,
  Wallet,
  Banknote,
  CalendarCheck,
  BarChart3,
  PieChart,
  FileSpreadsheet,
  TrendingUp,
  UserCog,
  MonitorSmartphone,
  Store,
  HardDrive,
  Settings,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

// Enterprise navigation — grouped by business function.
export const navigation: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ label: 'Dashboard', path: '/', icon: LayoutDashboard }],
  },
  {
    label: 'Point of Sale',
    items: [
      { label: 'POS Billing', path: '/pos', icon: ShoppingCart },
      { label: 'Sales History', path: '/sales/history', icon: ReceiptText },
      { label: 'Returns & Refunds', path: '/sales/returns', icon: Undo2 },
      { label: 'Held Bills', path: '/sales/held', icon: PauseCircle },
    ],
  },
  {
    label: 'Products & Inventory',
    items: [
      { label: 'Products', path: '/catalogue/products', icon: Package },
      { label: 'Categories', path: '/catalogue/categories', icon: Tags },
      { label: 'Brands', path: '/catalogue/brands', icon: Award },
      { label: 'Barcodes', path: '/catalogue/barcodes', icon: Barcode },
      { label: 'Stock Overview', path: '/inventory/overview', icon: Boxes },
      { label: 'Stock Ledger', path: '/inventory/ledger', icon: ClipboardList },
      { label: 'Stock Adjustments', path: '/inventory/adjustments', icon: ArrowLeftRight },
      { label: 'Stock Transfers', path: '/inventory/transfers', icon: Truck },
      { label: 'Stock Counts', path: '/inventory/stock-counts', icon: ClipboardList },
      { label: 'Low Stock', path: '/inventory/low-stock', icon: AlertTriangle },
    ],
  },
  {
    label: 'Purchases & Suppliers',
    items: [
      { label: 'Purchase Orders', path: '/purchases/orders', icon: ShoppingBag },
      { label: 'Purchase Invoices', path: '/purchases/invoices', icon: FileText },
      { label: 'Purchase Returns', path: '/purchases/returns', icon: RotateCcw },
      { label: 'Suppliers', path: '/parties/suppliers', icon: Truck },
    ],
  },
  {
    label: 'Customers & Loyalty',
    items: [
      { label: 'Customers', path: '/parties/customers', icon: Users },
      { label: 'Customer Khata', path: '/parties/khata', icon: BookOpen },
    ],
  },
  {
    label: 'Finance',
    items: [
      { label: 'Expenses', path: '/finance/expenses', icon: Wallet },
      { label: 'Cash Management', path: '/finance/cash', icon: Banknote },
      { label: 'Day Closing', path: '/finance/day-closing', icon: CalendarCheck },
    ],
  },
  {
    label: 'Reports & Analytics',
    items: [
      { label: 'Analytics', path: '/reports/analytics', icon: BarChart3 },
      { label: 'Sales Report', path: '/reports/sales', icon: PieChart },
      { label: 'Inventory Report', path: '/reports/inventory', icon: Boxes },
      { label: 'GST Report', path: '/reports/gst', icon: FileSpreadsheet },
      { label: 'Profit Report', path: '/reports/profit', icon: TrendingUp },
      { label: 'Customer Report', path: '/reports/customers', icon: Users },
      { label: 'Supplier Report', path: '/reports/suppliers', icon: Truck },
    ],
  },
  {
    label: 'Administration',
    items: [
      { label: 'Users & Roles', path: '/admin/users', icon: UserCog },
      { label: 'Terminals', path: '/admin/terminals', icon: MonitorSmartphone },
      { label: 'Backup & Sync', path: '/admin/backup', icon: HardDrive },
    ],
  },
  {
    label: 'Settings',
    items: [
      { label: 'Store Settings', path: '/admin/store', icon: Store },
      { label: 'Hardware Settings', path: '/admin/hardware', icon: Settings },
    ],
  },
];

// Frequently used modules pinned above the groups for one-click access.
export const quickAccess: NavItem[] = [
  { label: 'POS Billing', path: '/pos', icon: ShoppingCart },
  { label: 'Dashboard', path: '/', icon: LayoutDashboard },
];

export function findNavLabel(pathname: string): { group: string; label: string } | null {
  for (const g of navigation) {
    for (const item of g.items) {
      if (item.path === pathname) return { group: g.label, label: item.label };
      if (item.path !== '/' && pathname.startsWith(item.path + '/'))
        return { group: g.label, label: item.label };
    }
  }
  return null;
}
