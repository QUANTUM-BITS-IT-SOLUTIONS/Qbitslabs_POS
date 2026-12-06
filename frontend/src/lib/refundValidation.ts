// Refund validation to prevent incorrect refund amounts

export interface Refund {
  id: string;
  paymentId: string;
  amount: number;
  reason: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  timestamp: number;
  processedBy: string;
  metadata?: Record<string, any>;
}

export interface RefundValidation {
  isValid: boolean;
  errors: string[];
  maxRefundAmount: number;
  alreadyRefunded: number;
  remainingRefundable: number;
}

export interface RefundConfig {
  maxRefundPercentage: number; // Maximum percentage of original payment that can be refunded
  requireApproval: boolean;
  approvalThreshold: number; // Amount above which approval is required
}

class RefundValidator {
  private refunds: Map<string, Refund> = new Map();
  private config: RefundConfig;

  constructor(config: Partial<RefundConfig> = {}) {
    this.config = {
      maxRefundPercentage: 100, // 100% by default
      requireApproval: false,
      approvalThreshold: 1000, // $1000
      ...config,
    };
  }

  // Validate refund request
  validateRefund(
    paymentId: string,
    amount: number,
    originalPaymentAmount: number,
    alreadyRefundedAmount: number = 0
  ): RefundValidation {
    const errors: string[] = [];
    
    // Check if amount is positive
    if (amount <= 0) {
      errors.push('Refund amount must be positive');
    }

    // Check if amount exceeds original payment
    if (amount > originalPaymentAmount) {
      errors.push('Refund amount cannot exceed original payment amount');
    }

    // Check if amount exceeds remaining refundable
    const remainingRefundable = originalPaymentAmount - alreadyRefundedAmount;
    if (amount > remainingRefundable) {
      errors.push('Refund amount cannot exceed remaining refundable amount');
    }

    // Check maximum refund percentage
    const maxRefundAmount = (originalPaymentAmount * this.config.maxRefundPercentage) / 100;
    if (amount > maxRefundAmount) {
      errors.push(`Refund amount cannot exceed ${this.config.maxRefundPercentage}% of original payment`);
    }

    // Check if approval is required
    if (this.config.requireApproval && amount > this.config.approvalThreshold) {
      errors.push('Refund requires approval');
    }

    return {
      isValid: errors.length === 0,
      errors,
      maxRefundAmount,
      alreadyRefunded: alreadyRefundedAmount,
      remainingRefundable,
    };
  }

  // Process refund
  async processRefund(
    paymentId: string,
    amount: number,
    reason: string,
    processedBy: string,
    metadata?: Record<string, any>
  ): Promise<Refund> {
    // Validate refund
    const validation = this.validateRefund(paymentId, amount, 0); // Placeholder - need original payment amount
    
    if (!validation.isValid) {
      throw new Error(`Invalid refund: ${validation.errors.join(', ')}`);
    }

    const refund: Refund = {
      id: this.generateId(),
      paymentId,
      amount,
      reason,
      status: 'pending',
      timestamp: Date.now(),
      processedBy,
      metadata,
    };

    this.refunds.set(refund.id, refund);

    // Process refund (placeholder for actual refund processing)
    try {
      await this.executeRefund(refund);
      refund.status = 'completed';
    } catch (error) {
      refund.status = 'failed';
      throw error;
    }

    return refund;
  }

  // Execute refund (placeholder for actual refund processing)
  private async executeRefund(refund: Refund): Promise<void> {
    // In production, integrate with payment gateway for refund
    // This is a placeholder implementation
    refund.status = 'processing';
    
    // Simulate refund processing
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Simulate success/failure
    if (refund.amount <= 0) {
      throw new Error('Invalid refund amount');
    }
  }

  // Get refund by ID
  getRefund(refundId: string): Refund | null {
    return this.refunds.get(refundId) || null;
  }

  // Get all refunds for a payment
  getRefundsByPayment(paymentId: string): Refund[] {
    return Array.from(this.refunds.values())
      .filter(r => r.paymentId === paymentId);
  }

  // Get all refunds
  getAllRefunds(): Refund[] {
    return Array.from(this.refunds.values());
  }

  // Get refunds by status
  getRefundsByStatus(status: Refund['status']): Refund[] {
    return Array.from(this.refunds.values())
      .filter(r => r.status === status);
  }

  // Get total refunded amount for a payment
  getTotalRefundedAmount(paymentId: string): number {
    const refunds = this.getRefundsByPayment(paymentId)
      .filter(r => r.status === 'completed');
    
    return refunds.reduce((sum, r) => sum + r.amount, 0);
  }

  // Cancel refund
  async cancelRefund(refundId: string): Promise<void> {
    const refund = this.refunds.get(refundId);
    if (!refund) {
      throw new Error('Refund not found');
    }

    if (refund.status !== 'pending' && refund.status !== 'processing') {
      throw new Error('Refund cannot be cancelled');
    }

    refund.status = 'failed';
  }

  // Clear all refunds
  clear(): void {
    this.refunds.clear();
  }

  // Generate unique ID
  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
  }
}

// Singleton instance
let refundValidator: RefundValidator | null = null;

export function getRefundValidator(config?: Partial<RefundConfig>): RefundValidator {
  if (!refundValidator) {
    refundValidator = new RefundValidator(config);
  }
  return refundValidator;
}

export function initializeRefundValidator(config?: Partial<RefundConfig>): RefundValidator {
  refundValidator = new RefundValidator(config);
  return refundValidator;
}

export function destroyRefundValidator(): void {
  refundValidator = null;
}

// Convenience functions
export function validateRefund(
  paymentId: string,
  amount: number,
  originalPaymentAmount: number,
  alreadyRefundedAmount?: number
): RefundValidation {
  return getRefundValidator().validateRefund(paymentId, amount, originalPaymentAmount, alreadyRefundedAmount);
}

export async function processRefund(
  paymentId: string,
  amount: number,
  reason: string,
  processedBy: string,
  metadata?: Record<string, any>
): Promise<Refund> {
  return getRefundValidator().processRefund(paymentId, amount, reason, processedBy, metadata);
}

export function getRefund(refundId: string): Refund | null {
  return getRefundValidator().getRefund(refundId);
}

export function getRefundsByPayment(paymentId: string): Refund[] {
  return getRefundValidator().getRefundsByPayment(paymentId);
}

export function getAllRefunds(): Refund[] {
  return getRefundValidator().getAllRefunds();
}

export function getRefundsByStatus(status: Refund['status']): Refund[] {
  return getRefundValidator().getRefundsByStatus(status);
}

export function getTotalRefundedAmount(paymentId: string): number {
  return getRefundValidator().getTotalRefundedAmount(paymentId);
}

export async function cancelRefund(refundId: string): Promise<void> {
  return getRefundValidator().cancelRefund(refundId);
}

export function clearRefunds(): void {
  getRefundValidator().clear();
}
