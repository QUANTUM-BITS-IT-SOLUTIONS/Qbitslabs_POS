# Qbitslabs POS — Frontend Conventions (Phase 1)

You are building pages for Qbitslabs POS, a web retail POS app (React 19 + TS + Vite + Tailwind 3 + shadcn-style UI + Zustand + TanStack Table + Recharts). ALL data is local mock/demo data — never claim real transactions.

## Golden rules

1. **Never hardcode business data in components.** All data comes from `services` (`@/services`) or Zustand stores (`@/stores`).
2. **Pages are default-exported components** named `XxxPage`.
3. Wrap every page's content in `<div className="page-container">` and start with `<PageHeader title="..." description="..." actions={...} />` from `@/components/common/PageHeader` (it already shows a "Demo data" badge).
4. After any mock-service mutation, the global data version bumps automatically — to re-fetch, depend on `useDataVersion()` from `@/stores/dataStore` in your `useEffect`.
5. Use `toast` from `@/stores/uiStore` for success/error feedback. Use `ConfirmDialog` from `@/components/common/ConfirmDialog` for destructive actions.
6. Use `DataTable` (TanStack wrapper) for tabular data, `SearchInput`, `DateRangePicker`, `StatCard`/`MoneyStat`, `EmptyState`, `ProductImage` from `@/components/common/*`.
7. Format money with `formatCurrency`, dates with `formatDate`/`formatDateTime`, qty with `formatQty` from `@/lib/utils`.
8. Charts: Recharts (`ResponsiveContainer`, `LineChart`/`AreaChart`/`BarChart`/`PieChart`). Keep them clean, single accent color `hsl(var(--primary))` or tailwind `blue-600`, muted grid.
9. Forms: React Hook Form + Zod where a real form is needed; otherwise controlled inputs are fine. Validate required fields and show errors inline.
10. Type-only imports from `@/shared`. Icons from `lucide-react`.
11. No `any` unless unavoidable. No dead navigation — every control must do something real (filter, sort, navigate, mutate mock state).
12. Desktop-first, min 1366×768. Avoid horizontal overflow; use `overflow-x-auto` where needed.
13. Do NOT create new files outside your assigned list. Do NOT edit shared infra files (services, stores, ui components, layouts). If something is missing, compose from what exists.

## Available services (`import { services } from '@/services'`)

- `services.products.list({search,categoryId,brandId,status,lowStock,page,pageSize,sortBy,sortDir})` → `{items,total,page,pageSize}`; `.getById`, `.getByBarcode`, `.search(term,limit)`, `.create`, `.update`, `.remove`, `.all()`
- `services.categories.list()/.create/.update/.remove`; `services.brands` same shape
- `services.invoices.listSales({search,from,to,status,page,pageSize})`, `.getById`, `.getHeldBills()`, `.holdBill(input)`, `.resumeHeldBill(id)` (removes from held), `.deleteHeldBill(id)`, `.completeSale(input)`, `.returnSale(origId, lines:[{lineId,quantity}], reason)`
- `services.inventory.stockOverview({search,categoryId,status,page})`, `.ledger({productId,type,from,to,page})`, `.adjust({productId,quantity,reason})`, `.lowStock()`, `.transfers()`, `.createTransfer(input)`, `.receiveTransfer(id)`, `.valuation()`
- `services.customers.list({search,page})`, `.getById`, `.create`, `.update`, `.khata(customerId)`, `.addKhataEntry(customerId,{type:'credit'|'payment',amount,description,referenceId?})`
- `services.suppliers.list/getById/create/update`
- `services.purchases.orders({status,page})`, `.createOrder(input)`, `.invoices({page})`, `.receiveGoods(orderId)`, `.returns()`, `.createReturn(invoiceId, lines)`
- `services.finance.expenses({category,from,to,page})`, `.addExpense(input)`, `.cashMovements(date?)`, `.openingCash(date)`, `.setOpeningCash(date,amount)`, `.dayClosing(date?)`, `.closeDay({date,actualCash,closedBy})`
- `services.reports.salesSummary(from,to)` → `{metrics,trend,paymentBreakdown,categorySales,topProducts,recentTransactions}`; `.profitSummary`, `.inventoryReport()`, `.gstReport(from,to)`, `.customerReport()`, `.supplierReport()`
- `services.admin.users()/.roles()/.terminals()/.stores()/.notifications()/.markNotificationRead(id)`

## Key types (from `@/shared`)

`Product, Category, Brand, Customer, Supplier, Invoice, InvoiceLine, PaymentSplit, PaymentMethod, StockMovement, StockTransfer, PurchaseOrder, Expense, CashMovement, DayClosing, KhataEntry, User, Role, Terminal, Store, Notification, DateRange, DashboardMetrics, SalesPoint, PaymentBreakdown, CategorySales, TopProduct, ID, Money`. Constants: `PAYMENT_METHODS, GST_RATES, EXPENSE_CATEGORIES, DEFAULT_STORE_ID`.

## Stores

- `usePosStore` (src/stores/posStore.ts): `lines, customer, billDiscount, paymentMethod, splits, lastInvoice, addProduct(p,qty?,weight?), updateQuantity(key,qty), updateWeight(key,kg), setLineDiscount(key,amt), removeLine(key), setBillDiscount(n), clear(), setCustomer(c), setPaymentMethod(m), setSplits(s), holdBill(), completeSale(), loadHeldBill(lines,customer)`; helper `computeTotals(lines,billDiscount)` → `{subtotal,discountTotal,taxable,taxTotal,grandTotal,lineCount,itemCount}`
- `useAuthStore`: `user, terminalId`
- `useUiStore`: sidebar/toasts; `toast.success/error/warning/info(title, desc?)`
- `useDataVersion()`: number, bump on any mock mutation

## UI components (`@/components/ui/*`)

button (variants: default/destructive/outline/secondary/ghost/link; sizes sm/default/lg/icon; `loading` prop), input, textarea, label, card (+Header/Title/Description/Content/Footer), badge (variants incl. success/warning/info/destructive/secondary/outline), skeleton, dialog (+Header/Footer/Title/Description), dropdown-menu (full radix API), select, tabs, popover, tooltip (+Provider), switch, checkbox, separator, scroll-area, avatar.

## Patterns

- Async load: `useEffect(() => { let live=true; services.x.y().then(d => live && setD(d)); return ()=>{live=false} }, [deps..., useDataVersion()])` — show `Skeleton`/`DataTable loading` while `loading` state true.
- Money cells: `formatCurrency(v)` right-aligned `tabular-nums`.
- Status badges: map status → badge variant (completed→success, held/pending→warning, cancelled/returned→destructive or secondary, active→success, inactive→secondary, out_of_stock→destructive, low_stock→warning, online→success, offline→destructive, maintenance→warning).
- Every list page: search + filters + paginated DataTable + "New/Add" button opening a Dialog form.
- Detail pages: `useParams()` + `services.x.getById` + back button (`useNavigate(-1)` or Link to parent).
- Print-friendly: give report/receipt containers an `id` and use `printElement(id)` from `@/lib/utils`.
- CSV export demo: `downloadCSV(filename, rows)` from `@/lib/utils`.
