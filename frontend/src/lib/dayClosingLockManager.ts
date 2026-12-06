// Day closing locking to prevent race conditions during day closing

export interface DayClosingLock {
  id: string;
  storeId: string;
  date: string;
  lockedBy: string;
  lockedAt: number;
  expiresAt: number;
  status: 'active' | 'completed' | 'expired' | 'released';
  completedAt?: number;
  completedBy?: string;
  metadata?: Record<string, any>;
}

export interface DayClosingConfig {
  lockTimeout: number; // Lock timeout in milliseconds
  enableAutoRelease: boolean;
  enableLogging: boolean;
  maxConcurrentLocks: number;
}

export interface DayClosingResult {
  success: boolean;
  lock?: DayClosingLock;
  error?: string;
  alreadyLocked?: boolean;
  lockHolder?: string;
}

class DayClosingLockManager {
  private locks: Map<string, DayClosingLock> = new Map();
  private config: DayClosingConfig;
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor(config: Partial<DayClosingConfig> = {}) {
    this.config = {
      lockTimeout: 1800000, // 30 minutes
      enableAutoRelease: true,
      enableLogging: true,
      maxConcurrentLocks: 10,
      ...config,
    };

    if (this.config.enableAutoRelease) {
      this.startCleanup();
    }
  }

  // Start cleanup interval
  private startCleanup(): void {
    if (this.cleanupInterval) return;

    this.cleanupInterval = setInterval(() => {
      this.cleanupExpiredLocks();
    }, 60000); // Clean up every minute
  }

  // Stop cleanup interval
  private stopCleanup(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }

  // Generate lock key
  private generateLockKey(storeId: string, date: string): string {
    return `${storeId}-${date}`;
  }

  // Acquire lock for day closing
  async acquireLock(storeId: string, date: string, lockedBy: string): Promise<DayClosingResult> {
    const lockKey = this.generateLockKey(storeId, date);
    const existingLock = this.locks.get(lockKey);

    // Check if lock already exists
    if (existingLock) {
      // Check if lock is expired
      if (Date.now() > existingLock.expiresAt) {
        // Lock is expired, remove it
        this.locks.delete(lockKey);
        if (this.config.enableLogging) {
          console.log(`[Day Closing] Expired lock removed for ${storeId} on ${date}`);
        }
      } else {
        // Lock is still active
        return {
          success: false,
          alreadyLocked: true,
          lockHolder: existingLock.lockedBy,
          error: `Day closing already locked by ${existingLock.lockedBy}`,
        };
      }
    }

    // Check if max concurrent locks reached
    const activeLocks = Array.from(this.locks.values()).filter(lock => lock.status === 'active');
    if (activeLocks.length >= this.config.maxConcurrentLocks) {
      return {
        success: false,
        error: `Maximum concurrent locks (${this.config.maxConcurrentLocks}) reached`,
      };
    }

    // Create new lock
    const lock: DayClosingLock = {
      id: this.generateId(),
      storeId,
      date,
      lockedBy,
      lockedAt: Date.now(),
      expiresAt: Date.now() + this.config.lockTimeout,
      status: 'active',
    };

    this.locks.set(lockKey, lock);

    if (this.config.enableLogging) {
      console.log(`[Day Closing] Lock acquired for ${storeId} on ${date} by ${lockedBy}`);
    }

    return {
      success: true,
      lock,
    };
  }

  // Release lock
  async releaseLock(storeId: string, date: string, releasedBy: string): Promise<boolean> {
    const lockKey = this.generateLockKey(storeId, date);
    const lock = this.locks.get(lockKey);

    if (!lock) {
      if (this.config.enableLogging) {
        console.log(`[Day Closing] No lock found for ${storeId} on ${date}`);
      }
      return false;
    }

    // Check if lock belongs to the user
    if (lock.lockedBy !== releasedBy) {
      if (this.config.enableLogging) {
        console.log(`[Day Closing] Lock release denied for ${storeId} on ${date}: locked by ${lock.lockedBy}, attempted by ${releasedBy}`);
      }
      return false;
    }

    // Release lock
    lock.status = 'released';
    this.locks.delete(lockKey);

    if (this.config.enableLogging) {
      console.log(`[Day Closing] Lock released for ${storeId} on ${date} by ${releasedBy}`);
    }

    return true;
  }

  // Complete day closing
  async completeDayClosing(storeId: string, date: string, completedBy: string): Promise<boolean> {
    const lockKey = this.generateLockKey(storeId, date);
    const lock = this.locks.get(lockKey);

    if (!lock) {
      if (this.config.enableLogging) {
        console.log(`[Day Closing] No lock found for ${storeId} on ${date}`);
      }
      return false;
    }

    // Check if lock belongs to the user
    if (lock.lockedBy !== completedBy) {
      if (this.config.enableLogging) {
        console.log(`[Day Closing] Day closing completion denied for ${storeId} on ${date}: locked by ${lock.lockedBy}, attempted by ${completedBy}`);
      }
      return false;
    }

    // Complete day closing
    lock.status = 'completed';
    lock.completedAt = Date.now();
    lock.completedBy = completedBy;
    this.locks.delete(lockKey);

    if (this.config.enableLogging) {
      console.log(`[Day Closing] Day closing completed for ${storeId} on ${date} by ${completedBy}`);
    }

    return true;
  }

