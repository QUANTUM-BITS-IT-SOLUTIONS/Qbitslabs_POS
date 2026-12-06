// Return conflict handling for concurrent return requests

export interface ReturnConflict {
  id: string;
  saleId: string;
  productId: string;
  requestedQuantity: number;
  availableQuantity: number;
  conflictType: 'insufficient_stock' | 'already_returned' | 'invalid_quantity' | 'duplicate_request';
  status: 'pending' | 'resolved' | 'rejected';
  resolution?: string;
  timestamp: number;
  resolvedAt?: number;
  resolvedBy?: string;
}

export interface ReturnRequest {
  id: string;
  saleId: string;
  productId: string;
  quantity: number;
  reason: string;
  requestedBy: string;
  timestamp: number;
  status: 'pending' | 'approved' | 'rejected' | 'completed';
  conflictId?: string;
}

export interface ReturnConflictConfig {
  enableConflictDetection: boolean;
  maxRetries: number;
  conflictTimeout: number;
  enableAutoResolution: boolean;
  enableLogging: boolean;
}

class ReturnConflictHandler {
  private conflicts: Map<string, ReturnConflict> = new Map();
  private requests: Map<string, ReturnRequest> = new Map();
  private config: ReturnConflictConfig;

  constructor(config: Partial<ReturnConflictConfig> = {}) {
    this.config = {
      enableConflictDetection: true,
      maxRetries: 3,
      conflictTimeout: 300000, // 5 minutes
      enableAutoResolution: false,
      enableLogging: true,
      ...config,
    };
  }

  // Process return request
  async processReturnRequest(request: Omit<ReturnRequest, 'id' | 'timestamp' | 'status'>): Promise<{
    success: boolean;
    request?: ReturnRequest;
    conflict?: ReturnConflict;
    error?: string;
  }> {
    const id = this.generateId();
    const timestamp = Date.now();

    const returnRequest: ReturnRequest = {
      ...request,
      id,
      timestamp,
      status: 'pending',
    };

    // Check for conflicts
    if (this.config.enableConflictDetection) {
      const conflict = await this.detectConflict(returnRequest);
      
      if (conflict) {
        returnRequest.conflictId = conflict.id;
        returnRequest.status = 'rejected';
        
        this.requests.set(id, returnRequest);
        
        if (this.config.enableLogging) {
          console.log(`[Return Conflict] Conflict detected for request ${id}: ${conflict.conflictType}`);
        }
        
        return {
          success: false,
          request: returnRequest,
          conflict,
          error: `Return request conflict: ${conflict.conflictType}`,
        };
      }
    }

    // No conflict, approve request
    returnRequest.status = 'approved';
    this.requests.set(id, returnRequest);

    if (this.config.enableLogging) {
      console.log(`[Return Conflict] Request ${id} approved successfully`);
    }

    return {
      success: true,
      request: returnRequest,
    };
  }

  // Detect conflicts
  private async detectConflict(request: ReturnRequest): Promise<ReturnConflict | null> {
    // Check for duplicate requests
    const duplicateRequest = this.checkDuplicateRequest(request);
    if (duplicateRequest) {
      return this.createConflict(request, 'duplicate_request', duplicateRequest);
    }

    // Check for insufficient stock
    const insufficientStock = await this.checkInsufficientStock(request);
    if (insufficientStock) {
      return this.createConflict(request, 'insufficient_stock', insufficientStock);
    }

    // Check for already returned items
    const alreadyReturned = await this.checkAlreadyReturned(request);
    if (alreadyReturned) {
      return this.createConflict(request, 'already_returned', alreadyReturned);
    }

    // Check for invalid quantity
    const invalidQuantity = this.checkInvalidQuantity(request);
    if (invalidQuantity) {
      return this.createConflict(request, 'invalid_quantity', invalidQuantity);
    }

    return null;
  }

  // Check for duplicate requests
  private checkDuplicateRequest(request: ReturnRequest): ReturnRequest | null {
    for (const existingRequest of this.requests.values()) {
      if (
        existingRequest.saleId === request.saleId &&
        existingRequest.productId === request.productId &&
        existingRequest.quantity === request.quantity &&
        existingRequest.status !== 'rejected' &&
        existingRequest.id !== request.id
      ) {
        return existingRequest;
      }
    }
    return null;
  }

