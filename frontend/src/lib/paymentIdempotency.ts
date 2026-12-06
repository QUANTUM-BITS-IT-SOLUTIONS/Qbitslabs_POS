// Payment idempotency to prevent duplicate payments

export interface Payment {
  id: string;
  amount: number;
  currency: string;
  method: string;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'refunded';
  idempotencyKey: string;
  timestamp: number;
  metadata?: Record<string, any>;
}

export interface PaymentConfig {
  ttl: number; // Time to live in milliseconds
  maxPayments: number;
}

class PaymentIdempotencyManager {
  private payments: Map<string, Payment> = new Map();
  private idempotencyKeys: Map<string, string> = new Map(); // key -> paymentId
  private config: PaymentConfig;

  constructor(config: Partial<PaymentConfig> = {}) {
    this.config = {
      ttl: 24 * 60 * 60 * 1000, // 24 hours
      maxPayments: 10000,
      ...config,
    };
  }

  // Process payment with idempotency
  async processPayment(
    amount: number,
    currency: string,
    method: string,
    idempotencyKey: string,
    metadata?: Record<string, any>
  ): Promise<Payment> {
    // Check if payment already exists
    const existingPaymentId = this.idempotencyKeys.get(idempotencyKey);
    if (existingPaymentId) {
      const existingPayment = this.payments.get(existingPaymentId);
      if (existingPayment) {
        // Return existing payment if it's completed
        if (existingPayment.status === 'completed') {
          return existingPayment;
        }
        // If pending or processing, wait for completion
        if (existingPayment.status === 'pending' || existingPayment.status === 'processing') {
          return this.waitForPaymentCompletion(existingPaymentId);
        }
        // If failed, allow retry
        if (existingPayment.status === 'failed') {
          return this.retryPayment(existingPaymentId, amount, currency, method, metadata);
        }
      }
    }

    // Create new payment
    const payment: Payment = {
      id: this.generateId(),
      amount,
      currency,
      method,
      status: 'pending',
      idempotencyKey,
      timestamp: Date.now(),
      metadata,
    };

    this.payments.set(payment.id, payment);
    this.idempotencyKeys.set(idempotencyKey, payment.id);

    // Process payment
    try {
      await this.executePayment(payment);
      payment.status = 'completed';
    } catch (error) {
      payment.status = 'failed';
      throw error;
    }

    return payment;
  }

  // Execute payment (placeholder for actual payment gateway integration)
  private async executePayment(payment: Payment): Promise<void> {
    // In production, integrate with payment gateway (Stripe, PayPal, etc.)
    // This is a placeholder implementation
    payment.status = 'processing';
    
    // Simulate payment processing
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Simulate success/failure based on amount
    if (payment.amount <= 0) {
      throw new Error('Invalid payment amount');
    }
  }

  // Wait for payment completion
  private async waitForPaymentCompletion(paymentId: string): Promise<Payment> {
    const maxWaitTime = 30000; // 30 seconds
    const startTime = Date.now();

    while (Date.now() - startTime < maxWaitTime) {
      const payment = this.payments.get(paymentId);
      if (!payment) {
        throw new Error('Payment not found');
      }

      if (payment.status === 'completed') {
        return payment;
      }

      if (payment.status === 'failed') {
        throw new Error('Payment failed');
      }

      await new Promise(resolve => setTimeout(resolve, 100));
    }

    throw new Error('Payment timeout');
  }

  // Retry failed payment
  private async retryPayment(
    paymentId: string,
    amount: number,
    currency: string,
    method: string,
    metadata?: Record<string, any>
  ): Promise<Payment> {
    const payment = this.payments.get(paymentId);
    if (!payment) {
      throw new Error('Payment not found');
    }

    // Reset payment status
    payment.status = 'pending';
    payment.amount = amount;
    payment.currency = currency;
    payment.method = method;
    payment.metadata = metadata;
    payment.timestamp = Date.now();

    // Process payment again
    try {
      await this.executePayment(payment);
      payment.status = 'completed';
    } catch (error) {
      payment.status = 'failed';
      throw error;
    }

    return payment;
  }

  // Get payment by ID
  getPayment(paymentId: string): Payment | null {
    return this.payments.get(paymentId) || null;
  }

