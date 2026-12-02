# API Contracts — Qbitslabs POS

Base URL: `{API}/api/v1` (Swagger UI: `/api/docs`). All endpoints require `Authorization: Bearer <accessToken>` except `@Public` routes (health, auth login/register/refresh/logout).

## Conventions

- **Success**: `{ "data": T }`; paged lists add `"meta": { total, page, pageSize }`.
- **Errors**: `{ statusCode, message|string[], error, path, timestamp }` — 400 validation, 401 unauthenticated, 403 missing permission, 404 not found, 409 conflict.
- **Pagination**: `?page=1&pageSize=20&sortBy=&sortDir=asc|desc&search=` (max pageSize 200).
- **Dates**: ISO 8601 UTC. **Money/qty**: Prisma `Decimal` serializes as **string** — clients must `Number()` it.

## Auth

| Method | Path             | Body                           | Notes                                    |
| ------ | ---------------- | ------------------------------ | ---------------------------------------- |
| POST   | `/auth/login`    | `{email,password}`             | → `{accessToken,refreshToken,tokenType}` |
| POST   | `/auth/register` | `{name,email,password,phone?}` | public signup, no roles                  |
| POST   | `/auth/refresh`  | `{refreshToken}`               | rotates pair                             |
| POST   | `/auth/logout`   | `{refreshToken}`               | revokes session                          |
| GET    | `/auth/me`       | —                              | user + roles + permission keys           |

## Catalogue

| Method                | Path                                                        | Permission                    |
| --------------------- | ----------------------------------------------------------- | ----------------------------- |
| GET                   | `/products?search&categoryId&brandId&status&lowStock&page…` | products:read                 |
| GET                   | `/products/:id`                                             | products:read                 |
| GET                   | `/products/barcode/:code`                                   | products:read                 |
| POST                  | `/products`                                                 | products:write                |
| PATCH                 | `/products/:id`                                             | products:write                |
| DELETE                | `/products/:id`                                             | products:write (soft archive) |
| POST/PATCH/DELETE     | `/products/:id/barcodes[/:bid]`                             | products:write                |
| GET/POST/PATCH/DELETE | `/categories[/:id]`                                         | catalogue:*                   |
| GET/POST/PATCH/DELETE | `/brands[/:id]`                                             | catalogue:*                   |
| GET/POST/PATCH        | `/units[/:id]`                                              | catalogue:*                   |
| GET/POST/PATCH/DELETE | `/tax-profiles[/:id]`                                       | catalogue:*                   |
| GET/POST/PATCH/DELETE | `/barcodes[/:id]`                                           | products:*                    |

Product payload (create): `{name,sku,categoryId,unitId,purchasePrice,sellingPrice,mrp?,brandId?,taxProfileId?,packType?,imageUrl?,hsnCode?,barcode?,status?,minStock?,description?}` — prices as numbers; `barcode` optionally creates primary Barcode row.

## Inventory

| Method   | Path                                               | Notes                                                                                                           |
| -------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| GET      | `/inventory?search&categoryId&status&storeId`      | paged stock overview incl. per-store balances                                                                   |
| GET      | `/inventory/ledger?productId&type&from&to&storeId` | paged StockMovement                                                                                             |
| GET      | `/inventory/low-stock`                             | products where total ≤ minStock                                                                                 |
| GET      | `/inventory/valuation`                             | `{totalValue,totalCost,items}`                                                                                  |
| POST     | `/inventory/adjustments`                           | `{productId,storeId,quantity(signed,base unit),reason}` — tx: balance+movement+adjustment, negative-stock guard |
| GET/POST | `/inventory/transfers`                             | create `{fromStoreId,toStoreId,items[{productId,quantity}],notes?}`                                             |
| POST     | `/inventory/transfers/:id/dispatch`                | pending→in_transit, decrements source                                                                           |
| POST     | `/inventory/transfers/:id/receive`                 | in_transit→received, increments dest                                                                            |

## Sales

