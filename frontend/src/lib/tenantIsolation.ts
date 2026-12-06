// Tenant isolation for multi-tenant SaaS security

export interface TenantContext {
  tenantId: string;
  userId: string;
  role: string;
  permissions: string[];
  storeIds?: string[];
  terminalIds?: string[];
}

export interface TenantIsolationConfig {
  enforceIsolation: boolean;
  allowCrossTenantAccess: boolean;
  logViolations: boolean;
}

export class TenantIsolationError extends Error {
  constructor(
    public tenantId: string,
    public resourceTenantId: string,
    message?: string
  ) {
    super(message || `Cross-tenant access denied: tenant ${tenantId} cannot access resource from tenant ${resourceTenantId}`);
    this.name = 'TenantIsolationError';
  }
}

class TenantIsolationManager {
  private config: TenantIsolationConfig;
  private currentContext: TenantContext | null = null;
  private violations: Array<{ timestamp: number; tenantId: string; resourceTenantId: string; action: string }> = [];

  constructor(config: Partial<TenantIsolationConfig> = {}) {
    this.config = {
      enforceIsolation: true,
      allowCrossTenantAccess: false,
      logViolations: true,
      ...config,
    };
  }

  // Set current tenant context
  setContext(context: TenantContext): void {
    this.currentContext = context;
  }

  // Get current tenant context
  getContext(): TenantContext | null {
    return this.currentContext;
  }

  // Clear current context
  clearContext(): void {
    this.currentContext = null;
  }

  // Check if access is allowed
  checkAccess(resourceTenantId: string, action: string): boolean {
    if (!this.config.enforceIsolation) {
      return true;
    }

    if (!this.currentContext) {
      this.logViolation('unknown', resourceTenantId, action);
      return false;
    }

    // Allow access if same tenant
    if (this.currentContext.tenantId === resourceTenantId) {
      return true;
    }

    // Allow cross-tenant access if configured
    if (this.config.allowCrossTenantAccess) {
      return true;
    }

    // Log violation
    this.logViolation(this.currentContext.tenantId, resourceTenantId, action);
    return false;
  }

  // Enforce tenant isolation
  enforceIsolation(resourceTenantId: string, action: string): void {
    if (!this.checkAccess(resourceTenantId, action)) {
      throw new TenantIsolationError(
        this.currentContext?.tenantId || 'unknown',
        resourceTenantId,
        `Access denied for action: ${action}`
      );
    }
  }

  // Check store access
  checkStoreAccess(storeId: string, action: string): boolean {
    if (!this.currentContext) {
      return false;
    }

    // If no store restrictions, allow all stores in tenant
    if (!this.currentContext.storeIds || this.currentContext.storeIds.length === 0) {
      return true;
    }

    return this.currentContext.storeIds.includes(storeId);
  }

  // Enforce store isolation
  enforceStoreIsolation(storeId: string, action: string): void {
    if (!this.checkStoreAccess(storeId, action)) {
      throw new Error(`Store access denied for store ${storeId}, action: ${action}`);
    }
  }

  // Check terminal access
  checkTerminalAccess(terminalId: string, action: string): boolean {
    if (!this.currentContext) {
      return false;
    }

    // If no terminal restrictions, allow all terminals in tenant
    if (!this.currentContext.terminalIds || this.currentContext.terminalIds.length === 0) {
      return true;
    }

    return this.currentContext.terminalIds.includes(terminalId);
  }

  // Enforce terminal isolation
  enforceTerminalIsolation(terminalId: string, action: string): void {
    if (!this.checkTerminalAccess(terminalId, action)) {
      throw new Error(`Terminal access denied for terminal ${terminalId}, action: ${action}`);
    }
  }

  // Check permission
  checkPermission(permission: string): boolean {
    if (!this.currentContext) {
      return false;
    }

    // Check if user has wildcard permission
    if (this.currentContext.permissions.includes('*')) {
      return true;
    }

    return this.currentContext.permissions.includes(permission);
  }

  // Enforce permission
  enforcePermission(permission: string): void {
    if (!this.checkPermission(permission)) {
      throw new Error(`Permission denied: ${permission}`);
    }
  }

  // Log violation
  private logViolation(tenantId: string, resourceTenantId: string, action: string): void {
    if (this.config.logViolations) {
      this.violations.push({
        timestamp: Date.now(),
        tenantId,
        resourceTenantId,
        action,
      });

      // Keep only last 1000 violations
      if (this.violations.length > 1000) {
        this.violations = this.violations.slice(-1000);
      }
    }
  }

  // Get violations
  getViolations(): Array<{ timestamp: number; tenantId: string; resourceTenantId: string; action: string }> {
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
let tenantIsolationManager: TenantIsolationManager | null = null;

export function getTenantIsolationManager(config?: Partial<TenantIsolationConfig>): TenantIsolationManager {
  if (!tenantIsolationManager) {
    tenantIsolationManager = new TenantIsolationManager(config);
  }
  return tenantIsolationManager;
}

export function initializeTenantIsolationManager(config?: Partial<TenantIsolationConfig>): TenantIsolationManager {
  tenantIsolationManager = new TenantIsolationManager(config);
  return tenantIsolationManager;
}

export function destroyTenantIsolationManager(): void {
  tenantIsolationManager = null;
}

// Convenience functions
export function setTenantContext(context: TenantContext): void {
  getTenantIsolationManager().setContext(context);
}

export function getTenantContext(): TenantContext | null {
  return getTenantIsolationManager().getContext();
}

export function clearTenantContext(): void {
  getTenantIsolationManager().clearContext();
}

export function checkTenantAccess(resourceTenantId: string, action: string): boolean {
  return getTenantIsolationManager().checkAccess(resourceTenantId, action);
}

export function enforceTenantIsolation(resourceTenantId: string, action: string): void {
  getTenantIsolationManager().enforceIsolation(resourceTenantId, action);
}

export function checkStoreAccess(storeId: string, action: string): boolean {
  return getTenantIsolationManager().checkStoreAccess(storeId, action);
}

export function enforceStoreIsolation(storeId: string, action: string): void {
  getTenantIsolationManager().enforceStoreIsolation(storeId, action);
}

export function checkTerminalAccess(terminalId: string, action: string): boolean {
  return getTenantIsolationManager().checkTerminalAccess(terminalId, action);
}

export function enforceTerminalIsolation(terminalId: string, action: string): void {
  getTenantIsolationManager().enforceTerminalIsolation(terminalId, action);
}

export function checkPermission(permission: string): boolean {
  return getTenantIsolationManager().checkPermission(permission);
}

export function enforcePermission(permission: string): void {
  getTenantIsolationManager().enforcePermission(permission);
}

export function getTenantViolations() {
  return getTenantIsolationManager().getViolations();
}

export function clearTenantViolations(): void {
  getTenantIsolationManager().clearViolations();
}

export function getTenantIsolationStatistics() {
  return getTenantIsolationManager().getStatistics();
}