  // Check for insufficient stock
  private async checkInsufficientStock(request: ReturnRequest): Promise<{
    availableQuantity: number;
    requestedQuantity: number;
  } | null> {
    // Simulate stock check
    const availableQuantity = Math.floor(Math.random() * 100);
    
    if (request.quantity > availableQuantity) {
      return {
        availableQuantity,
        requestedQuantity: request.quantity,
      };
    }
    
    return null;
  }

  // Check for already returned items
  private async checkAlreadyReturned(request: ReturnRequest): Promise<{
    alreadyReturnedQuantity: number;
    requestedQuantity: number;
  } | null> {
    // Simulate already returned check
    const alreadyReturnedQuantity = Math.floor(Math.random() * 50);
    
    if (request.quantity + alreadyReturnedQuantity > 100) {
      return {
        alreadyReturnedQuantity,
        requestedQuantity: request.quantity,
      };
    }
    
    return null;
  }

  // Check for invalid quantity
  private checkInvalidQuantity(request: ReturnRequest): {
    reason: string;
  } | null> {
    if (request.quantity <= 0) {
      return { reason: 'Quantity must be greater than 0' };
    }
    
    if (request.quantity > 1000) {
      return { reason: 'Quantity exceeds maximum allowed' };
    }
    
    return null;
  }

  // Create conflict
  private createConflict(
    request: ReturnRequest,
    conflictType: ReturnConflict['conflictType'],
    details: any
  ): ReturnConflict {
    const conflict: ReturnConflict = {
      id: this.generateId(),
      saleId: request.saleId,
      productId: request.productId,
      requestedQuantity: request.quantity,
      availableQuantity: details?.availableQuantity || 0,
      conflictType,
      status: 'pending',
      timestamp: Date.now(),
    };

    this.conflicts.set(conflict.id, conflict);

    if (this.config.enableLogging) {
      console.log(`[Return Conflict] Created conflict ${conflict.id}: ${conflictType}`);
    }

    return conflict;
  }

  // Resolve conflict
  async resolveConflict(conflictId: string, resolution: string, resolvedBy: string): Promise<boolean> {
    const conflict = this.conflicts.get(conflictId);
    if (!conflict) return false;

    conflict.status = 'resolved';
    conflict.resolution = resolution;
    conflict.resolvedAt = Date.now();
    conflict.resolvedBy = resolvedBy;

    // Update associated request
    const request = Array.from(this.requests.values()).find(r => r.conflictId === conflictId);
    if (request) {
      request.status = 'approved';
      delete request.conflictId;
    }

    if (this.config.enableLogging) {
      console.log(`[Return Conflict] Resolved conflict ${conflictId}: ${resolution}`);
    }

    return true;
  }

  // Reject conflict
  async rejectConflict(conflictId: string, reason: string, resolvedBy: string): Promise<boolean> {
    const conflict = this.conflicts.get(conflictId);
    if (!conflict) return false;

    conflict.status = 'rejected';
    conflict.resolution = reason;
    conflict.resolvedAt = Date.now();
    conflict.resolvedBy = resolvedBy;

    // Update associated request
    const request = Array.from(this.requests.values()).find(r => r.conflictId === conflictId);
    if (request) {
      request.status = 'rejected';
    }

    if (this.config.enableLogging) {
      console.log(`[Return Conflict] Rejected conflict ${conflictId}: ${reason}`);
    }

    return true;
  }

  // Get conflict
  getConflict(conflictId: string): ReturnConflict | null {
    return this.conflicts.get(conflictId) || null;
  }

  // Get request
  getRequest(requestId: string): ReturnRequest | null {
    return this.requests.get(requestId) || null;
  }

  // Get conflicts by sale ID
  getConflictsBySaleId(saleId: string): ReturnConflict[] {
    return Array.from(this.conflicts.values()).filter(c => c.saleId === saleId);
  }

  // Get requests by sale ID
  getRequestsBySaleId(saleId: string): ReturnRequest[] {
    return Array.from(this.requests.values()).filter(r => r.saleId === saleId);
  }

  // Get pending conflicts
  getPendingConflicts(): ReturnConflict[] {
    return Array.from(this.conflicts.values()).filter(c => c.status === 'pending');
  }

  // Get pending requests
  getPendingRequests(): ReturnRequest[] {
    return Array.from(this.requests.values()).filter(r => r.status === 'pending');
  }

