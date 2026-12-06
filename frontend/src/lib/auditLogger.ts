// Audit logging for security events and compliance

export interface AuditLog {
  id: string;
  timestamp: number;
  userId: string;
  tenantId: string;
  storeId?: string;
  terminalId?: string;
  action: string;
  resource: string;
  resourceId?: string;
  details?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
  success: boolean;
  error?: string;
}

export interface AuditLogConfig {
  maxLogs: number;
  retentionDays: number;
  logToConsole: boolean;
  logToStorage: boolean;
  storageKey: string;
}

export interface SecurityEvent {
  type: 'login' | 'logout' | 'permission_denied' | 'role_change' | 'data_access' | 'data_modification' | 'suspicious_activity';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
}

class AuditLogger {
  private logs: AuditLog[] = [];
  private config: AuditLogConfig;
  private securityEvents: SecurityEvent[] = [];

  constructor(config: Partial<AuditLogConfig> = {}) {
    this.config = {
      maxLogs: 10000,
      retentionDays: 90,
      logToConsole: true,
      logToStorage: true,
      storageKey: 'qbitslabs_audit_logs',
      ...config,
    };

    this.loadLogs();
  }

  // Log audit event
  log(event: Omit<AuditLog, 'id' | 'timestamp'>): AuditLog {
    const auditLog: AuditLog = {
      ...event,
      id: this.generateId(),
      timestamp: Date.now(),
    };

    this.logs.push(auditLog);
    this.saveLogs();

    // Log to console if enabled
    if (this.config.logToConsole) {
      console.log(`[AUDIT] ${auditLog.action} on ${auditLog.resource} by ${auditLog.userId}: ${auditLog.success ? 'SUCCESS' : 'FAILED'}`);
    }

    // Cleanup old logs
    this.cleanupOldLogs();

    return auditLog;
  }

  // Log security event
  logSecurityEvent(event: SecurityEvent, context: Partial<AuditLog>): void {
    this.securityEvents.push({
      ...event,
      timestamp: Date.now(),
    } as any);

    // Log as audit event
    this.log({
      userId: context.userId || 'system',
      tenantId: context.tenantId || 'system',
      storeId: context.storeId,
      terminalId: context.terminalId,
      action: `security_${event.type}`,
      resource: 'security',
      details: {
        eventType: event.type,
        severity: event.severity,
        description: event.description,
      },
      success: event.severity !== 'critical',
      error: event.severity === 'critical' ? event.description : undefined,
    });
  }

  // Log login event
  logLogin(userId: string, tenantId: string, success: boolean, ipAddress?: string, userAgent?: string): void {
    this.log({
      userId,
      tenantId,
      action: 'login',
      resource: 'auth',
      details: { success },
      ipAddress,
      userAgent,
      success,
    });

    if (!success) {
      this.logSecurityEvent(
        { type: 'login', severity: 'medium', description: 'Failed login attempt' },
        { userId, tenantId }
      );
    }
  }

  // Log logout event
  logLogout(userId: string, tenantId: string): void {
    this.log({
      userId,
      tenantId,
      action: 'logout',
      resource: 'auth',
      success: true,
    });
  }

  // Log permission denied
  logPermissionDenied(userId: string, tenantId: string, resource: string, action: string, reason: string): void {
    this.log({
      userId,
      tenantId,
      action: 'permission_denied',
      resource,
      details: { attemptedAction: action, reason },
      success: false,
      error: reason,
    });

    this.logSecurityEvent(
      { type: 'permission_denied', severity: 'medium', description: `Permission denied for ${action} on ${resource}` },
      { userId, tenantId }
    );
  }

  // Log role change
  logRoleChange(userId: string, tenantId: string, oldRole: string, newRole: string, changedBy: string): void {
    this.log({
      userId,
      tenantId,
      action: 'role_change',
      resource: 'users',
      resourceId: userId,
      details: { oldRole, newRole, changedBy },
      success: true,
    });

    this.logSecurityEvent(
      { type: 'role_change', severity: 'high', description: `Role changed from ${oldRole} to ${newRole}` },
      { userId, tenantId }
    );
  }

  // Log data access
  logDataAccess(userId: string, tenantId: string, resource: string, resourceId?: string, action: string = 'view'): void {
    this.log({
      userId,
      tenantId,
      action: 'data_access',
      resource,
      resourceId,
      details: { accessAction: action },
      success: true,
    });
  }

  // Log data modification
  logDataModification(userId: string, tenantId: string, resource: string, resourceId?: string, action: string = 'update', details?: Record<string, any>): void {
    this.log({
      userId,
      tenantId,
      action: 'data_modification',
      resource,
      resourceId,
      details: { modificationAction: action, ...details },
      success: true,
    });
  }

  // Log suspicious activity
  logSuspiciousActivity(userId: string, tenantId: string, description: string, severity: 'low' | 'medium' | 'high' | 'critical' = 'medium'): void {
    this.logSecurityEvent(
      { type: 'suspicious_activity', severity, description },
      { userId, tenantId }
    );
  }

  // Get audit logs
  getLogs(filters?: {
    userId?: string;
    tenantId?: string;
    action?: string;
    resource?: string;
    success?: boolean;
    startTime?: number;
    endTime?: number;
    limit?: number;
  }): AuditLog[] {
    let filteredLogs = [...this.logs];

    if (filters) {
      if (filters.userId) {
        filteredLogs = filteredLogs.filter(log => log.userId === filters.userId);
      }
      if (filters.tenantId) {
        filteredLogs = filteredLogs.filter(log => log.tenantId === filters.tenantId);
      }
      if (filters.action) {
        filteredLogs = filteredLogs.filter(log => log.action === filters.action);
      }
      if (filters.resource) {
        filteredLogs = filteredLogs.filter(log => log.resource === filters.resource);
      }
      if (filters.success !== undefined) {
        filteredLogs = filteredLogs.filter(log => log.success === filters.success);
      }
      if (filters.startTime) {
        filteredLogs = filteredLogs.filter(log => log.timestamp >= filters.startTime!);
      }
      if (filters.endTime) {
        filteredLogs = filteredLogs.filter(log => log.timestamp <= filters.endTime!);
      }
    }

    // Sort by timestamp descending
    filteredLogs.sort((a, b) => b.timestamp - a.timestamp);

    // Apply limit
    if (filters?.limit) {
      filteredLogs = filteredLogs.slice(0, filters.limit);
    }

    return filteredLogs;
  }

