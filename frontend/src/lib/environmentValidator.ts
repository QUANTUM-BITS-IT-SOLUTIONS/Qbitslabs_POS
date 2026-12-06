// Environment validation for configuration management

export interface EnvironmentConfig {
  NODE_ENV: 'development' | 'staging' | 'production' | 'test';
  API_URL: string;
  DATABASE_URL: string;
  REDIS_URL: string;
  JWT_SECRET: string;
  JWT_REFRESH_SECRET: string;
  ENCRYPTION_KEY: string;
  SESSION_SECRET: string;
  CSRF_SECRET: string;
  LOG_LEVEL: 'debug' | 'info' | 'warn' | 'error';
  LOG_FORMAT: 'json' | 'text';
  CORS_ORIGINS: string[];
  RATE_LIMIT_WINDOW: number;
  RATE_LIMIT_MAX: number;
  FILE_UPLOAD_MAX_SIZE: number;
  FILE_UPLOAD_ALLOWED_TYPES: string[];
  BACKUP_ENABLED: boolean;
  BACKUP_SCHEDULE: 'daily' | 'weekly' | 'monthly';
  BACKUP_RETENTION_DAYS: number;
  MONITORING_ENABLED: boolean;
  MONITORING_ENDPOINT: string;
  ALERT_EMAIL: string;
  ALERT_WEBHOOK: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  missing: string[];
}

export interface EnvironmentValidationConfig {
  strictMode: boolean;
  allowMissingOptional: boolean;
  validateUrls: boolean;
  validateSecrets: boolean;
  validatePorts: boolean;
}

class EnvironmentValidator {
  private config: EnvironmentValidationConfig;
  private requiredVars: string[] = [
    'NODE_ENV',
    'API_URL',
    'DATABASE_URL',
    'REDIS_URL',
    'JWT_SECRET',
    'JWT_REFRESH_SECRET',
    'ENCRYPTION_KEY',
    'SESSION_SECRET',
    'CSRF_SECRET',
  ];

  private optionalVars: string[] = [
    'LOG_LEVEL',
    'LOG_FORMAT',
    'CORS_ORIGINS',
    'RATE_LIMIT_WINDOW',
    'RATE_LIMIT_MAX',
    'FILE_UPLOAD_MAX_SIZE',
    'FILE_UPLOAD_ALLOWED_TYPES',
    'BACKUP_ENABLED',
    'BACKUP_SCHEDULE',
    'BACKUP_RETENTION_DAYS',
    'MONITORING_ENABLED',
    'MONITORING_ENDPOINT',
    'ALERT_EMAIL',
    'ALERT_WEBHOOK',
  ];

  constructor(config: Partial<EnvironmentValidationConfig> = {}) {
    this.config = {
      strictMode: true,
      allowMissingOptional: true,
      validateUrls: true,
      validateSecrets: true,
      validatePorts: true,
      ...config,
    };
  }

  // Validate environment variables
  validate(): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    const missing: string[] = [];

    // Check required variables
    for (const varName of this.requiredVars) {
      const value = process.env[varName];
      if (!value) {
        missing.push(varName);
        errors.push(`Missing required environment variable: ${varName}`);
      }
    }

    // Check optional variables
    if (!this.config.allowMissingOptional) {
      for (const varName of this.optionalVars) {
        const value = process.env[varName];
        if (!value) {
          missing.push(varName);
          warnings.push(`Missing optional environment variable: ${varName}`);
        }
      }
    }

