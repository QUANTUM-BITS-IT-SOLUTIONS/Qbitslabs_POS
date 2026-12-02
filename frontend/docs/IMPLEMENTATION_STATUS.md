# Implementation Status — Phase 2a

Date: 2026-11-23 · Scope: backend + DB foundation + frontend API layer.

## ✅ Completed

### Database

- [x] Prisma schema — 40 models across all 11 spec domains (see DATABASE_DESIGN.md)
- [x] UUID PKs, FKs, unique constraints, indexes, enums, Decimal money, base-unit quantities, UTC timestamps
- [x] Versioned migration `0001_init` (generated via `migrate diff`, reviewed SQL)
- [x] Dev seed: store+branch+terminal, Admin/Cashier/Manager/Accountant roles + 29 permissions, admin user, 6 units, 5 tax profiles, 15 categories, 5 brands, 22 dry-fruit products w/ stock+barcodes, expense categories, app settings
- [x] Production seed guard (`NODE_ENV=production` requires `SEED_ALLOW_PROD=1`)

### Backend (`backend`, NestJS 11)

- [x] Global JWT auth guard + permissions guard + `@Public`/`@RequirePermissions`
- [x] bcrypt password hashing, JWT access + rotating refresh sessions (sha256 hashed)
- [x] ValidationPipe (whitelist+transform), AllExceptionsFilter (Prisma error mapping), TransformInterceptor envelope
- [x] Swagger at `/api/docs`, health endpoint, env config, helmet, CORS
- [x] **27 modules / ~120 endpoints** — full list in API_CONTRACTS.md
- [x] Core transactional flows implemented: sale completion (stock+payments+customer ledger), sale cancel/restore, sale returns, PO receive→stock+supplier ledger, purchase returns, stock adjustments, transfer dispatch/receive, customer/supplier ledger with running balances
- [x] `tsc` clean · `jest` **16/16 tests pass** (health, auth, exception filter, DTO validation)

### Frontend

- [x] `lib/api.ts` — env-based client, token storage, 401 auto-refresh, typed envelope
- [x] `services/http/` — products/categories/brands/customers(+khata)/suppliers implementations + Prisma→domain mappers
- [x] `services/index.ts` — per-domain HTTP/mock selection via `VITE_API_URL`
- [x] TanStack Query provider + `apiHooks.ts`
- [x] Visual UI **unchanged**; mock fallback preserved when API unset
- [x] `tsc` clean

## ⏳ Pending (needs DB credentials)

- [ ] `prisma migrate deploy` against real Postgres/Supabase — **blocked on `DATABASE_URL`**
- [ ] `prisma db seed` — same
- [ ] Live endpoint verification (curl/integration tests against running API+DB)
- [ ] Switch remaining domains (invoices/inventory/purchases/finance/reports/admin) to HTTP after verification

## 🔜 Phase 2b candidates

- Login screen wired to `/auth/login` + token lifecycle in `authStore`
- Idempotency-key interceptor (table exists)
- `product_variants` table (currently folded into Product+Unit)
- Offline-first sync worker consuming `/sync/events`
- Day-closing/cash-shift endpoints (schema ready: `CashShift`, `CashMovement`, `DayClosing`)
- Receipt printing via browser print dialog (thermal 80mm layout)
- Refresh-token reuse detection, session listing/revocation UI
- Audit-log auto-emission interceptor (table + endpoints exist)

## Known limitations

- Reports are foundation-grade aggregations (JS-side math) — optimize with SQL views/materialized views at scale.
- `HeldBill` stores cart as JSON (no relational lines) — intentional for resume fidelity.
- GST report assumes intra-state (CGST=SGST); inter-state IGST split is Phase 2b.
- POS quantity units: API expects **base units** (g/ml/pc); frontend currently sends display units — conversion needed when wiring `/sales/complete` (see FRONTEND_INTEGRATION.md).
