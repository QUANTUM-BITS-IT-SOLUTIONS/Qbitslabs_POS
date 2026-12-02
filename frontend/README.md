# Qbitslabs POS

Premium retail **Point of Sale & Retail Management** web application by **Qbits** —
dry fruits, chocolates, mithai & gifting store.

> React + Vite frontend · NestJS + Prisma + PostgreSQL backend · Supabase-ready.
> Works fully offline on seeded mock data; set `VITE_API_URL` to switch every
> domain to the real REST API with zero UI changes.

---

## 1. What it is

```
┌──────────────────────────────────────────────────────────────────┐
│                        Qbitslabs POS                               │
│                                                                  │
│   ┌──────────────────────────────────────────────────────────┐   │
│   │              React 19 + TypeScript + Vite                │   │
│   │                                                          │   │
│   │  16 core POS screens · charts · forms · billing          │   │
│   │                                                          │   │
│   │  ┌────────┐ ┌────────┐ ┌──────────┐ ┌─────────────────┐  │   │
│   │  │ Pages  │ │Stores  │ │Services  │ │  API client     │  │   │
│   │  └───┬────┘ └───┬────┘ └────┬─────┘ │  (JWT, refresh) │  │   │
│   │      └──────────┴──────────┴───────┴─────────────────┘  │   │
│   │                 │                                        │   │
│   │        services/index.ts — per-domain mock ⇄ HTTP        │   │
│   │                 │           (VITE_API_URL)               │   │
│   │          ┌──────▼──────┐      ┌───────────────────────┐  │   │
│   │          │ Mock layer  │      │ NestJS API (backend/) │  │   │
│   │          │ seeded demo │      │ 27 modules · JWT+RBAC │  │   │
│   │          └─────────────┘      └───────────┬───────────┘  │   │
│   └───────────────────────────────────────────┼──────────────┘   │
└───────────────────────────────────────────────┼──────────────────┘
                                                ▼
                                      PostgreSQL (Supabase)
```

**Runs as:** browser web app — `npm run dev` locally, static build on any host.

---

## 2. Tech stack

| Layer     | Technology            | Why                                     |
| --------- | --------------------- | --------------------------------------- |
| UI        | React 19 + TypeScript | Component model, type safety            |
| Build     | Vite 6                | Fast dev server + optimized static build|
| Styling   | Tailwind 3 + Radix    | Token-driven premium theme, a11y        |
| State     | Zustand 5             | Cart, toasts, auth session              |
| Routing   | React Router 7        | `HashRouter` — works on any static host |
| Tables    | TanStack Table 8      | Sortable/filterable/paginated grids     |
| Charts    | Recharts 2            | Dashboard visualizations                |
| API       | fetch + JWT refresh   | Typed client in `src/lib/api.ts`        |
| Backend   | NestJS 11 + Prisma 6  | REST API, guards, Swagger docs          |
| Database  | PostgreSQL            | Local or Supabase (free tier OK)        |
| Tests     | Vitest + RTL          | 24 frontend tests · Jest backend tests  |
| Format    | Prettier 3            | Consistent code style                   |

---

## 3. Screen map — core POS build (16 screens)

| Module    | Route prefix        | Screens                                            |
| --------- | ------------------- | -------------------------------------------------- |
| Auth      | —                   | Login (JWT in API mode, demo users in mock mode)   |
| Dashboard | `/`                 | Overview — sales trend, payments, top products     |
| Sales     | `/pos` `/sales/*`   | POS Billing · Sales History · Returns · Held Bills |
| Catalogue | `/catalogue/*`      | Products · Categories                              |
| Inventory | `/inventory/*`      | Stock Overview · Low Stock                         |
| Purchases | `/purchases/*`      | Purchase Orders · Purchase Invoices                |
| Parties   | `/parties/*`        | Customers (+ detail)                               |
| Finance   | `/finance/*`        | Expenses · Day Closing                             |

Extra modules (analytics, brands, barcodes, ledger, adjustments, transfers,
khata, suppliers, cash management, reports, admin) still exist in the
codebase but are **not routed** in this build — re-enable via
`src/app/navigation.tsx` + `src/app/App.tsx`.

**POS checkout flow:** walk-in bills require customer name + phone first —
the "New customer" dialog captures details, creates the record, then bills.
Receipt prints as a thermal 80mm bill (`src/lib/receipt.ts`).

---

## 4. Architecture

### 4.1 Layers

```
UI Pages ──► Common components (DataTable, PageHeader, StatCard…)
              │
              ├──► ui/ primitives (button, dialog, select, tabs…)
              ├──► stores/ (zustand: posStore cart, uiStore toasts, authStore)
              └──► services/index.ts ──► mock/* or http/* per domain
                                            │
                                            ▼  VITE_API_URL set?
                                     http/* → lib/api.ts → NestJS API
```

