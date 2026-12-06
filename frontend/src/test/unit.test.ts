/**
 * Unit Tests for Security and Reliability Modules
 * 
 * This file contains comprehensive unit tests for individual components of the POS system.
 * Each test suite focuses on a specific manager/module and tests its functionality in isolation.
 * 
 * Test Structure:
 * - Session Manager Tests: Session lifecycle and management
 * - MFA Manager Tests: Multi-factor authentication setup and verification
 * - Secret Manager Tests: Secret storage, caching, and rotation
 * - Idempotency Manager Tests: Unique key generation and status tracking
 * - Offline Queue Tests: Request queuing and offline mode handling
 * - Optimistic Lock Tests: Version conflict detection and management
 * - Stock Reservation Tests: Stock reservation, overselling prevention
 * - Payment Idempotency Tests: Duplicate payment prevention
 * - Refund Validation Tests: Refund amount validation and processing
 * - Day Closing Lock Tests: Lock acquisition and duplicate prevention
 * - Tenant Isolation Tests: Cross-tenant access prevention
 * - Store Isolation Tests: Cross-store access prevention
 * - Terminal Isolation Tests: Cross-terminal access prevention
 * - Role Escalation Prevention Tests: Role hierarchy enforcement
 * - Authorization Tests: Permission-based access control
 * - Audit Logging Tests: Event logging and security tracking
 * 
 * All managers are initialized before each test and destroyed after each test
 * to ensure test isolation and prevent state leakage between tests.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getSessionManager, initializeSessionManager, destroySessionManager } from '@/lib/sessionManager';
import { getMFAManager, initializeMFAManager, destroyMFAManager } from '@/lib/mfa';
import { getSecretManager, initializeSecretManager, destroySecretManager } from '@/lib/secretManager';
import { getIdempotencyManager, initializeIdempotencyManager, destroyIdempotencyManager } from '@/lib/idempotency';
import { getOfflineQueue, initializeOfflineQueue, destroyOfflineQueue } from '@/lib/offlineQueue';
import { getOptimisticLockManager, initializeOptimisticLockManager, destroyOptimisticLockManager } from '@/lib/optimisticLock';
import { getStockReservationManager, initializeStockReservationManager, destroyStockReservationManager } from '@/lib/stockReservation';
import { getPaymentIdempotencyManager, initializePaymentIdempotencyManager, destroyPaymentIdempotencyManager } from '@/lib/paymentIdempotency';
import { getRefundValidator, initializeRefundValidator, destroyRefundValidator } from '@/lib/refundValidation';
import { getDayClosingLockManager, initializeDayClosingLockManager, destroyDayClosingLockManager } from '@/lib/dayClosingLock';
import { getTenantIsolationManager, initializeTenantIsolationManager, destroyTenantIsolationManager } from '@/lib/tenantIsolation';
import { getStoreIsolationManager, initializeStoreIsolationManager, destroyStoreIsolationManager } from '@/lib/storeIsolation';
import { getTerminalIsolationManager, initializeTerminalIsolationManager, destroyTerminalIsolationManager } from '@/lib/terminalIsolation';
import { getRoleEscalationPreventionManager, initializeRoleEscalationPreventionManager, destroyRoleEscalationPreventionManager } from '@/lib/roleEscalationPrevention';
import { getAuthorizationManager, initializeAuthorizationManager, destroyAuthorizationManager } from '@/lib/authorization';
import { getAuditLogger, initializeAuditLogger, destroyAuditLogger } from '@/lib/auditLogger';

describe('Unit Tests for Security and Reliability Modules', () => {
  beforeEach(() => {
    // Initialize all managers
    initializeSessionManager();
    initializeMFAManager();
    initializeSecretManager();
    initializeIdempotencyManager();
    initializeOfflineQueue();
    initializeOptimisticLockManager();
    initializeStockReservationManager();
    initializePaymentIdempotencyManager();
    initializeRefundValidator();
    initializeDayClosingLockManager();
    initializeTenantIsolationManager();
    initializeStoreIsolationManager();
    initializeTerminalIsolationManager();
    initializeRoleEscalationPreventionManager();
    initializeAuthorizationManager();
    initializeAuditLogger();
  });

  afterEach(() => {
    // Destroy all managers
    destroySessionManager();
    destroyMFAManager();
    destroySecretManager();
    destroyIdempotencyManager();
    destroyOfflineQueue();
    destroyOptimisticLockManager();
    destroyStockReservationManager();
    destroyPaymentIdempotencyManager();
    destroyRefundValidator();
    destroyDayClosingLockManager();
    destroyTenantIsolationManager();
    destroyStoreIsolationManager();
    destroyTerminalIsolationManager();
    destroyRoleEscalationPreventionManager();
    destroyAuthorizationManager();
    destroyAuditLogger();
  });

  describe('Session Manager Tests', () => {
    it('should track user activity', () => {
      const manager = getSessionManager();
      
      // Initial activity
      const initialInfo = manager.getSessionInfo();
      expect(initialInfo.lastActivity).toBeGreaterThan(0);
      
      // Update activity
      manager.updateActivity();
      const updatedInfo = manager.getSessionInfo();
      expect(updatedInfo.lastActivity).toBeGreaterThan(initialInfo.lastActivity);
    });

    it('should handle session timeout', async () => {
      const manager = getSessionManager({ idleTimeout: 100 }); // 100ms timeout
      let timeoutCalled = false;
      
      manager.setOnTimeout(() => {
        timeoutCalled = true;
      });
      
      // Wait for timeout
      await new Promise(resolve => setTimeout(resolve, 150));
      
      expect(timeoutCalled).toBe(true);
    });

    it('should extend session', () => {
      const manager = getSessionManager();
      
      const initialInfo = manager.getSessionInfo();
      
      // Extend session
      manager.extendSession();
      
      const extendedInfo = manager.getSessionInfo();
      expect(extendedInfo.lastActivity).toBeGreaterThan(initialInfo.lastActivity);
    });
  });

  describe('MFA Manager Tests', () => {
    it('should enable MFA', async () => {
      const manager = getMFAManager({ enabled: true });
      
      const setup = await manager.enableMFA('user-1');
      
      expect(setup.secret).toBeDefined();
      expect(setup.qrCode).toBeDefined();
      expect(setup.backupCodes).toHaveLength(10);
    });

    it('should verify MFA code', async () => {
      const manager = getMFAManager({ enabled: true });
      
      // Enable MFA
      await manager.enableMFA('user-1');
      
      // Verify with backup code
      const backupCodes = manager['backupCodes'];
      const isValid = await manager.verifyMFA(backupCodes[0]);
      
      expect(isValid).toBe(true);
    });

    it('should check MFA status', () => {
      const manager = getMFAManager({ enabled: true, method: 'totp' });
      
      const status = manager.getMFAStatus();
      expect(status.enabled).toBe(true);
      expect(status.method).toBe('totp');
    });
  });

  describe('Secret Manager Tests', () => {
    it('should store and retrieve secrets', async () => {
      const manager = getSecretManager();
      
      // Set secret
      await manager.setSecret('API_KEY', 'test-api-key');
      
      // Get secret
      const secret = await manager.getSecret('API_KEY');
      expect(secret).toBe('test-api-key');
    });

    it('should handle secret caching', async () => {
      const manager = getSecretManager({ cacheTTL: 1000 });
      
      // Set secret
      await manager.setSecret('API_KEY', 'test-api-key');
      
      // Get secret twice
      const secret1 = await manager.getSecret('API_KEY');
      const secret2 = await manager.getSecret('API_KEY');
      
      expect(secret1).toBe(secret2);
    });

    it('should delete secrets', async () => {
      const manager = getSecretManager();
      
      // Set secret
      await manager.setSecret('API_KEY', 'test-api-key');
      
      // Delete secret
      await manager.deleteSecret('API_KEY');
      
      // Get secret should return null
      const secret = await manager.getSecret('API_KEY');
      expect(secret).toBeNull();
    });
  });

  describe('Idempotency Manager Tests', () => {
    it('should generate unique keys', () => {
      const manager = getIdempotencyManager();
      
      const key1 = manager.generateKey();
      const key2 = manager.generateKey();
      
      expect(key1).not.toBe(key2);
      expect(key1).toBeDefined();
      expect(key2).toBeDefined();
    });

    it('should track key status', () => {
      const manager = getIdempotencyManager();
      const key = manager.generateKey();
      
      // Initially no key
      expect(manager.hasKey(key)).toBe(false);
      
      // Set pending
      manager.setPending(key);
      expect(manager.hasKey(key)).toBe(true);
      expect(manager.isPending(key)).toBe(true);
      
      // Set completed
      manager.setCompleted(key, { result: 'success' });
      expect(manager.isCompleted(key)).toBe(true);
      expect(manager.getResult(key)).toEqual({ result: 'success' });
    });

    it('should handle failed keys', () => {
      const manager = getIdempotencyManager();
      const key = manager.generateKey();
      
      manager.setPending(key);
      manager.setFailed(key);
      
      expect(manager.isFailed(key)).toBe(true);
    });

    it('should expire old keys', async () => {
      const manager = getIdempotencyManager({ ttl: 100 }); // 100ms TTL
      const key = manager.generateKey();
      
      manager.setPending(key);
      expect(manager.hasKey(key)).toBe(true);
      
      // Wait for expiration
      await new Promise(resolve => setTimeout(resolve, 150));
      
      expect(manager.hasKey(key)).toBe(false);
    });
  });

  describe('Offline Queue Tests', () => {
    it('should add requests to queue', async () => {
      const queue = getOfflineQueue();
      
      const requestId = await queue.addRequest({
        method: 'POST',
        url: '/api/test',
        headers: { 'Content-Type': 'application/json' },
        body: { test: 'data' },
      });
      
      expect(requestId).toBeDefined();
      
      const status = queue.getQueueStatus();
      expect(status.total).toBe(1);
      expect(status.pending).toBe(1);
    });

    it('should process queue when online', async () => {
      const queue = getOfflineQueue();
      
      // Mock fetch
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ success: true }),
      });
      
      // Add request
      await queue.addRequest({
        method: 'POST',
        url: '/api/test',
        headers: { 'Content-Type': 'application/json' },
        body: { test: 'data' },
      });
      
      // Process queue
      await queue.processQueue();
      
      // Check status
      const status = queue.getQueueStatus();
      expect(status.completed).toBe(1);
    });

    it('should handle offline mode', async () => {
      const queue = getOfflineQueue();
      
      // Simulate offline
      Object.defineProperty(navigator, 'onLine', { value: false, writable: true });
      
      // Add request
      await queue.addRequest({
        method: 'POST',
        url: '/api/test',
        headers: { 'Content-Type': 'application/json' },
        body: { test: 'data' },
      });
      
      // Check status
      const status = queue.getQueueStatus();
      expect(status.pending).toBe(1);
      
      // Restore online
      Object.defineProperty(navigator, 'onLine', { value: true, writable: true });
    });
  });

  describe('Optimistic Lock Tests', () => {
    it('should handle version conflicts', async () => {
      const manager = getOptimisticLockManager();
      
      // Create entity
      const entity = {
        id: 'entity-1',
        version: 1,
        updatedAt: Date.now(),
        data: 'initial',
      };
      
      manager.setVersion('entity-1', 1);
      
      // Update entity
      await manager.acquireLock(entity, async (e) => {
        e.data = 'updated';
        return e;
      });
      
      // Try to update with old version
      const oldEntity = { ...entity, version: 1 };
      
      await expect(manager.acquireLock(oldEntity, async (e) => {
        e.data = 'should-fail';
        return e;
      })).rejects.toThrow('Version conflict');
    });

    it('should increment versions', () => {
      const manager = getOptimisticLockManager();
      
      manager.setVersion('entity-1', 1);
      const newVersion = manager.incrementVersion('entity-1');
      
      expect(newVersion).toBe(2);
      expect(manager.getVersion('entity-1')).toBe(2);
    });
  });

  describe('Stock Reservation Tests', () => {
    it('should reserve stock', async () => {
      const manager = getStockReservationManager();
      
      // Set initial stock
      manager.setTotalStock('product-1', 100);
      
      // Reserve stock
      const reservation = await manager.reserveStock('product-1', 10, 'user-1');
      
      expect(reservation.productId).toBe('product-1');
      expect(reservation.quantity).toBe(10);
      expect(reservation.status).toBe('active');
      
      // Check stock level
      const stockLevel = manager.getStockLevel('product-1');
      expect(stockLevel.availableStock).toBe(90);
    });

    it('should prevent overselling', async () => {
      const manager = getStockReservationManager();
      
      manager.setTotalStock('product-1', 10);
      
      // Reserve all stock
      await manager.reserveStock('product-1', 10, 'user-1');
      
      // Try to reserve more
      await expect(manager.reserveStock('product-1', 1, 'user-2')).rejects.toThrow('Insufficient stock');
    });

    it('should release reserved stock', async () => {
      const manager = getStockReservationManager();
      
      manager.setTotalStock('product-1', 100);
      
      const reservation = await manager.reserveStock('product-1', 10, 'user-1');
      
      // Release reservation
      await manager.releaseReservation(reservation.id);
      
      // Check stock level
      const stockLevel = manager.getStockLevel('product-1');
      expect(stockLevel.availableStock).toBe(100);
    });
  });

  describe('Payment Idempotency Tests', () => {
    it('should prevent duplicate payments', async () => {
      const manager = getPaymentIdempotencyManager();
      const idempotencyKey = 'test-payment-key';
      
      // Process first payment
      const payment1 = await manager.processPayment(100, 'USD', 'card', idempotencyKey);
      expect(payment1.status).toBe('completed');
      
      // Process same payment again
      const payment2 = await manager.processPayment(100, 'USD', 'card', idempotencyKey);
      expect(payment2.id).toBe(payment1.id);
      expect(payment2.status).toBe('completed');
    });

    it('should handle payment failures', async () => {
      const manager = getPaymentIdempotencyManager();
      const idempotencyKey = 'test-payment-key';
      
      // Process payment with invalid amount
      await expect(manager.processPayment(-100, 'USD', 'card', idempotencyKey)).rejects.toThrow();
      
      // Check payment status
      const payment = manager.getPaymentByIdempotencyKey(idempotencyKey);
      expect(payment?.status).toBe('failed');
    });
  });

  describe('Refund Validation Tests', () => {
    it('should validate refund amounts', () => {
      const validator = getRefundValidator();
      
      // Valid refund
      const validRefund = validator.validateRefund('payment-1', 50, 100, 0);
      expect(validRefund.isValid).toBe(true);
      
      // Invalid refund - exceeds original amount
      const invalidRefund = validator.validateRefund('payment-1', 150, 100, 0);
      expect(invalidRefund.isValid).toBe(false);
      expect(invalidRefund.errors).toContain('Refund amount cannot exceed original payment amount');
    });

    it('should process refunds', async () => {
      const validator = getRefundValidator();
      
      const refund = await validator.processRefund('payment-1', 50, 'Customer request', 'admin-1');
      expect(refund.status).toBe('completed');
      expect(refund.amount).toBe(50);
    });
  });

  describe('Day Closing Lock Tests', () => {
    it('should acquire and release locks', async () => {
      const manager = getDayClosingLockManager();
      
      // Acquire lock
      const lock = await manager.acquireLock('store-1', '2024-01-01', 'user-1');
      expect(lock.status).toBe('active');
      expect(manager.isLocked('store-1', '2024-01-01')).toBe(true);
      
      // Release lock
      await manager.releaseLock('store-1', '2024-01-01');
      expect(manager.isLocked('store-1', '2024-01-01')).toBe(false);
    });

    it('should prevent duplicate locks', async () => {
      const manager = getDayClosingLockManager();
      
      // Acquire first lock
      await manager.acquireLock('store-1', '2024-01-01', 'user-1');
      
      // Try to acquire second lock
      await expect(manager.acquireLock('store-1', '2024-01-01', 'user-2')).rejects.toThrow('Day closing already locked');
    });
  });

  describe('Tenant Isolation Tests', () => {
    it('should enforce tenant isolation', () => {
      const manager = getTenantIsolationManager();
      
      // Set context for tenant-1
      manager.setContext({
        tenantId: 'tenant-1',
        userId: 'user-1',
        role: 'admin',
        permissions: ['*'],
      });
      
      // Should allow access to same tenant
      expect(manager.checkAccess('tenant-1', 'view')).toBe(true);
      
      // Should deny access to different tenant
      expect(manager.checkAccess('tenant-2', 'view')).toBe(false);
    });

    it('should enforce store isolation', () => {
      const manager = getTenantIsolationManager();
      
      // Set context with store restrictions
      manager.setContext({
        tenantId: 'tenant-1',
        userId: 'user-1',
        role: 'manager',
        permissions: ['*'],
        storeIds: ['store-1'],
      });
      
      // Should allow access to assigned store
      expect(manager.checkStoreAccess('store-1', 'view')).toBe(true);
      
      // Should deny access to other store
      expect(manager.checkStoreAccess('store-2', 'view')).toBe(false);
    });
  });

  describe('Store Isolation Tests', () => {
    it('should enforce store isolation', () => {
      const manager = getStoreIsolationManager();
      
      // Set context for store-1
      manager.setContext({
        storeId: 'store-1',
        tenantId: 'tenant-1',
        userId: 'user-1',
        role: 'cashier',
        permissions: ['sales.create'],
      });
      
      // Should allow access to same store
      expect(manager.checkAccess('store-1', 'view')).toBe(true);
      
      // Should deny access to different store
      expect(manager.checkAccess('store-2', 'view')).toBe(false);
    });
  });

  describe('Terminal Isolation Tests', () => {
    it('should enforce terminal isolation', () => {
      const manager = getTerminalIsolationManager();
      
      // Set context for terminal-1
      manager.setContext({
        terminalId: 'terminal-1',
        storeId: 'store-1',
        tenantId: 'tenant-1',
        userId: 'user-1',
        role: 'cashier',
        permissions: ['sales.create'],
      });
      
      // Should allow access to same terminal
      expect(manager.checkAccess('terminal-1', 'use')).toBe(true);
      
      // Should deny access to different terminal
      expect(manager.checkAccess('terminal-2', 'use')).toBe(false);
    });
  });

  describe('Role Escalation Prevention Tests', () => {
    it('should prevent role escalation', async () => {
      const manager = getRoleEscalationPreventionManager();
      
      // Create roles
      manager.createRole({ id: 'cashier', name: 'Cashier', permissions: ['sales.create'], level: 1 });
      manager.createRole({ id: 'admin', name: 'Admin', permissions: ['*'], level: 5 });
      
      // Assign cashier role to user
      await manager.assignRole('user-1', 'cashier', 'admin-1');
      
      // Try to assign admin role to cashier (should fail)
      await expect(manager.assignRole('user-1', 'admin', 'user-1')).rejects.toThrow('Role escalation denied');
    });

    it('should check permissions correctly', async () => {
      const manager = getRoleEscalationPreventionManager();
      
      // Create roles
      manager.createRole({ id: 'cashier', name: 'Cashier', permissions: ['sales.create', 'sales.view'], level: 1 });
      
      // Assign role
      await manager.assignRole('user-1', 'cashier', 'admin-1');
      
      // Check permissions
      expect(manager.hasPermission('user-1', 'sales.create')).toBe(true);
      expect(manager.hasPermission('user-1', 'sales.view')).toBe(true);
      expect(manager.hasPermission('user-1', 'sales.delete')).toBe(false);
    });
  });

  describe('Authorization Tests', () => {
    it('should enforce authorization rules', () => {
      const manager = getAuthorizationManager();
      
      const context = {
        userId: 'user-1',
        tenantId: 'tenant-1',
        role: 'cashier',
        permissions: ['sales.create', 'sales.view'],
      };
      
      // Should allow sales creation
      const result1 = manager.checkAuthorization(context, 'sales', 'create');
      expect(result1.allowed).toBe(true);
      
      // Should deny sales deletion
      const result2 = manager.checkAuthorization(context, 'sales', 'delete');
      expect(result2.allowed).toBe(false);
    });

    it('should handle wildcard permissions', () => {
      const manager = getAuthorizationManager();
      
      const context = {
        userId: 'user-1',
        tenantId: 'tenant-1',
        role: 'admin',
        permissions: ['*'],
      };
      
      // Should allow all operations
      const result = manager.checkAuthorization(context, 'sales', 'delete');
      expect(result.allowed).toBe(true);
    });
  });

  describe('Audit Logging Tests', () => {
    it('should log audit events', () => {
      const logger = getAuditLogger();
      
      // Log login event
      logger.logLogin('user-1', 'tenant-1', true, '192.168.1.1', 'Mozilla/5.0');
      
      // Log data access
      logger.logDataAccess('user-1', 'tenant-1', 'products', 'product-1', 'view');
      
      // Log data modification
      logger.logDataModification('user-1', 'tenant-1', 'products', 'product-1', 'update', { price: 100 });
      
      // Get logs
      const logs = logger.getLogs({ userId: 'user-1' });
      expect(logs.length).toBe(3);
      expect(logs[0].action).toBe('data_modification');
      expect(logs[1].action).toBe('data_access');
      expect(logs[2].action).toBe('login');
    });

    it('should log security events', () => {
      const logger = getAuditLogger();
      
      // Log permission denied
      logger.logPermissionDenied('user-1', 'tenant-1', 'sales', 'delete', 'Insufficient permissions');
      
      // Log role change
      logger.logRoleChange('user-1', 'tenant-1', 'cashier', 'manager', 'admin-1');
      
      // Get security events
      const events = logger.getSecurityEvents();
      expect(events.length).toBe(2);
      expect(events[0].type).toBe('role_change');
      expect(events[1].type).toBe('permission_denied');
    });
  });
});
