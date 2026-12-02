# Database Design — Qbitslabs POS

PostgreSQL via Prisma (`database/schema.prisma`). Schema is the single source of truth; migrations are version-controlled SQL under `database/migrations/`.

## Conventions

| Concern          | Convention                                                                                                      |
| ---------------- | --------------------------------------------------------------------------------------------------------------- |
| Primary keys     | `UUID` (`@default(uuid()) @db.Uuid`)                                                                            |
| Money            | `Decimal(12,2)` — exact, never float                                                                            |
| Quantities       | `Decimal` in the product's **base unit** (grams for weight, ml for volume, pieces otherwise)                    |
| Timestamps       | `timestamptz`, UTC                                                                                              |
| Dates (business) | `@db.Date` for day-level records (e.g. `DayClosing.date`)                                                       |
| Statuses         | Enums (`RecordStatus`, `InvoiceStatus`, …) — no magic strings                                                   |
| Soft delete      | `status = inactive` / `isArchived = true`; hard deletes only for true children (cascade)                        |
| Indexes          | FK columns + hot query paths (`createdAt`, `status`, `storeId`)                                                 |
| Uniqueness       | `sku`, `barcode.code`, `customerCode`, `supplierCode`, invoice/PO numbers, `(storeId, code)` on Terminal/Branch |

## Domain map

```
Store ─┬─ Branch ─┬─ Terminal ─┬─ Sale ─┬─ SaleItem ─ Product
       │          │            ├─ Payment
       │          │            └─ HeldBill (JSON cart payload)
       │          ├─ CashShift ─ CashMovement
       │          └─ Expense
       ├─ User ─┬─ UserRole ─ Role ─ RolePermission ─ Permission
       │        └─ Session (refresh tokens, sha256 hashed)
       ├─ Customer ─ CustomerLedgerEntry
       ├─ Supplier ─ SupplierLedgerEntry
       ├─ StockBalance (product×store, unique)
       ├─ StockMovement / StockAdjustment (ledger of every qty change)
       ├─ StockTransfer ─ StockTransferItem
       ├─ Sale / SaleReturn ─ SaleReturnItem
       ├─ PurchaseOrder ─ PurchaseOrderItem
       ├─ PurchaseInvoice ─ PurchaseItem / PurchaseReturn ─ PurchaseReturnItem
       ├─ Expense ─ ExpenseCategory
       ├─ DayClosing (@@unique storeId+date)
       ├─ AuditLog / SyncEvent / IdempotencyRecord / ApplicationSetting / Notification
       └─ Product ─┬─ Category (self-referencing tree)
                  ├─ Brand / Unit / TaxProfile / Barcode
                  └─ StockBalance / StockMovement / sale & purchase items
```

## Entity groups (spec → models)

| Spec domain      | Tables                                                                                                          |
| ---------------- | --------------------------------------------------------------------------------------------------------------- |
| Store management | `Store`, `Branch`, `Terminal`                                                                                   |
| Authentication   | `User`, `Role`, `Permission`, `RolePermission`, `UserRole`, `Session`                                           |
| Catalogue        | `Product`, `Category`, `Brand`, `Unit`, `TaxProfile`, `Barcode`                                                 |
| Inventory        | `StockBalance`, `StockMovement`, `StockAdjustment`, `StockTransfer`, `StockTransferItem`                        |
| Sales            | `Sale`, `SaleItem`, `Payment`, `HeldBill`, `SaleReturn`, `SaleReturnItem`                                       |
| Purchases        | `PurchaseOrder`, `PurchaseOrderItem`, `PurchaseInvoice`, `PurchaseItem`, `PurchaseReturn`, `PurchaseReturnItem` |
| Customers        | `Customer`, `CustomerLedgerEntry`                                                                               |
| Suppliers        | `Supplier`, `SupplierLedgerEntry`                                                                               |
| Finance          | `Expense`, `ExpenseCategory`, `CashShift`, `CashMovement`, `DayClosing`                                         |
| System           | `AuditLog`, `SyncEvent`, `IdempotencyRecord`, `ApplicationSetting`, `Notification`                              |

> `product_variants` from the spec is intentionally folded into `Product` + `Unit` + `Barcode` for Phase 2a — variants can be added later without breaking existing FKs.

## Money & quantity rules

- All currency columns `Decimal(12,2)` INR.
- `StockBalance.quantity`, `StockMovement.quantity`, order/invoice item quantities = **base unit** (g/ml/pc). Display conversion (g→kg, ml→L) happens in the frontend mapper (`services/http/mappers.ts`), documented in FRONTEND_INTEGRATION.md.
- Ledger entries (`CustomerLedgerEntry`, `SupplierLedgerEntry`) store `amount` positive + `type` (`credit`|`payment`) + `balanceAfter` snapshot — running balances are auditable.

## Migration workflow

```bash
# all commands run from backend/ (schema lives at ../database/schema.prisma)
cd backend

# dev: create + apply migration against DATABASE_URL
npm run prisma:migrate        # prisma migrate dev --name <change>

# prod/staging: apply committed migrations only
npm run prisma:deploy         # prisma migrate deploy

# inspect
npm run prisma:studio
```

`database/migrations/0001_init/migration.sql` was generated via `prisma migrate diff --from-empty` and is the reviewed baseline. Never edit applied migrations — create new ones.