### 4.2 Service seam

`src/services/interfaces.ts` defines every domain contract. `services/index.ts`
picks `mock*` or `http*` per domain based on `VITE_API_URL`:

- **Unset** → fully offline demo on `src/mocks/db.ts` seeded data
- **Set** → JWT login + real REST calls; JWT access/refresh tokens stored in
  `localStorage`, auto-refresh on 401 (`src/lib/api.ts`)

HTTP implementations live in `src/services/http/` with Prisma→domain mappers
(Decimals→numbers, `items`→`lines`, held-bill payload JSON, etc.). Methods
without backend endpoints yet (notifications, cash/day-closing, reports)
delegate to mocks inside the HTTP services.

### 4.3 Backend

`backend/` — NestJS 11, 27 modules (~120 endpoints), global JWT auth +
permissions guards, `api/v1` prefix, Swagger at `/api/docs`. Schema lives in
`database/schema.prisma` (Prisma, PostgreSQL). Auth: bcrypt passwords, JWT
access + refresh tokens, RBAC roles/permissions.

---

## 5. Repository structure

```
qbitslabs-pos/                     # repo root — exactly three standalone projects
│
├── frontend/                   # @reynav/frontend — this README + all docs
│   ├── README.md               # ← you are here
│   ├── docs/                   # documentation (index, conventions, Phase 2 docs)
│   ├── .env.example            # VITE_API_URL=http://localhost:3000/api/v1
│   ├── index.html  public/favicon.svg
│   ├── vite.config.ts  vitest.config.ts  tailwind.config.ts  eslint.config.js
│   ├── package.json  package-lock.json  tsconfig*.json
│   │
│   ├── src/
│   │   ├── main.tsx            # entry: HashRouter + QueryClient + providers
│   │   ├── styles/index.css    # Qbitslabs luxury design tokens
│   │   ├── shared/             # local domain types + constants (@/shared)
│   │   ├── app/                # App.tsx routes · navigation.tsx · App.test.tsx
│   │   ├── layouts/            # AppLayout · Sidebar · Header
│   │   ├── components/         # ui/ primitives + common/ (PageHeader, DataTable…)
│   │   ├── pages/              # core POS screens + unrouted module pages
│   │   ├── pages/LoginPage.tsx # sign-in (JWT or demo)
│   │   ├── stores/             # authStore · uiStore · dataStore · posStore
│   │   ├── services/           # interfaces · index · mock/ · http/ + mappers
│   │   ├── mocks/db.ts         # seeded demo database
│   │   ├── lib/                # utils · chartTheme · api.ts · apiHooks.ts · receipt.ts
│   │   └── test/setup.ts
│   └── dist/                   # ⚙ vite build output (gitignored)
│
├── backend/                    # @reynav/backend — NestJS REST API
│   ├── .env                    # DATABASE_URL, JWT_SECRET, PORT, CORS_ORIGINS
│   ├── src/                    # main.ts · app.module.ts · prisma/ · common/ · modules/
│   ├── package.json  package-lock.json  jest.config.js  nest-cli.json  tsconfig*.json
│   └── dist/                   # ⚙ tsc build output (gitignored)
│
└── database/                   # @reynav/database — PostgreSQL schema
    ├── schema.prisma           # 40 models, all domains
    ├── migrations/             # versioned SQL (0001_init baseline)
    └── package.json            # prisma tooling
```

Each folder is a **standalone project** — own `package.json`, `node_modules`,
lockfile. `cd` into the folder you need.

---

## 6. Design system (Qbitslabs luxury theme)

| Token             | Hex       | Used for                            |
| ----------------- | --------- | ----------------------------------- |
| `--primary`       | `#082B15` | Deep Forest Green — buttons, focus  |
| `--background`    | `#FAF8F3` | Warm Ivory — page background        |
| `--secondary`     | `#EBE3D6` | Champagne Beige — surfaces, headers |
| `--sidebar`       | forest    | Sidebar background                  |
| `--sidebar-accent`| `#B1997B` | Champagne Gold — active nav         |
| `--foreground`    | `#160E06` | Espresso Brown — primary text       |
| `--border`        | `#DCD2C3` | Soft Beige — borders, inputs        |
| `--ring`          | `#907655` | Antique Bronze — focus rings        |

All colors are CSS variables → change `src/styles/index.css` `:root` once.

---

## 7. Commands

### Frontend (`cd frontend`)

