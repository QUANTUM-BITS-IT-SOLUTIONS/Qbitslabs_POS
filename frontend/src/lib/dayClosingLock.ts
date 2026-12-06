// Transaction locking for day closing to prevent race conditions

export interface DayClosingLock {
  id: string;
  storeId: string;
  date: string;
  lockedBy: string;
  lockedAt: number;
  expiresAt: number;
  status: 'active' | 'completed' | 'released' | 'expired';
}

export interface DayClosingConfig {
  lockTTL: number; // Time to live in milliseconds
  maxLocks: number;
}

class DayClosingLockManager {
  private locks: Map<string, DayClosingLock> = new Map();
  private config: DayClosingConfig;

  constructor(config: Partial<DayClosingConfig> = {}) {
    this.config = {
      lockTTL: 30 * 60 * 1000, // 30 minutes
      maxLocks: 100,
      ...config,
    };
  }

  // Acquire lock for day closing
  async acquireLock(storeId: string, date: string, lockedBy: string): Promise<DayClosingLock> {
    const lockKey = this.getLockKey(storeId, date);
    
    // Check if lock already exists
    const existingLock = this.locks.get(lockKey);
    if (existingLock && existingLock.status === 'active' && existingLock.expiresAt > Date.now()) {
      throw new Error(`Day closing already locked for store ${storeId} on ${date}`);
    }

    // Check lock limits
    const activeLocks = this.getActiveLocks();
    if (activeLocks.length >= this.config.maxLocks) {
      throw new Error('Maximum day closing locks reached');
    }

    const lock: DayClosingLock = {
      id: this.generateId(),
      storeId,
      date,
      lockedBy,
      lockedAt: Date.now(),
      expiresAt: Date.now() + this.config.lockTTL,
      status: 'active',
    };

    this.locks.set(lockKey, lock);
    return lock;
  }

  // Release lock
  async releaseLock(storeId: string, date: string): Promise<void> {
    const lockKey = this.getLockKey(storeId, date);
    const lock = this.locks.get(lockKey);
    
    if (!lock) {
      throw new Error('Lock not found');
    }

    if (lock.status !== 'active') {
      throw new Error('Lock is not active');
    }

    lock.status = 'released';
  }

  // Complete lock (day closing finished)
  async completeLock(storeId: string, date: string): Promise<void> {
    const lockKey = this.getLockKey(storeId, date);
    const lock = this.locks.get(lockKey);
    
    if (!lock) {
      throw new Error('Lock not found');
    }

    if (lock.status !== 'active') {
      throw new Error('Lock is not active');
    }

    lock.status = 'completed';
  }

  // Check if lock exists and is active
  isLocked(storeId: string, date: string): boolean {
    const lockKey = this.getLockKey(storeId, date);
    const lock = this.locks.get(lockKey);
    
    return lock !== undefined && 
           lock.status === 'active' && 
           lock.expiresAt > Date.now();
  }

  // Get lock by store and date
  getLock(storeId: string, date: string): DayClosingLock | null {
    const lockKey = this.getLockKey(storeId, date);
    return this.locks.get(lockKey) || null;
  }

  // Get all active locks
  getActiveLocks(): DayClosingLock[] {
    return Array.from(this.locks.values())
      .filter(lock => lock.status === 'active' && lock.expiresAt > Date.now());
  }

  // Get all locks for a store
  getLocksByStore(storeId: string): DayClosingLock[] {
    return Array.from(this.locks.values())
      .filter(lock => lock.storeId === storeId);
  }

  // Get all locks for a date
  getLocksByDate(date: string): DayClosingLock[] {
    return Array.from(this.locks.values())
      .filter(lock => lock.date === date);
  }

  // Cleanup expired locks
  cleanupExpiredLocks(): void {
    const now = Date.now();
    const expiredLocks: string[] = [];

    for (const [key, lock] of this.locks.entries()) {
      if (lock.status === 'active' && lock.expiresAt < now) {
        lock.status = 'expired';
        expiredLocks.push(key);
      }
    }

    // Remove expired locks
    expiredLocks.forEach(key => this.locks.delete(key));
  }

  // Extend lock TTL
  async extendLock(storeId: string, date: string, additionalTime?: number): Promise<void> {
    const lockKey = this.getLockKey(storeId, date);
    const lock = this.locks.get(lockKey);
    
    if (!lock) {
      throw new Error('Lock not found');
    }

    if (lock.status !== 'active') {
      throw new Error('Lock is not active');
    }

    const extension = additionalTime || this.config.lockTTL;
    lock.expiresAt = Date.now() + extension;
  }

  // Clear all locks
  clear(): void {
    this.locks.clear();
  }

  // Get lock key
  private getLockKey(storeId: string, date: string): string {
    return `${storeId}-${date}`;
  }

  // Generate unique ID
  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
  }
}

// Singleton instance
let dayClosingLockManager: DayClosingLockManager | null = null;

export function getDayClosingLockManager(config?: Partial<DayClosingConfig>): DayClosingLockManager {
  if (!dayClosingLockManager) {
    dayClosingLockManager = new DayClosingLockManager(config);
  }
  return dayClosingLockManager;
}

export function initializeDayClosingLockManager(config?: Partial<DayClosingConfig>): DayClosingLockManager {
  dayClosingLockManager = new DayClosingLockManager(config);
  return dayClosingLockManager;
}

export function destroyDayClosingLockManager(): void {
  dayClosingLockManager = null;
}

// Convenience functions
export async function acquireDayClosingLock(storeId: string, date: string, lockedBy: string): Promise<DayClosingLock> {
  return getDayClosingLockManager().acquireLock(storeId, date, lockedBy);
}

export async function releaseDayClosingLock(storeId: string, date: string): Promise<void> {
  return getDayClosingLockManager().releaseLock(storeId, date);
}

export async function completeDayClosingLock(storeId: string, date: string): Promise<void> {
  return getDayClosingLockManager().completeLock(storeId, date);
}

export function isDayClosingLocked(storeId: string, date: string): boolean {
  return getDayClosingLockManager().isLocked(storeId, date);
}

export function getDayClosingLock(storeId: string, date: string): DayClosingLock | null {
  return getDayClosingLockManager().getLock(storeId, date);
}

export function getActiveDayClosingLocks(): DayClosingLock[] {
  return getDayClosingLockManager().getActiveLocks();
}

export function getDayClosingLocksByStore(storeId: string): DayClosingLock[] {
  return getDayClosingLockManager().getLocksByStore(storeId);
}

export function getDayClosingLocksByDate(date: string): DayClosingLock[] {
  return getDayClosingLockManager().getLocksByDate(date);
}

export function cleanupExpiredDayClosingLocks(): void {
  getDayClosingLockManager().cleanupExpiredLocks();
}

export async function extendDayClosingLock(storeId: string, date: string, additionalTime?: number): Promise<void> {
  return getDayClosingLockManager().extendLock(storeId, date, additionalTime);
}

export function clearDayClosingLocks(): void {
  getDayClosingLockManager().clear();
}
