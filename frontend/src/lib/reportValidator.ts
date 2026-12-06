// Report validation and data integrity checks

export interface ReportValidation {
  reportId: string;
  reportType: string;
  validationStatus: 'valid' | 'invalid' | 'warning';
  errors: string[];
  warnings: string[];
  timestamp: number;
  validatedBy?: string;
}

export interface ReportData {
  id: string;
  type: string;
  title: string;
  data: any;
  metadata: {
    createdAt: number;
    createdBy: string;
    tenantId: string;
    storeId?: string;
    terminalId?: string;
    period?: {
      start: number;
      end: number;
    };
  };
}

export interface ValidationRule {
  id: string;
  name: string;
  reportType: string;
  validator: (data: any) => { valid: boolean; errors: string[]; warnings: string[] };
  severity: 'error' | 'warning';
  enabled: boolean;
}

export interface ReportValidationConfig {
  enableValidation: boolean;
  strictMode: boolean;
  maxErrors: number;
  maxWarnings: number;
  enableAutoValidation: boolean;
}

class ReportValidator {
  private validations: Map<string, ReportValidation> = new Map();
  private rules: Map<string, ValidationRule> = new Map();
  private config: ReportValidationConfig;

  constructor(config: Partial<ReportValidationConfig> = {}) {
    this.config = {
      enableValidation: true,
      strictMode: false,
      maxErrors: 10,
      maxWarnings: 20,
      enableAutoValidation: true,
      ...config,
    };

    this.initializeDefaultRules();
  }

  // Initialize default validation rules
  private initializeDefaultRules(): void {
    const defaultRules: ValidationRule[] = [
      {
        id: 'sales-report-validation',
        name: 'Sales Report Validation',
        reportType: 'sales',
        validator: (data) => {
          const errors: string[] = [];
          const warnings: string[] = [];

          // Check required fields
          if (!data.totalSales && data.totalSales !== 0) {
            errors.push('Total sales is required');
          }

          if (!data.totalOrders && data.totalOrders !== 0) {
            errors.push('Total orders is required');
          }

          // Check data types
          if (data.totalSales && typeof data.totalSales !== 'number') {
            errors.push('Total sales must be a number');
          }

          if (data.totalOrders && typeof data.totalOrders !== 'number') {
            errors.push('Total orders must be a number');
          }

          // Check for negative values
          if (data.totalSales < 0) {
            errors.push('Total sales cannot be negative');
          }

          if (data.totalOrders < 0) {
            errors.push('Total orders cannot be negative');
          }

          // Check for reasonable values
          if (data.totalSales > 10000000) {
            warnings.push('Total sales seems unusually high');
          }

          if (data.totalOrders > 10000) {
            warnings.push('Total orders seems unusually high');
          }

          return { valid: errors.length === 0, errors, warnings };
        },
        severity: 'error',
        enabled: true,
      },
      {
        id: 'inventory-report-validation',
        name: 'Inventory Report Validation',
        reportType: 'inventory',
        validator: (data) => {
          const errors: string[] = [];
          const warnings: string[] = [];

          // Check required fields
          if (!data.totalProducts && data.totalProducts !== 0) {
            errors.push('Total products is required');
          }

          if (!data.totalValue && data.totalValue !== 0) {
            errors.push('Total value is required');
          }

          // Check data types
          if (data.totalProducts && typeof data.totalProducts !== 'number') {
            errors.push('Total products must be a number');
          }

          if (data.totalValue && typeof data.totalValue !== 'number') {
            errors.push('Total value must be a number');
          }

          // Check for negative values
          if (data.totalProducts < 0) {
            errors.push('Total products cannot be negative');
          }

          if (data.totalValue < 0) {
            errors.push('Total value cannot be negative');
          }

          // Check for reasonable values
          if (data.totalProducts > 100000) {
            warnings.push('Total products seems unusually high');
          }

          if (data.totalValue > 10000000) {
            warnings.push('Total value seems unusually high');
          }

          return { valid: errors.length === 0, errors, warnings };
        },
        severity: 'error',
        enabled: true,
      },
      {
        id: 'customer-report-validation',
        name: 'Customer Report Validation',
        reportType: 'customers',
        validator: (data) => {
          const errors: string[] = [];
          const warnings: string[] = [];

          // Check required fields
          if (!data.totalCustomers && data.totalCustomers !== 0) {
            errors.push('Total customers is required');
          }

          if (!data.activeCustomers && data.activeCustomers !== 0) {
            errors.push('Active customers is required');
          }

          // Check data types
          if (data.totalCustomers && typeof data.totalCustomers !== 'number') {
            errors.push('Total customers must be a number');
          }

          if (data.activeCustomers && typeof data.activeCustomers !== 'number') {
            errors.push('Active customers must be a number');
          }

          // Check for negative values
          if (data.totalCustomers < 0) {
            errors.push('Total customers cannot be negative');
          }

          if (data.activeCustomers < 0) {
            errors.push('Active customers cannot be negative');
          }

          // Check logical consistency
          if (data.activeCustomers > data.totalCustomers) {
            errors.push('Active customers cannot exceed total customers');
          }

          // Check for reasonable values
          if (data.totalCustomers > 1000000) {
            warnings.push('Total customers seems unusually high');
          }

          return { valid: errors.length === 0, errors, warnings };
        },
        severity: 'error',
        enabled: true,
      },
      {
        id: 'financial-report-validation',
        name: 'Financial Report Validation',
        reportType: 'financial',
        validator: (data) => {
          const errors: string[] = [];
          const warnings: string[] = [];

          // Check required fields
          if (!data.revenue && data.revenue !== 0) {
            errors.push('Revenue is required');
          }

          if (!data.expenses && data.expenses !== 0) {
            errors.push('Expenses is required');
          }

          if (!data.profit && data.profit !== 0) {
            errors.push('Profit is required');
          }

          // Check data types
          if (data.revenue && typeof data.revenue !== 'number') {
            errors.push('Revenue must be a number');
          }

          if (data.expenses && typeof data.expenses !== 'number') {
            errors.push('Expenses must be a number');
          }

          if (data.profit && typeof data.profit !== 'number') {
            errors.push('Profit must be a number');
          }

          // Check for negative values
          if (data.revenue < 0) {
            errors.push('Revenue cannot be negative');
          }

          if (data.expenses < 0) {
            errors.push('Expenses cannot be negative');
          }

          // Check logical consistency
          if (data.profit !== data.revenue - data.expenses) {
            errors.push('Profit must equal revenue minus expenses');
          }

          // Check for reasonable values
          if (data.revenue > 10000000) {
            warnings.push('Revenue seems unusually high');
          }

          if (data.expenses > 5000000) {
            warnings.push('Expenses seem unusually high');
          }

          return { valid: errors.length === 0, errors, warnings };
        },
        severity: 'error',
        enabled: true,
      },
    ];

    defaultRules.forEach(rule => this.rules.set(rule.id, rule));
  }

