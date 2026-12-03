# REYNAV POS

Premium retail **Point of Sale & Retail Management** web application by **Qbits** —
dry fruits, chocolates, mithai & gifting store.

> React 19 + Vite frontend · NestJS 11 + Prisma 6 + PostgreSQL backend · Supabase-ready.
> **Fully API-driven** — no mock/demo layer. Every screen reads and writes through the
> REST API; the database is seeded with a real dry-fruit & chocolate catalogue.

---

## 1. Architecture overview

```
┌────────────────────────────────────────────────────────────────────┐
│                         REYNAV POS                                │
│                                                                    │
│   ┌────────────────────────────────────────────────────────────┐   │
│   │              React 19 + TypeScript + Vite                  │   │
│   │                                                            │   │
│   │  Routed screens (16) · unrouted module pages · charts      │   │
│   │                                                            │   │
│   │  pages/ ──► components/ (ui primitives + common widgets)   │   │
│   │     │                                                      │   │
│   │     ├──► stores/   zustand: auth · ui · data · pos(cart)   │   │
│   │     └──► services/ typed domain contracts                  │   │
│   │              │                                             │   │
│   │              ▼  HTTP only (VITE_API_URL required)          │   │
│   │         lib/api.ts — fetch client, JWT, auto-refresh 401   │   │
│   └──────────────────────────┬─────────────────────────────────┘   │
└──────────────────────────────┼─────────────────────────────────────┘
                               ▼  /api/v1  (Bearer JWT)
   ┌────────────────────────────────────────────────────────────┐
   │              NestJS 11 backend  (backend/src)               │
   │                                                            │
   │  main.ts → AppModule → 29 feature modules                  │
   │  global guards: JwtAuthGuard + PermissionsGuard            │
   │  global filter: AllExceptionsFilter (consistent errors)    │
   │  Swagger docs at /api/docs                                 │
   └──────────────────────────┬─────────────────────────────────┘
                              ▼
              PostgreSQL (Supabase pooler) — database/schema.prisma
              40 models · versioned SQL migrations · prisma/seed.ts
```

**Runs as:** browser web app — `npm run dev` locally, static build on any host.
Backend is a standalone Node process; frontend is a static SPA (`HashRouter`).

---

## 2. Tech stack

| Layer      | Technology              | Purpose                                        |
| ---------- | ----------------------- | ---------------------------------------------- |
| UI         | React 19 + TypeScript   | Component model, strict typing                 |
| Build      | Vite 6                  | Fast dev server + optimized static build       |
| Styling    | Tailwind 3 + Radix UI   | Token-driven theme, accessible primitives      |
| State      | Zustand 5               | Cart, toasts, auth session, data versioning    |
| Routing    | React Router 7          | `HashRouter` — works on any static host        |
| Tables     | TanStack Table 8        | Sortable/filterable/paginated grids            |
| Charts     | Recharts 2              | Dashboard visualizations                       |
| API client | fetch (`lib/api.ts`)    | Typed envelope unwrap, JWT refresh on 401      |
| Backend    | NestJS 11               | REST modules, guards, Swagger, versioning      |
| ORM        | Prisma 6                | Schema in `database/`, client in `backend/`    |
| Database   | PostgreSQL              | Local or Supabase (free tier OK)               |
| Auth       | JWT + bcrypt            | Access + refresh tokens, RBAC roles/permissions|
| Tests      | Vitest + RTL / Jest     | 19 frontend tests · backend spec suite         |
| Format     | Prettier 3              | Consistent code style                          |

---

## 3. Repository structure

Three standalone projects — each has its own `package.json`, `node_modules`, lockfile.
`cd` into the folder you need.