  // Check if lock exists
  hasLock(storeId: string, date: string): boolean {
    const lockKey = this.generateLockKey(storeId, date);
    const lock = this.locks.get(lockKey);
    
    if (!lock) return false;
    
    // Check if lock is expired
    if (Date.now() > lock.expiresAt) {
      this.locks.delete(lockKey);
      return false;
    }
    
    return lock.status === 'active';
  }

  // Get lock
  getLock(storeId: string, date: string): DayClosingLock | null {
    const lockKey = this.generateLockKey(storeId, date);
    const lock = this.locks.get(lockKey);
    
    if (!lock) return null;
    
    // Check if lock is expired
    if (Date.now() > lock.expiresAt) {
      this.locks.delete(lockKey);
      return null;
    }
    
    return lock;
  }

  // Get all locks
  getAllLocks(): DayClosingLock[] {
    return Array.from(this.locks.values());
  }

  // Get active locks
  getActiveLocks(): DayClosingLock[] {
    return Array.from(this.locks.values()).filter(lock => lock.status === 'active');
  }

  // Get locks by store
  getLocksByStore(storeId: string): DayClosingLock[] {
    return Array.from(this.locks.values()).filter(lock => lock.storeId === storeId);
  }

  // Get locks by date
  getLocksByDate(date: string): DayClosingLock[] {
    return Array.from(this.locks.values()).filter(lock => lock.date === date);
  }

  // Get statistics
  getStatistics(): {
    totalLocks: number;
    activeLocks: number;
    completedLocks: number;
    expiredLocks: number;
    releasedLocks: number;
  } {
    const locks = Array.from(this.locks.values());
    
    return {
      totalLocks: locks.length,
      activeLocks: locks.filter(l => l.status === 'active').length,
      completedLocks: locks.filter(l => l.status === 'completed').length,
      expiredLocks: locks.filter(l => l.status === 'expired').length,
      releasedLocks: locks.filter(l => l.status === 'released').length,
    };
  }

  // Cleanup expired locks
  private cleanupExpiredLocks(): void {
    const now = Date.now();
    const expiredLocks: string[] = [];

    for (const [key, lock] of this.locks.entries()) {
      if (now > lock.expiresAt && lock.status === 'active') {
        expiredLocks.push(key);
      }
    }

    expiredLocks.forEach(key => {
      const lock = this.locks.get(key);
      if (lock) {
        lock.status = 'expired';
        this.locks.delete(key);
        if (this.config.enableLogging) {
          console.log(`[Day Closing] Lock expired for ${lock.storeId} on ${lock.date}`);
        }
      }
    });
  }

  // Force release lock (admin only)
  async forceReleaseLock(storeId: string, date: string, adminUser: string): Promise<boolean> {
    const lockKey = this.generateLockKey(storeId, date);
    const lock = this.locks.get(lockKey);

    if (!lock) {
      if (this.config.enableLogging) {
        console.log(`[Day Closing] No lock found for ${storeId} on ${date}`);
      }
      return false;
    }

    // Force release lock
    lock.status = 'released';
    this.locks.delete(lockKey);

    if (this.config.enableLogging) {
      console.log(`[Day Closing] Lock force released for ${storeId} on ${date} by admin ${adminUser}`);
    }

    return true;
  }

  // Clear all locks
  clear(): void {
    this.locks.clear();
    if (this.config.enableLogging) {
      console.log('[Day Closing] Cleared all locks');
    }
  }

  // Generate unique ID
  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
  }

  // Destroy manager
  destroy(): void {
    this.stopCleanup();
    this.locks.clear();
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
  if (dayClosingLockManager) {
    dayClosingLockManager.destroy();
    dayClosingLockManager = null;
  }
}

// Convenience functions
export async function acquireDayClosingLock(storeId: string, date: string, lockedBy: string): Promise<DayClosingResult> {
  return getDayClosingLockManager().acquireLock(storeId, date, lockedBy);
}

export async function releaseDayClosingLock(storeId: string, date: string, releasedBy: string): Promise<boolean> {
  return getDayClosingLockManager().releaseLock(storeId, date, releasedBy);
}

export async function completeDayClosing(storeId: string, date: string, completedBy: string): Promise<boolean> {
  return getDayClosingLockManager().completeDayClosing(storeId, date, completedBy);
}

export function hasDayClosingLock(storeId: string, date: string): boolean {
  return getDayClosingLockManager().hasLock(storeId, date);
}

export function getDayClosingLock(storeId: string, date: string): DayClosingLock | null {
  return getDayClosingLockManager().getLock(storeId, date);
}

export function getAllDayClosingLocks(): DayClosingLock[] {
  return getDayClosingLockManager().getAllLocks();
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

export function getDayClosingStatistics() {
  return getDayClosingLockManager().getStatistics();
}

export async function forceReleaseDayClosingLock(storeId: string, date: string, adminUser: string): Promise<boolean> {
  return getDayClosingLockManager().forceReleaseLock(storeId, date, adminUser);
}

export function clearDayClosingLocks(): void {
  getDayClosingLockManager().clear();
}
