// Idempotency key management for transaction safety

export interface IdempotencyKey {
  key: string;
  timestamp: number;
  expiresAt: number;
  status: 'pending' | 'completed' | 'failed';
  result?: any;
}

export interface IdempotencyConfig {
  ttl: number; // Time to live in milliseconds
  maxKeys: number; // Maximum number of keys to store
}

class IdempotencyManager {
  private keys: Map<string, IdempotencyKey> = new Map();
  private config: IdempotencyConfig;

  constructor(config: Partial<IdempotencyConfig> = {}) {
    this.config = {
      ttl: 24 * 60 * 60 * 1000, // 24 hours
      maxKeys: 10000,
      ...config,
    };
  }

  // Generate a new idempotency key
  generateKey(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
  }

  // Check if key exists and is valid
  hasKey(key: string): boolean {
    const idempotencyKey = this.keys.get(key);
    if (!idempotencyKey) return false;
    
    // Check if expired
    if (idempotencyKey.expiresAt < Date.now()) {
      this.keys.delete(key);
      return false;
    }
    
    return true;
  }

  // Get key status
  getKeyStatus(key: string): IdempotencyKey | null {
    const idempotencyKey = this.keys.get(key);
    if (!idempotencyKey) return null;
    
    // Check if expired
    if (idempotencyKey.expiresAt < Date.now()) {
      this.keys.delete(key);
      return null;
    }
    
    return idempotencyKey;
  }

  // Set key as pending
  setPending(key: string): void {
    this.cleanup();
    
    this.keys.set(key, {
      key,
      timestamp: Date.now(),
      expiresAt: Date.now() + this.config.ttl,
      status: 'pending',
    });
  }

  // Set key as completed with result
  setCompleted(key: string, result: any): void {
    const idempotencyKey = this.keys.get(key);
    if (idempotencyKey) {
      idempotencyKey.status = 'completed';
      idempotencyKey.result = result;
    }
  }

  // Set key as failed
  setFailed(key: string): void {
    const idempotencyKey = this.keys.get(key);
    if (idempotencyKey) {
      idempotencyKey.status = 'failed';
    }
  }

  // Get result for completed key
  getResult(key: string): any | null {
    const idempotencyKey = this.keys.get(key);
    if (!idempotencyKey || idempotencyKey.status !== 'completed') {
      return null;
    }
    return idempotencyKey.result;
  }

  // Check if key is pending
  isPending(key: string): boolean {
    const idempotencyKey = this.keys.get(key);
    return idempotencyKey?.status === 'pending';
  }

  // Check if key is completed
  isCompleted(key: string): boolean {
    const idempotencyKey = this.keys.get(key);
    return idempotencyKey?.status === 'completed';
  }

  // Check if key is failed
  isFailed(key: string): boolean {
    const idempotencyKey = this.keys.get(key);
    return idempotencyKey?.status === 'failed';
  }

  // Delete key
  deleteKey(key: string): void {
    this.keys.delete(key);
  }

  // Cleanup expired keys
  private cleanup(): void {
    const now = Date.now();
    const keysToDelete: string[] = [];
    
    for (const [key, idempotencyKey] of this.keys.entries()) {
      if (idempotencyKey.expiresAt < now) {
        keysToDelete.push(key);
      }
    }
    
    keysToDelete.forEach(key => this.keys.delete(key));
    
    // If still too many keys, remove oldest
    if (this.keys.size > this.config.maxKeys) {
      const sortedKeys = Array.from(this.keys.entries())
        .sort((a, b) => a[1].timestamp - b[1].timestamp);
      
      const keysToRemove = sortedKeys.slice(0, this.keys.size - this.config.maxKeys);
      keysToRemove.forEach(([key]) => this.keys.delete(key));
    }
  }

  // Get all keys (for debugging)
  getAllKeys(): IdempotencyKey[] {
    return Array.from(this.keys.values());
  }

  // Clear all keys
  clear(): void {
    this.keys.clear();
  }
}

// Singleton instance
let idempotencyManager: IdempotencyManager | null = null;

export function getIdempotencyManager(config?: Partial<IdempotencyConfig>): IdempotencyManager {
  if (!idempotencyManager) {
    idempotencyManager = new IdempotencyManager(config);
  }
  return idempotencyManager;
}

export function initializeIdempotencyManager(config?: Partial<IdempotencyConfig>): IdempotencyManager {
  idempotencyManager = new IdempotencyManager(config);
  return idempotencyManager;
}

export function destroyIdempotencyManager(): void {
  idempotencyManager = null;
}

// Convenience functions
export function generateIdempotencyKey(): string {
  return getIdempotencyManager().generateKey();
}

export function hasIdempotencyKey(key: string): boolean {
  return getIdempotencyManager().hasKey(key);
}

export function getIdempotencyKeyStatus(key: string): IdempotencyKey | null {
  return getIdempotencyManager().getKeyStatus(key);
}

export function setIdempotencyPending(key: string): void {
  getIdempotencyManager().setPending(key);
}

export function setIdempotencyCompleted(key: string, result: any): void {
  getIdempotencyManager().setCompleted(key, result);
}

export function setIdempotencyFailed(key: string): void {
  getIdempotencyManager().setFailed(key);
}

export function getIdempotencyResult(key: string): any | null {
  return getIdempotencyManager().getResult(key);
}
