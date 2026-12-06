// Role escalation prevention for RBAC security

export interface Role {
  id: string;
  name: string;
  permissions: string[];
  level: number; // Higher level = more privileges
  isSystem: boolean;
}

export interface UserRole {
  userId: string;
  roleId: string;
  assignedBy: string;
  assignedAt: number;
  expiresAt?: number;
}

export interface RoleEscalationError extends Error {
  code: 'ROLE_ESCALATION';
  attemptedRole: string;
  currentRole: string;
  requiredLevel: number;
  currentLevel: number;
}

export class RoleEscalationPreventionError extends Error implements RoleEscalationError {
  code: 'ROLE_ESCALATION' = 'ROLE_ESCALATION';
  
  constructor(
    public attemptedRole: string,
    public currentRole: string,
    public requiredLevel: number,
    public currentLevel: number,
    message?: string
  ) {
    super(message || `Role escalation denied: cannot assign role ${attemptedRole} (level ${requiredLevel}) from role ${currentRole} (level ${currentLevel})`);
    this.name = 'RoleEscalationPreventionError';
  }
}

export interface RoleConfig {
  enforceEscalationPrevention: boolean;
  allowSelfAssignment: boolean;
  requireApproval: boolean;
  approvalThreshold: number; // Role level above which approval is required
}

class RoleEscalationPreventionManager {
  private roles: Map<string, Role> = new Map();
  private userRoles: Map<string, UserRole[]> = new Map();
  private config: RoleConfig;

  constructor(config: Partial<RoleConfig> = {}) {
    this.config = {
      enforceEscalationPrevention: true,
      allowSelfAssignment: false,
      requireApproval: true,
      approvalThreshold: 5, // Roles above level 5 require approval
      ...config,
    };

    this.initializeDefaultRoles();
  }

  // Initialize default roles
  private initializeDefaultRoles(): void {
    const defaultRoles: Role[] = [
      { id: 'cashier', name: 'Cashier', permissions: ['sales.create', 'sales.view'], level: 1, isSystem: true },
      { id: 'inventory', name: 'Inventory Manager', permissions: ['inventory.view', 'inventory.edit'], level: 2, isSystem: true },
      { id: 'accountant', name: 'Accountant', permissions: ['reports.view', 'expenses.view'], level: 3, isSystem: true },
      { id: 'manager', name: 'Store Manager', permissions: ['sales.*', 'inventory.*', 'reports.*', 'expenses.*'], level: 4, isSystem: true },
      { id: 'admin', name: 'Administrator', permissions: ['*'], level: 5, isSystem: true },
      { id: 'super_admin', name: 'Super Administrator', permissions: ['*'], level: 6, isSystem: true },
    ];

    defaultRoles.forEach(role => this.roles.set(role.id, role));
  }

  // Get role by ID
  getRole(roleId: string): Role | null {
    return this.roles.get(roleId) || null;
  }

  // Get all roles
  getAllRoles(): Role[] {
    return Array.from(this.roles.values());
  }

  // Create custom role
  createRole(role: Omit<Role, 'isSystem'>): Role {
    const newRole: Role = {
      ...role,
      isSystem: false,
    };

    this.roles.set(newRole.id, newRole);
    return newRole;
  }

  // Update role
  updateRole(roleId: string, updates: Partial<Role>): Role | null {
    const role = this.roles.get(roleId);
    if (!role) return null;

    const updatedRole = { ...role, ...updates };
    this.roles.set(roleId, updatedRole);
    return updatedRole;
  }

  // Delete role
  deleteRole(roleId: string): boolean {
    const role = this.roles.get(roleId);
    if (!role || role.isSystem) return false;

    this.roles.delete(roleId);
    return true;
  }

  // Assign role to user
  async assignRole(
    userId: string,
    roleId: string,
    assignedBy: string,
    expiresAt?: number
  ): Promise<UserRole> {
    const role = this.getRole(roleId);
    if (!role) {
      throw new Error(`Role ${roleId} not found`);
    }

    // Check role escalation prevention
    if (this.config.enforceEscalationPrevention) {
      this.checkRoleEscalation(assignedBy, role);
    }

    // Check if approval is required
    if (this.config.requireApproval && role.level > this.config.approvalThreshold) {
      // In production, this would trigger an approval workflow
      // For now, we'll just log it
      console.log(`Role assignment requires approval: ${role.name} (level ${role.level})`);
    }

    const userRole: UserRole = {
      userId,
      roleId,
      assignedBy,
      assignedAt: Date.now(),
      expiresAt,
    };

    // Add to user's roles
    const userRoles = this.userRoles.get(userId) || [];
    userRoles.push(userRole);
    this.userRoles.set(userId, userRoles);

    return userRole;
  }

  // Remove role from user
  removeRole(userId: string, roleId: string): boolean {
    const userRoles = this.userRoles.get(userId);
    if (!userRoles) return false;

    const index = userRoles.findIndex(ur => ur.roleId === roleId);
    if (index === -1) return false;

    userRoles.splice(index, 1);
    this.userRoles.set(userId, userRoles);
    return true;
  }

  // Get user's roles
  getUserRoles(userId: string): UserRole[] {
    return this.userRoles.get(userId) || [];
  }