```
Qbitslabs_POS/
│
├── frontend/                     # @qbitslabs/frontend — React SPA
│   ├── index.html                # favicon → /Favicon.png
│   ├── .env                      # VITE_API_URL=http://localhost:3000/api/v1
│   ├── vite.config.ts  vitest.config.ts  tailwind.config.ts  eslint.config.js
│   ├── package.json  tsconfig*.json
│   │
│   └── src/
│       ├── main.tsx              # entry: providers + HashRouter + routes
│       ├── styles/index.css      # design tokens (forest green / ivory theme)
│       │
│       ├── app/                  # routing & navigation
│       │   ├── App.tsx           # route table (16 routed screens)
│       │   ├── navigation.tsx    # sidebar nav model (groups + items)
│       │   └── App.test.tsx      # route smoke tests
│       │
│       ├── layouts/              # App shell
│       │   ├── AppLayout.tsx     # sidebar + header + <Outlet/>
│       │   ├── Sidebar.tsx       # nav groups, store switcher
│       │   └── Header.tsx        # search, notifications, terminal chip, user menu
│       │
│       ├── pages/                # screen components (see §4)
│       │   ├── LoginPage.tsx
│       │   ├── dashboard/        # DashboardPage · AnalyticsPage(unrouted)
│       │   ├── pos/              # PosPage — billing screen
│       │   ├── sales/            # SalesHistory · SalesReturns · HeldBills
│       │   ├── catalogue/        # Products · Categories · Brands · Barcode
│       │   ├── inventory/        # StockOverview · LowStock · Ledger · Adjustments · Transfers
│       │   ├── purchases/        # PurchaseOrders · PurchaseInvoices · PurchaseReturns
│       │   ├── parties/          # Customers · CustomerDetail · Khata · Profiles · Suppliers…
│       │   ├── finance/          # Expenses · DayClosing · CashManagement
│       │   ├── reports/          # Sales · Profit · GST · Inventory · Customer · Supplier
│       │   └── admin/            # Users · Terminals · StoreSettings · Hardware · BackupSync
│       │
│       ├── components/
│       │   ├── ui/               # 18 primitives (button, dialog, select, table, badge…)
│       │   └── common/           # PageHeader · DataTable · StatCard · EmptyState ·
│       │                         # SearchInput · DateRangePicker · ConfirmDialog · Toaster
│       │
│       ├── stores/               # zustand stores
│       │   ├── authStore.ts      # user, terminalId, login/logout state
│       │   ├── uiStore.ts        # toasts, sidebar collapse
│       │   ├── dataStore.ts      # dataVersion — bumped after mutations to refetch
│       │   └── posStore.ts       # cart lines, totals, GST, held bills, checkout
│       │
│       ├── services/             # domain layer — the only way pages talk to data
│       │   ├── interfaces.ts     # TypeScript contracts for every domain service
│       │   ├── index.ts          # exports `services` — HTTP implementations only
│       │   └── http/             # one file per domain + mappers.ts (API→domain)
│       │       ├── authService · adminService · productService · catalogueService
│       │       ├── partyService · purchaseService · invoiceService · inventoryService
│       │       ├── financeService · reportService · mappers
│       │
│       ├── lib/
│       │   ├── api.ts            # fetch client: base URL, envelope unwrap,
│       │   │                     # Bearer token, refresh-on-401, qs() helper
│       │   ├── apiHooks.ts       # react-query style helpers
│       │   ├── receipt.ts        # 80mm thermal receipt HTML/print
│       │   ├── utils.ts          # currency/date/qty formatting, cn()
│       │   └── chartTheme.ts     # Recharts theme tokens
│       │
│       ├── shared/types.ts       # domain types (Product, Sale, Invoice, Customer…)
│       └── test/setup.ts         # vitest DOM setup
│
├── backend/                      # @qbitslabs/backend — NestJS REST API
│   ├── .env                      # DATABASE_URL, JWT_SECRET, PORT, CORS_ORIGINS
│   ├── src/
│   │   ├── main.ts               # bootstrap: prefix /api/v1, CORS, Swagger, pipes
│   │   ├── app.module.ts         # root module — imports all 29 feature modules
│   │   ├── prisma/               # PrismaService (global) + seed runner
│   │   ├── common/               # guards (jwt-auth, permissions) · filters · decorators
│   │   └── modules/              # 29 feature modules (see §5)
│   ├── prisma/seed.ts            # dev seed — roles, users, catalogue, 33 products
│   └── dist/                     # tsc build output (gitignored)
│
└── database/                     # @qbitslabs/database — PostgreSQL schema
    ├── schema.prisma             # 40 models — single source of truth
    ├── migrations/0001_init/     # versioned SQL baseline
    └── package.json              # prisma tooling scripts
```

---

## 4. Frontend screens