  // Get statistics
  getStatistics(): {
    totalConflicts: number;
    pendingConflicts: number;
    resolvedConflicts: number;
    rejectedConflicts: number;
    totalRequests: number;
    pendingRequests: number;
    approvedRequests: number;
    rejectedRequests: number;
    completedRequests: number;
  } {
    const conflicts = Array.from(this.conflicts.values());
    const requests = Array.from(this.requests.values());

    return {
      totalConflicts: conflicts.length,
      pendingConflicts: conflicts.filter(c => c.status === 'pending').length,
      resolvedConflicts: conflicts.filter(c => c.status === 'resolved').length,
      rejectedConflicts: conflicts.filter(c => c.status === 'rejected').length,
      totalRequests: requests.length,
      pendingRequests: requests.filter(r => r.status === 'pending').length,
      approvedRequests: requests.filter(r => r.status === 'approved').length,
      rejectedRequests: requests.filter(r => r.status === 'rejected').length,
      completedRequests: requests.filter(r => r.status === 'completed').length,
    };
  }

  // Cleanup expired conflicts
  cleanupExpiredConflicts(): void {
    const now = Date.now();
    const expiredConflicts: string[] = [];

    for (const [id, conflict] of this.conflicts.entries()) {
      if (now - conflict.timestamp > this.config.conflictTimeout) {
        expiredConflicts.push(id);
      }
    }

    expiredConflicts.forEach(id => {
      this.conflicts.delete(id);
      if (this.config.enableLogging) {
        console.log(`[Return Conflict] Cleaned up expired conflict: ${id}`);
      }
    });
  }

  // Clear all data
  clear(): void {
    this.conflicts.clear();
    this.requests.clear();
    if (this.config.enableLogging) {
      console.log('[Return Conflict] Cleared all data');
    }
  }

  // Generate unique ID
  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
  }

  // Destroy handler
  destroy(): void {
    this.conflicts.clear();
    this.requests.clear();
  }
}

// Singleton instance
let returnConflictHandler: ReturnConflictHandler | null = null;

export function getReturnConflictHandler(config?: Partial<ReturnConflictConfig>): ReturnConflictHandler {
  if (!returnConflictHandler) {
    returnConflictHandler = new ReturnConflictHandler(config);
  }
  return returnConflictHandler;
}

export function initializeReturnConflictHandler(config?: Partial<ReturnConflictConfig>): ReturnConflictHandler {
  returnConflictHandler = new ReturnConflictHandler(config);
  return returnConflictHandler;
}

export function destroyReturnConflictHandler(): void {
  if (returnConflictHandler) {
    returnConflictHandler.destroy();
    returnConflictHandler = null;
  }
}

// Convenience functions
export async function processReturnRequest(request: Omit<ReturnRequest, 'id' | 'timestamp' | 'status'>) {
  return getReturnConflictHandler().processReturnRequest(request);
}

export async function resolveConflict(conflictId: string, resolution: string, resolvedBy: string): Promise<boolean> {
  return getReturnConflictHandler().resolveConflict(conflictId, resolution, resolvedBy);
}

export async function rejectConflict(conflictId: string, reason: string, resolvedBy: string): Promise<boolean> {
  return getReturnConflictHandler().rejectConflict(conflictId, reason, resolvedBy);
}

export function getConflict(conflictId: string): ReturnConflict | null {
  return getReturnConflictHandler().getConflict(conflictId);
}

export function getRequest(requestId: string): ReturnRequest | null {
  return getReturnConflictHandler().getRequest(requestId);
}

export function getConflictsBySaleId(saleId: string): ReturnConflict[] {
  return getReturnConflictHandler().getConflictsBySaleId(saleId);
}

export function getRequestsBySaleId(saleId: string): ReturnRequest[] {
  return getReturnConflictHandler().getRequestsBySaleId(saleId);
}

export function getPendingConflicts(): ReturnConflict[] {
  return getReturnConflictHandler().getPendingConflicts();
}

export function getPendingRequests(): ReturnRequest[] {
  return getReturnConflictHandler().getPendingRequests();
}

export function getReturnConflictStatistics() {
  return getReturnConflictHandler().getStatistics();
}

export function cleanupExpiredConflicts(): void {
  getReturnConflictHandler().cleanupExpiredConflicts();
}

export function clearReturnConflictData(): void {
  getReturnConflictHandler().clear();
}
