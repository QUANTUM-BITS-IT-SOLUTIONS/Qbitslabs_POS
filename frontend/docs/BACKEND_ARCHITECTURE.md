# Backend Architecture — Qbitslabs POS API

NestJS 11 + Prisma 6 + PostgreSQL. Code lives in `backend` (`@reynav/backend`).

## Request lifecycle

```
HTTP request
  → helmet (security headers)
  → CORS (env CORS_ORIGINS)
  → global prefix /api/v1 + URI versioning
  → JwtAuthGuard (APP_GUARD)          ← rejects 401 unless @Public()
       └─ loads user + roles + permissions onto req.user
  → PermissionsGuard (APP_GUARD)      ← enforces @RequirePermissions(...)
  → ValidationPipe (whitelist, transform, forbidNonWhitelisted)
  → Controller → Service → PrismaService → PostgreSQL
  → TransformInterceptor ({data, meta} envelope)
  → AllExceptionsFilter (uniform error shape)
```

## Layout

```
backend/
├── prisma/
│   └── seed.ts                # dev seed (guarded vs production)
├── src/
│   ├── main.ts                # bootstrap: helmet, prefix, versioning, swagger /api/docs
│   ├── app.module.ts          # all 27 feature modules + global guards
│   ├── prisma/                # PrismaService (global module)
│   ├── common/
│   │   ├── decorators/        # @Public, @RequirePermissions
│   │   ├── dto/pagination.dto.ts
│   │   ├── filters/           # AllExceptionsFilter (Prisma error mapping)
│   │   ├── guards/            # JwtAuthGuard, PermissionsGuard
│   │   ├── interceptors/      # TransformInterceptor envelope
│   │   └── utils/crypto.ts    # token hashing helpers
│   └── modules/               # one dir per domain (see below)
└── dist/                      # tsc build output
```

## Modules (27)

| Module          | Prefix                                                        | Responsibility                                                                          |
| --------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| health          | `/health`                                                     | liveness + DB check (`@Public`)                                                         |
| auth            | `/auth`                                                       | login, register, refresh rotation, logout, `/me`                                        |
| users           | `/users`                                                      | user CRUD, role assignment, soft delete                                                 |
| roles           | `/roles`                                                      | role CRUD + permission sync                                                             |
| permissions     | `/permissions`                                                | read-only permission catalog                                                            |
| stores          | `/stores`                                                     | store CRUD                                                                              |
| terminals       | `/terminals`                                                  | terminal CRUD per store                                                                 |
| products        | `/products`                                                   | catalogue CRUD, barcode lookup, soft archive                                            |
| categories      | `/categories`                                                 | tree CRUD, delete-guard                                                                 |
| brands          | `/brands`                                                     | CRUD, delete-guard                                                                      |
| units           | `/units`                                                      | unit catalog (read + create/update)                                                     |
| tax-profiles    | `/tax-profiles`                                               | GST profile CRUD                                                                        |
| barcodes        | `/barcodes`                                                   | barcode CRUD, primary-barcode guard                                                     |
| inventory       | `/inventory`                                                  | stock overview/ledger/low-stock/valuation, adjustments, transfers (dispatch/receive)    |
| sales           | `/sales`                                                      | invoice list/detail, hold/resume, **complete sale** (tx: stock+ledger+payments), cancel |
| payments        | `/payments`                                                   | payment list + add payment to sale                                                      |
| returns         | `/returns`                                                    | sale returns (tx: return doc + stock restore + ledger)                                  |
| purchases       | `/purchase-orders` `/purchase-invoices` `/purchase-receives`… | PO lifecycle, receive→stock+ledger, purchase returns                                    |
| customers       | `/customers`                                                  | CRUD + `/customers/:id/purchases`                                                       |
| customer-ledger | `/customer-ledger`                                            | khata entries with running `balanceAfter`                                               |
| suppliers       | `/suppliers`                                                  | CRUD + `/suppliers/:id/purchases`                                                       |
| supplier-ledger | `/supplier-ledger`                                            | payable ledger                                                                          |
| expenses        | `/expenses`                                                   | expense CRUD + `/expenses/categories`                                                   |
| reports         | `/reports/*`                                                  | sales-summary, profit, inventory, gst, customers, suppliers                             |
| audit-logs      | `/audit-logs`                                                 | audit trail read/write                                                                  |
| sync            | `/sync/*`                                                     | offline sync event queue + status                                                       |
| settings        | `/settings`                                                   | key/value app settings (receipt/hardware config as JSON)                                |

## Cross-cutting rules

- **Business logic in services**, controllers are thin (validate → delegate → return).
- **Transactions** (`prisma.$transaction`) wrap every multi-write flow: sale completion, returns, PO receive, ledger entries, stock transfers.
- **Server-side authority**: `storeId`, `cashierId`, `createdById` come from `req.user` (JWT), never trusted from the client.
- **Numbering**: `INV-`, `PO-`, `PINV-`, `RET-`, `TRF-`, `EXP-` prefixes + date + random suffix, unique-constrained.
- **Stock guard**: every decrement checks `StockBalance` and throws `BadRequestException` listing the short product.
- **Idempotency**: `IdempotencyRecord` table exists; enforcement interceptor is a Phase 2b task (documented, not yet wired).

## AuthN/Z model

- JWT access token (HS256, `JWT_SECRET`, `JWT_EXPIRES_IN`) carries `sub`+`email`.
- Refresh tokens are opaque random strings; only `sha256` hash stored in `Session` (7-day TTL, rotation on use, revocation supported).
- `JwtAuthGuard` resolves the user + permission keys **from the DB on every request** (role changes take effect immediately).
- `@RequirePermissions('x:y')` + `PermissionsGuard` enforce RBAC; `@Public()` opts out (health, auth endpoints).
- Passwords: bcryptjs, 12 rounds.

## Error & response contracts

Success: `{ "data": ... }` or `{ "data": [...], "meta": { total, page, pageSize } }` for paged lists.

Error: `{ "statusCode", "message" | "message[]", "error", "path", "timestamp" }`.
Prisma errors mapped: P2002→409, P2025→404, P2003→400.

## Swagger

`GET /api/docs` — full OpenAPI UI generated from decorators.
