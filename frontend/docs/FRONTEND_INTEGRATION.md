# Frontend ↔ Backend Integration

## How the frontend talks to the API

```
Page → services/index.ts ─┬─ VITE_API_URL set → services/http/* → lib/api.ts → fetch → NestJS
                          └─ unset            → services/mock/*  → in-memory demo db
```

- `frontend/src/lib/api.ts` — fetch wrapper: base URL, Bearer token, auto-refresh on 401 (rotates via `/auth/refresh`), `ApiError`, `qs()` param builder, envelope unwrap `{data,meta}`.
- `frontend/src/lib/apiHooks.ts` — TanStack Query hooks (`useProducts`, `useProduct`, `useCategories`, `useBrands`, `useProductMutations`). `QueryClientProvider` mounted in `main.tsx`.
- `frontend/src/services/http/` — interface-compatible HTTP implementations + `mappers.ts` (Prisma entity → `@/shared` domain type).
- Tokens persist in `localStorage` (`reynav.accessToken`, `reynav.refreshToken`).

## Enable the API

```powershell
cd frontend
copy .env.example .env   # VITE_API_URL=http://localhost:3000/api/v1
```

Domains wired to HTTP when enabled: **products, categories, brands, customers (+khata), suppliers**.
Domains still on mocks (endpoints exist but not yet frontend-verified): invoices/POS, inventory, purchases, finance, reports, admin — migrate incrementally per domain after endpoint testing.

## Mapping notes (important)

| API returns                                                                                  | Frontend expects                                               | Mapping                          |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | -------------------------------- |
| `Decimal` → JSON **string** ("850.00")                                                       | `number`                                                       | `Number()` in mappers            |
| nested `category{id,name}`, `unit{code,kind}`, `taxProfile{cgstRate,sgstRate}`, `barcodes[]` | flat `categoryId`, `unit` string, `gstRate` number, `barcode?` | `mappers.ts`                     |
| quantity in **base unit** (g/ml/pc)                                                          | display unit (kg/L/pack/pc)                                    | `baseToDisplay()` — kg & L ÷1000 |
| `minStock` base unit                                                                         | display unit                                                   | same conversion                  |

**Writes**: product `create`/`update` resolve `unit` code → `unitId` via `GET /units`; `barcode` field creates the primary barcode server-side. Customer/supplier auto-codes (`C-`/`S-`) are generated server-side when omitted.

## Auth state

`authStore` still holds the demo user (no login screen yet — Phase 2b). The API client is auth-ready: once a login flow is added, `setTokens()` + `clearTokens()` manage the session and `JwtAuthGuard` enforces it server-side.

## Error & loading UX

- `ApiError.status` distinguishes 401 (token refresh attempted → cleared), 403 (permission), 409 (conflict), 5xx.
- React Query hooks expose `isLoading`/`isError`/`error` — pages adopting hooks get skeleton/error states for free.
- Service-level callers should `try/catch` `ApiError` and toast `err.message` (backend messages are user-safe).

## Testing the wiring

1. `cd backend && npm run start:dev` + `npm run prisma:deploy` + `npm run prisma:seed`
2. `POST /auth/login` → copy `accessToken`
3. `frontend/.env` → `VITE_API_URL=...` → `npm run dev:web`
4. Products/Customers/Suppliers pages now read/write PostgreSQL. Add a product in UI → verify row in DB / Prisma Studio.