### Routed (reachable via sidebar / URL)

| Module      | Route                              | Page                  | Purpose |
| ----------- | ---------------------------------- | --------------------- | ------- |
| Auth        | `/login`                           | `LoginPage`           | JWT sign-in |
| Dashboard   | `/`                                | `DashboardPage`       | Sales summary, trend chart, recent invoices |
| Sales       | `/pos`                             | `PosPage`             | Billing — search/grid, cart, GST, payments, receipt |
|             | `/sales/history`                   | `SalesHistoryPage`    | Invoice list, detail, returns entry |
|             | `/sales/returns`                   | `SalesReturnsPage`    | Process sales returns |
|             | `/sales/held`                      | `HeldBillsPage`       | Parked bills — resume/complete |
| Catalogue   | `/catalogue/products`              | `ProductsPage`        | Product CRUD, filters, low-stock flag |
|             | `/catalogue/categories`            | `CategoriesPage`      | Category management |
| Inventory   | `/inventory/overview`              | `StockOverviewPage`   | Stock levels per product/store |
|             | `/inventory/low-stock`             | `LowStockPage`        | Below-minimum alerts |
| Purchases   | `/purchases/orders`                | `PurchaseOrdersPage`  | PO create/approve/receive |
|             | `/purchases/invoices`              | `PurchaseInvoicesPage`| Purchase bills, supplier ledger |
| Parties     | `/parties/customers`               | `CustomersPage`       | Customer list + create |
|             | `/parties/customers/:id`           | `CustomerDetailPage`  | Profile, purchases, ledger |
| Finance     | `/finance/expenses`                | `ExpensesPage`        | Expense entry by category |
|             | `/finance/day-closing`             | `DayClosingPage`      | Opening cash, expected vs actual, close day |

### Present but not routed (re-enable via `navigation.tsx` + `App.tsx`)

`AnalyticsPage` · `BarcodePage` · `BrandsPage` · `CashManagementPage` ·
`StockLedgerPage` · `StockAdjustmentsPage` · `StockTransfersPage` ·
`PurchaseReturnsPage` · `CustomerKhataPage` · `CustomerProfilesPage` ·
`SupplierProfilesPage` · `SupplierDetailPage` · `SuppliersPage` ·
all six `reports/*Page` · all five `admin/*Page`.

> These pages are fully built and API-wired — they just aren't in the route
table yet. Add a `<Route>` + nav item to expose them.

---

## 5. Backend modules (`backend/src/modules/`)

29 NestJS modules — each follows `*.module.ts / *.controller.ts / *.service.ts / dto/`:

| Domain        | Modules                                                        |
| ------------- | -------------------------------------------------------------- |
| Platform      | `health` (liveness) · `settings` (key-value app config)        |
| Auth & access | `auth` (login/refresh/logout/me) · `users` · `roles` · `permissions` |
| Org           | `stores` · `branches`(via stores) · `terminals`                |
| Catalogue     | `categories` · `brands` · `units` · `tax-profiles` · `products` · `barcodes` |
| Sales         | `sales` (invoices, payments, held bills) · `returns`           |
| Inventory     | `inventory` (stock balances/movements) · `purchases` (POs, invoices, returns) |
| Parties       | `customers` · `customer-ledger` · `suppliers` · `supplier-ledger` |
| Finance       | `expenses` · `cash` (day summary, opening, close, movements) · `notifications` (low-stock alerts) |
| Ops           | `reports` (sales/profit/inventory/GST/customer/supplier) · `audit-logs` · `sync` (offline event queue) |

**Cross-cutting:**
- `common/guards/jwt-auth.guard.ts` — Bearer JWT → `AuthUser` (id, email, storeId, permissions)
- `common/guards/permissions.guard.ts` — `@RequirePermission('sales:write')` decorators
- `common/filters/all-exceptions.filter.ts` — uniform `{ statusCode, message, error, path, timestamp }`
- Global prefix `/api/v1`, Swagger at `/api/docs`

---

## 6. Database (`database/schema.prisma` — 40 models)

