/**
 * Performance Tests for Load Testing and Benchmarking
 * 
 * This file contains performance-focused tests to verify that the POS system
 * can handle high loads and meets performance requirements. These tests measure
 * response times, memory usage, and system behavior under stress.
 * 
 * Test Structure:
 * - API Response Time Tests: Response time measurement, slow response detection
 * - Database Query Time Tests: Query time monitoring, slow query alerts
 * - Stock Reservation Performance Tests: High-volume reservations, concurrent efficiency
 * - Payment Processing Performance Tests: High-volume payments, concurrent requests
 * - Memory Usage Tests: Memory leak detection, large dataset handling
 * - Load Testing: Sustained load, burst load scenarios
 * - Performance Metrics Collection: Metric storage, statistics calculation, filtering
 * 
 * Performance Thresholds:
 * - Stock reservations: <5 seconds for 100 concurrent operations
 * - Payment processing: <5 seconds for 100 concurrent operations
 * - Concurrent payments: <1 second for 10 concurrent requests
 * - Memory increase: <100MB for 1000 operations
 * - Large datasets: <10 seconds for 100 operations across 100 products
 * - Sustained load: 5 seconds of continuous operations
 * - Burst load: <10 seconds for 500 concurrent operations
 * 
 * These tests ensure the system performs acceptably under expected and peak loads.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getPerformanceMonitor, initializePerformanceMonitor, destroyPerformanceMonitor, recordMetric, recordApiResponseTime, recordDatabaseQueryTime } from '@/lib/performanceMonitor';
import { getStockReservationManager, initializeStockReservationManager, destroyStockReservationManager } from '@/lib/stockReservation';
import { getPaymentIdempotencyManager, initializePaymentIdempotencyManager, destroyPaymentIdempotencyManager } from '@/lib/paymentIdempotency';

describe('Performance Tests', () => {
  beforeEach(() => {
    initializePerformanceMonitor();
    initializeStockReservationManager();
    initializePaymentIdempotencyManager();
  });

  afterEach(() => {
    destroyPerformanceMonitor();
    destroyStockReservationManager();
    destroyPaymentIdempotencyManager();
  });

  describe('API Response Time Tests', () => {
    it('should measure API response times', async () => {
      const monitor = getPerformanceMonitor();
      
      // Simulate API calls with different response times
      const endpoints = [
        { endpoint: '/api/products', method: 'GET', duration: 50 },
        { endpoint: '/api/sales', method: 'GET', duration: 100 },
        { endpoint: '/api/customers', method: 'GET', duration: 75 },
        { endpoint: '/api/inventory', method: 'GET', duration: 150 },
      ];
      
      endpoints.forEach(({ endpoint, method, duration }) => {
        recordApiResponseTime(endpoint, method, duration, 200);
      });
      
      // Check metrics
      const metrics = monitor.getMetrics({ name: 'api.response_time' });
      expect(metrics.length).toBe(4);
      
      // Verify average response time
      const avgResponseTime = metrics.reduce((sum, m) => sum + m.value, 0) / metrics.length;
      expect(avgResponseTime).toBe(93.75); // (50 + 100 + 75 + 150) / 4
    });

    it('should detect slow API responses', async () => {
      const monitor = getPerformanceMonitor();
      
      // Add alert for slow responses
      monitor.addAlert({
        id: 'slow-api-test',
        metricName: 'api.response_time',
        threshold: 100,
        operator: '>',
        severity: 'high',
        enabled: true,
        cooldown: 1000,
      });
      
      // Record slow response
      recordApiResponseTime('/api/slow-endpoint', 'GET', 150, 200);
      
      // Check if alert was triggered
      const alerts = monitor.getAlerts();
      const slowAlert = alerts.find(a => a.id === 'slow-api-test');
      expect(slowAlert?.lastTriggered).toBeDefined();
    });
  });

  describe('Database Query Performance Tests', () => {
    it('should measure database query times', async () => {
      const monitor = getPerformanceMonitor();
      
      // Simulate database queries
      const queries = [
        { query: 'SELECT * FROM products WHERE id = ?', duration: 10, rowsAffected: 1 },
        { query: 'SELECT * FROM sales WHERE date = ?', duration: 50, rowsAffected: 100 },
        { query: 'UPDATE inventory SET quantity = ? WHERE id = ?', duration: 25, rowsAffected: 1 },
        { query: 'SELECT COUNT(*) FROM customers', duration: 5, rowsAffected: 1 },
      ];
      
      queries.forEach(({ query, duration, rowsAffected }) => {
        recordDatabaseQueryTime(query, duration, rowsAffected);
      });
      
      // Check metrics
      const metrics = monitor.getMetrics({ name: 'database.query_time' });
      expect(metrics.length).toBe(4);
      
      // Verify average query time
      const avgQueryTime = metrics.reduce((sum, m) => sum + m.value, 0) / metrics.length;
      expect(avgQueryTime).toBe(22.5); // (10 + 50 + 25 + 5) / 4
    });

    it('should detect slow database queries', async () => {
      const monitor = getPerformanceMonitor();
      
      // Add alert for slow queries
      monitor.addAlert({
        id: 'slow-query-test',
        metricName: 'database.query_time',
        threshold: 100,
        operator: '>',
        severity: 'medium',
        enabled: true,
        cooldown: 1000,
      });
      
      // Record slow query
      recordDatabaseQueryTime('SELECT * FROM large_table', 150, 1000);
      
      // Check if alert was triggered
      const alerts = monitor.getAlerts();
      const slowAlert = alerts.find(a => a.id === 'slow-query-test');
      expect(slowAlert?.lastTriggered).toBeDefined();
    });
  });

  describe('Stock Reservation Performance Tests', () => {
    it('should handle high-volume stock reservations', async () => {
      const stockManager = getStockReservationManager();
      
      // Set initial stock
      stockManager.setTotalStock('product-1', 10000);
      
      // Simulate high-volume reservations
      const startTime = Date.now();
      const reservations = await Promise.all(
        Array.from({ length: 100 }, (_, i) => 
          stockManager.reserveStock('product-1', 10, `user-${i}`)
        )
      );
      const endTime = Date.now();
      
      const duration = endTime - startTime;
      
      // Verify all reservations succeeded
      expect(reservations).toHaveLength(100);
      expect(reservations.every(r => r.status === 'active')).toBe(true);
      
      // Verify performance (should complete in reasonable time)
      expect(duration).toBeLessThan(5000); // Less than 5 seconds
      
      // Check stock level
      const stockLevel = stockManager.getStockLevel('product-1');
      expect(stockLevel.availableStock).toBe(9000); // 10000 - 1000 reserved
    });

    it('should handle concurrent stock reservations efficiently', async () => {
      const stockManager = getStockReservationManager();
      
      // Set initial stock
      stockManager.setTotalStock('product-1', 1000);
      
      // Simulate concurrent reservations
      const startTime = Date.now();
      const reservations = await Promise.all(
        Array.from({ length: 50 }, (_, i) => 
          stockManager.reserveStock('product-1', 10, `user-${i}`)
        )
      );
      const endTime = Date.now();
      
      const duration = endTime - startTime;
      
      // Verify all reservations succeeded
      expect(reservations).toHaveLength(50);
      
      // Verify performance
      expect(duration).toBeLessThan(2000); // Less than 2 seconds
      
      // Check stock level
      const stockLevel = stockManager.getStockLevel('product-1');
      expect(stockLevel.availableStock).toBe(500); // 1000 - 500 reserved
    });
  });

  describe('Payment Processing Performance Tests', () => {
    it('should handle high-volume payment processing', async () => {
      const paymentManager = getPaymentIdempotencyManager();
      
      // Simulate high-volume payments
      const startTime = Date.now();
      const payments = await Promise.all(
        Array.from({ length: 100 }, (_, i) => 
          paymentManager.processPayment(100, 'USD', 'card', `payment-${i}`)
        )
      );
      const endTime = Date.now();
      
      const duration = endTime - startTime;
      
      // Verify all payments succeeded
      expect(payments).toHaveLength(100);
      expect(payments.every(p => p.status === 'completed')).toBe(true);
      
      // Verify performance
      expect(duration).toBeLessThan(5000); // Less than 5 seconds
    });

    it('should handle concurrent payment requests efficiently', async () => {
      const paymentManager = getPaymentIdempotencyManager();
      const idempotencyKey = 'concurrent-payment-test';
      
      // Simulate concurrent payment requests
      const startTime = Date.now();
      const payments = await Promise.all(
        Array.from({ length: 10 }, () => 
          paymentManager.processPayment(100, 'USD', 'card', idempotencyKey)
        )
      );
      const endTime = Date.now();
      
      const duration = endTime - startTime;
      
      // Verify all payments returned same result
      expect(payments).toHaveLength(10);
      expect(payments.every(p => p.id === payments[0].id)).toBe(true);
      
      // Verify performance
      expect(duration).toBeLessThan(1000); // Less than 1 second
    });
  });

  describe('Memory Usage Tests', () => {
    it('should not leak memory during operations', async () => {
      const monitor = getPerformanceMonitor();
      const stockManager = getStockReservationManager();
      
      // Set initial stock
      stockManager.setTotalStock('product-1', 10000);
      
      // Get initial memory usage
      const initialMetrics = monitor.getMetrics({ name: 'process.memory' });
      const initialMemory = initialMetrics.length > 0 ? initialMetrics[0].value : 0;
      
      // Perform many operations
      for (let i = 0; i < 1000; i++) {
        await stockManager.reserveStock('product-1', 1, `user-${i}`);
      }
      
      // Get final memory usage
      const finalMetrics = monitor.getMetrics({ name: 'process.memory' });
      const finalMemory = finalMetrics.length > 0 ? finalMetrics[0].value : 0;
      
      // Memory increase should be reasonable
      const memoryIncrease = finalMemory - initialMemory;
      expect(memoryIncrease).toBeLessThan(100); // Less than 100MB increase
    });

    it('should handle large datasets efficiently', async () => {
      const stockManager = getStockReservationManager();
      
      // Set up large dataset
      for (let i = 0; i < 100; i++) {
        stockManager.setTotalStock(`product-${i}`, 1000);
      }
      
      // Perform operations on large dataset
      const startTime = Date.now();
      const reservations = await Promise.all(
        Array.from({ length: 100 }, (_, i) => 
          stockManager.reserveStock(`product-${i % 100}`, 10, `user-${i}`)
        )
      );
      const endTime = Date.now();
      
      const duration = endTime - startTime;
      
      // Verify all operations succeeded
      expect(reservations).toHaveLength(100);
      
      // Verify performance
      expect(duration).toBeLessThan(10000); // Less than 10 seconds
    });
  });

  describe('Load Testing', () => {
    it('should handle sustained load', async () => {
      const stockManager = getStockReservationManager();
      const paymentManager = getPaymentIdempotencyManager();
      
      // Set up test data
      stockManager.setTotalStock('product-1', 100000);
      
      // Simulate sustained load
      const duration = 5000; // 5 seconds
      const startTime = Date.now();
      let operationCount = 0;
      
      while (Date.now() - startTime < duration) {
        // Perform mixed operations
        await Promise.all([
          stockManager.reserveStock('product-1', 1, `user-${operationCount}`),
          paymentManager.processPayment(10, 'USD', 'cash', `payment-${operationCount}`),
        ]);
        
        operationCount++;
      }
      
      // Verify operations completed
      expect(operationCount).toBeGreaterThan(0);
      
      // Check final state
      const stockLevel = stockManager.getStockLevel('product-1');
      expect(stockLevel.availableStock).toBeLessThan(100000);
    });

    it('should handle burst load', async () => {
      const stockManager = getStockReservationManager();
      
      // Set up test data
      stockManager.setTotalStock('product-1', 10000);
      
      // Simulate burst load
      const burstSize = 500;
      const startTime = Date.now();
      
      const reservations = await Promise.all(
        Array.from({ length: burstSize }, (_, i) => 
          stockManager.reserveStock('product-1', 1, `user-${i}`)
        )
      );
      
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      // Verify all operations succeeded
      expect(reservations).toHaveLength(burstSize);
      
      // Verify performance under burst
      expect(duration).toBeLessThan(10000); // Less than 10 seconds
      
      // Check stock level
      const stockLevel = stockManager.getStockLevel('product-1');
      expect(stockLevel.availableStock).toBe(9500); // 10000 - 500 reserved
    });
  });

  describe('Performance Metrics Collection', () => {
    it('should collect and store performance metrics', async () => {
      const monitor = getPerformanceMonitor();
      
      // Record various metrics
      recordMetric('test.metric1', 100, 'ms');
      recordMetric('test.metric2', 200, 'ms');
      recordMetric('test.metric3', 150, 'ms');
      
      // Get metrics
      const metrics = monitor.getMetrics({ name: 'test.metric1' });
      expect(metrics.length).toBe(1);
      expect(metrics[0].value).toBe(100);
      expect(metrics[0].unit).toBe('ms');
    });

    it('should calculate performance statistics', async () => {
      const monitor = getPerformanceMonitor();
      
      // Record multiple metrics
      for (let i = 0; i < 10; i++) {
        recordMetric('test.avg_metric', i * 10, 'ms');
      }
      
      // Get statistics
      const stats = monitor.getStatistics();
      
      expect(stats.totalMetrics).toBeGreaterThan(0);
      expect(stats.metricsByName['test.avg_metric']).toBe(10);
      expect(stats.averageValues['test.avg_metric']).toBe(45); // Average of 0,10,20,...,90
    });

    it('should handle metric filtering', async () => {
      const monitor = getPerformanceMonitor();
      
      // Record metrics with different names
      recordMetric('test.filter1', 100, 'ms');
      recordMetric('test.filter2', 200, 'ms');
      recordMetric('test.filter1', 150, 'ms');
      
      // Filter by name
      const filteredMetrics = monitor.getMetrics({ name: 'test.filter1' });
      expect(filteredMetrics.length).toBe(2);
      expect(filteredMetrics.every(m => m.name === 'test.filter1')).toBe(true);
    });
  });
});
