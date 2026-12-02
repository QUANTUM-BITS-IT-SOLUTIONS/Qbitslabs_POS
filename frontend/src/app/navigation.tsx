import {
  LayoutDashboard,
  ShoppingCart,
  ReceiptText,
  Undo2,
  PauseCircle,
  Package,
  Tags,
  Boxes,
  AlertTriangle,
  ShoppingBag,
  FileText,
  Users,
  Wallet,
  CalendarCheck,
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

// Core POS navigation for this build.
export const navigation: NavGroup[] = [
  {
    label: 'Dashboard',
    items: [{ label: 'Overview', path: '/', icon: LayoutDashboard }],
  },
  {
    label: 'Sales',
    items: [
      { label: 'POS Billing', path: '/pos', icon: ShoppingCart },
      { label: 'Sales History', path: '/sales/history', icon: ReceiptText },
      { label: 'Returns & Refunds', path: '/sales/returns', icon: Undo2 },
      { label: 'Held Bills', path: '/sales/held', icon: PauseCircle },
    ],
  },
  {
    label: 'Catalogue',
    items: [
      { label: 'Products', path: '/catalogue/products', icon: Package },
      { label: 'Categories', path: '/catalogue/categories', icon: Tags },
    ],
  },
  {
    label: 'Inventory',
    items: [
      { label: 'Stock Overview', path: '/inventory/overview', icon: Boxes },
      { label: 'Low Stock', path: '/inventory/low-stock', icon: AlertTriangle },
    ],
  },
  {
    label: 'Purchases',
    items: [
      { label: 'Purchase Orders', path: '/purchases/orders', icon: ShoppingBag },
      { label: 'Purchase Invoices', path: '/purchases/invoices', icon: FileText },
    ],
  },
  {
    label: 'Parties',
    items: [{ label: 'Customers', path: '/parties/customers', icon: Users }],
  },
  {
    label: 'Finance',
    items: [
      { label: 'Expenses', path: '/finance/expenses', icon: Wallet },
      { label: 'Day Closing', path: '/finance/day-closing', icon: CalendarCheck },
    ],
  },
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