| Group        | Models |
| ------------ | ------ |
| Org          | `Store` `Branch` `Terminal` |
| Access       | `Role` `Permission` `RolePermission` `User` `UserRole` `Session` |
| Catalogue    | `Category` `Brand` `Unit` `TaxProfile` `Product` `Barcode` |
| Stock        | `StockBalance` `StockMovement` `StockAdjustment` `StockTransfer` `StockTransferItem` |
| Sales        | `Sale` `SaleItem` `Payment` `HeldBill` `SaleReturn` `SaleReturnItem` |
| Purchases    | `PurchaseOrder` `PurchaseOrderItem` `PurchaseInvoice` `PurchaseItem` `PurchaseReturn` `PurchaseReturnItem` |
| Parties      | `Customer` `CustomerLedgerEntry` `Supplier` `SupplierLedgerEntry` |
| Finance      | `ExpenseCategory` `Expense` `CashShift` `CashMovement` `DayClosing` |
| Ops          | `AuditLog` `SyncEvent` `IdempotencyRecord` `ApplicationSetting` `Notification` |

Key relations: `Product → Category/Brand/Unit/TaxProfile`, `StockBalance @@unique(productId, storeId)`,
`DayClosing @@unique(storeId, date)`, `Sale → SaleItem → Product`, `Payment → Sale`.

**Seed** (`backend/prisma/seed.ts`, idempotent upserts):
permissions (32) → roles (Admin/Manager/Cashier/Accountant) → store/branch/terminal →
admin user (`admin@qbitslabs.local` / `ChangeMe123!`, override via `SEED_ADMIN_*`) →
units, GST tax profiles (0/5/12/18/28%), categories, brands → **33 products**
(dry fruits, nuts, dates, mixes, seeds, sweets, chocolates — with barcodes,
opening stock + movements) → expense categories → app settings.

---

## 7. Key flows

### 7.1 Sign-in
`LoginPage → services.auth.login → POST /auth/login → { accessToken, refreshToken }`
→ `lib/api.ts` stores tokens → `GET /auth/me` → `authStore.setUser` → redirect `/`.
On any 401 the client auto-refreshes via `/auth/refresh` and retries once.

### 7.2 POS billing (`/pos`)
1. `posStore` holds cart lines; `PosPage` loads categories + product grid
   (`GET /products?search=&categoryId=&pageSize=`) and customers lazily.
