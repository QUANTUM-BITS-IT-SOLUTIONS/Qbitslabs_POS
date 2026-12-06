# Test Architecture Documentation

## Overview

This document describes the testing architecture for the Qbitslabs POS system. The test suite is designed to ensure reliability, security, performance, and correctness of the Point of Sale system across multiple dimensions.

## Testing Philosophy

The POS system follows a comprehensive testing strategy with the following principles:

1. **Test Isolation**: Each test is independent and can run in any order
2. **Mock-Based Testing**: Managers are mocked to test business logic without external dependencies
3. **Layered Testing**: Tests are organized by type (unit, integration, security, performance, etc.)
4. **Coverage by Design**: Tests cover happy paths, edge cases, error conditions, and security vulnerabilities
5. **Performance Awareness**: Performance tests ensure the system meets load requirements
6. **Security First**: Security tests verify protection against common attack vectors

## Test Layers

### 1. Unit Tests (`unit.test.ts`)
**Purpose**: Test individual components in isolation

**Scope**:
- Manager initialization and configuration
- Individual method behavior
- Input validation
- Error handling
- State management

**Key Managers Tested**:
- Session Manager: Session lifecycle, timeout handling
- MFA Manager: Multi-factor authentication setup and verification
- Secret Manager: Secret storage, caching, rotation
- Idempotency Manager: Key generation, status tracking, expiration
- Offline Queue: Request queuing, processing, offline mode
- Optimistic Lock: Version conflict detection, version incrementing
- Stock Reservation: Stock reserving, overselling prevention
- Payment Idempotency: Duplicate payment prevention
- Refund Validation: Refund amount validation, processing
- Day Closing Lock: Lock acquisition, duplicate prevention
- Tenant/Store/Terminal Isolation: Multi-level access control
- Role Escalation Prevention: Role hierarchy enforcement
- Authorization: Permission-based access control
- Audit Logger: Event logging, security tracking

### 2. Integration Tests (`integration.test.ts`)
**Purpose**: Test component interactions

**Scope**:
- Multi-component workflows
- End-to-end business logic flows
- Cross-manager data consistency
- Lifecycle management

**Key Workflows**:
- Full stock reservation lifecycle (reserve → commit/release)
- Payment processing with idempotency and refunds
- Refund validation with multiple partial refunds
- Day closing lock lifecycle with completion
- Multi-level isolation enforcement
- Role assignment within hierarchy
- Wildcard pattern permissions

### 3. Security Tests (`security.test.ts`)
**Purpose**: Verify security controls and vulnerability prevention

**Scope**:
- Authentication security (session timeout, MFA)
- Secret management (secure storage, rotation)
- Multi-tenancy isolation (tenant, store, terminal)
- Role-based access control (escalation prevention)
- Authorization (permission enforcement)
- Audit logging (tamper prevention, integrity)
- Infrastructure security (database, file storage)
- Input validation (SQL injection, XSS prevention)
- Data encryption (sensitive data protection)

**Security Controls Verified**:
- Session timeout enforcement
- MFA with backup codes
- Secret encryption in storage
- Cross-tenant data isolation
- Cross-store data isolation
- Cross-terminal data isolation
- Role hierarchy enforcement
- Permission escalation prevention
- Audit log immutability
- Database SSL/TLS encryption
- File storage encryption
- SQL injection prevention
- XSS prevention
- Rate limiting
- Encryption key rotation

### 4. Performance Tests (`performance.test.ts`)
**Purpose**: Verify system meets performance requirements

**Scope**:
- API response time monitoring
- Database query time monitoring
- High-volume operations
- Concurrent operation efficiency
- Memory usage
- Load testing (sustained and burst)
- Performance metrics collection

**Performance Thresholds**:
- Stock reservations: <5 seconds for 100 concurrent operations
- Payment processing: <5 seconds for 100 concurrent operations
- Concurrent payments: <1 second for 10 concurrent requests
- Memory increase: <100MB for 1000 operations
- Large datasets: <10 seconds for 100 operations across 100 products
- Sustained load: 5 seconds of continuous operations
- Burst load: <10 seconds for 500 concurrent operations

### 5. Concurrency Tests (`concurrency.test.ts`)
**Purpose**: Verify data integrity under concurrent load

**Scope**:
- Multi-terminal concurrent operations
- Multi-store concurrent operations
- Optimistic locking with version conflicts
- Race condition handling
- Deadlock prevention
- Data consistency verification

**Key Scenarios**:
- Multiple terminals reserving same stock
- Concurrent entity updates with optimistic locking
- Race conditions in payment processing
- Complex cross-resource operations
- Multi-terminal sales with stock and payment

### 6. Database Tests (`database.test.ts`)
**Purpose**: Verify database operations maintain ACID properties

**Scope**:
- Transaction atomicity
- Data consistency
- Transaction isolation
- Data durability
- Time-based expiration (TTL)
- Version-based concurrency
- Referential integrity
- Transaction rollback
- Partial transaction failure

**ACID Properties Tested**:
- **Atomicity**: All operations in a transaction succeed or fail together
- **Consistency**: Database remains in valid state after transactions
- **Isolation**: Concurrent transactions don't interfere
- **Durability**: Committed transactions persist

### 7. Reconciliation Tests (`reconciliation.test.ts`)
**Purpose**: Verify financial data accuracy and auditability

