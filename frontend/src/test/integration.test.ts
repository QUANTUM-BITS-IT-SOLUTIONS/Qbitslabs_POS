/**
 * Backend Integration Tests for Critical Business Logic
 * 
 * This file contains integration tests that verify how different components
 * of the POS system interact with each other. Unlike unit tests which test
 * components in isolation, integration tests verify the combined functionality.
 * 
 * Test Structure:
 * - Idempotency Tests: Duplicate transaction prevention
 * - Stock Reservation Tests: Full reservation lifecycle with commit/release
 * - Payment Idempotency Tests: Payment processing with idempotency and refunds
 * - Refund Validation Tests: Refund validation with multiple partial refunds
 * - Day Closing Lock Tests: Lock lifecycle with completion
 * - Tenant Isolation Tests: Multi-level isolation (tenant, store, terminal)
 * - Store Isolation Tests: Store-level access control with admin overrides
 * - Terminal Isolation Tests: Terminal-level access control
 * - Role Escalation Prevention Tests: Role assignment within hierarchy
 * - Authorization Tests: Wildcard pattern permissions
 * - Audit Logging Tests: Event logging with statistics tracking
 * 
 * These tests ensure that the components work correctly when used together
 * and that business logic flows as expected across the system.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getIdempotencyManager, initializeIdempotencyManager, destroyIdempotencyManager } from '@/lib/idempotency';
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

describe('Backend Integration Tests', () => {
  beforeEach(() => {
    // Initialize all managers
    initializeIdempotencyManager();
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
    destroyIdempotencyManager();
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

  describe('Idempotency Tests', () => {
    it('should prevent duplicate transactions with same idempotency key', () => {
      const manager = getIdempotencyManager();
      const key = manager.generateKey();
      
      manager.setPending(key);
      expect(manager.isPending(key)).toBe(true);
      
      manager.setCompleted(key, { success: true });
      expect(manager.isCompleted(key)).toBe(true);
      expect(manager.getResult(key)).toEqual({ success: true });
    });

    it('should handle failed transactions', () => {
      const manager = getIdempotencyManager();
      const key = manager.generateKey();
      
      manager.setPending(key);
      manager.setFailed(key);
      
      expect(manager.isFailed(key)).toBe(true);
    });

    it('should expire old keys', () => {
      const manager = getIdempotencyManager({ ttl: 100 }); // 100ms TTL
      const key = manager.generateKey();
      
      manager.setPending(key);
      expect(manager.hasKey(key)).toBe(true);
      
      // Wait for expiration
      setTimeout(() => {
        expect(manager.hasKey(key)).toBe(false);
      }, 150);
    });
  });

  describe('Stock Reservation Tests', () => {
    it('should reserve stock successfully', async () => {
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

    it('should commit reservation', async () => {
      const manager = getStockReservationManager();
      
      manager.setTotalStock('product-1', 100);
      
      const reservation = await manager.reserveStock('product-1', 10, 'user-1');
      
      // Commit reservation
      await manager.commitReservation(reservation.id);
      
      // Check reservation status
      const updatedReservation = manager.getReservation(reservation.id);
      expect(updatedReservation?.status).toBe('committed');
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

    it('should refund payments', async () => {
      const manager = getPaymentIdempotencyManager();
      const idempotencyKey = 'test-payment-key';
      
      // Process payment
      const payment = await manager.processPayment(100, 'USD', 'card', idempotencyKey);
      
      // Refund payment
      const refundedPayment = await manager.refundPayment(payment.id);
      expect(refundedPayment.status).toBe('refunded');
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
      
      // Invalid refund - exceeds remaining refundable
      const invalidRefund2 = validator.validateRefund('payment-1', 60, 100, 50);
      expect(invalidRefund2.isValid).toBe(false);
      expect(invalidRefund2.errors).toContain('Refund amount cannot exceed remaining refundable amount');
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

    it('should complete locks', async () => {
      const manager = getDayClosingLockManager();
      
      // Acquire lock
      await manager.acquireLock('store-1', '2024-01-01', 'user-1');
      
      // Complete lock
      await manager.completeLock('store-1', '2024-01-01');
      
      // Check lock status
      const lock = manager.getLock('store-1', '2024-01-01');
      expect(lock?.status).toBe('completed');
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

    it('should enforce terminal isolation', () => {
      const manager = getTenantIsolationManager();
      
      // Set context with terminal restrictions
      manager.setContext({
        tenantId: 'tenant-1',
        userId: 'user-1',
        role: 'cashier',
        permissions: ['sales.create'],
        terminalIds: ['terminal-1'],
      });
      
      // Should allow access to assigned terminal
      expect(manager.checkTerminalAccess('terminal-1', 'use')).toBe(true);
      
      // Should deny access to other terminal
      expect(manager.checkTerminalAccess('terminal-2', 'use')).toBe(false);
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

    it('should allow admin access to all stores', () => {
      const manager = getStoreIsolationManager();
      
      // Set context for admin
      manager.setContext({
        storeId: 'store-1',
        tenantId: 'tenant-1',
        userId: 'admin-1',
        role: 'admin',
        permissions: ['*'],
      });
      
      // Should allow access to any store
      expect(manager.canAccessStore('store-1')).toBe(true);
      expect(manager.canAccessStore('store-2')).toBe(true);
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

    it('should allow admin access to all terminals', () => {
      const manager = getTerminalIsolationManager();
      
      // Set context for admin
      manager.setContext({
        terminalId: 'terminal-1',
        storeId: 'store-1',
        tenantId: 'tenant-1',
        userId: 'admin-1',
        role: 'admin',
        permissions: ['*'],
      });
      
      // Should allow access to any terminal
      expect(manager.canAccessTerminal('terminal-1')).toBe(true);
      expect(manager.canAccessTerminal('terminal-2')).toBe(true);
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

    it('should allow role assignment within hierarchy', async () => {
      const manager = getRoleEscalationPreventionManager();
      
      // Create roles
      manager.createRole({ id: 'cashier', name: 'Cashier', permissions: ['sales.create'], level: 1 });
      manager.createRole({ id: 'manager', name: 'Manager', permissions: ['sales.*'], level: 3 });
      
      // Assign manager role to user
      await manager.assignRole('user-1', 'manager', 'admin-1');
      
      // Should be able to assign cashier role
      await manager.assignRole('user-1', 'cashier', 'user-1');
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

    it('should handle wildcard patterns', () => {
      const manager = getAuthorizationManager();
      
      const context = {
        userId: 'user-1',
        tenantId: 'tenant-1',
        role: 'manager',
        permissions: ['sales.*'],
      };
      
      // Should allow sales operations
      const result1 = manager.checkAuthorization(context, 'sales', 'create');
      expect(result1.allowed).toBe(true);
      
      const result2 = manager.checkAuthorization(context, 'sales', 'delete');
      expect(result2.allowed).toBe(true);
      
      // Should deny inventory operations
      const result3 = manager.checkAuthorization(context, 'inventory', 'edit');
      expect(result3.allowed).toBe(false);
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

    it('should track audit statistics', () => {
      const logger = getAuditLogger();
      
      // Log multiple events
      logger.logLogin('user-1', 'tenant-1', true);
      logger.logLogin('user-2', 'tenant-1', false);
      logger.logDataAccess('user-1', 'tenant-1', 'products');
      
      // Get statistics
      const stats = logger.getStatistics();
      expect(stats.totalLogs).toBe(3);
      expect(stats.logsByAction.login).toBe(2);
      expect(stats.logsByAction.data_access).toBe(1);
      expect(stats.successRate).toBeGreaterThan(0);
    });
  });
});
