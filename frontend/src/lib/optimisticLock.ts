// Optimistic locking for concurrent operations

export interface VersionedEntity {
  id: string;
  version: number;
  updatedAt: number;
}

export interface ConflictError extends Error {
  code: 'CONFLICT';
  currentVersion: number;
  expectedVersion: number;
}

export class OptimisticLockError extends Error implements ConflictError {
  code: 'CONFLICT' = 'CONFLICT';
  
  constructor(
    public currentVersion: number,
    public expectedVersion: number,
    message?: string
  ) {
    super(message || `Version conflict: expected ${expectedVersion}, current ${currentVersion}`);
    this.name = 'OptimisticLockError';
  }
}

export interface LockConfig {
  maxRetries: number;
  retryDelay: number;
}

class OptimisticLockManager {
  private config: LockConfig;
  private locks: Map<string, number> = new Map();

  constructor(config: Partial<LockConfig> = {}) {
    this.config = {
      maxRetries: 3,
      retryDelay: 100,
      ...config,
    };
  }

  // Get current version for entity
  getVersion(entityId: string): number {
    return this.locks.get(entityId) || 0;
  }

  // Set version for entity
  setVersion(entityId: string, version: number): void {
    this.locks.set(entityId, version);
  }

  // Increment version for entity
  incrementVersion(entityId: string): number {
    const currentVersion = this.getVersion(entityId);
    const newVersion = currentVersion + 1;
    this.setVersion(entityId, newVersion);
    return newVersion;
  }

  // Check if version matches
  checkVersion(entityId: string, expectedVersion: number): boolean {
    const currentVersion = this.getVersion(entityId);
    return currentVersion === expectedVersion;
  }

  // Acquire lock with optimistic concurrency control
  async acquireLock<T extends VersionedEntity>(
    entity: T,
    updateFn: (entity: T) => Promise<T>
  ): Promise<T> {
    let retries = 0;
    let currentEntity = { ...entity };

    while (retries < this.config.maxRetries) {
      try {
        // Check if version matches
        if (!this.checkVersion(entity.id, entity.version)) {
          throw new OptimisticLockError(
            this.getVersion(entity.id),
            entity.version
          );
        }

        // Increment version
        const newVersion = this.incrementVersion(entity.id);
        currentEntity.version = newVersion;

        // Perform update
        const updatedEntity = await updateFn(currentEntity);
        return updatedEntity;
      } catch (error) {
        if (error instanceof OptimisticLockError) {
          retries++;
          if (retries >= this.config.maxRetries) {
            throw error;
          }
          
          // Refresh entity version
          currentEntity.version = this.getVersion(entity.id);
          
          // Wait before retry
          await this.delay(this.config.retryDelay * retries);
        } else {
          throw error;
        }
      }
    }

    throw new Error('Max retries exceeded');
  }

  // Release lock
  releaseLock(entityId: string): void {
    this.locks.delete(entityId);
  }

  // Clear all locks
  clearLocks(): void {
    this.locks.clear();
  }

  // Get all locks
  getAllLocks(): Map<string, number> {
    return new Map(this.locks);
  }

  // Delay helper
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Singleton instance
let optimisticLockManager: OptimisticLockManager | null = null;

export function getOptimisticLockManager(config?: Partial<LockConfig>): OptimisticLockManager {
  if (!optimisticLockManager) {
    optimisticLockManager = new OptimisticLockManager(config);
  }
  return optimisticLockManager;
}

export function initializeOptimisticLockManager(config?: Partial<LockConfig>): OptimisticLockManager {
  optimisticLockManager = new OptimisticLockManager(config);
  return optimisticLockManager;
}

export function destroyOptimisticLockManager(): void {
  optimisticLockManager = null;
}

// Convenience functions
export function getEntityVersion(entityId: string): number {
  return getOptimisticLockManager().getVersion(entityId);
}

export function setEntityVersion(entityId: string, version: number): void {
  getOptimisticLockManager().setVersion(entityId, version);
}

export function incrementEntityVersion(entityId: string): number {
  return getOptimisticLockManager().incrementVersion(entityId);
}

export function checkEntityVersion(entityId: string, expectedVersion: number): boolean {
  return getOptimisticLockManager().checkVersion(entityId, expectedVersion);
}

export async function acquireEntityLock<T extends VersionedEntity>(
  entity: T,
  updateFn: (entity: T) => Promise<T>
): Promise<T> {
  return getOptimisticLockManager().acquireLock(entity, updateFn);
}

export function releaseEntityLock(entityId: string): void {
  getOptimisticLockManager().releaseLock(entityId);
}

export function clearAllLocks(): void {
  getOptimisticLockManager().clearLocks();
}
