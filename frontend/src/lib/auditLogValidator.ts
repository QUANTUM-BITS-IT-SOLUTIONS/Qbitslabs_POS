// Audit log validation and integrity checking

export interface AuditLogEntry {
  id: string;
  timestamp: number;
  userId: string;
  tenantId: string;
  action: string;
  resource: string;
  resourceId?: string;
  details?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
  sessionId?: string;
  requestId?: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  category: 'authentication' | 'authorization' | 'data_access' | 'data_modification' | 'security' | 'system';
}

export interface AuditLogValidation {
  logId: string;
  validationStatus: 'valid' | 'invalid' | 'warning';
  errors: string[];
  warnings: string[];
  timestamp: number;
  validatedBy?: string;
}

export interface AuditLogIntegrity {
  logId: string;
  integrityStatus: 'intact' | 'tampered' | 'unknown';
  checksum: string;
  previousChecksum?: string;
  timestamp: number;
}

export interface AuditLogConfig {
  enableValidation: boolean;
  enableIntegrityCheck: boolean;
  maxLogAge: number;
  requiredFields: string[];
  sensitiveFields: string[];
  enableAutoValidation: boolean;
}

class AuditLogValidator {
  private validations: Map<string, AuditLogValidation> = new Map();
  private integrityChecks: Map<string, AuditLogIntegrity> = new Map();
  private config: AuditLogConfig;

  constructor(config: Partial<AuditLogConfig> = {}) {
    this.config = {
      enableValidation: true,
      enableIntegrityCheck: true,
      maxLogAge: 90 * 24 * 60 * 60 * 1000, // 90 days
      requiredFields: ['id', 'timestamp', 'userId', 'tenantId', 'action', 'resource', 'severity', 'category'],
      sensitiveFields: ['password', 'token', 'secret', 'key', 'creditCard', 'ssn'],
      enableAutoValidation: true,
      ...config,
    };
  }

  // Validate audit log entry
  validateLogEntry(entry: AuditLogEntry): AuditLogValidation {
    if (!this.config.enableValidation) {
      return {
        logId: entry.id,
        validationStatus: 'valid',
        errors: [],
        warnings: [],
        timestamp: Date.now(),
      };
    }

    const errors: string[] = [];
    const warnings: string[] = [];

    // Check required fields
    for (const field of this.config.requiredFields) {
      if (!entry[field as keyof AuditLogEntry]) {
        errors.push(`Missing required field: ${field}`);
      }
    }

    // Check data types
    if (typeof entry.timestamp !== 'number') {
      errors.push('Timestamp must be a number');
    }

    if (typeof entry.userId !== 'string') {
      errors.push('UserId must be a string');
    }

    if (typeof entry.tenantId !== 'string') {
      errors.push('TenantId must be a string');
    }

    if (typeof entry.action !== 'string') {
      errors.push('Action must be a string');
    }

    if (typeof entry.resource !== 'string') {
      errors.push('Resource must be a string');
    }

    // Check severity values
    if (!['low', 'medium', 'high', 'critical'].includes(entry.severity)) {
      errors.push('Invalid severity value');
    }

    // Check category values
    if (!['authentication', 'authorization', 'data_access', 'data_modification', 'security', 'system'].includes(entry.category)) {
      errors.push('Invalid category value');
    }

    // Check timestamp validity
    const now = Date.now();
    if (entry.timestamp > now) {
      warnings.push('Timestamp is in the future');
    }

    if (now - entry.timestamp > this.config.maxLogAge) {
      warnings.push('Log entry is older than maximum age');
    }

    // Check for sensitive data
    if (entry.details) {
      for (const field of this.config.sensitiveFields) {
        if (entry.details[field]) {
          errors.push(`Sensitive field '${field}' should not be logged`);
        }
      }
    }

    // Check for reasonable values
    if (entry.userId.length > 100) {
      warnings.push('UserId seems unusually long');
    }

    if (entry.tenantId.length > 100) {
      warnings.push('TenantId seems unusually long');
    }

    if (entry.action.length > 200) {
      warnings.push('Action seems unusually long');
    }

    if (entry.resource.length > 200) {
      warnings.push('Resource seems unusually long');
    }

    // Determine validation status
    let validationStatus: 'valid' | 'invalid' | 'warning' = 'valid';
    if (errors.length > 0) {
      validationStatus = 'invalid';
    } else if (warnings.length > 0) {
      validationStatus = 'warning';
    }

    const validation: AuditLogValidation = {
      logId: entry.id,
      validationStatus,
      errors,
      warnings,
      timestamp: Date.now(),
    };

    this.validations.set(entry.id, validation);

    return validation;
  }