    // Validate specific variables
    this.validateNodeEnv(errors, warnings);
    this.validateUrls(errors, warnings);
    this.validateSecrets(errors, warnings);
    this.validateNumbers(errors, warnings);
    this.validateArrays(errors, warnings);
    this.validateBooleans(errors, warnings);

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      missing,
    };
  }

  // Validate NODE_ENV
  private validateNodeEnv(errors: string[], warnings: string[]): void {
    const nodeEnv = process.env.NODE_ENV;
    if (nodeEnv && !['development', 'staging', 'production', 'test'].includes(nodeEnv)) {
      errors.push(`Invalid NODE_ENV: ${nodeEnv}. Must be one of: development, staging, production, test`);
    }
  }

  // Validate URLs
  private validateUrls(errors: string[], warnings: string[]): void {
    if (!this.config.validateUrls) return;

    const urlVars = ['API_URL', 'DATABASE_URL', 'REDIS_URL', 'MONITORING_ENDPOINT'];
    
    for (const varName of urlVars) {
      const value = process.env[varName];
      if (value && !this.isValidUrl(value)) {
        errors.push(`Invalid URL format for ${varName}: ${value}`);
      }
    }
  }

  // Validate secrets
  private validateSecrets(errors: string[], warnings: string[]): void {
    if (!this.config.validateSecrets) return;

    const secretVars = ['JWT_SECRET', 'JWT_REFRESH_SECRET', 'ENCRYPTION_KEY', 'SESSION_SECRET', 'CSRF_SECRET'];
    
    for (const varName of secretVars) {
      const value = process.env[varName];
      if (value && value.length < 32) {
        warnings.push(`Secret ${varName} is too short (minimum 32 characters recommended)`);
      }
      
      if (value && this.isWeakSecret(value)) {
        warnings.push(`Secret ${varName} appears to be weak. Use a strong random value`);
      }
    }
  }

  // Validate numbers
  private validateNumbers(errors: string[], warnings: string[]): void {
    const numberVars = ['RATE_LIMIT_WINDOW', 'RATE_LIMIT_MAX', 'FILE_UPLOAD_MAX_SIZE', 'BACKUP_RETENTION_DAYS'];
    
    for (const varName of numberVars) {
      const value = process.env[varName];
      if (value && isNaN(Number(value))) {
        errors.push(`Invalid number format for ${varName}: ${value}`);
      }
    }
  }

  // Validate arrays
  private validateArrays(errors: string[], warnings: string[]): void {
    const arrayVars = ['CORS_ORIGINS', 'FILE_UPLOAD_ALLOWED_TYPES'];
    
    for (const varName of arrayVars) {
      const value = process.env[varName];
      if (value && !value.includes(',')) {
        warnings.push(`Array variable ${varName} should be comma-separated: ${value}`);
      }
    }
  }

  // Validate booleans
  private validateBooleans(errors: string[], warnings: string[]): void {
    const booleanVars = ['BACKUP_ENABLED', 'MONITORING_ENABLED'];
    
    for (const varName of booleanVars) {
      const value = process.env[varName];
      if (value && !['true', 'false', '1', '0'].includes(value.toLowerCase())) {
        errors.push(`Invalid boolean format for ${varName}: ${value}. Must be true, false, 1, or 0`);
      }
    }
  }

  // Check if URL is valid
  private isValidUrl(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  // Check if secret is weak
  private isWeakSecret(secret: string): boolean {
    const weakPatterns = [
      'password',
      'secret',
      '123456',
      'admin',
      'test',
      'demo',
      'example',
      'default',
    ];
    
    const lowerSecret = secret.toLowerCase();
    return weakPatterns.some(pattern => lowerSecret.includes(pattern));
  }

  // Get environment configuration
  getConfig(): EnvironmentConfig {
    return {
      NODE_ENV: (process.env.NODE_ENV as EnvironmentConfig['NODE_ENV']) || 'development',
      API_URL: process.env.API_URL || 'http://localhost:3000',
      DATABASE_URL: process.env.DATABASE_URL || 'postgresql://localhost:5432/qbitslabs',
      REDIS_URL: process.env.REDIS_URL || 'redis://localhost:6379',
      JWT_SECRET: process.env.JWT_SECRET || 'default-secret-change-in-production',
      JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'default-refresh-secret-change-in-production',
      ENCRYPTION_KEY: process.env.ENCRYPTION_KEY || 'default-encryption-key-change-in-production',
      SESSION_SECRET: process.env.SESSION_SECRET || 'default-session-secret-change-in-production',
      CSRF_SECRET: process.env.CSRF_SECRET || 'default-csrf-secret-change-in-production',
      LOG_LEVEL: (process.env.LOG_LEVEL as EnvironmentConfig['LOG_LEVEL']) || 'info',
      LOG_FORMAT: (process.env.LOG_FORMAT as EnvironmentConfig['LOG_FORMAT']) || 'json',
      CORS_ORIGINS: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'],
      RATE_LIMIT_WINDOW: parseInt(process.env.RATE_LIMIT_WINDOW || '900000'),
      RATE_LIMIT_MAX: parseInt(process.env.RATE_LIMIT_MAX || '100'),
      FILE_UPLOAD_MAX_SIZE: parseInt(process.env.FILE_UPLOAD_MAX_SIZE || '10485760'),
      FILE_UPLOAD_ALLOWED_TYPES: process.env.FILE_UPLOAD_ALLOWED_TYPES?.split(',') || ['image/jpeg', 'image/png', 'application/pdf'],
      BACKUP_ENABLED: process.env.BACKUP_ENABLED === 'true',
      BACKUP_SCHEDULE: (process.env.BACKUP_SCHEDULE as EnvironmentConfig['BACKUP_SCHEDULE']) || 'daily',
      BACKUP_RETENTION_DAYS: parseInt(process.env.BACKUP_RETENTION_DAYS || '30'),
      MONITORING_ENABLED: process.env.MONITORING_ENABLED === 'true',
      MONITORING_ENDPOINT: process.env.MONITORING_ENDPOINT || '',
      ALERT_EMAIL: process.env.ALERT_EMAIL || '',
      ALERT_WEBHOOK: process.env.ALERT_WEBHOOK || '',
    };
  }

  // Validate and get config
  validateAndGetConfig(): { config: EnvironmentConfig; validation: ValidationResult } {
    const validation = this.validate();
    const config = this.getConfig();
    
    return { config, validation };
  }

  // Check if running in production
  isProduction(): boolean {
    return process.env.NODE_ENV === 'production';
  }

  // Check if running in development
  isDevelopment(): boolean {
    return process.env.NODE_ENV === 'development';
  }

  // Check if running in test
  isTest(): boolean {
    return process.env.NODE_ENV === 'test';
  }

  // Get environment-specific settings
  getEnvironmentSettings(): {
    debug: boolean;
    verbose: boolean;
    mockExternalServices: boolean;
    enableCaching: boolean;
    enableCompression: boolean;
  } {
    const env = process.env.NODE_ENV;
    
    switch (env) {
      case 'production':
        return {
          debug: false,
          verbose: false,
          mockExternalServices: false,
          enableCaching: true,
          enableCompression: true,
        };
      case 'staging':
        return {
          debug: true,
          verbose: false,
          mockExternalServices: false,
          enableCaching: true,
          enableCompression: true,
        };
      case 'test':
        return {
          debug: true,
          verbose: true,
          mockExternalServices: true,
          enableCaching: false,
          enableCompression: false,
        };
      default: // development
        return {
          debug: true,
          verbose: true,
          mockExternalServices: true,
          enableCaching: false,
          enableCompression: false,
        };
    }
  }
}