  // Get security events
  getSecurityEvents(): SecurityEvent[] {
    return [...this.securityEvents];
  }

  // Get audit statistics
  getStatistics(): {
    totalLogs: number;
    logsByAction: Record<string, number>;
    logsByResource: Record<string, number>;
    successRate: number;
    recentLogs: number;
  } {
    const now = Date.now();
    const recentLogs = this.logs.filter(log => now - log.timestamp < 24 * 60 * 60 * 1000).length;
    
    const logsByAction: Record<string, number> = {};
    const logsByResource: Record<string, number> = {};
    let successCount = 0;

    this.logs.forEach(log => {
      logsByAction[log.action] = (logsByAction[log.action] || 0) + 1;
      logsByResource[log.resource] = (logsByResource[log.resource] || 0) + 1;
      if (log.success) successCount++;
    });

    return {
      totalLogs: this.logs.length,
      logsByAction,
      logsByResource,
      successRate: this.logs.length > 0 ? (successCount / this.logs.length) * 100 : 0,
      recentLogs,
    };
  }

  // Cleanup old logs
  private cleanupOldLogs(): void {
    const cutoffTime = Date.now() - (this.config.retentionDays * 24 * 60 * 60 * 1000);
    this.logs = this.logs.filter(log => log.timestamp > cutoffTime);

    // Keep only max logs
    if (this.logs.length > this.config.maxLogs) {
      this.logs = this.logs.slice(-this.config.maxLogs);
    }
  }

  // Load logs from storage
  private loadLogs(): void {
    if (!this.config.logToStorage) return;

    try {
      const stored = localStorage.getItem(this.config.storageKey);
      if (stored) {
        this.logs = JSON.parse(stored);
      }
    } catch (error) {
      console.error('Failed to load audit logs:', error);
      this.logs = [];
    }
  }

  // Save logs to storage
  private saveLogs(): void {
    if (!this.config.logToStorage) return;

    try {
      localStorage.setItem(this.config.storageKey, JSON.stringify(this.logs));
    } catch (error) {
      console.error('Failed to save audit logs:', error);
    }
  }

  // Clear all logs
  clearLogs(): void {
    this.logs = [];
    this.securityEvents = [];
    this.saveLogs();
  }

  // Generate unique ID
  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
  }
}

// Singleton instance
let auditLogger: AuditLogger | null = null;

export function getAuditLogger(config?: Partial<AuditLogConfig>): AuditLogger {
  if (!auditLogger) {
    auditLogger = new AuditLogger(config);
  }
  return auditLogger;
}

export function initializeAuditLogger(config?: Partial<AuditLogConfig>): AuditLogger {
  auditLogger = new AuditLogger(config);
  return auditLogger;
}

export function destroyAuditLogger(): void {
  auditLogger = null;
}

// Convenience functions
export function logAuditEvent(event: Omit<AuditLog, 'id' | 'timestamp'>): AuditLog {
  return getAuditLogger().log(event);
}

export function logSecurityEvent(event: SecurityEvent, context: Partial<AuditLog>): void {
  getAuditLogger().logSecurityEvent(event, context);
}

export function logLogin(userId: string, tenantId: string, success: boolean, ipAddress?: string, userAgent?: string): void {
  getAuditLogger().logLogin(userId, tenantId, success, ipAddress, userAgent);
}

export function logLogout(userId: string, tenantId: string): void {
  getAuditLogger().logLogout(userId, tenantId);
}

export function logPermissionDenied(userId: string, tenantId: string, resource: string, action: string, reason: string): void {
  getAuditLogger().logPermissionDenied(userId, tenantId, resource, action, reason);
}

export function logRoleChange(userId: string, tenantId: string, oldRole: string, newRole: string, changedBy: string): void {
  getAuditLogger().logRoleChange(userId, tenantId, oldRole, newRole, changedBy);
}

export function logDataAccess(userId: string, tenantId: string, resource: string, resourceId?: string, action: string = 'view'): void {
  getAuditLogger().logDataAccess(userId, tenantId, resource, resourceId, action);
}

export function logDataModification(userId: string, tenantId: string, resource: string, resourceId?: string, action: string = 'update', details?: Record<string, any>): void {
  getAuditLogger().logDataModification(userId, tenantId, resource, resourceId, action, details);
}

export function logSuspiciousActivity(userId: string, tenantId: string, description: string, severity: 'low' | 'medium' | 'high' | 'critical' = 'medium'): void {
  getAuditLogger().logSuspiciousActivity(userId, tenantId, description, severity);
}

export function getAuditLogs(filters?: {
  userId?: string;
  tenantId?: string;
  action?: string;
  resource?: string;
  success?: boolean;
  startTime?: number;
  endTime?: number;
  limit?: number;
}): AuditLog[] {
  return getAuditLogger().getLogs(filters);
}

export function getSecurityEvents(): SecurityEvent[] {
  return getAuditLogger().getSecurityEvents();
}

export function getAuditStatistics() {
  return getAuditLogger().getStatistics();
}

export function clearAuditLogs(): void {
  getAuditLogger().clearLogs();
}
