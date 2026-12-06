/**
 * API Tests for Critical Endpoints and Functionality
 * 
 * This file contains API-focused tests to verify that the REST API endpoints
 * function correctly, handle errors appropriately, and maintain proper security.
 * These tests use mocked fetch calls to simulate API responses without making
 * actual network requests.
 * 
 * Test Structure:
 * - Authentication Tests: Login success/failure, token management
 * - Sales API Tests: Sale creation, listing, idempotency
 * - Inventory API Tests: Level retrieval, adjustment
 * - Customer API Tests: Creation, ledger retrieval
 * - Payment API Tests: Processing, failure handling
 * - Return API Tests: Processing, limit validation
 * - Day Closing API Tests: Closing process, duplicate prevention
 * - Error Handling Tests: Network errors, 404, 500 errors
 * - Token Management Tests: Storage, retrieval, clearing, auth headers
 * 
 * Key API Concepts Tested:
 * - Authentication flow with access/refresh tokens
 * - CRUD operations for core entities (sales, inventory, customers)
 * - Idempotency key handling for duplicate prevention
 * - Error response handling and propagation
 * - Authorization header inclusion in requests
 * - Token storage and management
 * 
 * These tests ensure that the API layer provides a reliable interface for
 * the frontend and handles edge cases appropriately.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { api, ApiError, setTokens, clearTokens, getAccessToken } from '@/lib/api';

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe('API Tests', () => {
  beforeEach(() => {
    mockFetch.mockClear();
    clearTokens();
  });

  afterEach(() => {
    clearTokens();
  });

  describe('Authentication Tests', () => {
    it('should handle successful login', async () => {
      const mockResponse = {
        data: {
          accessToken: 'test-access-token',
          refreshToken: 'test-refresh-token',
          user: {
            id: 'user-1',
            email: 'test@example.com',
            name: 'Test User',
          },
        },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await api.post('/auth/login', {
        email: 'test@example.com',
        password: 'password123',
      });

      expect(result.data).toEqual(mockResponse.data);
      expect(getAccessToken()).toBe('test-access-token');
    });

    it('should handle login failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ message: 'Invalid credentials' }),
      });

      await expect(api.post('/auth/login', {
        email: 'test@example.com',
        password: 'wrong-password',
      })).rejects.toThrow(ApiError);
    });

    it('should handle token refresh', async () => {
      setTokens('old-access-token', 'refresh-token');

      const mockResponse = {
        data: {
          accessToken: 'new-access-token',
          refreshToken: 'new-refresh-token',
        },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      // This would be called internally by the API client
      // For testing, we'll simulate the refresh
      const result = await api.post('/auth/refresh', {
        refreshToken: 'refresh-token',
      });

      expect(result.data.accessToken).toBe('new-access-token');
    });
  });

  describe('Sales API Tests', () => {
    it('should create a sale', async () => {
      setTokens('test-token', 'refresh-token');

      const saleData = {
        items: [
          { productId: 'product-1', quantity: 2, price: 100 },
          { productId: 'product-2', quantity: 1, price: 200 },
        ],
        customerId: 'customer-1',
        paymentMethod: 'cash',
      };

      const mockResponse = {
        data: {
          id: 'sale-1',
          ...saleData,
          total: 400,
          status: 'completed',
          createdAt: new Date().toISOString(),
        },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await api.post('/sales', saleData);

      expect(result.data.id).toBe('sale-1');
      expect(result.data.total).toBe(400);
      expect(result.data.status).toBe('completed');
    });

    it('should get sales list', async () => {
      setTokens('test-token', 'refresh-token');

      const mockResponse = {
        data: [
          { id: 'sale-1', total: 400, status: 'completed' },
          { id: 'sale-2', total: 200, status: 'completed' },
        ],
        meta: { total: 2, page: 1, pageSize: 10 },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await api.get('/sales');

      expect(result.data).toHaveLength(2);
      expect(result.meta?.total).toBe(2);
    });

    it('should handle sale creation with idempotency', async () => {
      setTokens('test-token', 'refresh-token');

      const saleData = {
        items: [{ productId: 'product-1', quantity: 1, price: 100 }],
        idempotencyKey: 'unique-sale-key-123',
      };

      const mockResponse = {
        data: {
          id: 'sale-1',
          ...saleData,
          total: 100,
          status: 'completed',
        },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await api.post('/sales', saleData);

      expect(result.data.id).toBe('sale-1');
      expect(result.data.idempotencyKey).toBe('unique-sale-key-123');
    });
  });

  describe('Inventory API Tests', () => {
    it('should get inventory levels', async () => {
      setTokens('test-token', 'refresh-token');

      const mockResponse = {
        data: [
          { productId: 'product-1', quantity: 100, reserved: 10, available: 90 },
          { productId: 'product-2', quantity: 50, reserved: 5, available: 45 },
        ],
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await api.get('/inventory');

      expect(result.data).toHaveLength(2);
      expect(result.data[0].available).toBe(90);
    });

    it('should adjust inventory', async () => {
      setTokens('test-token', 'refresh-token');

      const adjustmentData = {
        productId: 'product-1',
        quantity: -5,
        reason: 'Damaged goods',
      };

      const mockResponse = {
        data: {
          id: 'adjustment-1',
          ...adjustmentData,
          previousQuantity: 100,
          newQuantity: 95,
          createdAt: new Date().toISOString(),
        },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await api.post('/inventory/adjust', adjustmentData);

      expect(result.data.newQuantity).toBe(95);
      expect(result.data.reason).toBe('Damaged goods');
    });
  });

  describe('Customer API Tests', () => {
    it('should create a customer', async () => {
      setTokens('test-token', 'refresh-token');

      const customerData = {
        name: 'John Doe',
        email: 'john@example.com',
        phone: '+1234567890',
        address: '123 Main St',
      };

      const mockResponse = {
        data: {
          id: 'customer-1',
          ...customerData,
          createdAt: new Date().toISOString(),
        },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await api.post('/customers', customerData);

      expect(result.data.id).toBe('customer-1');
      expect(result.data.name).toBe('John Doe');
    });

    it('should get customer ledger', async () => {
      setTokens('test-token', 'refresh-token');

      const mockResponse = {
        data: {
          customerId: 'customer-1',
          transactions: [
            { id: 'txn-1', type: 'sale', amount: 400, date: '2024-01-01' },
            { id: 'txn-2', type: 'payment', amount: -200, date: '2024-01-02' },
          ],
          balance: 200,
        },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await api.get('/customers/customer-1/ledger');

      expect(result.data.balance).toBe(200);
      expect(result.data.transactions).toHaveLength(2);
    });
  });

  describe('Payment API Tests', () => {
    it('should process payment', async () => {
      setTokens('test-token', 'refresh-token');

      const paymentData = {
        saleId: 'sale-1',
        amount: 400,
        method: 'cash',
        idempotencyKey: 'payment-key-123',
      };

      const mockResponse = {
        data: {
          id: 'payment-1',
          ...paymentData,
          status: 'completed',
          processedAt: new Date().toISOString(),
        },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await api.post('/payments', paymentData);

      expect(result.data.status).toBe('completed');
      expect(result.data.idempotencyKey).toBe('payment-key-123');
    });

    it('should handle payment failure', async () => {
      setTokens('test-token', 'refresh-token');

      const paymentData = {
        saleId: 'sale-1',
        amount: 400,
        method: 'card',
        idempotencyKey: 'payment-key-456',
      };

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({ message: 'Payment declined' }),
      });

      await expect(api.post('/payments', paymentData)).rejects.toThrow(ApiError);
    });
  });

  describe('Return API Tests', () => {
    it('should process return', async () => {
      setTokens('test-token', 'refresh-token');

      const returnData = {
        saleId: 'sale-1',
        items: [
          { productId: 'product-1', quantity: 1, reason: 'Defective' },
        ],
        refundMethod: 'original_payment',
      };

      const mockResponse = {
        data: {
          id: 'return-1',
          ...returnData,
          refundAmount: 100,
          status: 'completed',
          createdAt: new Date().toISOString(),
        },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await api.post('/returns', returnData);

      expect(result.data.status).toBe('completed');
      expect(result.data.refundAmount).toBe(100);
    });

    it('should validate return limits', async () => {
      setTokens('test-token', 'refresh-token');

      const returnData = {
        saleId: 'sale-1',
        items: [
          { productId: 'product-1', quantity: 5, reason: 'Defective' }, // More than sold
        ],
        refundMethod: 'original_payment',
      };

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({ message: 'Return quantity exceeds sold quantity' }),
      });

      await expect(api.post('/returns', returnData)).rejects.toThrow(ApiError);
    });
  });

  describe('Day Closing API Tests', () => {
    it('should close day', async () => {
      setTokens('test-token', 'refresh-token');

      const closingData = {
        storeId: 'store-1',
        date: '2024-01-01',
        openingCash: 1000,
        closingCash: 1500,
        expectedCash: 1450,
      };

      const mockResponse = {
        data: {
          id: 'closing-1',
          ...closingData,
          difference: 50,
          status: 'completed',
          closedAt: new Date().toISOString(),
        },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await api.post('/day-closing', closingData);

      expect(result.data.status).toBe('completed');
      expect(result.data.difference).toBe(50);
    });

    it('should prevent duplicate day closing', async () => {
      setTokens('test-token', 'refresh-token');

      const closingData = {
        storeId: 'store-1',
        date: '2024-01-01',
        openingCash: 1000,
        closingCash: 1500,
      };

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: async () => ({ message: 'Day already closed' }),
      });

      await expect(api.post('/day-closing', closingData)).rejects.toThrow(ApiError);
    });
  });

  describe('Error Handling Tests', () => {
    it('should handle network errors', async () => {
      setTokens('test-token', 'refresh-token');

      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      await expect(api.get('/sales')).rejects.toThrow('Network error');
    });

    it('should handle 404 errors', async () => {
      setTokens('test-token', 'refresh-token');

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: async () => ({ message: 'Resource not found' }),
      });

      await expect(api.get('/sales/non-existent')).rejects.toThrow(ApiError);
    });

    it('should handle 500 errors', async () => {
      setTokens('test-token', 'refresh-token');

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ message: 'Internal server error' }),
      });

      await expect(api.get('/sales')).rejects.toThrow(ApiError);
    });
  });

  describe('Token Management Tests', () => {
    it('should store and retrieve tokens', () => {
      setTokens('access-token', 'refresh-token');
      
      expect(getAccessToken()).toBe('access-token');
    });

    it('should clear tokens', () => {
      setTokens('access-token', 'refresh-token');
      clearTokens();
      
      expect(getAccessToken()).toBeNull();
    });

    it('should include auth header in requests', async () => {
      setTokens('test-token', 'refresh-token');

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: {} }),
      });

      await api.get('/sales');

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/sales'),
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: 'Bearer test-token',
          }),
        })
      );
    });
  });
});