  // Validate multiple log entries
  validateLogEntries(entries: AuditLogEntry[]): AuditLogValidation[] {
    return entries.map(entry => this.validateLogEntry(entry));
  }

  // Check log integrity
  checkLogIntegrity(entry: AuditLogEntry): AuditLogIntegrity {
    if (!this.config.enableIntegrityCheck) {
      return {
        logId: entry.id,
        integrityStatus: 'unknown',
        checksum: '',
        timestamp: Date.now(),
      };
    }

    // Calculate checksum
    const checksum = this.calculateChecksum(entry);
    const previousChecksum = this.getPreviousChecksum(entry.id);

    // Check integrity
    let integrityStatus: 'intact' | 'tampered' | 'unknown' = 'unknown';
    
    if (previousChecksum) {
      integrityStatus = checksum === previousChecksum ? 'intact' : 'tampered';
    }

    const integrity: AuditLogIntegrity = {
      logId: entry.id,
      integrityStatus,
      checksum,
      previousChecksum,
      timestamp: Date.now(),
    };

    this.integrityChecks.set(entry.id, integrity);

    return integrity;
  }

  // Calculate checksum for log entry
  private calculateChecksum(entry: AuditLogEntry): string {
    // Simple checksum calculation (in production, use cryptographic hash)
    const data = JSON.stringify({
      id: entry.id,
      timestamp: entry.timestamp,
      userId: entry.userId,
      tenantId: entry.tenantId,
      action: entry.action,
      resource: entry.resource,
      resourceId: entry.resourceId,
      severity: entry.severity,
      category: entry.category,
    });

    let hash = 0;
    for (let i = 0; i < data.length; i++) {
      const char = data.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }

    return hash.toString(16);
  }

  // Get previous checksum
  private getPreviousChecksum(logId: string): string | undefined {
    // In production, this would retrieve from a secure storage
    // For now, we'll return undefined
    return undefined;
  }

  // Get validation result
  getValidation(logId: string): AuditLogValidation | null {
    return this.validations.get(logId) || null;
  }

  // Get integrity check result
  getIntegrityCheck(logId: string): AuditLogIntegrity | null {
    return this.integrityChecks.get(logId) || null;
  }

  // Get all validations
  getAllValidations(): AuditLogValidation[] {
    return Array.from(this.validations.values());
  }

  // Get all integrity checks
  getAllIntegrityChecks(): AuditLogIntegrity[] {
    return Array.from(this.integrityChecks.values());
  }

  // Get validation statistics
  getValidationStatistics(): {
    totalValidations: number;
    validLogs: number;
    invalidLogs: number;
    warningLogs: number;
    totalErrors: number;
    totalWarnings: number;
  } {
    const validations = Array.from(this.validations.values());
    const validLogs = validations.filter(v => v.validationStatus === 'valid').length;
    const invalidLogs = validations.filter(v => v.validationStatus === 'invalid').length;
    const warningLogs = validations.filter(v => v.validationStatus === 'warning').length;
    const totalErrors = validations.reduce((sum, v) => sum + v.errors.length, 0);
    const totalWarnings = validations.reduce((sum, v) => sum + v.warnings.length, 0);

    return {
      totalValidations: validations.length,
      validLogs,
      invalidLogs,
      warningLogs,
      totalErrors,
      totalWarnings,
    };
  }

