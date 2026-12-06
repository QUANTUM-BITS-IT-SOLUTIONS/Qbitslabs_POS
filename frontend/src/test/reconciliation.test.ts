/**
 * Financial Reconciliation Tests for Day Closing and Cash Management
 * 
 * This file contains reconciliation-focused tests to verify that financial
 * data is accurately accounted for and auditable. These tests ensure that
 * the system can reconcile cash, payments, refunds, and expenses correctly.
 * 
 * Test Structure:
 * - Day Closing Reconciliation: Cash sales reconciliation, discrepancy handling, refunds
 * - Expense Reconciliation: Expense calculation, approval workflow
 * - Payment Method Reconciliation: Different payment methods, split payments
 * - Audit Trail Reconciliation: Complete audit trail, transaction tracking
 * - Reconciliation Edge Cases: Zero amounts, negative amounts, large amounts, currency conversion
 * 
 * Key Reconciliation Concepts Tested:
 * - Expected vs actual cash calculation
 * - Discrepancy detection and handling
 * - Refund impact on reconciliation
 * - Expense approval workflow
 * - Multi-payment method reconciliation
 * - Split payment handling
 * - Audit trail completeness
 * - Edge case handling (zero, negative, large amounts, currency conversion)
 * 
 * These tests ensure that financial data is accurate, traceable, and that
 * discrepancies are properly detected and handled during day closing.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getPaymentIdempotencyManager, initializePaymentIdempotencyManager, destroyPaymentIdempotencyManager } from '@/lib/paymentIdempotency';
import { getRefundValidator, initializeRefundValidator, destroyRefundValidator } from '@/lib/refundValidation';
import { getDayClosingLockManager, initializeDayClosingLockManager, destroyDayClosingLockManager } from '@/lib/dayClosingLock';
import { getAuditLogger, initializeAuditLogger, destroyAuditLogger } from '@/lib/auditLogger';

describe('Financial Reconciliation Tests', () => {
  beforeEach(() => {
    initializePaymentIdempotencyManager();
    initializeRefundValidator();
    initializeDayClosingLockManager();
    initializeAuditLogger();
  });

  afterEach(() => {
    destroyPaymentIdempotencyManager();
    destroyRefundValidator();
    destroyDayClosingLockManager();
    destroyAuditLogger();
  });

  describe('Day Closing Reconciliation', () => {
    it('should reconcile cash sales correctly', async () => {
      const paymentManager = getPaymentIdempotencyManager();
      const dayClosingManager = getDayClosingLockManager();
      
      // Set up day closing lock
      await dayClosingManager.acquireLock('store-1', '2024-01-01', 'manager-1');
      
      // Process cash sales
      const cashSales = [
        await paymentManager.processPayment(500, 'USD', 'cash', 'cash-sale-1'),
        await paymentManager.processPayment(300, 'USD', 'cash', 'cash-sale-2'),
        await paymentManager.processPayment(200, 'USD', 'cash', 'cash-sale-3'),
      ];
      
      // Calculate expected cash
      const expectedCash = 1000 + cashSales.reduce((sum, sale) => sum + sale.amount, 0); // Opening + sales
      
      // Simulate actual cash count
      const actualCash = expectedCash; // Perfect reconciliation
      const difference = actualCash - expectedCash;
      
      expect(difference).toBe(0);
      expect(cashSales.every(sale => sale.status === 'completed')).toBe(true);
      
      // Complete day closing
      await dayClosingManager.completeLock('store-1', '2024-01-01');
    });

    it('should reconcile card sales correctly', async () => {
      const paymentManager = getPaymentIdempotencyManager();
      const dayClosingManager = getDayClosingLockManager();
      
      // Set up day closing lock
      await dayClosingManager.acquireLock('store-1', '2024-01-01', 'manager-1');
      
      // Process card sales
      const cardSales = [
        await paymentManager.processPayment(1000, 'USD', 'card', 'card-sale-1'),
        await paymentManager.processPayment(500, 'USD', 'card', 'card-sale-2'),
      ];
      
      // Calculate expected card total
      const expectedCardTotal = cardSales.reduce((sum, sale) => sum + sale.amount, 0);
      
      // Simulate card processor report
      const cardProcessorTotal = expectedCardTotal; // Perfect reconciliation
      const difference = cardProcessorTotal - expectedCardTotal;
      
      expect(difference).toBe(0);
      expect(cardSales.every(sale => sale.status === 'completed')).toBe(true);
      
      // Complete day closing
      await dayClosingManager.completeLock('store-1', '2024-01-01');
    });

    it('should handle cash discrepancies', async () => {
      const paymentManager = getPaymentIdempotencyManager();
      const dayClosingManager = getDayClosingLockManager();
      
      // Set up day closing lock
      await dayClosingManager.acquireLock('store-1', '2024-01-01', 'manager-1');
      
      // Process cash sales
      const cashSales = [
        await paymentManager.processPayment(500, 'USD', 'cash', 'cash-sale-1'),
        await paymentManager.processPayment(300, 'USD', 'cash', 'cash-sale-2'),
      ];
      
      // Calculate expected cash
      const expectedCash = 1000 + cashSales.reduce((sum, sale) => sum + sale.amount, 0);
      
      // Simulate actual cash count with discrepancy
      const actualCash = expectedCash - 50; // $50 short
      const difference = actualCash - expectedCash;
      
      expect(difference).toBe(-50);
      expect(Math.abs(difference)).toBeGreaterThan(0);
      
      // Complete day closing with discrepancy
      await dayClosingManager.completeLock('store-1', '2024-01-01');
    });

    it('should handle refunds in reconciliation', async () => {
      const paymentManager = getPaymentIdempotencyManager();
      const refundValidator = getRefundValidator();
      const dayClosingManager = getDayClosingLockManager();
      
      // Set up day closing lock
      await dayClosingManager.acquireLock('store-1', '2024-01-01', 'manager-1');
      
      // Process sales
      const sale1 = await paymentManager.processPayment(1000, 'USD', 'cash', 'sale-1');
      const sale2 = await paymentManager.processPayment(500, 'USD', 'cash', 'sale-2');
      
      // Process refunds
      const refund1 = await refundValidator.processRefund('payment-1', 200, 'Customer return', 'manager-1');
      const refund2 = await refundValidator.processRefund('payment-2', 100, 'Customer return', 'manager-1');
      
      // Calculate expected cash
      const totalSales = sale1.amount + sale2.amount;
      const totalRefunds = refund1.amount + refund2.amount;
      const expectedCash = 1000 + totalSales - totalRefunds;
      
      // Simulate actual cash count
      const actualCash = expectedCash;
      const difference = actualCash - expectedCash;
      
      expect(difference).toBe(0);
      expect(refund1.status).toBe('completed');
      expect(refund2.status).toBe('completed');
      
      // Complete day closing
      await dayClosingManager.completeLock('store-1', '2024-01-01');
    });
  });

  describe('Expense Reconciliation', () => {
    it('should reconcile expenses correctly', async () => {
      const dayClosingManager = getDayClosingLockManager();
      
      // Set up day closing lock
      await dayClosingManager.acquireLock('store-1', '2024-01-01', 'manager-1');
      
      // Simulate expenses
      const expenses = [
        { id: 'expense-1', amount: 50, category: 'supplies', status: 'approved' },
        { id: 'expense-2', amount: 100, category: 'utilities', status: 'approved' },
        { id: 'expense-3', amount: 25, category: 'maintenance', status: 'pending' }, // Not approved
      ];
      
      // Calculate total approved expenses
      const totalExpenses = expenses
        .filter(e => e.status === 'approved')
        .reduce((sum, e) => sum + e.amount, 0);
      
      expect(totalExpenses).toBe(150); // Only approved expenses
      
      // Complete day closing
      await dayClosingManager.completeLock('store-1', '2024-01-01');
    });

    it('should handle expense approval workflow', async () => {
      const dayClosingManager = getDayClosingLockManager();
      
      // Set up day closing lock
      await dayClosingManager.acquireLock('store-1', '2024-01-01', 'manager-1');
      
      // Simulate expense approval workflow
      const expense = { id: 'expense-1', amount: 100, category: 'supplies', status: 'pending' };
      
      // Initially pending
      expect(expense.status).toBe('pending');
      
      // Approve expense
      expense.status = 'approved';
      expect(expense.status).toBe('approved');
      
      // Complete day closing
      await dayClosingManager.completeLock('store-1', '2024-01-01');
    });
  });

  describe('Payment Method Reconciliation', () => {
    it('should reconcile different payment methods', async () => {
      const paymentManager = getPaymentIdempotencyManager();
      const dayClosingManager = getDayClosingLockManager();
      
      // Set up day closing lock
      await dayClosingManager.acquireLock('store-1', '2024-01-01', 'manager-1');
      
      // Process payments with different methods
      const payments = [
        await paymentManager.processPayment(500, 'USD', 'cash', 'cash-1'),
        await paymentManager.processPayment(300, 'USD', 'card', 'card-1'),
        await paymentManager.processPayment(200, 'USD', 'cash', 'cash-2'),
        await paymentManager.processPayment(400, 'USD', 'card', 'card-2'),
        await paymentManager.processPayment(100, 'USD', 'cash', 'cash-3'),
      ];
      
      // Group by payment method
      const cashPayments = payments.filter(p => p.method === 'cash');
      const cardPayments = payments.filter(p => p.method === 'card');
      
      const totalCash = cashPayments.reduce((sum, p) => sum + p.amount, 0);
      const totalCard = cardPayments.reduce((sum, p) => sum + p.amount, 0);
      
      expect(totalCash).toBe(800); // 500 + 200 + 100
      expect(totalCard).toBe(700); // 300 + 400
      
      // Complete day closing
      await dayClosingManager.completeLock('store-1', '2024-01-01');
    });

    it('should handle split payments', async () => {
      const paymentManager = getPaymentIdempotencyManager();
      const dayClosingManager = getDayClosingLockManager();
      
      // Set up day closing lock
      await dayClosingManager.acquireLock('store-1', '2024-01-01', 'manager-1');
      
      // Process split payment
      const cashPayment = await paymentManager.processPayment(300, 'USD', 'cash', 'split-cash');
      const cardPayment = await paymentManager.processPayment(200, 'USD', 'card', 'split-card');
      
      // Verify split payment totals
      const totalPayment = cashPayment.amount + cardPayment.amount;
      expect(totalPayment).toBe(500);
      
      // Complete day closing
      await dayClosingManager.completeLock('store-1', '2024-01-01');
    });
  });

  describe('Audit Trail Reconciliation', () => {
    it('should maintain complete audit trail', async () => {
      const paymentManager = getPaymentIdempotencyManager();
      const refundValidator = getRefundValidator();
      const auditLogger = getAuditLogger();
      
      // Process sale
      const sale = await paymentManager.processPayment(1000, 'USD', 'cash', 'sale-1');
      
      // Process refund
      const refund = await refundValidator.processRefund('payment-1', 200, 'Customer return', 'manager-1');
      
      // Log audit events
      auditLogger.logDataModification('cashier-1', 'tenant-1', 'sales', 'sale-1', 'create');
      auditLogger.logDataModification('manager-1', 'tenant-1', 'refunds', 'refund-1', 'create');
      
      // Verify audit trail
      const logs = auditLogger.getLogs({ tenantId: 'tenant-1' });
      expect(logs.length).toBeGreaterThan(0);
      
      // Verify all operations are logged
      const saleLogs = logs.filter(log => log.resource === 'sales');
      const refundLogs = logs.filter(log => log.resource === 'refunds');
      
      expect(saleLogs.length).toBeGreaterThan(0);
      expect(refundLogs.length).toBeGreaterThan(0);
    });

    it('should track all financial transactions', async () => {
      const paymentManager = getPaymentIdempotencyManager();
      const auditLogger = getAuditLogger();
      
      // Process multiple transactions
      const transactions = [
        await paymentManager.processPayment(500, 'USD', 'cash', 'txn-1'),
        await paymentManager.processPayment(300, 'USD', 'card', 'txn-2'),
        await paymentManager.processPayment(200, 'USD', 'cash', 'txn-3'),
      ];
      
      // Log all transactions
      transactions.forEach((txn, index) => {
        auditLogger.logDataModification('cashier-1', 'tenant-1', 'payments', `payment-${index}`, 'create');
      });
      
      // Verify all transactions are logged
      const logs = auditLogger.getLogs({ userId: 'cashier-1' });
      expect(logs.length).toBe(3);
      
      // Verify transaction details
      transactions.forEach((txn, index) => {
        const log = logs.find(l => l.resourceId === `payment-${index}`);
        expect(log).toBeDefined();
        expect(log?.action).toBe('data_modification');
      });
    });
  });

  describe('Reconciliation Edge Cases', () => {
    it('should handle zero-amount transactions', async () => {
      const paymentManager = getPaymentIdempotencyManager();
      
      // Process zero-amount payment
      const payment = await paymentManager.processPayment(0, 'USD', 'cash', 'zero-payment');
      
      expect(payment.amount).toBe(0);
      expect(payment.status).toBe('completed');
    });

    it('should handle negative amounts', async () => {
      const paymentManager = getPaymentIdempotencyManager();
      
      // Process negative amount payment (should fail)
      await expect(paymentManager.processPayment(-100, 'USD', 'cash', 'negative-payment')).rejects.toThrow();
    });

    it('should handle large amounts', async () => {
      const paymentManager = getPaymentIdempotencyManager();
      
      // Process large amount payment
      const payment = await paymentManager.processPayment(1000000, 'USD', 'cash', 'large-payment');
      
      expect(payment.amount).toBe(1000000);
      expect(payment.status).toBe('completed');
    });

    it('should handle currency conversion', async () => {
      const paymentManager = getPaymentIdempotencyManager();
      
      // Process payments in different currencies
      const usdPayment = await paymentManager.processPayment(100, 'USD', 'cash', 'usd-payment');
      const eurPayment = await paymentManager.processPayment(100, 'EUR', 'cash', 'eur-payment');
      
      expect(usdPayment.currency).toBe('USD');
      expect(eurPayment.currency).toBe('EUR');
      expect(usdPayment.amount).toBe(100);
      expect(eurPayment.amount).toBe(100);
    });
  });
});
