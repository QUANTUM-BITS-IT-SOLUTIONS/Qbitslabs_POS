# Test Suite Documentation

This directory contains comprehensive test coverage for the Qbitslabs POS system. The test suite is organized by testing type and covers security, functionality, performance, and integration aspects.

## Test Structure

### Unit Tests (`unit.test.ts`)
Tests individual components in isolation.

**Coverage:**
- **MFA Manager**: Multi-factor authentication setup, verification, backup codes
- **Secret Manager**: Secret storage, caching, deletion, rotation
- **Idempotency Manager**: Unique key generation, status tracking, expiration
- **Offline Queue**: Request queuing, processing, offline mode handling
- **Optimistic Lock**: Version conflict detection, version incrementing
- **Stock Reservation**: Stock reserving, overselling prevention, release/commit
- **Payment Idempotency**: Duplicate payment prevention, failure handling
- **Refund Validation**: Refund amount validation, refund processing
- **Day Closing Lock**: Lock acquisition/release, duplicate prevention
- **Tenant Isolation**: Cross-tenant access prevention, store isolation
- **Store Isolation**: Cross-store access prevention
- **Terminal Isolation**: Cross-terminal access prevention
- **Role Escalation Prevention**: Role hierarchy enforcement, permission checks
- **Authorization**: Authorization rules, wildcard permissions
- **Audit Logging**: Event logging, security event tracking

### Integration Tests (`integration.test.ts`)
Tests how components interact with each other.

**Coverage:**
- **Stock Reservation**: Full reservation lifecycle (reserve, release, commit)
- **Payment Idempotency**: Payment processing with idempotency, refunds
- **Refund Validation**: Validation with multiple refunds
- **Day Closing Lock**: Lock lifecycle with completion
- **Tenant/Store/Terminal Isolation**: Multi-level isolation enforcement
- **Role Escalation Prevention**: Role assignment within hierarchy
- **Authorization**: Wildcard pattern permissions
- **Audit Logging**: Event logging with statistics

### Security Tests (`security.test.ts`)
Security-focused tests to prevent vulnerabilities.

**Coverage:**
- **MFA Security**: Invalid code handling, backup code security
- **Secret Management**: Secure storage, exposure prevention, rotation
- **Tenant Isolation**: Cross-tenant data access prevention, context manipulation
- **Store Isolation**: Cross-store data access, permission enforcement
- **Terminal Isolation**: Cross-terminal data access, restriction enforcement
- **Role Escalation**: Unauthorized escalation prevention, hierarchy enforcement
- **Authorization**: Rule enforcement, wildcard security, permission escalation prevention
- **Audit Logging**: Security event logging, tamper prevention, integrity
- **Database Security**: SSL/TLS verification, authentication checks
- **File Storage Security**: Encryption verification, access control
- **Input Validation**: User input validation, SQL injection prevention, XSS prevention
- **Rate Limiting**: Request rate enforcement
- **Data Encryption**: Sensitive data encryption, key rotation

### Performance Tests (`performance.test.ts`)
Tests system performance under various loads.

**Coverage:**
- **Database Performance**: Query time monitoring, slow query alerts
- **Stock Reservation Performance**: High-volume reservations (100+), concurrent efficiency
- **Payment Processing Performance**: High-volume payments, concurrent requests
- **Memory Usage**: Memory leak detection, large dataset handling
- **Load Testing**: Sustained load (5 seconds), burst load (500+ operations)
- **Performance Metrics**: Metric collection, statistics calculation, filtering

### Concurrency Tests (`concurrency.test.ts`)
Tests system behavior under concurrent operations.

**Coverage:**
- **Stock Reservation Concurrency**: Multiple terminal reservations
- **Multi-Store Concurrency**: Cross-store concurrent operations
- **Optimistic Locking**: Concurrent updates, version conflicts
- **Race Conditions**: Stock reservation races, payment processing races
- **Deadlock Prevention**: Complex concurrent operations
- **Consistency**: Data consistency across concurrent sales

### Database Tests (`database.test.ts`)
Tests database operations and integrity.