  // Get integrity statistics
  getIntegrityStatistics(): {
    totalChecks: number;
    intactLogs: number;
    tamperedLogs: number;
    unknownLogs: number;
  } {
    const checks = Array.from(this.integrityChecks.values());
    const intactLogs = checks.filter(c => c.integrityStatus === 'intact').length;
    const tamperedLogs = checks.filter(c => c.integrityStatus === 'tampered').length;
    const unknownLogs = checks.filter(c => c.integrityStatus === 'unknown').length;

    return {
      totalChecks: checks.length,
      intactLogs,
      tamperedLogs,
      unknownLogs,
    };
  }

  // Clear validations
  clearValidations(): void {
    this.validations.clear();
  }

  // Clear integrity checks
  clearIntegrityChecks(): void {
    this.integrityChecks.clear();
  }

  // Export validations
  exportValidations(format: 'json' | 'csv' = 'json'): string {
    const validations = Array.from(this.validations.values());
    
    if (format === 'json') {
      return JSON.stringify(validations, null, 2);
    } else {
      // CSV format
      const headers = ['logId', 'validationStatus', 'errors', 'warnings', 'timestamp'];
      const rows = validations.map(v => [
        v.logId,
        v.validationStatus,
        v.errors.join('; '),
        v.warnings.join('; '),
        v.timestamp,
      ]);
      
      return [headers, ...rows].map(row => row.join(',')).join('\n');
    }
  }

  // Export integrity checks
  exportIntegrityChecks(format: 'json' | 'csv' = 'json'): string {
    const checks = Array.from(this.integrityChecks.values());
    
    if (format === 'json') {
      return JSON.stringify(checks, null, 2);
    } else {
      // CSV format
      const headers = ['logId', 'integrityStatus', 'checksum', 'previousChecksum', 'timestamp'];
      const rows = checks.map(c => [
        c.logId,
        c.integrityStatus,
        c.checksum,
        c.previousChecksum || '',
        c.timestamp,
      ]);
      
      return [headers, ...rows].map(row => row.join(',')).join('\n');
    }
  }
}

// Singleton instance
let auditLogValidator: AuditLogValidator | null = null;

export function getAuditLogValidator(config?: Partial<AuditLogConfig>): AuditLogValidator {
  if (!auditLogValidator) {
    auditLogValidator = new AuditLogValidator(config);
  }
  return auditLogValidator;
}

export function initializeAuditLogValidator(config?: Partial<AuditLogConfig>): AuditLogValidator {
  auditLogValidator = new AuditLogValidator(config);
  return auditLogValidator;
}

export function destroyAuditLogValidator(): void {
  auditLogValidator = null;
}

// Convenience functions
export function validateLogEntry(entry: AuditLogEntry): AuditLogValidation {
  return getAuditLogValidator().validateLogEntry(entry);
}

export function validateLogEntries(entries: AuditLogEntry[]): AuditLogValidation[] {
  return getAuditLogValidator().validateLogEntries(entries);
}

export function checkLogIntegrity(entry: AuditLogEntry): AuditLogIntegrity {
  return getAuditLogValidator().checkLogIntegrity(entry);
}

export function getValidation(logId: string): AuditLogValidation | null {
  return getAuditLogValidator().getValidation(logId);
}

export function getIntegrityCheck(logId: string): AuditLogIntegrity | null {
  return getAuditLogValidator().getIntegrityCheck(logId);
}

export function getAllValidations(): AuditLogValidation[] {
  return getAuditLogValidator().getAllValidations();
}

export function getAllIntegrityChecks(): AuditLogIntegrity[] {
  return getAuditLogValidator().getAllIntegrityChecks();
}

export function getValidationStatistics() {
  return getAuditLogValidator().getValidationStatistics();
}

export function getIntegrityStatistics() {
  return getAuditLogValidator().getIntegrityStatistics();
}

export function clearValidations(): void {
  getAuditLogValidator().clearValidations();
}

export function clearIntegrityChecks(): void {
  getAuditLogValidator().clearIntegrityChecks();
}

export function exportValidations(format: 'json' | 'csv' = 'json'): string {
  return getAuditLogValidator().exportValidations(format);
}

export function exportIntegrityChecks(format: 'json' | 'csv' = 'json'): string {
  return getAuditLogValidator().exportIntegrityChecks(format);
}