  // Get payment by idempotency key
  getPaymentByIdempotencyKey(idempotencyKey: string): Payment | null {
    const paymentId = this.idempotencyKeys.get(idempotencyKey);
    if (!paymentId) return null;
    return this.payments.get(paymentId) || null;
  }

  // Get all payments
  getAllPayments(): Payment[] {
    return Array.from(this.payments.values());
  }

  // Get payments by status
  getPaymentsByStatus(status: Payment['status']): Payment[] {
    return Array.from(this.payments.values())
      .filter(p => p.status === status);
  }

  // Refund payment
  async refundPayment(paymentId: string, amount?: number): Promise<Payment> {
    const payment = this.payments.get(paymentId);
    if (!payment) {
      throw new Error('Payment not found');
    }

    if (payment.status !== 'completed') {
      throw new Error('Payment is not completed');
    }

    // In production, integrate with payment gateway for refund
    // This is a placeholder implementation
    payment.status = 'refunded';
    
    return payment;
  }

  // Cleanup old payments
  cleanup(): void {
    const now = Date.now();
    const paymentsToDelete: string[] = [];
    const keysToDelete: string[] = [];

    for (const [id, payment] of this.payments.entries()) {
      if (now - payment.timestamp > this.config.ttl) {
        paymentsToDelete.push(id);
        // Find and delete corresponding idempotency key
        for (const [key, paymentId] of this.idempotencyKeys.entries()) {
          if (paymentId === id) {
            keysToDelete.push(key);
            break;
          }
        }
      }
    }

    paymentsToDelete.forEach(id => this.payments.delete(id));
    keysToDelete.forEach(key => this.idempotencyKeys.delete(key));

    // If still too many payments, remove oldest
    if (this.payments.size > this.config.maxPayments) {
      const sortedPayments = Array.from(this.payments.entries())
        .sort((a, b) => a[1].timestamp - b[1].timestamp);
      
      const paymentsToRemove = sortedPayments.slice(0, this.payments.size - this.config.maxPayments);
      paymentsToRemove.forEach(([id]) => {
        this.payments.delete(id);
        // Remove corresponding idempotency key
        for (const [key, paymentId] of this.idempotencyKeys.entries()) {
          if (paymentId === id) {
            this.idempotencyKeys.delete(key);
            break;
          }
        }
      });
    }
  }

  // Clear all payments
  clear(): void {
    this.payments.clear();
    this.idempotencyKeys.clear();
  }

  // Generate unique ID
  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
  }
}

// Singleton instance
let paymentIdempotencyManager: PaymentIdempotencyManager | null = null;

export function getPaymentIdempotencyManager(config?: Partial<PaymentConfig>): PaymentIdempotencyManager {
  if (!paymentIdempotencyManager) {
    paymentIdempotencyManager = new PaymentIdempotencyManager(config);
  }
  return paymentIdempotencyManager;
}

export function initializePaymentIdempotencyManager(config?: Partial<PaymentConfig>): PaymentIdempotencyManager {
  paymentIdempotencyManager = new PaymentIdempotencyManager(config);
  return paymentIdempotencyManager;
}

export function destroyPaymentIdempotencyManager(): void {
  paymentIdempotencyManager = null;
}

// Convenience functions
export async function processPayment(
  amount: number,
  currency: string,
  method: string,
  idempotencyKey: string,
  metadata?: Record<string, any>
): Promise<Payment> {
  return getPaymentIdempotencyManager().processPayment(amount, currency, method, idempotencyKey, metadata);
}

export function getPayment(paymentId: string): Payment | null {
  return getPaymentIdempotencyManager().getPayment(paymentId);
}

export function getPaymentByIdempotencyKey(idempotencyKey: string): Payment | null {
  return getPaymentIdempotencyManager().getPaymentByIdempotencyKey(idempotencyKey);
}

export function getAllPayments(): Payment[] {
  return getPaymentIdempotencyManager().getAllPayments();
}

export function getPaymentsByStatus(status: Payment['status']): Payment[] {
  return getPaymentIdempotencyManager().getPaymentsByStatus(status);
}

export async function refundPayment(paymentId: string, amount?: number): Promise<Payment> {
  return getPaymentIdempotencyManager().refundPayment(paymentId, amount);
}

export function cleanupPayments(): void {
  getPaymentIdempotencyManager().cleanup();
}

export function clearPayments(): void {
  getPaymentIdempotencyManager().clear();
}
