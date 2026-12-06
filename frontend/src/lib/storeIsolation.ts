// Store isolation for multi-store tenant security

export interface StoreContext {
  storeId: string;
  tenantId: string;
  userId: string;
  role: string;
  permissions: string[];
}

export interface StoreIsolationConfig {
  enforceIsolation: boolean;
  allowCrossStoreAccess: boolean;
  logViolations: boolean;
}

export class StoreIsolationError extends Error {
  constructor(
    public storeId: string,
    public resourceStoreId: string,
    message?: string
  ) {
    super(message || `Cross-store access denied: store ${storeId} cannot access resource from store ${resourceStoreId}`);
    this.name = 'StoreIsolationError';
  }
}

class StoreIsolationManager {
  private config: StoreIsolationConfig;
  private currentContext: StoreContext | null = null;
  private violations: Array<{ timestamp: number; storeId: string; resourceStoreId: string; action: string }> = [];

  constructor(config: Partial<StoreIsolationConfig> = {}) {
    this.config = {
      enforceIsolation: true,
      allowCrossStoreAccess: false,
      logViolations: true,
      ...config,
    };
  }

  // Set current store context
  setContext(context: StoreContext): void {
    this.currentContext = context;
  }

  // Get current store context
  getContext(): StoreContext | null {
    return this.currentContext;
  }

  // Clear current context
  clearContext(): void {
    this.currentContext = null;
  }

  // Check if access is allowed
  checkAccess(resourceStoreId: string, action: string): boolean {
    if (!this.config.enforceIsolation) {
      return true;
    }

    if (!this.currentContext) {
      this.logViolation('unknown', resourceStoreId, action);
      return false;
    }

    // Allow access if same store
    if (this.currentContext.storeId === resourceStoreId) {
      return true;
    }

    // Allow cross-store access if configured
    if (this.config.allowCrossStoreAccess) {
      return true;
    }

    // Log violation
    this.logViolation(this.currentContext.storeId, resourceStoreId, action);
    return false;
  }

  // Enforce store isolation
  enforceIsolation(resourceStoreId: string, action: string): void {
    if (!this.checkAccess(resourceStoreId, action)) {
      throw new StoreIsolationError(
        this.currentContext?.storeId || 'unknown',
        resourceStoreId,
        `Access denied for action: ${action}`
      );
    }
  }

  // Check if user can access store
  canAccessStore(storeId: string): boolean {
    if (!this.currentContext) {
      return false;
    }

    // If user has store manager role, allow access to all stores in tenant
    if (this.currentContext.role === 'store_manager' || this.currentContext.role === 'admin') {
      return true;
    }

    // Otherwise, only allow access to assigned store
    return this.currentContext.storeId === storeId;
  }

  // Enforce store access
  enforceStoreAccess(storeId: string): void {
    if (!this.canAccessStore(storeId)) {
      throw new Error(`Store access denied for store ${storeId}`);
    }
  }

  // Check permission for store
  checkStorePermission(storeId: string, permission: string): boolean {
    if (!this.currentContext) {
      return false;
    }

    // Check if user has permission
    if (!this.currentContext.permissions.includes(permission)) {
      return false;
    }

    // Check if user can access store
    return this.canAccessStore(storeId);
  }

  // Enforce store permission
  enforceStorePermission(storeId: string, permission: string): void {
    if (!this.checkStorePermission(storeId, permission)) {
      throw new Error(`Permission denied for store ${storeId}, permission: ${permission}`);
    }
  }

  // Log violation
  private logViolation(storeId: string, resourceStoreId: string, action: string): void {
    if (this.config.logViolations) {
      this.violations.push({
        timestamp: Date.now(),
        storeId,
        resourceStoreId,
        action,
      });

      // Keep only last 1000 violations
      if (this.violations.length > 1000) {
        this.violations = this.violations.slice(-1000);
      }
    }
  }

  // Get violations
  getViolations(): Array<{ timestamp: number; storeId: string; resourceStoreId: string; action: string }> {
    return [...this.violations];
  }

  // Clear violations
  clearViolations(): void {
    this.violations = [];
  }

  // Get isolation statistics
  getStatistics(): { totalViolations: number; recentViolations: number } {
    const now = Date.now();
    const recentViolations = this.violations.filter(v => now - v.timestamp < 24 * 60 * 60 * 1000).length;
    
    return {
      totalViolations: this.violations.length,
      recentViolations,
    };
  }
}

// Singleton instance
let storeIsolationManager: StoreIsolationManager | null = null;

export function getStoreIsolationManager(config?: Partial<StoreIsolationConfig>): StoreIsolationManager {
  if (!storeIsolationManager) {
    storeIsolationManager = new StoreIsolationManager(config);
  }
  return storeIsolationManager;
}

export function initializeStoreIsolationManager(config?: Partial<StoreIsolationConfig>): StoreIsolationManager {
  storeIsolationManager = new StoreIsolationManager(config);
  return storeIsolationManager;
}

export function destroyStoreIsolationManager(): void {
  storeIsolationManager = null;
}

// Convenience functions
export function setStoreContext(context: StoreContext): void {
  getStoreIsolationManager().setContext(context);
}

export function getStoreContext(): StoreContext | null {
  return getStoreIsolationManager().getContext();
}

export function clearStoreContext(): void {
  getStoreIsolationManager().clearContext();
}

export function checkStoreAccess(resourceStoreId: string, action: string): boolean {
  return getStoreIsolationManager().checkAccess(resourceStoreId, action);
}

export function enforceStoreIsolation(resourceStoreId: string, action: string): void {
  getStoreIsolationManager().enforceIsolation(resourceStoreId, action);
}

export function canAccessStore(storeId: string): boolean {
  return getStoreIsolationManager().canAccessStore(storeId);
}

export function enforceStoreAccess(storeId: string): void {
  getStoreIsolationManager().enforceStoreAccess(storeId);
}

export function checkStorePermission(storeId: string, permission: string): boolean {
  return getStoreIsolationManager().checkStorePermission(storeId, permission);
}

export function enforceStorePermission(storeId: string, permission: string): void {
  getStoreIsolationManager().enforceStorePermission(storeId, permission);
}

export function getStoreViolations() {
  return getStoreIsolationManager().getViolations();
}

export function clearStoreViolations(): void {
  getStoreIsolationManager().clearViolations();
}

export function getStoreIsolationStatistics() {
  return getStoreIsolationManager().getStatistics();
}
