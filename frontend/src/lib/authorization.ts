// Comprehensive authorization checks for all operations

export interface AuthorizationContext {
  userId: string;
  tenantId: string;
  storeId?: string;
  terminalId?: string;
  role: string;
  permissions: string[];
}

export interface AuthorizationRule {
  resource: string;
  action: string;
  requiredPermission: string;
  requiredRole?: string;
  conditions?: (context: AuthorizationContext) => boolean;
}

export interface AuthorizationResult {
  allowed: boolean;
  reason?: string;
  requiredPermission?: string;
  requiredRole?: string;
}

export interface AuthorizationConfig {
  enforceAuthorization: boolean;
  logDenials: boolean;
  defaultDeny: boolean;
}

class AuthorizationManager {
  private rules: Map<string, AuthorizationRule[]> = new Map();
  private config: AuthorizationConfig;
  private denials: Array<{ timestamp: number; userId: string; resource: string; action: string; reason: string }> = [];

  constructor(config: Partial<AuthorizationConfig> = {}) {
    this.config = {
      enforceAuthorization: true,
      logDenials: true,
      defaultDeny: true,
      ...config,
    };

    this.initializeDefaultRules();
  }

  // Initialize default authorization rules
  private initializeDefaultRules(): void {
    const defaultRules: AuthorizationRule[] = [
      // Sales operations
      { resource: 'sales', action: 'create', requiredPermission: 'sales.create' },
      { resource: 'sales', action: 'view', requiredPermission: 'sales.view' },
      { resource: 'sales', action: 'edit', requiredPermission: 'sales.edit' },
      { resource: 'sales', action: 'delete', requiredPermission: 'sales.delete' },
      { resource: 'sales', action: 'refund', requiredPermission: 'sales.refund' },
      
      // Inventory operations
      { resource: 'inventory', action: 'view', requiredPermission: 'inventory.view' },
      { resource: 'inventory', action: 'edit', requiredPermission: 'inventory.edit' },
      { resource: 'inventory', action: 'adjust', requiredPermission: 'inventory.adjust' },
      { resource: 'inventory', action: 'transfer', requiredPermission: 'inventory.transfer' },
      
      // Reports operations
      { resource: 'reports', action: 'view', requiredPermission: 'reports.view' },
      { resource: 'reports', action: 'export', requiredPermission: 'reports.export' },
      { resource: 'reports', action: 'profit', requiredPermission: 'reports.profit' },
      
      // Expenses operations
      { resource: 'expenses', action: 'view', requiredPermission: 'expenses.view' },
      { resource: 'expenses', action: 'create', requiredPermission: 'expenses.create' },
      { resource: 'expenses', action: 'approve', requiredPermission: 'expenses.approve' },
      
      // Day closing operations
      { resource: 'day_closing', action: 'view', requiredPermission: 'day_closing.view' },
      { resource: 'day_closing', action: 'create', requiredPermission: 'day_closing.create' },
      { resource: 'day_closing', action: 'approve', requiredPermission: 'day_closing.approve' },
      { resource: 'day_closing', action: 'reopen', requiredPermission: 'day_closing.reopen' },
      
      // User management
      { resource: 'users', action: 'view', requiredPermission: 'users.view' },
      { resource: 'users', action: 'create', requiredPermission: 'users.create' },
      { resource: 'users', action: 'edit', requiredPermission: 'users.edit' },
      { resource: 'users', action: 'delete', requiredPermission: 'users.delete' },
      
      // Settings operations
      { resource: 'settings', action: 'view', requiredPermission: 'settings.view' },
      { resource: 'settings', action: 'edit', requiredPermission: 'settings.edit' },
      { resource: 'settings', action: 'manage', requiredPermission: 'settings.manage' },
      
      // Store operations
      { resource: 'stores', action: 'view', requiredPermission: 'stores.view' },
      { resource: 'stores', action: 'create', requiredPermission: 'stores.create' },
      { resource: 'stores', action: 'edit', requiredPermission: 'stores.edit' },
      { resource: 'stores', action: 'delete', requiredPermission: 'stores.delete' },
      
      // Terminal operations
      { resource: 'terminals', action: 'view', requiredPermission: 'terminals.view' },
      { resource: 'terminals', action: 'create', requiredPermission: 'terminals.create' },
      { resource: 'terminals', action: 'edit', requiredPermission: 'terminals.edit' },
      { resource: 'terminals', action: 'delete', requiredPermission: 'terminals.delete' },
    ];

    defaultRules.forEach(rule => this.addRule(rule));
  }

  // Add authorization rule
  addRule(rule: AuthorizationRule): void {
    const key = `${rule.resource}:${rule.action}`;
    const rules = this.rules.get(key) || [];
    rules.push(rule);
    this.rules.set(key, rules);
  }

  // Remove authorization rule
  removeRule(resource: string, action: string): boolean {
    const key = `${resource}:${action}`;
    return this.rules.delete(key);
  }

  // Get rules for resource and action
  getRules(resource: string, action: string): AuthorizationRule[] {
    const key = `${resource}:${action}`;
    return this.rules.get(key) || [];
  }