| Command             | Result                                   |
| ------------------- | ---------------------------------------- |
| `npm install`       | Install dependencies                     |
| `npm run dev`       | Dev server → `http://localhost:5173`     |
| `npm run dev:lan`   | LAN dev server → `http://<ip>:5173`      |
| `npm run build`     | Production static build → `dist/`        |
| `npm run preview`   | Preview the production build             |
| `npm run typecheck` | `tsc --noEmit`                           |
| `npm run lint`      | ESLint                                   |
| `npm run test`      | Vitest — 24 tests                        |

### Backend (`cd backend`)

| Command                   | Result                                             |
| ------------------------- | -------------------------------------------------- |
| `npm install`             | Install dependencies                               |
| `npm run start:dev`       | API dev server → `http://localhost:3000/api/v1`    |
| `npm run build`           | compile API → `backend/dist`                       |
| `npm run test`            | Jest — 16 backend tests                            |
| `npm run prisma:generate` | regenerate Prisma client                           |
| `npm run prisma:migrate`  | `prisma migrate dev`                               |
| `npm run prisma:deploy`   | `prisma migrate deploy` (apply committed)          |
| `npm run prisma:seed`     | seed dev data                                      |
| `npm run prisma:studio`   | Prisma Studio GUI                                  |

### Database (`cd database`)

Schema + migrations are managed **through backend scripts** —
`schema.prisma` lives here, client outputs to `backend/node_modules/.prisma`.

---

## 8. Testing

| Suite                            | Covers                                        |
| -------------------------------- | --------------------------------------------- |
| `lib/utils.test.ts`              | currency/date/qty formatting, `cn()`          |
| `stores/posStore.test.ts`        | billing math — discounts, GST, weights        |
| `services/services.test.ts`      | product search/barcode/CRUD, hold/resume      |
| `components/components.test.tsx` | Button, Input, PageHeader, EmptyState         |
| `app/App.test.tsx`               | route smoke tests + sidebar click-through     |

**24/24 frontend tests** + **16/16 API tests** (`cd backend && npm run test`).

---

## 9. Deployment

| Piece       | How                                                                 |
| ----------- | ------------------------------------------------------------------- |
| **Frontend**| `cd frontend && npm run build` → static `dist/` → Vercel/Netlify/any static host. Set `VITE_API_URL` env var at build time. `HashRouter` needs no server config. |
| **Backend** | `cd backend && npm run build` → `node dist/main.js` on any Node host (Render, Railway, VPS). Env: `DATABASE_URL`, `JWT_SECRET`, `PORT`, `CORS_ORIGINS`. |
| **Database**| PostgreSQL — Supabase free tier works. `cd backend && npm run prisma:deploy && npm run prisma:seed` |

> Supabase free tier pauses after ~7 days inactivity — auto-resumes on first request.

---

## 10. Phase status

| Feature                                             | Status                                    |
| --------------------------------------------------- | ----------------------------------------- |
| Core POS screens (billing, stock, purchases, finance)| ✅ 16 screens, full workflows             |
| Login / sign-out (JWT + demo modes)                 | ✅                                        |
| Thermal 80mm receipt                                | ✅ `src/lib/receipt.ts`                   |
| New-customer capture at checkout                    | ✅                                        |
| NestJS backend — 27 modules, ~120 endpoints         | ✅ built, tested                          |
| Frontend ↔ backend HTTP wiring (all core domains)   | ✅ products, categories, brands, customers, suppliers, invoices, inventory, purchases, expenses, admin, auth |
| Prisma migrations + seed                            | ✅ committed — deploy on `DATABASE_URL`   |
| Reports / notifications / day-closing backend       | ⬜ no endpoints yet (mock fallback)       |
| Cloud sync / multi-store                            | ⬜                                        |
| Hardware: printer, scanner, cash drawer             | ⬜                                        |
| Real payments / GST filing                          | ⬜                                        |

**Integration seam:** `src/services/interfaces.ts` + `src/services/index.ts`.

---

## 11. Documentation map

| File                                    | Contents                                  |
| --------------------------------------- | ----------------------------------------- |
| `README.md`                             | this file — overview, structure, commands |
| `docs/README.md`                        | docs index                                |
| `docs/CONVENTIONS.md`                   | frontend rules — services, stores, pages  |
| `docs/TESTING.md`                       | verification report, smoke checklist      |
| `docs/DATABASE_DESIGN.md`               | schema design                             |
| `docs/BACKEND_ARCHITECTURE.md`          | NestJS module layout                      |
| `docs/API_CONTRACTS.md`                 | endpoint reference                        |
| `docs/ENVIRONMENT_SETUP.md`             | env vars, Supabase setup                  |
| `docs/FRONTEND_INTEGRATION.md`          | service seam guide                        |
| `docs/IMPLEMENTATION_STATUS.md`         | build status                              |

> Note: `docs/` contains Phase-1/2 historical docs — some Electron/desktop
> references predate the web-only build.
