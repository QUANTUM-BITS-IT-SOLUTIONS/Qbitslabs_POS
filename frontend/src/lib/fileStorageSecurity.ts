// File storage security verification and monitoring

export interface FileStorageConfig {
  storageType: 'local' | 's3' | 'azure' | 'gcs';
  basePath: string;
  maxFileSize: number;
  allowedTypes: string[];
  enableEncryption: boolean;
  encryptionKey?: string;
  enableVirusScanning: boolean;
  enableContentValidation: boolean;
  enableAccessControl: boolean;
  enableAuditLogging: boolean;
  retentionDays: number;
}

export interface FileSecurityCheck {
  name: string;
  status: 'pass' | 'fail' | 'warning';
  message: string;
  details?: Record<string, any>;
  timestamp: number;
}

export interface FileUploadSecurity {
  fileName: string;
  fileSize: number;
  mimeType: string;
  isValid: boolean;
  errors: string[];
  warnings: string[];
  securityScore: number;
}

export interface FileStorageSecurity {
  storageType: string;
  encryptionEnabled: boolean;
  accessControlEnabled: boolean;
  auditLoggingEnabled: boolean;
  virusScanningEnabled: boolean;
  contentValidationEnabled: boolean;
  fileSizeValidationEnabled: boolean;
  typeValidationEnabled: boolean;
  retentionPolicyEnabled: boolean;
}

class FileStorageSecurityVerifier {
  private config: FileStorageConfig;
  private checks: FileSecurityCheck[] = [];

  constructor(config: Partial<FileStorageConfig> = {}) {
    this.config = {
      storageType: 'local',
      basePath: './uploads',
      maxFileSize: 10 * 1024 * 1024, // 10MB
      allowedTypes: ['image/jpeg', 'image/png', 'image/gif', 'application/pdf', 'text/plain'],
      enableEncryption: true,
      enableVirusScanning: true,
      enableContentValidation: true,
      enableAccessControl: true,
      enableAuditLogging: true,
      retentionDays: 365,
      ...config,
    };
  }

  // Verify file storage security
  async verifyFileStorageSecurity(): Promise<FileSecurityCheck[]> {
    const checks: FileSecurityCheck[] = [];

    // Check encryption
    checks.push(await this.checkEncryption());

    // Check access control
    checks.push(await this.checkAccessControl());

    // Check audit logging
    checks.push(await this.checkAuditLogging());

    // Check virus scanning
    checks.push(await this.checkVirusScanning());

    // Check content validation
    checks.push(await this.checkContentValidation());

    // Check file size validation
    checks.push(await this.checkFileSizeValidation());

    // Check type validation
    checks.push(await this.checkTypeValidation());

    // Check retention policy
    checks.push(await this.checkRetentionPolicy());

    return checks;
  }

  // Check encryption
  private async checkEncryption(): Promise<FileSecurityCheck> {
    const encryptionEnabled = this.config.enableEncryption;
    const hasEncryptionKey = !!this.config.encryptionKey;

    let status: 'pass' | 'fail' | 'warning' = 'pass';
    let message = 'File encryption is enabled';

    if (!encryptionEnabled) {
      status = 'fail';
      message = 'File encryption is disabled';
    } else if (!hasEncryptionKey) {
      status = 'warning';
      message = 'File encryption is enabled but no encryption key is configured';
    }

    return {
      name: 'File Encryption',
      status,
      message,
      details: {
        encryptionEnabled,
        hasEncryptionKey,
        storageType: this.config.storageType,
      },
      timestamp: Date.now(),
    };
  }

  // Check access control
  private async checkAccessControl(): Promise<FileSecurityCheck> {
    const accessControlEnabled = this.config.enableAccessControl;

    return {
      name: 'File Access Control',
      status: accessControlEnabled ? 'pass' : 'fail',
      message: accessControlEnabled ? 'File access control is enabled' : 'File access control is disabled',
      details: {
        accessControlEnabled,
        storageType: this.config.storageType,
      },
      timestamp: Date.now(),
    };
  }

  // Check audit logging
  private async checkAuditLogging(): Promise<FileSecurityCheck> {
    const auditLoggingEnabled = this.config.enableAuditLogging;

    return {
      name: 'File Audit Logging',
      status: auditLoggingEnabled ? 'pass' : 'fail',
      message: auditLoggingEnabled ? 'File audit logging is enabled' : 'File audit logging is disabled',
      details: {
        auditLoggingEnabled,
        storageType: this.config.storageType,
      },
      timestamp: Date.now(),
    };
  }