  // Check authorization
  checkAuthorization(
    context: AuthorizationContext,
    resource: string,
    action: string
  ): AuthorizationResult {
    if (!this.config.enforceAuthorization) {
      return { allowed: true };
    }

    const rules = this.getRules(resource, action);
    
    if (rules.length === 0) {
      // No rules defined, apply default policy
      if (this.config.defaultDeny) {
        this.logDenial(context, resource, action, 'No authorization rule defined');
        return { 
          allowed: false, 
          reason: 'No authorization rule defined',
          requiredPermission: `${resource}.${action}`
        };
      }
      return { allowed: true };
    }

    // Check each rule
    for (const rule of rules) {
      // Check permission
      if (!this.hasPermission(context, rule.requiredPermission)) {
        continue;
      }

      // Check role if specified
      if (rule.requiredRole && context.role !== rule.requiredRole) {
        continue;
      }

      // Check conditions if specified
      if (rule.conditions && !rule.conditions(context)) {
        continue;
      }

      // All checks passed
      return { allowed: true };
    }

    // No rule matched
    const firstRule = rules[0];
    this.logDenial(context, resource, action, 'Permission or role check failed');
    return { 
      allowed: false, 
      reason: 'Permission or role check failed',
      requiredPermission: firstRule.requiredPermission,
      requiredRole: firstRule.requiredRole
    };
  }

  // Enforce authorization
  enforceAuthorization(
    context: AuthorizationContext,
    resource: string,
    action: string
  ): void {
    const result = this.checkAuthorization(context, resource, action);
    
    if (!result.allowed) {
      throw new Error(`Authorization denied: ${result.reason || 'Access denied'}`);
    }
  }

  // Check if user has permission
  private hasPermission(context: AuthorizationContext, permission: string): boolean {
    // Check for wildcard permission
    if (context.permissions.includes('*')) {
      return true;
    }

    // Check for exact permission
    if (context.permissions.includes(permission)) {
      return true;
    }

    // Check for wildcard pattern (e.g., 'sales.*')
    const parts = permission.split('.');
    const wildcard = parts[0] + '.*';
    return context.permissions.includes(wildcard);
  }

  // Log denial
  private logDenial(
    context: AuthorizationContext,
    resource: string,
    action: string,
    reason: string
  ): void {
    if (this.config.logDenials) {
      this.denials.push({
        timestamp: Date.now(),
        userId: context.userId,
        resource,
        action,
        reason,
      });

      // Keep only last 1000 denials
      if (this.denials.length > 1000) {
        this.denials = this.denials.slice(-1000);
      }
    }
  }

  // Get denials
  getDenials(): Array<{ timestamp: number; userId: string; resource: string; action: string; reason: string }> {
    return [...this.denials];
  }

  // Clear denials
  clearDenials(): void {
    this.denials = [];
  }

  // Get authorization statistics
  getStatistics(): { totalDenials: number; recentDenials: number } {
    const now = Date.now();
    const recentDenials = this.denials.filter(d => now - d.timestamp < 24 * 60 * 60 * 1000).length;
    
    return {
      totalDenials: this.denials.length,
      recentDenials,
    };
  }

  // Clear all rules
  clearRules(): void {
    this.rules.clear();
    this.initializeDefaultRules();
  }
}

// Singleton instance
let authorizationManager: AuthorizationManager | null = null;

export function getAuthorizationManager(config?: Partial<AuthorizationConfig>): AuthorizationManager {
  if (!authorizationManager) {
    authorizationManager = new AuthorizationManager(config);
  }
  return authorizationManager;
}

export function initializeAuthorizationManager(config?: Partial<AuthorizationConfig>): AuthorizationManager {
  authorizationManager = new AuthorizationManager(config);
  return authorizationManager;
}

export function destroyAuthorizationManager(): void {
  authorizationManager = null;
}

// Convenience functions
export function addAuthorizationRule(rule: AuthorizationRule): void {
  getAuthorizationManager().addRule(rule);
}

export function removeAuthorizationRule(resource: string, action: string): boolean {
  return getAuthorizationManager().removeRule(resource, action);
}

export function getAuthorizationRules(resource: string, action: string): AuthorizationRule[] {
  return getAuthorizationManager().getRules(resource, action);
}

export function checkAuthorization(
  context: AuthorizationContext,
  resource: string,
  action: string
): AuthorizationResult {
  return getAuthorizationManager().checkAuthorization(context, resource, action);
}

export function enforceAuthorization(
  context: AuthorizationContext,
  resource: string,
  action: string
): void {
  getAuthorizationManager().enforceAuthorization(context, resource, action);
}

export function getAuthorizationDenials() {
  return getAuthorizationManager().getDenials();
}

export function clearAuthorizationDenials(): void {
  getAuthorizationManager().clearDenials();
}

export function getAuthorizationStatistics() {
  return getAuthorizationManager().getStatistics();
}

export function clearAuthorizationRules(): void {
  getAuthorizationManager().clearRules();
}
