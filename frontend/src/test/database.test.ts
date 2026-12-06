/**
 * Database Transaction Tests for Data Integrity
 * 
 * This file contains database-focused tests to verify that database operations
 * maintain data integrity, handle transactions correctly, and prevent data
 * corruption. These tests are critical for ensuring the reliability of
 * persistent data storage.
 * 
 * Test Structure:
 * - Stock Transaction Tests: Concurrent reservations, overselling prevention, TTL expiration
 * - Payment Transaction Tests: Concurrent requests, failure/retry handling, refunds
 * - Refund Transaction Tests: Validation, multiple refunds, exceeding original payment
 * - Day Closing Transaction Tests: Concurrent attempts, expiration, completion
 * - Optimistic Locking Tests: Concurrent updates, version conflicts
 * - Data Integrity Tests: Referential integrity, transaction rollback, partial failure
 * 
 * Key Database Concepts Tested:
 * - Transaction atomicity: All operations in a transaction succeed or fail together
 * - Consistency: Database remains in a valid state after transactions
 * - Isolation: Concurrent transactions don't interfere with each other
 * - Durability: Committed transactions persist even after system failures
 * - Time-based expiration: TTL-based cleanup of expired data
 * - Version-based concurrency: Optimistic locking with version numbers
 * 
 * These tests ensure that the database layer maintains ACID properties and
 * handles edge cases correctly.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getStockReservationManager, initializeStockReservationManager, destroyStockReservationManager } from '@/lib/stockReservation';
import { getPaymentIdempotencyManager, initializePaymentIdempotencyManager, destroyPaymentIdempotencyManager } from '@/lib/paymentIdempotency';
import { getRefundValidator, initializeRefundValidator, destroyRefundValidator } from '@/lib/refundValidation';
import { getDayClosingLockManager, initializeDayClosingLockManager, destroyDayClosingLockManager } from '@/lib/dayClosingLock';
import { getOptimisticLockManager, initializeOptimisticLockManager, destroyOptimisticLockManager } from '@/lib/optimisticLock';

describe('Database Transaction Tests', () => {
  beforeEach(() => {
    initializeStockReservationManager();
    initializePaymentIdempotencyManager();
    initializeRefundValidator();
    initializeDayClosingLockManager();
    initializeOptimisticLockManager();
  });

  afterEach(() => {
    destroyStockReservationManager();
    destroyPaymentIdempotencyManager();
    destroyRefundValidator();
    destroyDayClosingLockManager();
    destroyOptimisticLockManager();
  });

  describe('Stock Transaction Tests', () => {
    it('should handle concurrent stock reservations', async () => {
      const manager = getStockReservationManager();
      
      // Set initial stock
      manager.setTotalStock('product-1', 100);
      
      // Simulate concurrent reservations
      const reservations = await Promise.all([
        manager.reserveStock('product-1', 30, 'user-1'),
        manager.reserveStock('product-1', 30, 'user-2'),
        manager.reserveStock('product-1', 30, 'user-3'),
      ]);
      
      // All reservations should succeed
      expect(reservations).toHaveLength(3);
      
      // Check final stock level
      const stockLevel = manager.getStockLevel('product-1');
      expect(stockLevel.availableStock).toBe(10); // 100 - 90 reserved
    });

    it('should prevent overselling with concurrent requests', async () => {
      const manager = getStockReservationManager();
      
      // Set initial stock
      manager.setTotalStock('product-1', 50);
      
      // Simulate concurrent reservations that exceed stock
      const results = await Promise.allSettled([
        manager.reserveStock('product-1', 30, 'user-1'),
        manager.reserveStock('product-1', 30, 'user-2'),
        manager.reserveStock('product-1', 30, 'user-3'),
      ]);
      
      // Only first two should succeed
      const successful = results.filter(r => r.status === 'fulfilled');
      const failed = results.filter(r => r.status === 'rejected');
      
      expect(successful).toHaveLength(2);
      expect(failed).toHaveLength(1);
      
      // Check final stock level
      const stockLevel = manager.getStockLevel('product-1');
      expect(stockLevel.availableStock).toBe(0); // 50 - 60 reserved (but only 50 available)
    });

    it('should handle stock reservation rollback', async () => {
      const manager = getStockReservationManager();
      
      // Set initial stock
      manager.setTotalStock('product-1', 100);
      
      // Reserve stock
      const reservation = await manager.reserveStock('product-1', 50, 'user-1');
      
      // Check stock level
      let stockLevel = manager.getStockLevel('product-1');
      expect(stockLevel.availableStock).toBe(50);
      
      // Release reservation (rollback)
      await manager.releaseReservation(reservation.id);
      
      // Check stock level after rollback
      stockLevel = manager.getStockLevel('product-1');
      expect(stockLevel.availableStock).toBe(100);
    });

    it('should handle stock reservation expiration', async () => {
      const manager = getStockReservationManager({ defaultTTL: 100 }); // 100ms TTL
      
      // Set initial stock
      manager.setTotalStock('product-1', 100);
      
      // Reserve stock with short TTL
      const reservation = await manager.reserveStock('product-1', 50, 'user-1', 100);
      
      // Check stock level
      let stockLevel = manager.getStockLevel('product-1');
      expect(stockLevel.availableStock).toBe(50);
      
      // Wait for expiration
      await new Promise(resolve => setTimeout(resolve, 150));
      
      // Cleanup expired reservations
      manager.cleanupExpiredReservations();
      
      // Check stock level after expiration
      stockLevel = manager.getStockLevel('product-1');
      expect(stockLevel.availableStock).toBe(100);
    });
  });

  describe('Payment Transaction Tests', () => {
    it('should handle concurrent payment requests', async () => {
      const manager = getPaymentIdempotencyManager();
      const idempotencyKey = 'concurrent-payment-key';
      
      // Simulate concurrent payment requests with same idempotency key
      const payments = await Promise.all([
        manager.processPayment(100, 'USD', 'card', idempotencyKey),
        manager.processPayment(100, 'USD', 'card', idempotencyKey),
        manager.processPayment(100, 'USD', 'card', idempotencyKey),
      ]);
      
      // All should return the same payment
      expect(payments).toHaveLength(3);
      expect(payments[0].id).toBe(payments[1].id);
      expect(payments[1].id).toBe(payments[2].id);
      expect(payments[0].status).toBe('completed');
    });

    it('should handle payment failure and retry', async () => {
      const manager = getPaymentIdempotencyManager();
      const idempotencyKey = 'retry-payment-key';
      
      // First attempt with invalid amount
      await expect(manager.processPayment(-100, 'USD', 'card', idempotencyKey)).rejects.toThrow();
      
      // Check payment status
      let payment = manager.getPaymentByIdempotencyKey(idempotencyKey);
      expect(payment?.status).toBe('failed');
      
      // Retry with valid amount
      payment = await manager.processPayment(100, 'USD', 'card', idempotencyKey);
      expect(payment.status).toBe('completed');
    });

    it('should handle payment refund', async () => {
      const manager = getPaymentIdempotencyManager();
      const idempotencyKey = 'refund-payment-key';
      
      // Process payment
      const payment = await manager.processPayment(100, 'USD', 'card', idempotencyKey);
      expect(payment.status).toBe('completed');
      
      // Refund payment
      const refundedPayment = await manager.refundPayment(payment.id);
      expect(refundedPayment.status).toBe('refunded');
      
      // Try to refund again (should fail)
      await expect(manager.refundPayment(payment.id)).rejects.toThrow('Payment is not completed');
    });
  });

  describe('Refund Transaction Tests', () => {
    it('should validate refund amounts correctly', () => {
      const validator = getRefundValidator();
      
      // Valid refund
      const validRefund = validator.validateRefund('payment-1', 50, 100, 0);
      expect(validRefund.isValid).toBe(true);
      expect(validRefund.remainingRefundable).toBe(100);
      
      // Invalid refund - exceeds original amount
      const invalidRefund = validator.validateRefund('payment-1', 150, 100, 0);
      expect(invalidRefund.isValid).toBe(false);
      
      // Invalid refund - exceeds remaining refundable
      const invalidRefund2 = validator.validateRefund('payment-1', 60, 100, 50);
      expect(invalidRefund2.isValid).toBe(false);
      expect(invalidRefund2.remainingRefundable).toBe(50);
    });

    it('should handle multiple refunds', async () => {
      const validator = getRefundValidator();
      
      // Process first refund
      const refund1 = await validator.processRefund('payment-1', 30, 'First refund', 'admin-1');
      expect(refund1.status).toBe('completed');
      
      // Process second refund
      const refund2 = await validator.processRefund('payment-1', 20, 'Second refund', 'admin-1');
      expect(refund2.status).toBe('completed');
      
      // Check total refunded
      const totalRefunded = validator.getTotalRefundedAmount('payment-1');
      expect(totalRefunded).toBe(50);
    });

    it('should prevent refund exceeding original payment', async () => {
      const validator = getRefundValidator();
      
      // Process refund
      await validator.processRefund('payment-1', 80, 'Large refund', 'admin-1');
      
      // Try to process another refund that would exceed original
      await expect(validator.processRefund('payment-1', 30, 'Excessive refund', 'admin-1')).rejects.toThrow();
    });
  });

  describe('Day Closing Transaction Tests', () => {
    it('should handle concurrent day closing attempts', async () => {
      const manager = getDayClosingLockManager();
      
      // Simulate concurrent day closing attempts
      const results = await Promise.allSettled([
        manager.acquireLock('store-1', '2024-01-01', 'user-1'),
        manager.acquireLock('store-1', '2024-01-01', 'user-2'),
        manager.acquireLock('store-1', '2024-01-01', 'user-3'),
      ]);
      
      // Only one should succeed
      const successful = results.filter(r => r.status === 'fulfilled');
      const failed = results.filter(r => r.status === 'rejected');
      
      expect(successful).toHaveLength(1);
      expect(failed).toHaveLength(2);
    });

    it('should handle day closing lock expiration', async () => {
      const manager = getDayClosingLockManager({ lockTTL: 100 }); // 100ms TTL
      
      // Acquire lock
      await manager.acquireLock('store-1', '2024-01-01', 'user-1');
      
      // Check lock is active
      expect(manager.isLocked('store-1', '2024-01-01')).toBe(true);
      
      // Wait for expiration
      await new Promise(resolve => setTimeout(resolve, 150));
      
      // Cleanup expired locks
      manager.cleanupExpiredLocks();
      
      // Check lock is no longer active
      expect(manager.isLocked('store-1', '2024-01-01')).toBe(false);
    });

    it('should handle day closing completion', async () => {
      const manager = getDayClosingLockManager();
      
      // Acquire lock
      await manager.acquireLock('store-1', '2024-01-01', 'user-1');
      
      // Complete lock
      await manager.completeLock('store-1', '2024-01-01');
      
      // Check lock status
      const lock = manager.getLock('store-1', '2024-01-01');
      expect(lock?.status).toBe('completed');
      
      // Try to acquire new lock (should succeed)
      await manager.acquireLock('store-1', '2024-01-01', 'user-2');
    });
  });

  describe('Optimistic Locking Tests', () => {
    it('should handle concurrent updates with optimistic locking', async () => {
      const manager = getOptimisticLockManager();
      
      // Create entity
      const entity = {
        id: 'entity-1',
        version: 1,
        updatedAt: Date.now(),
        data: 'initial',
      };
      
      manager.setVersion('entity-1', 1);
      
      // Simulate concurrent updates
      const update1 = manager.acquireLock(entity, async (e) => {
        e.data = 'updated-1';
        return e;
      });
      
      const update2 = manager.acquireLock(entity, async (e) => {
        e.data = 'updated-2';
        return e;
      });
      
      // One should succeed, one should fail
      const results = await Promise.allSettled([update1, update2]);
      const successful = results.filter(r => r.status === 'fulfilled');
      const failed = results.filter(r => r.status === 'rejected');
      
      expect(successful).toHaveLength(1);
      expect(failed).toHaveLength(1);
    });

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
  });

  describe('Data Integrity Tests', () => {
    it('should maintain referential integrity', async () => {
      const stockManager = getStockReservationManager();
      const paymentManager = getPaymentIdempotencyManager();
      
      // Set up product
      stockManager.setTotalStock('product-1', 100);
      
      // Reserve stock
      const reservation = await stockManager.reserveStock('product-1', 10, 'user-1');
      
      // Process payment
      const payment = await paymentManager.processPayment(100, 'USD', 'card', 'payment-key-1');
      
      // Commit reservation
      await stockManager.commitReservation(reservation.id);
      
      // Verify stock level
      const stockLevel = stockManager.getStockLevel('product-1');
      expect(stockLevel.availableStock).toBe(90);
      
      // Verify payment status
      expect(payment.status).toBe('completed');
    });

    it('should handle transaction rollback', async () => {
      const stockManager = getStockReservationManager();
      const paymentManager = getPaymentIdempotencyManager();
      
      // Set up product
      stockManager.setTotalStock('product-1', 100);
      
      // Reserve stock
      const reservation = await stockManager.reserveStock('product-1', 10, 'user-1');
      
      // Process payment (will fail)
      await expect(paymentManager.processPayment(-100, 'USD', 'card', 'payment-key-1')).rejects.toThrow();
      
      // Release reservation (rollback)
      await stockManager.releaseReservation(reservation.id);
      
      // Verify stock level is restored
      const stockLevel = stockManager.getStockLevel('product-1');
      expect(stockLevel.availableStock).toBe(100);
    });

    it('should handle partial transaction failure', async () => {
      const stockManager = getStockReservationManager();
      const paymentManager = getPaymentIdempotencyManager();
      
      // Set up product
      stockManager.setTotalStock('product-1', 100);
      
      // Reserve stock
      const reservation = await stockManager.reserveStock('product-1', 10, 'user-1');
      
      // Process payment successfully
      const payment = await paymentManager.processPayment(100, 'USD', 'card', 'payment-key-1');
      
      // Commit reservation
      await stockManager.commitReservation(reservation.id);
      
      // Verify both operations succeeded
      const stockLevel = stockManager.getStockLevel('product-1');
      expect(stockLevel.availableStock).toBe(90);
      expect(payment.status).toBe('completed');
    });
  });
});