  // Get user's active roles
  getUserActiveRoles(userId: string): Role[] {
    const userRoles = this.getUserRoles(userId);
    const now = Date.now();

    return userRoles
      .filter(ur => !ur.expiresAt || ur.expiresAt > now)
      .map(ur => this.getRole(ur.roleId))
      .filter((role): role is Role => role !== null);
  }

  // Check if user has permission
  hasPermission(userId: string, permission: string): boolean {
    const roles = this.getUserActiveRoles(userId);
    
    return roles.some(role => {
      // Check for wildcard permission
      if (role.permissions.includes('*')) return true;
      
      // Check for exact permission
      if (role.permissions.includes(permission)) return true;
      
      // Check for wildcard pattern (e.g., 'sales.*')
      const parts = permission.split('.');
      const wildcard = parts[0] + '.*';
      return role.permissions.includes(wildcard);
    });
  }

  // Check if user has role
  hasRole(userId: string, roleId: string): boolean {
    const roles = this.getUserActiveRoles(userId);
    return roles.some(role => role.id === roleId);
  }

  // Get user's highest role level
  getUserHighestRoleLevel(userId: string): number {
    const roles = this.getUserActiveRoles(userId);
    return Math.max(...roles.map(role => role.level), 0);
  }

  // Check role escalation
  private checkRoleEscalation(assignerId: string, targetRole: Role): void {
    const assignerRoles = this.getUserActiveRoles(assignerId);
    const assignerHighestLevel = Math.max(...assignerRoles.map(role => role.level), 0);

    // Cannot assign role higher than own highest role
    if (targetRole.level > assignerHighestLevel) {
      throw new RoleEscalationPreventionError(
        targetRole.id,
        assignerRoles[0]?.id || 'none',
        targetRole.level,
        assignerHighestLevel
      );
    }

    // Cannot assign role to self if not allowed
    if (!this.config.allowSelfAssignment && assignerId === targetRole.id) {
      throw new Error('Cannot assign role to self');
    }
  }

  // Get role hierarchy
  getRoleHierarchy(): Role[] {
    return Array.from(this.roles.values())
      .sort((a, b) => b.level - a.level);
  }

  // Clear all user roles
  clearUserRoles(userId: string): void {
    this.userRoles.delete(userId);
  }

  // Clear all roles
  clearAll(): void {
    this.roles.clear();
    this.userRoles.clear();
    this.initializeDefaultRoles();
  }
}

// Singleton instance
let roleEscalationPreventionManager: RoleEscalationPreventionManager | null = null;

export function getRoleEscalationPreventionManager(config?: Partial<RoleConfig>): RoleEscalationPreventionManager {
  if (!roleEscalationPreventionManager) {
    roleEscalationPreventionManager = new RoleEscalationPreventionManager(config);
  }
  return roleEscalationPreventionManager;
}

export function initializeRoleEscalationPreventionManager(config?: Partial<RoleConfig>): RoleEscalationPreventionManager {
  roleEscalationPreventionManager = new RoleEscalationPreventionManager(config);
  return roleEscalationPreventionManager;
}

export function destroyRoleEscalationPreventionManager(): void {
  roleEscalationPreventionManager = null;
}

// Convenience functions
export function getRole(roleId: string): Role | null {
  return getRoleEscalationPreventionManager().getRole(roleId);
}

export function getAllRoles(): Role[] {
  return getRoleEscalationPreventionManager().getAllRoles();
}

export function createRole(role: Omit<Role, 'isSystem'>): Role {
  return getRoleEscalationPreventionManager().createRole(role);
}

export function updateRole(roleId: string, updates: Partial<Role>): Role | null {
  return getRoleEscalationPreventionManager().updateRole(roleId, updates);
}

export function deleteRole(roleId: string): boolean {
  return getRoleEscalationPreventionManager().deleteRole(roleId);
}

export async function assignRole(userId: string, roleId: string, assignedBy: string, expiresAt?: number): Promise<UserRole> {
  return getRoleEscalationPreventionManager().assignRole(userId, roleId, assignedBy, expiresAt);
}

export function removeRole(userId: string, roleId: string): boolean {
  return getRoleEscalationPreventionManager().removeRole(userId, roleId);
}

export function getUserRoles(userId: string): UserRole[] {
  return getRoleEscalationPreventionManager().getUserRoles(userId);
}

export function getUserActiveRoles(userId: string): Role[] {
  return getRoleEscalationPreventionManager().getUserActiveRoles(userId);
}

export function hasPermission(userId: string, permission: string): boolean {
  return getRoleEscalationPreventionManager().hasPermission(userId, permission);
}

export function hasRole(userId: string, roleId: string): boolean {
  return getRoleEscalationPreventionManager().hasRole(userId, roleId);
}

export function getUserHighestRoleLevel(userId: string): number {
  return getRoleEscalationPreventionManager().getUserHighestRoleLevel(userId);
}

export function getRoleHierarchy(): Role[] {
  return getRoleEscalationPreventionManager().getRoleHierarchy();
}

export function clearUserRoles(userId: string): void {
  getRoleEscalationPreventionManager().clearUserRoles(userId);
}

export function clearAllRoles(): void {
  getRoleEscalationPreventionManager().clearAll();
}