**Scope**:
- Cash reconciliation (with/without discrepancies)
- Refund handling in reconciliation
- Expense reconciliation
- Payment method reconciliation (including split payments)
- Audit trail reconciliation
- Edge cases (zero, negative, large amounts, currency conversion)

**Key Calculations**:
- Expected vs actual cash
- Discrepancy detection
- Refund impact on reconciliation
- Expense approval workflow
- Multi-payment method totals
- Split payment handling

### 8. End-to-End Scenario Tests (`e2e-scenarios.test.ts`)
**Purpose**: Verify complete user workflows

**Scope**:
- Purchase to sale workflow
- Customer credit workflow
- Return processing workflow
- Two-terminal concurrency
- Day closing workflow
- Complex multi-step workflows

**Business Workflows**:
- **Scenario A — Purchase to Sale**: Supplier creation → inventory purchase → stock receipt
- **Scenario B — Customer Credit**: Customer creation → credit sale → ledger verification → partial payment
- **Scenario C — Return**: Sale completion → item return → refund validation → inventory restoration
- **Scenario D — Two-Terminal Concurrency**: Overselling prevention with concurrent sales
- **Scenario E — Day Closing**: Shift opening → sales recording → expenses → collections → reconciliation
- **Cross-Scenario Integration**: Complex workflows combining all features

### 9. API Tests (`api.test.ts`)
**Purpose**: Verify API endpoint functionality

**Scope**:
- Authentication flow
- CRUD operations (sales, inventory, customers)
- Idempotency key handling
- Error response handling
- Authorization header inclusion
- Token management

**API Endpoints Tested**:
- Authentication (login, logout)
- Sales (create, list)
- Inventory (levels, adjustment)
- Customers (create, ledger)
- Payments (process, refund)
- Returns (process, validate)
- Day closing (close, status)

## Test Utilities

### Manager Pattern
All tests use a consistent manager pattern:
```typescript
// Initialize manager
initializeXxxManager();

// Get manager instance
const manager = getXxxManager();

// Use manager
await manager.someOperation();

// Destroy manager
destroyXxxManager();
```

### Mock Managers
Tests use mock implementations of managers to test business logic without external dependencies:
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

## Test Data Conventions

### IDs
- Product IDs: `product-1`, `product-2`, etc.
- User IDs: `user-1`, `user-2`, `cashier-1`, `manager-1`, `admin-1`
- Tenant IDs: `tenant-1`, `tenant-2`
- Store IDs: `store-1`, `store-2`
- Terminal IDs: `terminal-1`, `terminal-2`

### Keys
- Payment keys: `payment-key-123`, `unique-sale-key-123`
- Idempotency keys: `concurrent-payment-test`, `test-payment-key`

### Roles
- `cashier` (level 1): Basic sales operations
- `manager` (level 3): Store management
- `admin` (level 5): Full system access

### Permissions
- Specific: `sales.create`, `sales.view`, `sales.delete`
- Wildcard patterns: `sales.*` (all sales operations)
- Full access: `*` (all operations)

## System Architecture

### Multi-Tenancy
The POS system implements complete multi-tenancy with three levels of isolation:
1. **Tenant Level**: Complete data isolation between tenants
2. **Store Level**: Store-specific data within a tenant
3. **Terminal Level**: Terminal-specific operations within a store

### Idempotency
All critical operations use idempotency keys to prevent duplicate processing:
- Payments
- Sales
- Refunds
- Day closing

### Optimistic Locking
Version-based concurrency control for data updates:
- Each entity has a version number
- Updates check version before applying
- Version conflicts are rejected

### Offline Support
Queue-based system for handling operations when offline:
- Requests are queued when offline
- Queue is processed when connection restored
- Failed requests can be retried

### Audit Logging
Comprehensive logging of all user actions:
- Login/logout events
- Data access
- Data modifications
- Permission denials
- Role changes
- Security events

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

# Run specific test suite
npm test -- -t "MFA Manager Tests"
```

## Test Coverage Goals

- **Unit Tests**: >90% code coverage for business logic
- **Integration Tests**: All critical workflows covered
- **Security Tests**: All security controls verified
- **Performance Tests**: All performance thresholds met
- **Concurrency Tests**: All race conditions handled
- **Database Tests**: All ACID properties verified
- **Reconciliation Tests**: All financial flows covered
- **E2E Scenarios**: All critical user journeys covered
- **API Tests**: All endpoints tested with error cases

## Continuous Integration

Tests should run on every:
- Code commit
- Pull request
- Merge to main branch

Failed tests should:
- Block the commit/PR
- Notify the team
- Require fix before proceeding

## Maintenance

### Adding New Tests
1. Identify the appropriate test file based on test type
2. Add test to existing describe block or create new one
3. Follow existing test patterns and conventions
4. Use mock managers for dependencies
5. Test both happy path and error cases
6. Update this documentation if adding new test types

### Updating Tests
1. Ensure test remains isolated
2. Verify test still passes after changes
3. Update test data if business logic changes
4. Add new test cases for new functionality
5. Remove obsolete tests

### Debugging Failed Tests
1. Run test in isolation to identify issue
2. Check manager initialization and cleanup
3. Verify mock manager behavior
4. Review test data and expectations
5. Check for timing issues in async tests