2. Add items → totals computed client-side (qty × price, line discount,
   GST from product's `taxProfile`, bill discount).
3. **Complete Sale** → `services.invoices.create` → `POST /sales` — backend
   validates stock, writes `Sale`/`SaleItem`/`Payment` in a transaction,
   decrements `StockBalance`, writes `StockMovement(type=sale)`, cash sales
   create `CashMovement`, low-stock triggers `Notification`.
4. Success dialog → thermal receipt (`lib/receipt.ts`) → `dataStore.bump()`
   refetches every mounted page.

### 7.3 Day closing (`/finance/day-closing`)
`GET /cash/day?date=` returns opening cash, expected cash
(= opening + cash sales − cash expenses + manual movements), totals, status.
`PUT /cash/day/opening` sets the float (blocked once closed);
`POST /cash/day/close` records actual cash, computes difference, marks closed.
Open days always compute live; closed days serve stored `DayClosing` values.

### 7.4 Stock & purchases
POs (`/purchases/orders`) → approve → receive creates `PurchaseInvoice` +
`PurchaseItem`s → stock increments via `StockMovement(type=purchase)`.
Adjustments/transfers/ledger pages exist unrouted, backed by
`/inventory/*` endpoints.

### 7.5 Offline sync
`SyncEvent` queue (`/sync/events`) buffers mutations for offline-first
terminals; `POST /sync/events/:id/processed` acknowledges. `IdempotencyRecord`
makes retried writes safe.

---

## 8. Service layer (frontend ↔ API contract)

`src/services/interfaces.ts` defines one interface per domain
(`ProductService`, `InvoiceService`, `PartyService`, `FinanceService`…).
`src/services/index.ts` exports a single `services` object wired **only** to
`services/http/*` — there is no mock fallback; if `VITE_API_URL` is unset the
app throws on first call.

`services/http/mappers.ts` translates API shapes → domain types
(Prisma `Decimal`→`number`, `items`→`lines`, nested category/brand/unit/tax
objects → flat fields, `stockByStore` → `stock`).

Pages never call `fetch` directly — always `services.<domain>.<method>()`,
then `useDataVersion()`/`bump()` to refresh.

---

## 9. Commands

### Frontend (`cd frontend`)

| Command             | Result                                |
| ------------------- | ------------------------------------- |
| `npm install`       | Install dependencies                  |
| `npm run dev`       | Dev server → `http://localhost:5173`  |
| `npm run build`     | Production build → `dist/`            |
| `npm run preview`   | Preview the production build          |
| `npm run typecheck` | `tsc --noEmit`                        |
| `npm run lint`      | ESLint                                |
| `npm run test`      | Vitest — 19 tests                     |

### Backend (`cd backend`)

| Command                   | Result                                          |
| ------------------------- | ----------------------------------------------- |
| `npm install`             | Install dependencies                            |
| `npm run build`           | `tsc` → `dist/` (**use this, not start:dev**)   |
| `npm start`               | Run compiled API → `http://localhost:3000/api/v1` |
| `npm run start:dev`       | tsx watch — ⚠ no decorator metadata, 500s at runtime |
| `npm run test`            | Jest spec suite                                 |
| `npm run prisma:generate` | Regenerate Prisma client                        |
| `npm run prisma:migrate`  | `prisma migrate dev`                            |
| `npm run prisma:deploy`   | `prisma migrate deploy` (apply committed SQL)   |
| `npm run prisma:seed`     | Seed dev data (idempotent)                      |
| `npm run prisma:studio`   | Prisma Studio GUI                               |

> **Note:** `start:dev` (tsx/esbuild) does not emit decorator metadata, so
> NestJS guards fail at runtime. Always `npm run build && npm start` for a
> working API.

### Database (`cd database`)

Schema + migrations live here; Prisma client outputs into
`backend/node_modules/.prisma`. Manage via the backend scripts above.

---

## 10. Testing

| Suite                              | Covers                                        |
| ---------------------------------- | --------------------------------------------- |
| `lib/utils.test.ts`                | currency/date/qty formatting, `cn()`          |
| `stores/posStore.test.ts`          | billing math — discounts, GST, weights        |
| `components/components.test.tsx`   | Button, Input, PageHeader, EmptyState         |
| `app/App.test.tsx`                 | route smoke tests + sidebar click-through     |

**19/19 frontend tests pass.** Tests run with `VITE_API_URL=''`
(`vitest.config.ts`) so pages render without a live backend; service calls
are caught and pages degrade to empty states.

Backend: Jest specs for auth service, exception filter, health controller.

---

## 11. Deployment

| Piece        | How |
| ------------ | --- |
| **Frontend** | `cd frontend && npm run build` → static `dist/` → Vercel/Netlify/any static host. Set `VITE_API_URL` at build time. `HashRouter` needs no server config. |
| **Backend**  | `cd backend && npm run build && npm start` on any Node host (Render, Railway, VPS). Env: `DATABASE_URL`, `JWT_SECRET`, `PORT`, `CORS_ORIGINS`. |
| **Database** | PostgreSQL — Supabase free tier works. `cd backend && npm run prisma:deploy && npm run prisma:seed` |

> Supabase free tier pauses after ~7 days inactivity — auto-resumes on first request.

---

## 12. Documentation map

| File                              | Contents                                   |
| --------------------------------- | ------------------------------------------ |
| `README.md`                       | this file — architecture, structure, flows |
| `frontend/README.md`              | frontend-focused copy of this README       |
| `docs/README.md`                  | docs index                                 |
| `docs/CONVENTIONS.md`             | frontend rules — services, stores, pages   |
| `docs/TESTING.md`                 | verification report, smoke checklist       |
| `docs/DATABASE_DESIGN.md`         | schema design                              |
| `docs/BACKEND_ARCHITECTURE.md`    | NestJS module layout                       |
| `docs/API_CONTRACTS.md`           | endpoint reference                         |
| `docs/ENVIRONMENT_SETUP.md`       | env vars, Supabase setup                   |
| `docs/FRONTEND_INTEGRATION.md`    | service seam guide                         |
| `docs/IMPLEMENTATION_STATUS.md`   | build status                               |

> Note: `docs/` contains Phase-1/2 historical docs — some Electron/desktop
> references predate the web-only build.