**Coverage:**
- **Stock Reservation with TTL**: Time-based expiration
- **Payment Transactions**: Concurrent requests, failure/retry, refunds
- **Refund Transactions**: Validation, multiple refunds, exceeding limits
- **Day Closing Transactions**: Concurrent attempts, expiration, completion
- **Optimistic Locking**: Concurrent updates, version conflicts
- **Data Integrity**: Referential integrity, transaction rollback, partial failure

### Reconciliation Tests (`reconciliation.test.ts`)
Tests financial reconciliation processes.

**Coverage:**
- **Cash Reconciliation**: With and without discrepancies
- **Refunds in Reconciliation**: Handling refunds during reconciliation
- **Expense Reconciliation**: Expense calculation, approval workflow
- **Payment Method Reconciliation**: Different methods, split payments
- **Audit Trail Reconciliation**: Complete audit trail, transaction tracking
- **Edge Cases**: Zero amounts, negative amounts, large amounts, currency conversion

### End-to-End Scenario Tests (`e2e-scenarios.test.ts`)
Tests complete user workflows.

**Coverage:**
- **Customer Credit Workflow**: Customer creation, credit sale, ledger verification, partial payment
- **Return Workflow**: Sale completion, item return, refund validation, inventory restoration
- **Two-Terminal Concurrency**: Overselling prevention with concurrent sales
- **Day Closing Workflow**: Shift opening, sales recording, expenses, collections, reconciliation
- **Cross-Scenario Integration**: Complex multi-step workflows combining all features

### API Tests (`api.test.ts`)
Tests API endpoints and error handling.

**Coverage:**
- **Sales API**: Sale creation, listing, idempotency
- **Inventory API**: Level retrieval, adjustment
- **Customer API**: Creation, ledger retrieval
- **Payment API**: Processing, failure handling
- **Return API**: Processing, limit validation
- **Day Closing API**: Closing process, duplicate prevention
- **Error Handling**: Network errors, 404, 500 errors
- **Token Management**: Storage, retrieval, clearing, auth headers

## Test Utilities

The test suite uses mock managers for testing:

- `getMFAManager()` - MFA functionality
- `getSecretManager()` - Secret management
- `getIdempotencyManager()` - Idempotency handling
- `getOfflineQueue()` - Offline queue management
- `getOptimisticLockManager()` - Optimistic locking
- `getStockReservationManager()` - Stock reservation
- `getPaymentIdempotencyManager()` - Payment processing
- `getRefundValidator()` - Refund validation
- `getDayClosingLockManager()` - Day closing locks
- `getTenantIsolationManager()` - Tenant isolation
- `getStoreIsolationManager()` - Store isolation
- `getTerminalIsolationManager()` - Terminal isolation
- `getRoleEscalationPreventionManager()` - Role management
- `getAuthorizationManager()` - Authorization
- `getAuditLogger()` - Audit logging
- `getSecurityVerifier()` - Security verification
- `getPerformanceMonitor()` - Performance monitoring

## Running Tests

```bash
# Run all tests
npm test

# Run specific test file
npm test unit.test.ts

# Run tests with coverage
npm test -- --coverage

# Run tests in watch mode
npm test -- --watch
```

## Test Data Examples

Common test data used across tests:
- Product IDs: `product-1`, `product-2`, etc.
- User IDs: `user-1`, `user-2`, `cashier-1`, `manager-1`, `admin-1`
- Tenant IDs: `tenant-1`, `tenant-2`
- Store IDs: `store-1`, `store-2`
- Terminal IDs: `terminal-1`, `terminal-2`
- Payment keys: `payment-key-123`, `unique-sale-key-123`
- Roles: `cashier`, `manager`, `admin` (with levels 1, 3, 5)
- Permissions: `sales.create`, `sales.view`, `sales.*`, `*`

## Architecture Notes

The POS system implements:
- **Multi-tenancy**: Complete isolation between tenants, stores, and terminals
- **Idempotency**: All critical operations use idempotency keys to prevent duplicates
- **Optimistic Locking**: Version-based concurrency control for data updates
- **Audit Logging**: Comprehensive logging of all user actions and security events
- **Offline Support**: Queue-based system for handling offline operations
- **Security**: Role-based access control with escalation prevention
- **Performance**: Optimized for high-volume concurrent operations