  // Check virus scanning
  private async checkVirusScanning(): Promise<FileSecurityCheck> {
    const virusScanningEnabled = this.config.enableVirusScanning;

    return {
      name: 'File Virus Scanning',
      status: virusScanningEnabled ? 'pass' : 'warning',
      message: virusScanningEnabled ? 'File virus scanning is enabled' : 'File virus scanning is disabled',
      details: {
        virusScanningEnabled,
        storageType: this.config.storageType,
      },
      timestamp: Date.now(),
    };
  }

  // Check content validation
  private async checkContentValidation(): Promise<FileSecurityCheck> {
    const contentValidationEnabled = this.config.enableContentValidation;

    return {
      name: 'File Content Validation',
      status: contentValidationEnabled ? 'pass' : 'fail',
      message: contentValidationEnabled ? 'File content validation is enabled' : 'File content validation is disabled',
      details: {
        contentValidationEnabled,
        storageType: this.config.storageType,
      },
      timestamp: Date.now(),
    };
  }

  // Check file size validation
  private async checkFileSizeValidation(): Promise<FileSecurityCheck> {
    const maxFileSize = this.config.maxFileSize;
    const hasMaxFileSize = maxFileSize > 0;

    return {
      name: 'File Size Validation',
      status: hasMaxFileSize ? 'pass' : 'fail',
      message: hasMaxFileSize ? 'File size validation is enabled' : 'File size validation is disabled',
      details: {
        maxFileSize,
        hasMaxFileSize,
        storageType: this.config.storageType,
      },
      timestamp: Date.now(),
    };
  }

  // Check type validation
  private async checkTypeValidation(): Promise<FileSecurityCheck> {
    const allowedTypes = this.config.allowedTypes;
    const hasAllowedTypes = allowedTypes.length > 0;

    return {
      name: 'File Type Validation',
      status: hasAllowedTypes ? 'pass' : 'fail',
      message: hasAllowedTypes ? 'File type validation is enabled' : 'File type validation is disabled',
      details: {
        allowedTypes,
        hasAllowedTypes,
        storageType: this.config.storageType,
      },
      timestamp: Date.now(),
    };
  }

  // Check retention policy
  private async checkRetentionPolicy(): Promise<FileSecurityCheck> {
    const retentionDays = this.config.retentionDays;
    const hasRetentionPolicy = retentionDays > 0;

    return {
      name: 'File Retention Policy',
      status: hasRetentionPolicy ? 'pass' : 'warning',
      message: hasRetentionPolicy ? 'File retention policy is enabled' : 'File retention policy is disabled',
      details: {
        retentionDays,
        hasRetentionPolicy,
        storageType: this.config.storageType,
      },
      timestamp: Date.now(),
    };
  }