| Method | Path                                                                          | Notes                                                                                                                                                                                                                                                  |
| ------ | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| GET    | `/sales?search&from&to&status&type&customerId&storeId&cashierId`              | paged invoices incl. items/payments                                                                                                                                                                                                                    |
| GET    | `/sales/:id`                                                                  | full detail incl. returns                                                                                                                                                                                                                              |
| POST   | `/sales/complete`                                                             | `{customerId?,storeId?,terminalId?,items[{productId?,productName,sku?,quantity,unitPrice,discount,gstRate,unit?}],discountTotal,taxTotal,grandTotal,payments[{method,amount,reference?}],notes?}` → atomic sale+stock+ledger. **quantity = base unit** |
| POST   | `/sales/hold`                                                                 | `{payload:CartJson,customerId?,label?}`                                                                                                                                                                                                                |
| GET    | `/sales/held` · POST `/sales/held/:id/resume` · DELETE `/sales/held/:id`      | held bills                                                                                                                                                                                                                                             |
| POST   | `/sales/:id/cancel`                                                           | completed→cancelled + stock restore                                                                                                                                                                                                                    |
| GET    | `/payments?saleId=` · GET `/payments/sale/:saleId` · POST `/payments/:saleId` | payments                                                                                                                                                                                                                                               |
| GET    | `/returns` · POST `/returns`                                                  | `{saleId,items[{saleItemId,quantity}],reason?,refundMethod}`                                                                                                                                                                                           |

## Purchases

| Method         | Path                                           | Notes                                                                 |
| -------------- | ---------------------------------------------- | --------------------------------------------------------------------- |
| GET/POST/PATCH | `/purchase-orders[/:id]`                       | PO CRUD (PATCH draft only)                                            |
| POST           | `/purchase-orders/:id/send` · `/:id/cancel`    | lifecycle                                                             |
| POST           | `/purchase-orders/:id/receive`                 | `{items?[{productId,quantity}]}` → invoice+stock+supplier ledger (tx) |
| GET            | `/purchase-invoices[/:id]`                     | paged                                                                 |
| GET            | `/purchase-returns` · POST `/purchase-returns` | `{purchaseInvoiceId,items[{purchaseItemId,quantity}],reason?}`        |

## Parties

| Method         | Path                           | Notes                                                                                                               |
| -------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| GET/POST/PATCH | `/customers[/:id]`             | search name/phone/code/email; soft delete                                                                           |
| GET            | `/customers/:id/purchases`     | paged sales                                                                                                         |
| GET/POST       | `/customer-ledger?customerId=` | `{customerId,type:credit\|payment,amount,description?,referenceId?}` — running `balanceAfter`; overpayment rejected |
| GET/POST/PATCH | `/suppliers[/:id]`             | mirror of customers                                                                                                 |
| GET            | `/suppliers/:id/purchases`     | paged purchase invoices                                                                                             |
| GET/POST       | `/supplier-ledger?supplierId=` | payable ledger                                                                                                      |

## Finance

| Method                | Path                   | Notes                                              |
| --------------------- | ---------------------- | -------------------------------------------------- |
| GET/POST/PATCH/DELETE | `/expenses[/:id]`      | filters `categoryId,from,to,paymentMethod,storeId` |
| GET/POST              | `/expenses/categories` | expense categories                                 |

## Reports (read-only, `reports:read`)

`GET /reports/sales-summary?from&to` · `/reports/profit-summary` · `/reports/inventory` · `/reports/gst` · `/reports/customers` · `/reports/suppliers`

## Admin & system

| Method                | Path                                                                    | Notes                                                                             |
| --------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| GET/POST/PATCH/DELETE | `/users[/:id]`                                                          | users:read/write; password hashed, never returned                                 |
| GET/POST/PATCH/DELETE | `/roles[/:id]`                                                          | role↔permission sync                                                              |
| GET                   | `/permissions?module=`                                                  | catalog                                                                           |
| GET/POST/PATCH/DELETE | `/stores[/:id]` · `/terminals[/:id]`                                    | store mgmt                                                                        |
| GET/POST              | `/audit-logs`                                                           | audit trail                                                                       |
| GET/POST              | `/sync/events` · POST `/sync/events/:id/processed` · GET `/sync/status` | offline queue                                                                     |
| GET/PUT/DELETE        | `/settings[/:key]`                                                      | JSON values; `receipt.config`, `hardware.*`, `store.profile`, `pos.config` seeded |

## Health

`GET /health` (@Public) → `{status:'ok'|'degraded', db, uptime, timestamp}`