  // Validate report
  validateReport(report: ReportData): ReportValidation {
    if (!this.config.enableValidation) {
      return {
        reportId: report.id,
        reportType: report.type,
        validationStatus: 'valid',
        errors: [],
        warnings: [],
        timestamp: Date.now(),
      };
    }

    const errors: string[] = [];
    const warnings: string[] = [];

    // Get applicable rules
    const applicableRules = Array.from(this.rules.values())
      .filter(rule => rule.reportType === report.type && rule.enabled);

    // Run validation rules
    for (const rule of applicableRules) {
      try {
        const result = rule.validator(report.data);
        
        if (!result.valid) {
          errors.push(...result.errors.map(e => `[${rule.name}] ${e}`));
        }
        
        warnings.push(...result.warnings.map(w => `[${rule.name}] ${w}`));
      } catch (error) {
        errors.push(`[${rule.name}] Validation error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    // Check for too many errors/warnings
    if (errors.length > this.config.maxErrors) {
      errors.push(`Too many errors (${errors.length}). Maximum allowed: ${this.config.maxErrors}`);
    }

    if (warnings.length > this.config.maxWarnings) {
      warnings.push(`Too many warnings (${warnings.length}). Maximum allowed: ${this.config.maxWarnings}`);
    }

    // Determine validation status
    let validationStatus: 'valid' | 'invalid' | 'warning' = 'valid';
    if (errors.length > 0) {
      validationStatus = 'invalid';
    } else if (warnings.length > 0) {
      validationStatus = 'warning';
    }

    const validation: ReportValidation = {
      reportId: report.id,
      reportType: report.type,
      validationStatus,
      errors,
      warnings,
      timestamp: Date.now(),
    };

    this.validations.set(report.id, validation);

    return validation;
  }

  // Validate multiple reports
  validateReports(reports: ReportData[]): ReportValidation[] {
    return reports.map(report => this.validateReport(report));
  }

  // Get validation result
  getValidation(reportId: string): ReportValidation | null {
    return this.validations.get(reportId) || null;
  }

  // Get all validations
  getAllValidations(): ReportValidation[] {
    return Array.from(this.validations.values());
  }

  // Get validation statistics
  getStatistics(): {
    totalValidations: number;
    validReports: number;
    invalidReports: number;
    warningReports: number;
    totalErrors: number;
    totalWarnings: number;
  } {
    const validations = Array.from(this.validations.values());
    const validReports = validations.filter(v => v.validationStatus === 'valid').length;
    const invalidReports = validations.filter(v => v.validationStatus === 'invalid').length;
    const warningReports = validations.filter(v => v.validationStatus === 'warning').length;
    const totalErrors = validations.reduce((sum, v) => sum + v.errors.length, 0);
    const totalWarnings = validations.reduce((sum, v) => sum + v.warnings.length, 0);

    return {
      totalValidations: validations.length,
      validReports,
      invalidReports,
      warningReports,
      totalErrors,
      totalWarnings,
    };
  }

  // Add validation rule
  addRule(rule: ValidationRule): void {
    this.rules.set(rule.id, rule);
  }

  // Remove validation rule
  removeRule(ruleId: string): boolean {
    return this.rules.delete(ruleId);
  }

  // Update validation rule
  updateRule(ruleId: string, updates: Partial<ValidationRule>): ValidationRule | null {
    const rule = this.rules.get(ruleId);
    if (!rule) return null;

    const updatedRule = { ...rule, ...updates };
    this.rules.set(ruleId, updatedRule);
    return updatedRule;
  }

  // Get validation rules
  getRules(): ValidationRule[] {
    return Array.from(this.rules.values());
  }

  // Clear validations
  clearValidations(): void {
    this.validations.clear();
  }

  // Export validations
  exportValidations(format: 'json' | 'csv' = 'json'): string {
    const validations = Array.from(this.validations.values());
    
    if (format === 'json') {
      return JSON.stringify(validations, null, 2);
    } else {
      // CSV format
      const headers = ['reportId', 'reportType', 'validationStatus', 'errors', 'warnings', 'timestamp'];
      const rows = validations.map(v => [
        v.reportId,
        v.reportType,
        v.validationStatus,
        v.errors.join('; '),
        v.warnings.join('; '),
        v.timestamp,
      ]);
      
      return [headers, ...rows].map(row => row.join(',')).join('\n');
    }
  }
}

// Singleton instance
let reportValidator: ReportValidator | null = null;

export function getReportValidator(config?: Partial<ReportValidationConfig>): ReportValidator {
  if (!reportValidator) {
    reportValidator = new ReportValidator(config);
  }
  return reportValidator;
}

export function initializeReportValidator(config?: Partial<ReportValidationConfig>): ReportValidator {
  reportValidator = new ReportValidator(config);
  return reportValidator;
}

export function destroyReportValidator(): void {
  reportValidator = null;
}

// Convenience functions
export function validateReport(report: ReportData): ReportValidation {
  return getReportValidator().validateReport(report);
}

export function validateReports(reports: ReportData[]): ReportValidation[] {
  return getReportValidator().validateReports(reports);
}

export function getValidation(reportId: string): ReportValidation | null {
  return getReportValidator().getValidation(reportId);
}

export function getAllValidations(): ReportValidation[] {
  return getReportValidator().getAllValidations();
}

export function getValidationStatistics() {
  return getReportValidator().getStatistics();
}

export function addValidationRule(rule: ValidationRule): void {
  getReportValidator().addRule(rule);
}

export function removeValidationRule(ruleId: string): boolean {
  return getReportValidator().removeRule(ruleId);
}

export function updateValidationRule(ruleId: string, updates: Partial<ValidationRule>): ValidationRule | null {
  return getReportValidator().updateRule(ruleId, updates);
}

export function getValidationRules(): ValidationRule[] {
  return getReportValidator().getRules();
}

export function clearValidations(): void {
  getReportValidator().clearValidations();
}

export function exportValidations(format: 'json' | 'csv' = 'json'): string {
  return getReportValidator().exportValidations(format);
}