  // Validate file upload
  validateFileUpload(file: {
    name: string;
    size: number;
    type: string;
    content?: Buffer;
  }): FileUploadSecurity {
    const errors: string[] = [];
    const warnings: string[] = [];
    let securityScore = 100;

    // Check file size
    if (file.size > this.config.maxFileSize) {
      errors.push(`File size exceeds maximum allowed size of ${this.config.maxFileSize} bytes`);
      securityScore -= 30;
    }

    // Check file type
    if (!this.config.allowedTypes.includes(file.type)) {
      errors.push(`File type '${file.type}' is not allowed`);
      securityScore -= 40;
    }

    // Check file name
    if (file.name.includes('..') || file.name.includes('/') || file.name.includes('\\')) {
      errors.push('File name contains invalid characters');
      securityScore -= 20;
    }

    // Check for suspicious file extensions
    const suspiciousExtensions = ['.exe', '.bat', '.cmd', '.com', '.pif', '.scr', '.vbs', '.js', '.jar'];
    const fileExtension = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));
    if (suspiciousExtensions.includes(fileExtension)) {
      errors.push(`File extension '${fileExtension}' is potentially dangerous`);
      securityScore -= 50;
    }

    // Check for double extensions
    if (file.name.includes('.')) {
      const parts = file.name.split('.');
      if (parts.length > 2) {
        warnings.push('File name contains multiple extensions');
        securityScore -= 10;
      }
    }

    // Check content if provided
    if (file.content) {
      // Check for malicious content patterns
      const contentString = file.content.toString('utf8', 0, Math.min(file.content.length, 1000));
      const maliciousPatterns = [
        '<script',
        'javascript:',
        'vbscript:',
        'onload=',
        'onerror=',
        'onclick=',
        'eval(',
        'document.cookie',
        'window.location',
      ];

      for (const pattern of maliciousPatterns) {
        if (contentString.toLowerCase().includes(pattern.toLowerCase())) {
          errors.push(`File content contains potentially malicious pattern: ${pattern}`);
          securityScore -= 30;
        }
      }
    }

    // Determine if file is valid
    const isValid = errors.length === 0;

    return {
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type,
      isValid,
      errors,
      warnings,
      securityScore: Math.max(0, securityScore),
    };
  }

  // Get file storage security configuration
  getFileStorageSecurity(): FileStorageSecurity {
    return {
      storageType: this.config.storageType,
      encryptionEnabled: this.config.enableEncryption,
      accessControlEnabled: this.config.enableAccessControl,
      auditLoggingEnabled: this.config.enableAuditLogging,
      virusScanningEnabled: this.config.enableVirusScanning,
      contentValidationEnabled: this.config.enableContentValidation,
      fileSizeValidationEnabled: this.config.maxFileSize > 0,
      typeValidationEnabled: this.config.allowedTypes.length > 0,
      retentionPolicyEnabled: this.config.retentionDays > 0,
    };
  }

  // Get security summary
  async getSecuritySummary(): Promise<{
    totalChecks: number;
    passedChecks: number;
    failedChecks: number;
    warningChecks: number;
    overallStatus: 'secure' | 'warning' | 'insecure';
    securityScore: number;
  }> {
    const checks = await this.verifyFileStorageSecurity();
    const totalChecks = checks.length;
    const passedChecks = checks.filter(c => c.status === 'pass').length;
    const failedChecks = checks.filter(c => c.status === 'fail').length;
    const warningChecks = checks.filter(c => c.status === 'warning').length;

    let overallStatus: 'secure' | 'warning' | 'insecure' = 'secure';
    if (failedChecks > 0) {
      overallStatus = 'insecure';
    } else if (warningChecks > 0) {
      overallStatus = 'warning';
    }

    const securityScore = Math.round((passedChecks / totalChecks) * 100);

    return {
      totalChecks,
      passedChecks,
      failedChecks,
      warningChecks,
      overallStatus,
      securityScore,
    };
  }

  // Generate security report
  async generateSecurityReport(): Promise<{
    timestamp: number;
    summary: any;
    checks: FileSecurityCheck[];
    recommendations: string[];
  }> {
    const checks = await this.verifyFileStorageSecurity();
    const summary = await this.getSecuritySummary();
    
    const recommendations: string[] = [];
    
    // Generate recommendations based on failed checks
    checks.forEach(check => {
      if (check.status === 'fail') {
        switch (check.name) {
          case 'File Encryption':
            recommendations.push('Enable file encryption and configure encryption key');
            break;
          case 'File Access Control':
            recommendations.push('Enable file access control');
            break;
          case 'File Audit Logging':
            recommendations.push('Enable file audit logging');
            break;
          case 'File Content Validation':
            recommendations.push('Enable file content validation');
            break;
          case 'File Size Validation':
            recommendations.push('Configure maximum file size limit');
            break;
          case 'File Type Validation':
            recommendations.push('Configure allowed file types');
            break;
          default:
            recommendations.push(`Address security issue: ${check.name}`);
        }
      }
    });

    return {
      timestamp: Date.now(),
      summary,
      checks,
      recommendations,
    };
  }
}

// Singleton instance
let fileStorageSecurityVerifier: FileStorageSecurityVerifier | null = null;

export function getFileStorageSecurityVerifier(config?: Partial<FileStorageConfig>): FileStorageSecurityVerifier {
  if (!fileStorageSecurityVerifier) {
    fileStorageSecurityVerifier = new FileStorageSecurityVerifier(config);
  }
  return fileStorageSecurityVerifier;
}

export function initializeFileStorageSecurityVerifier(config?: Partial<FileStorageConfig>): FileStorageSecurityVerifier {
  fileStorageSecurityVerifier = new FileStorageSecurityVerifier(config);
  return fileStorageSecurityVerifier;
}

export function destroyFileStorageSecurityVerifier(): void {
  fileStorageSecurityVerifier = null;
}

// Convenience functions
export async function verifyFileStorageSecurity(): Promise<FileSecurityCheck[]> {
  return getFileStorageSecurityVerifier().verifyFileStorageSecurity();
}

export function validateFileUpload(file: {
  name: string;
  size: number;
  type: string;
  content?: Buffer;
}): FileUploadSecurity {
  return getFileStorageSecurityVerifier().validateFileUpload(file);
}

export function getFileStorageSecurity(): FileStorageSecurity {
  return getFileStorageSecurityVerifier().getFileStorageSecurity();
}

export async function getFileStorageSecuritySummary() {
  return getFileStorageSecurityVerifier().getSecuritySummary();
}

export async function generateFileStorageSecurityReport() {
  return getFileStorageSecurityVerifier().generateSecurityReport();
}
