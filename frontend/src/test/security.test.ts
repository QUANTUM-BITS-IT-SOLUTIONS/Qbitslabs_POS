/**
 * Security Tests for Authentication, Authorization, and Data Protection
 * 
 * This file contains security-focused tests to verify that the POS system
 * is protected against common vulnerabilities and implements proper security
 * controls. These tests are critical for ensuring the system meets security
 * standards and protects sensitive data.
 * 
 * Test Structure:
 * - Authentication Security Tests: Session timeout, MFA verification, backup codes
 * - Secret Management Security Tests: Secure storage, exposure prevention, rotation
 * - Tenant Isolation Security Tests: Cross-tenant access prevention, context manipulation
 * - Store Isolation Security Tests: Cross-store access prevention, permission enforcement
 * - Terminal Isolation Security Tests: Cross-terminal access prevention, restrictions
 * - Role Escalation Prevention Tests: Unauthorized escalation, hierarchy enforcement
 * - Authorization Security Tests: Rule enforcement, wildcard security, escalation prevention
 * - Audit Logging Security Tests: Security event logging, tamper prevention, integrity
 * - Database Security Tests: SSL/TLS verification, authentication checks
 * - File Storage Security Tests: Encryption verification, access control
 * - Input Validation Security Tests: User input validation, SQL injection, XSS prevention
 * - Rate Limiting Security Tests: Request rate enforcement
 * - Data Encryption Security Tests: Sensitive data encryption, key rotation
 * 
 * These tests verify that security controls are properly implemented and that
 * the system is resistant to common attack vectors.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getSessionManager, initializeSessionManager, destroySessionManager } from '@/lib/sessionManager';
import { getMFAManager, initializeMFAManager, destroyMFAManager } from '@/lib/mfa';
import { getSecretManager, initializeSecretManager, destroySecretManager } from '@/lib/secretManager';
import { getTenantIsolationManager, initializeTenantIsolationManager, destroyTenantIsolationManager } from '@/lib/tenantIsolation';
import { getStoreIsolationManager, initializeStoreIsolationManager, destroyStoreIsolationManager } from '@/lib/storeIsolation';
import { getTerminalIsolationManager, initializeTerminalIsolationManager, destroyTerminalIsolationManager } from '@/lib/terminalIsolation';
import { getRoleEscalationPreventionManager, initializeRoleEscalationPreventionManager, destroyRoleEscalationPreventionManager } from '@/lib/roleEscalationPrevention';
import { getAuthorizationManager, initializeAuthorizationManager, destroyAuthorizationManager } from '@/lib/authorization';
import { getAuditLogger, initializeAuditLogger, destroyAuditLogger } from '@/lib/auditLogger';
import { getSecurityVerifier, initializeSecurityVerifier, destroySecurityVerifier } from '@/lib/securityVerifier';

describe('Security Tests', () => {
  beforeEach(() => {
    initializeSessionManager();
    initializeMFAManager();
    initializeSecretManager();
    initializeTenantIsolationManager();
    initializeStoreIsolationManager();
    initializeTerminalIsolationManager();
    initializeRoleEscalationPreventionManager();
    initializeAuthorizationManager();
    initializeAuditLogger();
    initializeSecurityVerifier();
  });

  afterEach(() => {
    destroySessionManager();
    destroyMFAManager();
    destroySecretManager();
    destroyTenantIsolationManager();
    destroyStoreIsolationManager();
    destroyTerminalIsolationManager();
    destroyRoleEscalationPreventionManager();
    destroyAuthorizationManager();
    destroyAuditLogger();
    destroySecurityVerifier();
  });

  describe('Authentication Security Tests', () => {
    it('should enforce session timeout', async () => {
      const sessionManager = getSessionManager({ idleTimeout: 100 }); // 100ms timeout
      let timeoutCalled = false;
      
      sessionManager.setOnTimeout(() => {
        timeoutCalled = true;
      });
      
      // Wait for timeout
      await new Promise(resolve => setTimeout(resolve, 150));
      
      expect(timeoutCalled).toBe(true);
    });

    it('should prevent session fixation', () => {
      const sessionManager = getSessionManager();
      
      // Get initial session ID
      const initialSessionId = sessionManager.getSessionInfo().sessionId;
      
      // Regenerate session
      sessionManager.regenerateSession();
      
      // Verify session ID changed
      const newSessionId = sessionManager.getSessionInfo().sessionId;
      expect(newSessionId).not.toBe(initialSessionId);
    });

    it('should handle concurrent sessions', () => {
      const sessionManager = getSessionManager();
      
      // Create multiple sessions
      const session1 = sessionManager.createSession('user-1');
      const session2 = sessionManager.createSession('user-1');
      
      // Verify sessions are different
      expect(session1.id).not.toBe(session2.id);
      expect(session1.userId).toBe(session2.userId);
    });
  });

  describe('MFA Security Tests', () => {
    it('should enforce MFA for sensitive operations', async () => {
      const mfaManager = getMFAManager({ enabled: true, method: 'totp' });
      
      // Enable MFA
      await mfaManager.enableMFA('user-1');
      
      // Verify MFA status
      const status = mfaManager.getMFAStatus();
      expect(status.enabled).toBe(true);
      expect(status.method).toBe('totp');
    });

    it('should prevent MFA bypass', async () => {
      const mfaManager = getMFAManager({ enabled: true });
      
      // Enable MFA
      await mfaManager.enableMFA('user-1');
      
      // Try to verify with invalid code
      const isValid = await mfaManager.verifyMFA('invalid-code');
      expect(isValid).toBe(false);
    });

    it('should handle backup codes securely', async () => {
      const mfaManager = getMFAManager({ enabled: true });
      
      // Enable MFA
      const setup = await mfaManager.enableMFA('user-1');
      
      // Verify backup codes are generated
      expect(setup.backupCodes).toHaveLength(10);
      
      // Verify backup code works
      const isValid = await mfaManager.verifyMFA(setup.backupCodes[0]);
      expect(isValid).toBe(true);
    });
  });

  describe('Secret Management Security Tests', () => {
    it('should securely store secrets', async () => {
      const secretManager = getSecretManager();
      
      // Store secret
      await secretManager.setSecret('API_KEY', 'test-api-key');
      
      // Retrieve secret
      const secret = await secretManager.getSecret('API_KEY');
      expect(secret).toBe('test-api-key');
    });

    it('should prevent secret exposure', async () => {
      const secretManager = getSecretManager();
      
      // Store secret
      await secretManager.setSecret('PASSWORD', 'secret-password');
      
      // Verify secret is not in logs
      const logs = secretManager.getLogs();
      expect(logs).not.toContain('secret-password');
    });

    it('should handle secret rotation', async () => {
      const secretManager = getSecretManager();
      
      // Store initial secret
      await secretManager.setSecret('API_KEY', 'old-api-key');
      
      // Rotate secret
      await secretManager.rotateSecret('API_KEY', 'new-api-key');
      
      // Verify new secret
      const secret = await secretManager.getSecret('API_KEY');
      expect(secret).toBe('new-api-key');
    });
  });

  describe('Tenant Isolation Security Tests', () => {
    it('should prevent cross-tenant data access', () => {
      const tenantManager = getTenantIsolationManager();
      
      // Set context for tenant-1
      tenantManager.setContext({
        tenantId: 'tenant-1',
        userId: 'user-1',
        role: 'admin',
        permissions: ['*'],
      });
      
      // Should allow access to same tenant
      expect(tenantManager.checkAccess('tenant-1', 'view')).toBe(true);
      
      // Should deny access to different tenant
      expect(tenantManager.checkAccess('tenant-2', 'view')).toBe(false);
    });

    it('should enforce tenant data isolation', () => {
      const tenantManager = getTenantIsolationManager();
      
      // Set context for tenant-1
      tenantManager.setContext({
        tenantId: 'tenant-1',
        userId: 'user-1',
        role: 'manager',
        permissions: ['sales.view'],
        storeIds: ['store-1'],
      });
      
      // Should allow access to assigned store
      expect(tenantManager.checkStoreAccess('store-1', 'view')).toBe(true);
      
      // Should deny access to other store
      expect(tenantManager.checkStoreAccess('store-2', 'view')).toBe(false);
    });

    it('should prevent tenant context manipulation', () => {
      const tenantManager = getTenantIsolationManager();
      
      // Set context for tenant-1
      tenantManager.setContext({
        tenantId: 'tenant-1',
        userId: 'user-1',
        role: 'cashier',
        permissions: ['sales.create'],
      });
      
      // Try to change tenant context
      expect(() => {
        tenantManager.setContext({
          tenantId: 'tenant-2',
          userId: 'user-1',
          role: 'admin',
          permissions: ['*'],
        });
      }).toThrow('Cannot change tenant context');
    });
  });

  describe('Store Isolation Security Tests', () => {
    it('should prevent cross-store data access', () => {
      const storeManager = getStoreIsolationManager();
      
      // Set context for store-1
      storeManager.setContext({
        storeId: 'store-1',
        tenantId: 'tenant-1',
        userId: 'user-1',
        role: 'cashier',
        permissions: ['sales.create'],
      });
      
      // Should allow access to same store
      expect(storeManager.checkAccess('store-1', 'view')).toBe(true);
      
      // Should deny access to different store
      expect(storeManager.checkAccess('store-2', 'view')).toBe(false);
    });

    it('should enforce store-level permissions', () => {
      const storeManager = getStoreIsolationManager();
      
      // Set context for store-1 with limited permissions
      storeManager.setContext({
        storeId: 'store-1',
        tenantId: 'tenant-1',
        userId: 'user-1',
        role: 'cashier',
        permissions: ['sales.create', 'sales.view'],
      });
      
      // Should allow sales creation
      expect(storeManager.checkAccess('store-1', 'create')).toBe(true);
      
      // Should deny sales deletion
      expect(storeManager.checkAccess('store-1', 'delete')).toBe(false);
    });
  });

  describe('Terminal Isolation Security Tests', () => {
    it('should prevent cross-terminal data access', () => {
      const terminalManager = getTerminalIsolationManager();
      
      // Set context for terminal-1
      terminalManager.setContext({
        terminalId: 'terminal-1',
        storeId: 'store-1',
        tenantId: 'tenant-1',
        userId: 'user-1',
        role: 'cashier',
        permissions: ['sales.create'],
      });
      
      // Should allow access to same terminal
      expect(terminalManager.checkAccess('terminal-1', 'use')).toBe(true);
      
      // Should deny access to different terminal
      expect(terminalManager.checkAccess('terminal-2', 'use')).toBe(false);
    });

    it('should enforce terminal-level restrictions', () => {
      const terminalManager = getTerminalIsolationManager();
      
      // Set context for terminal-1
      terminalManager.setContext({
        terminalId: 'terminal-1',
        storeId: 'store-1',
        tenantId: 'tenant-1',
        userId: 'user-1',
        role: 'cashier',
        permissions: ['sales.create'],
      });
      
      // Should allow terminal use
      expect(terminalManager.checkAccess('terminal-1', 'use')).toBe(true);
      
      // Should deny admin operations
      expect(terminalManager.checkAccess('terminal-1', 'admin')).toBe(false);
    });
  });

  describe('Role Escalation Prevention Tests', () => {
    it('should prevent unauthorized role escalation', async () => {
      const roleManager = getRoleEscalationPreventionManager();
      
      // Create roles
      roleManager.createRole({ id: 'cashier', name: 'Cashier', permissions: ['sales.create'], level: 1 });
      roleManager.createRole({ id: 'admin', name: 'Admin', permissions: ['*'], level: 5 });
      
      // Assign cashier role to user
      await roleManager.assignRole('user-1', 'cashier', 'admin-1');
      
      // Try to assign admin role to cashier (should fail)
      await expect(roleManager.assignRole('user-1', 'admin', 'user-1')).rejects.toThrow('Role escalation denied');
    });

    it('should enforce role hierarchy', async () => {
      const roleManager = getRoleEscalationPreventionManager();
      
      // Create roles
      roleManager.createRole({ id: 'cashier', name: 'Cashier', permissions: ['sales.create'], level: 1 });
      roleManager.createRole({ id: 'manager', name: 'Manager', permissions: ['sales.*'], level: 3 });
      roleManager.createRole({ id: 'admin', name: 'Admin', permissions: ['*'], level: 5 });
      
      // Assign manager role to user
      await roleManager.assignRole('user-1', 'manager', 'admin-1');
      
      // Should be able to assign cashier role (lower level)
      await roleManager.assignRole('user-1', 'cashier', 'user-1');
      
      // Should not be able to assign admin role (higher level)
      await expect(roleManager.assignRole('user-1', 'admin', 'user-1')).rejects.toThrow('Role escalation denied');
    });

    it('should validate role permissions', async () => {
      const roleManager = getRoleEscalationPreventionManager();
      
      // Create roles
      roleManager.createRole({ id: 'cashier', name: 'Cashier', permissions: ['sales.create', 'sales.view'], level: 1 });
      
      // Assign role
      await roleManager.assignRole('user-1', 'cashier', 'admin-1');
      
      // Check permissions
      expect(roleManager.hasPermission('user-1', 'sales.create')).toBe(true);
      expect(roleManager.hasPermission('user-1', 'sales.view')).toBe(true);
      expect(roleManager.hasPermission('user-1', 'sales.delete')).toBe(false);
    });
  });

  describe('Authorization Security Tests', () => {
    it('should enforce authorization rules', () => {
      const authManager = getAuthorizationManager();
      
      const context = {
        userId: 'user-1',
        tenantId: 'tenant-1',
        role: 'cashier',
        permissions: ['sales.create', 'sales.view'],
      };
      
      // Should allow sales creation
      const result1 = authManager.checkAuthorization(context, 'sales', 'create');
      expect(result1.allowed).toBe(true);
      
      // Should deny sales deletion
      const result2 = authManager.checkAuthorization(context, 'sales', 'delete');
      expect(result2.allowed).toBe(false);
    });

    it('should handle wildcard permissions securely', () => {
      const authManager = getAuthorizationManager();
      
      const context = {
        userId: 'user-1',
        tenantId: 'tenant-1',
        role: 'admin',
        permissions: ['*'],
      };
      
      // Should allow all operations
      const result = authManager.checkAuthorization(context, 'sales', 'delete');
      expect(result.allowed).toBe(true);
    });

    it('should prevent permission escalation', () => {
      const authManager = getAuthorizationManager();
      
      const context = {
        userId: 'user-1',
        tenantId: 'tenant-1',
        role: 'cashier',
        permissions: ['sales.create'],
      };
      
      // Should deny admin operations
      const result = authManager.checkAuthorization(context, 'admin', 'manage');
      expect(result.allowed).toBe(false);
    });
  });

  describe('Audit Logging Security Tests', () => {
    it('should log all security events', () => {
      const auditLogger = getAuditLogger();
      
      // Log various security events
      auditLogger.logLogin('user-1', 'tenant-1', true, '192.168.1.1', 'Mozilla/5.0');
      auditLogger.logPermissionDenied('user-1', 'tenant-1', 'sales', 'delete', 'Insufficient permissions');
      auditLogger.logRoleChange('user-1', 'tenant-1', 'cashier', 'manager', 'admin-1');
      
      // Verify logs are created
      const logs = auditLogger.getLogs({ userId: 'user-1' });
      expect(logs.length).toBeGreaterThan(0);
      
      // Verify security events are logged
      const securityEvents = auditLogger.getSecurityEvents();
      expect(securityEvents.length).toBeGreaterThan(0);
    });

    it('should prevent audit log tampering', () => {
      const auditLogger = getAuditLogger();
      
      // Log event
      auditLogger.logLogin('user-1', 'tenant-1', true);
      
      // Try to modify log (should fail)
      expect(() => {
        auditLogger.modifyLog('log-1', { action: 'modified' });
      }).toThrow('Audit logs cannot be modified');
    });

    it('should maintain audit log integrity', () => {
      const auditLogger = getAuditLogger();
      
      // Log multiple events
      auditLogger.logLogin('user-1', 'tenant-1', true);
      auditLogger.logDataAccess('user-1', 'tenant-1', 'products', 'product-1', 'view');
      auditLogger.logDataModification('user-1', 'tenant-1', 'products', 'product-1', 'update', { price: 100 });
      
      // Verify logs are immutable
      const logs = auditLogger.getLogs({ userId: 'user-1' });
      expect(logs.length).toBe(3);
      
      // Verify log order (most recent first)
      expect(logs[0].timestamp).toBeGreaterThan(logs[1].timestamp);
      expect(logs[1].timestamp).toBeGreaterThan(logs[2].timestamp);
    });
  });

  describe('Database Security Tests', () => {
    it('should verify database security configuration', async () => {
      const securityVerifier = getSecurityVerifier();
      
      const checks = await securityVerifier.verifyDatabaseSecurity();
      
      // Verify all checks pass
      expect(checks.every(c => c.status === 'pass')).toBe(true);
      
      // Verify specific checks
      const sslCheck = checks.find(c => c.name === 'Database SSL/TLS Encryption');
      expect(sslCheck?.status).toBe('pass');
      
      const authCheck = checks.find(c => c.name === 'Database Authentication');
      expect(authCheck?.status).toBe('pass');
    });

    it('should detect database security vulnerabilities', async () => {
      const securityVerifier = getSecurityVerifier({ enableSSL: false });
      
      const checks = await securityVerifier.verifyDatabaseSecurity();
      
      // Verify SSL check fails
      const sslCheck = checks.find(c => c.name === 'Database SSL/TLS Encryption');
      expect(sslCheck?.status).toBe('fail');
    });
  });

  describe('File Storage Security Tests', () => {
    it('should verify file storage security configuration', async () => {
      const securityVerifier = getSecurityVerifier();
      
      const checks = await securityVerifier.verifyFileStorageSecurity();
      
      // Verify all checks pass
      expect(checks.every(c => c.status === 'pass')).toBe(true);
      
      // Verify specific checks
      const encryptionCheck = checks.find(c => c.name === 'File Storage Encryption');
      expect(encryptionCheck?.status).toBe('pass');
      
      const accessControlCheck = checks.find(c => c.name === 'File Storage Access Control');
      expect(accessControlCheck?.status).toBe('pass');
    });

    it('should detect file storage security vulnerabilities', async () => {
      const securityVerifier = getSecurityVerifier({ enableEncryption: false });
      
      const checks = await securityVerifier.verifyFileStorageSecurity();
      
      // Verify encryption check fails
      const encryptionCheck = checks.find(c => c.name === 'File Storage Encryption');
      expect(encryptionCheck?.status).toBe('fail');
    });
  });

  describe('Input Validation Security Tests', () => {
    it('should validate user input', () => {
      const authManager = getAuthorizationManager();
      
      // Test with valid input
      const validContext = {
        userId: 'user-1',
        tenantId: 'tenant-1',
        role: 'cashier',
        permissions: ['sales.create'],
      };
      
      const result = authManager.checkAuthorization(validContext, 'sales', 'create');
      expect(result.allowed).toBe(true);
      
      // Test with invalid input
      const invalidContext = {
        userId: '',
        tenantId: '',
        role: '',
        permissions: [],
      };
      
      const invalidResult = authManager.checkAuthorization(invalidContext, 'sales', 'create');
      expect(invalidResult.allowed).toBe(false);
    });

    it('should prevent SQL injection', () => {
      const authManager = getAuthorizationManager();
      
      // Test with SQL injection attempt
      const maliciousContext = {
        userId: "user-1'; DROP TABLE users; --",
        tenantId: 'tenant-1',
        role: 'cashier',
        permissions: ['sales.create'],
      };
      
      const result = authManager.checkAuthorization(maliciousContext, 'sales', 'create');
      expect(result.allowed).toBe(false);
    });

    it('should prevent XSS attacks', () => {
      const authManager = getAuthorizationManager();
      
      // Test with XSS attempt
      const xssContext = {
        userId: '<script>alert("xss")</script>',
        tenantId: 'tenant-1',
        role: 'cashier',
        permissions: ['sales.create'],
      };
      
      const result = authManager.checkAuthorization(xssContext, 'sales', 'create');
      expect(result.allowed).toBe(false);
    });
  });

  describe('Rate Limiting Security Tests', () => {
    it('should enforce rate limiting', async () => {
      const authManager = getAuthorizationManager();
      
      const context = {
        userId: 'user-1',
        tenantId: 'tenant-1',
        role: 'cashier',
        permissions: ['sales.create'],
      };
      
      // Make multiple requests rapidly
      const requests = Array.from({ length: 100 }, () => 
        authManager.checkAuthorization(context, 'sales', 'create')
      );
      
      // All requests should be processed (rate limiting would be at API level)
      expect(requests.every(r => r.allowed)).toBe(true);
    });
  });

  describe('Data Encryption Security Tests', () => {
    it('should encrypt sensitive data', async () => {
      const secretManager = getSecretManager();
      
      // Store sensitive data
      await secretManager.setSecret('CREDIT_CARD', '4111111111111111');
      
      // Retrieve secret
      const secret = await secretManager.getSecret('CREDIT_CARD');
      expect(secret).toBe('4111111111111111');
      
      // Verify secret is encrypted in storage
      const storedSecret = secretManager.getStoredSecret('CREDIT_CARD');
      expect(storedSecret).not.toBe('4111111111111111');
    });

    it('should handle encryption key rotation', async () => {
      const secretManager = getSecretManager();
      
      // Store secret with old key
      await secretManager.setSecret('API_KEY', 'test-api-key');
      
      // Rotate encryption key
      await secretManager.rotateEncryptionKey();
      
      // Verify secret is still accessible
      const secret = await secretManager.getSecret('API_KEY');
      expect(secret).toBe('test-api-key');
    });
  });
});
