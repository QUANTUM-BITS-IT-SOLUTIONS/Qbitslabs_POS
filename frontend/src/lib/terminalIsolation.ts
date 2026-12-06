// Terminal isolation for multi-terminal security

export interface TerminalContext {
  terminalId: string;
  storeId: string;
  tenantId: string;
  userId: string;
  role: string;
  permissions: string[];
}

export interface TerminalIsolationConfig {
  enforceIsolation: boolean;
  allowCrossTerminalAccess: boolean;
  logViolations: boolean;
}

export class TerminalIsolationError extends Error {
  constructor(
    public terminalId: string,
    public resourceTerminalId: string,
    message?: string
  ) {
    super(message || `Cross-terminal access denied: terminal ${terminalId} cannot access resource from terminal ${resourceTerminalId}`);
    this.name = 'TerminalIsolationError';
  }
}

class TerminalIsolationManager {
  private config: TerminalIsolationConfig;
  private currentContext: TerminalContext | null = null;
  private violations: Array<{ timestamp: number; terminalId: string; resourceTerminalId: string; action: string }> = [];

  constructor(config: Partial<TerminalIsolationConfig> = {}) {
    this.config = {
      enforceIsolation: true,
      allowCrossTerminalAccess: false,
      logViolations: true,
      ...config,
    };
  }

  // Set current terminal context
  setContext(context: TerminalContext): void {
    this.currentContext = context;
  }

  // Get current terminal context
  getContext(): TerminalContext | null {
    return this.currentContext;
  }

  // Clear current context
  clearContext(): void {
    this.currentContext = null;
  }

  // Check if access is allowed
  checkAccess(resourceTerminalId: string, action: string): boolean {
    if (!this.config.enforceIsolation) {
      return true;
    }

    if (!this.currentContext) {
      this.logViolation('unknown', resourceTerminalId, action);
      return false;
    }

    // Allow access if same terminal
    if (this.currentContext.terminalId === resourceTerminalId) {
      return true;
    }

    // Allow cross-terminal access if configured
    if (this.config.allowCrossTerminalAccess) {
      return true;
    }

    // Log violation
    this.logViolation(this.currentContext.terminalId, resourceTerminalId, action);
    return false;
  }

  // Enforce terminal isolation
  enforceIsolation(resourceTerminalId: string, action: string): void {
    if (!this.checkAccess(resourceTerminalId, action)) {
      throw new TerminalIsolationError(
        this.currentContext?.terminalId || 'unknown',
        resourceTerminalId,
        `Access denied for action: ${action}`
      );
    }
  }

  // Check if user can access terminal
  canAccessTerminal(terminalId: string): boolean {
    if (!this.currentContext) {
      return false;
    }

    // If user has admin or store_manager role, allow access to all terminals in store
    if (this.currentContext.role === 'admin' || this.currentContext.role === 'store_manager') {
      return true;
    }

    // Otherwise, only allow access to assigned terminal
    return this.currentContext.terminalId === terminalId;
  }

  // Enforce terminal access
  enforceTerminalAccess(terminalId: string): void {
    if (!this.canAccessTerminal(terminalId)) {
      throw new Error(`Terminal access denied for terminal ${terminalId}`);
    }
  }

  // Check permission for terminal
  checkTerminalPermission(terminalId: string, permission: string): boolean {
    if (!this.currentContext) {
      return false;
    }

    // Check if user has permission
    if (!this.currentContext.permissions.includes(permission)) {
      return false;
    }

    // Check if user can access terminal
    return this.canAccessTerminal(terminalId);
  }

  // Enforce terminal permission
  enforceTerminalPermission(terminalId: string, permission: string): void {
    if (!this.checkTerminalPermission(terminalId, permission)) {
      throw new Error(`Permission denied for terminal ${terminalId}, permission: ${permission}`);
    }
  }

  // Log violation
  private logViolation(terminalId: string, resourceTerminalId: string, action: string): void {
    if (this.config.logViolations) {
      this.violations.push({
        timestamp: Date.now(),
        terminalId,
        resourceTerminalId,
        action,
      });

      // Keep only last 1000 violations
      if (this.violations.length > 1000) {
        this.violations = this.violations.slice(-1000);
      }
    }
  }

  // Get violations
  getViolations(): Array<{ timestamp: number; terminalId: string; resourceTerminalId: string; action: string }> {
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
let terminalIsolationManager: TerminalIsolationManager | null = null;

export function getTerminalIsolationManager(config?: Partial<TerminalIsolationConfig>): TerminalIsolationManager {
  if (!terminalIsolationManager) {
    terminalIsolationManager = new TerminalIsolationManager(config);
  }
  return terminalIsolationManager;
}

export function initializeTerminalIsolationManager(config?: Partial<TerminalIsolationConfig>): TerminalIsolationManager {
  terminalIsolationManager = new TerminalIsolationManager(config);
  return terminalIsolationManager;
}

export function destroyTerminalIsolationManager(): void {
  terminalIsolationManager = null;
}

// Convenience functions
export function setTerminalContext(context: TerminalContext): void {
  getTerminalIsolationManager().setContext(context);
}

export function getTerminalContext(): TerminalContext | null {
  return getTerminalIsolationManager().getContext();
}

export function clearTerminalContext(): void {
  getTerminalIsolationManager().clearContext();
}

export function checkTerminalAccess(resourceTerminalId: string, action: string): boolean {
  return getTerminalIsolationManager().checkAccess(resourceTerminalId, action);
}

export function enforceTerminalIsolation(resourceTerminalId: string, action: string): void {
  getTerminalIsolationManager().enforceIsolation(resourceTerminalId, action);
}

export function canAccessTerminal(terminalId: string): boolean {
  return getTerminalIsolationManager().canAccessTerminal(terminalId);
}

export function enforceTerminalAccess(terminalId: string): void {
  getTerminalIsolationManager().enforceTerminalAccess(terminalId);
}

export function checkTerminalPermission(terminalId: string, permission: string): boolean {
  return getTerminalIsolationManager().checkTerminalPermission(terminalId, permission);
}

export function enforceTerminalPermission(terminalId: string, permission: string): void {
  getTerminalIsolationManager().enforceTerminalPermission(terminalId, permission);
}

export function getTerminalViolations() {
  return getTerminalIsolationManager().getViolations();
}

export function clearTerminalViolations(): void {
  getTerminalIsolationManager().clearViolations();
}

export function getTerminalIsolationStatistics() {
  return getTerminalIsolationManager().getStatistics();
}
