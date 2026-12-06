/**
 * Concurrency Testing for Multi-Terminal Scenarios
 * 
 * This file contains concurrency-focused tests to verify that the POS system
 * handles simultaneous operations correctly without data corruption or
 * inconsistencies. These tests simulate real-world scenarios where multiple
 * terminals or users interact with the system at the same time.
 * 
 * Test Structure:
 * - Two-Terminal Concurrency: Overselling prevention with concurrent sales
 * - Multi-Store Concurrency: Concurrent operations across different stores
 * - Optimistic Locking Concurrency: Concurrent updates with version conflicts
 * - Race Condition Tests: Stock reservation races, payment processing races
 * - Deadlock Prevention: Complex concurrent operations that could cause deadlocks
 * - Consistency Tests: Data consistency across concurrent sales
 * 
 * Key Scenarios Tested:
 * - Multiple terminals trying to reserve the same stock simultaneously
 * - Concurrent updates to the same entity with optimistic locking
 * - Race conditions in payment processing with idempotency keys
 * - Complex cross-resource operations that could deadlock
 * - Multi-terminal sales with stock reservation and payment processing
 * 
 * These tests ensure that the system maintains data integrity and consistency
 * under concurrent load, which is critical for a multi-terminal POS system.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getStockReservationManager, initializeStockReservationManager, destroyStockReservationManager } from '@/lib/stockReservation';
import { getPaymentIdempotencyManager, initializePaymentIdempotencyManager, destroyPaymentIdempotencyManager } from '@/lib/paymentIdempotency';
import { getDayClosingLockManager, initializeDayClosingLockManager, destroyDayClosingLockManager } from '@/lib/dayClosingLock';
import { getOptimisticLockManager, initializeOptimisticLockManager, destroyOptimisticLockManager } from '@/lib/optimisticLock';

describe('Concurrency Testing', () => {
  beforeEach(() => {
    initializeStockReservationManager();
    initializePaymentIdempotencyManager();
    initializeDayClosingLockManager();
    initializeOptimisticLockManager();
  });

  afterEach(() => {
    destroyStockReservationManager();
    destroyPaymentIdempotencyManager();
    destroyDayClosingLockManager();
    destroyOptimisticLockManager();
  });

  describe('Two-Terminal Concurrency', () => {
    it('should prevent overselling with concurrent sales', async () => {
      const stockManager = getStockReservationManager();
      
      // Set up product with limited stock
      stockManager.setTotalStock('product-1', 10);
      
      // Simulate two terminals trying to sell the same final stock
      const terminal1Sale = stockManager.reserveStock('product-1', 8, 'terminal-1');
      const terminal2Sale = stockManager.reserveStock('product-1', 8, 'terminal-2');
      
      // One should succeed, one should fail
      const results = await Promise.allSettled([terminal1Sale, terminal2Sale]);
      const successful = results.filter(r => r.status === 'fulfilled');
      const failed = results.filter(r => r.status === 'rejected');
      
      expect(successful).toHaveLength(1);
      expect(failed).toHaveLength(1);
      
      // Verify no overselling occurred
      const stockLevel = stockManager.getStockLevel('product-1');
      expect(stockLevel.availableStock).toBe(2); // 10 - 8 reserved
      
      // Verify both terminal states remain consistent
      const reservations = stockManager.getActiveReservations('product-1');
      expect(reservations).toHaveLength(1);
    });

    it('should handle concurrent stock reservations', async () => {
      const stockManager = getStockReservationManager();
      
      // Set initial stock
      stockManager.setTotalStock('product-1', 100);
      
      // Simulate concurrent reservations from multiple terminals
      const reservations = await Promise.all([
        stockManager.reserveStock('product-1', 30, 'terminal-1'),
        stockManager.reserveStock('product-1', 30, 'terminal-2'),
        stockManager.reserveStock('product-1', 30, 'terminal-3'),
      ]);
      
      // All reservations should succeed
      expect(reservations).toHaveLength(3);
      
      // Check final stock level
      const stockLevel = stockManager.getStockLevel('product-1');
      expect(stockLevel.availableStock).toBe(10); // 100 - 90 reserved
    });

    it('should handle concurrent payment processing', async () => {
      const paymentManager = getPaymentIdempotencyManager();
      const idempotencyKey = 'concurrent-payment-key';
      
      // Simulate concurrent payment requests with same idempotency key
      const payments = await Promise.all([
        paymentManager.processPayment(100, 'USD', 'card', idempotencyKey),
        paymentManager.processPayment(100, 'USD', 'card', idempotencyKey),
        paymentManager.processPayment(100, 'USD', 'card', idempotencyKey),
      ]);
      
      // All should return the same payment
      expect(payments).toHaveLength(3);
      expect(payments[0].id).toBe(payments[1].id);
      expect(payments[1].id).toBe(payments[2].id);
      expect(payments[0].status).toBe('completed');
    });

    it('should handle concurrent day closing attempts', async () => {
      const dayClosingManager = getDayClosingLockManager();
      
      // Simulate concurrent day closing attempts
      const results = await Promise.allSettled([
        dayClosingManager.acquireLock('store-1', '2024-01-01', 'terminal-1'),
        dayClosingManager.acquireLock('store-1', '2024-01-01', 'terminal-2'),
        dayClosingManager.acquireLock('store-1', '2024-01-01', 'terminal-3'),
      ]);
      
      // Only one should succeed
      const successful = results.filter(r => r.status === 'fulfilled');
      const failed = results.filter(r => r.status === 'rejected');
      
      expect(successful).toHaveLength(1);
      expect(failed).toHaveLength(2);
    });
  });

  describe('Multi-Store Concurrency', () => {
    it('should handle concurrent operations across stores', async () => {
      const stockManager = getStockReservationManager();
      
      // Set up products in different stores
      stockManager.setTotalStock('product-1', 100); // Store 1
      stockManager.setTotalStock('product-2', 50);  // Store 2
      
      // Simulate concurrent operations
      const operations = await Promise.all([
        stockManager.reserveStock('product-1', 10, 'store-1-terminal-1'),
        stockManager.reserveStock('product-2', 5, 'store-2-terminal-1'),
        stockManager.reserveStock('product-1', 20, 'store-1-terminal-2'),
        stockManager.reserveStock('product-2', 10, 'store-2-terminal-2'),
      ]);
      
      // All operations should succeed
      expect(operations).toHaveLength(4);
      
      // Verify stock levels
      const stockLevel1 = stockManager.getStockLevel('product-1');
      const stockLevel2 = stockManager.getStockLevel('product-2');
      
      expect(stockLevel1.availableStock).toBe(70); // 100 - 30 reserved
      expect(stockLevel2.availableStock).toBe(35); // 50 - 15 reserved
    });
  });

  describe('Optimistic Locking Concurrency', () => {
    it('should handle concurrent updates with optimistic locking', async () => {
      const lockManager = getOptimisticLockManager();
      
      // Create entity
      const entity = {
        id: 'entity-1',
        version: 1,
        updatedAt: Date.now(),
        data: 'initial',
      };
      
      lockManager.setVersion('entity-1', 1);
      
      // Simulate concurrent updates
      const update1 = lockManager.acquireLock(entity, async (e) => {
        e.data = 'updated-1';
        return e;
      });
      
      const update2 = lockManager.acquireLock(entity, async (e) => {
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

    it('should handle version conflicts gracefully', async () => {
      const lockManager = getOptimisticLockManager();
      
      // Create entity
      const entity = {
        id: 'entity-1',
        version: 1,
        updatedAt: Date.now(),
        data: 'initial',
      };
      
      lockManager.setVersion('entity-1', 1);
      
      // Update entity
      await lockManager.acquireLock(entity, async (e) => {
        e.data = 'updated';
        return e;
      });
      
      // Try to update with old version
      const oldEntity = { ...entity, version: 1 };
      
      await expect(lockManager.acquireLock(oldEntity, async (e) => {
        e.data = 'should-fail';
        return e;
      })).rejects.toThrow('Version conflict');
    });
  });

  describe('Race Condition Tests', () => {
    it('should handle race condition in stock reservation', async () => {
      const stockManager = getStockReservationManager();
      
      // Set initial stock
      stockManager.setTotalStock('product-1', 5);
      
      // Simulate race condition - multiple terminals trying to reserve last unit
      const reservations = await Promise.allSettled([
        stockManager.reserveStock('product-1', 1, 'terminal-1'),
        stockManager.reserveStock('product-1', 1, 'terminal-2'),
        stockManager.reserveStock('product-1', 1, 'terminal-3'),
        stockManager.reserveStock('product-1', 1, 'terminal-4'),
        stockManager.reserveStock('product-1', 1, 'terminal-5'),
      ]);
      
      // Only 5 should succeed (matching stock)
      const successful = reservations.filter(r => r.status === 'fulfilled');
      const failed = reservations.filter(r => r.status === 'rejected');
      
      expect(successful).toHaveLength(5);
      expect(failed).toHaveLength(0);
      
      // Verify stock level
      const stockLevel = stockManager.getStockLevel('product-1');
      expect(stockLevel.availableStock).toBe(0);
    });

    it('should handle race condition in payment processing', async () => {
      const paymentManager = getPaymentIdempotencyManager();
      const idempotencyKey = 'race-payment-key';
      
      // Simulate race condition - multiple payment requests
      const payments = await Promise.all([
        paymentManager.processPayment(100, 'USD', 'card', idempotencyKey),
        paymentManager.processPayment(100, 'USD', 'card', idempotencyKey),
        paymentManager.processPayment(100, 'USD', 'card', idempotencyKey),
      ]);
      
      // All should return the same payment
      expect(payments).toHaveLength(3);
      expect(payments[0].id).toBe(payments[1].id);
      expect(payments[1].id).toBe(payments[2].id);
    });
  });

  describe('Deadlock Prevention', () => {
    it('should prevent deadlocks in concurrent operations', async () => {
      const stockManager = getStockReservationManager();
      const paymentManager = getPaymentIdempotencyManager();
      
      // Set up products
      stockManager.setTotalStock('product-1', 100);
      stockManager.setTotalStock('product-2', 50);
      
      // Simulate complex concurrent operations that could cause deadlocks
      const operations = await Promise.all([
        // Terminal 1: Reserve product-1, then product-2
        (async () => {
          const res1 = await stockManager.reserveStock('product-1', 10, 'terminal-1');
          const res2 = await stockManager.reserveStock('product-2', 5, 'terminal-1');
          return { res1, res2 };
        })(),
        
        // Terminal 2: Reserve product-2, then product-1
        (async () => {
          const res2 = await stockManager.reserveStock('product-2', 10, 'terminal-2');
          const res1 = await stockManager.reserveStock('product-1', 5, 'terminal-2');
          return { res1, res2 };
        })(),
      ]);
      
      // All operations should complete without deadlock
      expect(operations).toHaveLength(2);
      
      // Verify stock levels
      const stockLevel1 = stockManager.getStockLevel('product-1');
      const stockLevel2 = stockManager.getStockLevel('product-2');
      
      expect(stockLevel1.availableStock).toBe(85); // 100 - 15 reserved
      expect(stockLevel2.availableStock).toBe(35); // 50 - 15 reserved
    });
  });

  describe('Consistency Tests', () => {
    it('should maintain data consistency across concurrent operations', async () => {
      const stockManager = getStockReservationManager();
      const paymentManager = getPaymentIdempotencyManager();
      
      // Set up product
      stockManager.setTotalStock('product-1', 100);
      
      // Simulate concurrent sale operations
      const sales = await Promise.all([
        // Sale 1
        (async () => {
          const reservation = await stockManager.reserveStock('product-1', 10, 'terminal-1');
          const payment = await paymentManager.processPayment(1000, 'USD', 'cash', 'sale-1');
          await stockManager.commitReservation(reservation.id);
          return { reservation, payment };
        })(),
        
        // Sale 2
        (async () => {
          const reservation = await stockManager.reserveStock('product-1', 20, 'terminal-2');
          const payment = await paymentManager.processPayment(2000, 'USD', 'card', 'sale-2');
          await stockManager.commitReservation(reservation.id);
          return { reservation, payment };
        })(),
        
        // Sale 3
        (async () => {
          const reservation = await stockManager.reserveStock('product-1', 30, 'terminal-3');
          const payment = await paymentManager.processPayment(3000, 'USD', 'cash', 'sale-3');
          await stockManager.commitReservation(reservation.id);
          return { reservation, payment };
        })(),
      ]);
      
      // Verify all sales completed
      expect(sales).toHaveLength(3);
      sales.forEach(sale => {
        expect(sale.payment.status).toBe('completed');
        expect(sale.reservation.status).toBe('committed');
      });
      
      // Verify final stock level
      const stockLevel = stockManager.getStockLevel('product-1');
      expect(stockLevel.availableStock).toBe(40); // 100 - 60 sold
    });
  });
});