// Singleton instance
let environmentValidator: EnvironmentValidator | null = null;

export function getEnvironmentValidator(config?: Partial<EnvironmentValidationConfig>): EnvironmentValidator {
  if (!environmentValidator) {
    environmentValidator = new EnvironmentValidator(config);
  }
  return environmentValidator;
}

export function initializeEnvironmentValidator(config?: Partial<EnvironmentValidationConfig>): EnvironmentValidator {
  environmentValidator = new EnvironmentValidator(config);
  return environmentValidator;
}

export function destroyEnvironmentValidator(): void {
  environmentValidator = null;
}

// Convenience functions
export function validateEnvironment(): ValidationResult {
  return getEnvironmentValidator().validate();
}

export function getEnvironmentConfig(): EnvironmentConfig {
  return getEnvironmentValidator().getConfig();
}

export function validateAndGetEnvironmentConfig(): { config: EnvironmentConfig; validation: ValidationResult } {
  return getEnvironmentValidator().validateAndGetConfig();
}

export function isProduction(): boolean {
  return getEnvironmentValidator().isProduction();
}

export function isDevelopment(): boolean {
  return getEnvironmentValidator().isDevelopment();
}

export function isTest(): boolean {
  return getEnvironmentValidator().isTest();
}

export function getEnvironmentSettings() {
  return getEnvironmentValidator().getEnvironmentSettings();
}
