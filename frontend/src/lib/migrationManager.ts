// Database migration strategy for schema changes

export interface Migration {
  id: string;
  name: string;
  version: number;
  description: string;
  up: string;
  down: string;
  timestamp: number;
  executed: boolean;
  executedAt?: number;
  rollbackAt?: number;
}

export interface MigrationConfig {
  migrationsPath: string;
  autoMigrate: boolean;
  dryRun: boolean;
  backupBeforeMigration: boolean;
}

export interface MigrationResult {
  success: boolean;
  migrationId: string;
  error?: string;
  duration?: number;
  affectedRows?: number;
}

class MigrationManager {
  private migrations: Map<string, Migration> = new Map();
  private config: MigrationConfig;
  private currentVersion: number = 0;

  constructor(config: Partial<MigrationConfig> = {}) {
    this.config = {
      migrationsPath: './migrations',
      autoMigrate: false,
      dryRun: false,
      backupBeforeMigration: true,
      ...config,
    };

    this.loadMigrations();
  }

  // Load migrations from file system
  private loadMigrations(): void {
    // In production, this would load from file system
    // For now, we'll use predefined migrations
    const defaultMigrations: Migration[] = [
      {
        id: '001_initial_schema',
        name: 'Initial Schema',
        version: 1,
        description: 'Create initial database schema',
        up: `
          CREATE TABLE users (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            email VARCHAR(255) UNIQUE NOT NULL,
            password_hash VARCHAR(255) NOT NULL,
            name VARCHAR(255) NOT NULL,
            role VARCHAR(50) NOT NULL,
            tenant_id UUID NOT NULL,
            store_id UUID,
            terminal_id UUID,
            created_at TIMESTAMP DEFAULT NOW(),
            updated_at TIMESTAMP DEFAULT NOW()
          );
          
          CREATE TABLE products (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            name VARCHAR(255) NOT NULL,
            sku VARCHAR(100) UNIQUE NOT NULL,
            price DECIMAL(10,2) NOT NULL,
            cost DECIMAL(10,2) NOT NULL,
            stock_quantity INTEGER DEFAULT 0,
            tenant_id UUID NOT NULL,
            store_id UUID NOT NULL,
            created_at TIMESTAMP DEFAULT NOW(),
            updated_at TIMESTAMP DEFAULT NOW()
          );
          
          CREATE TABLE sales (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            customer_id UUID,
            cashier_id UUID NOT NULL,
            store_id UUID NOT NULL,
            terminal_id UUID NOT NULL,
            total_amount DECIMAL(10,2) NOT NULL,
            payment_method VARCHAR(50) NOT NULL,
            status VARCHAR(50) NOT NULL,
            created_at TIMESTAMP DEFAULT NOW(),
            updated_at TIMESTAMP DEFAULT NOW()
          );
        `,
        down: `
          DROP TABLE IF EXISTS sales;
          DROP TABLE IF EXISTS products;
          DROP TABLE IF EXISTS users;
        `,
        timestamp: Date.now(),
        executed: false,
      },
      {
        id: '002_add_indexes',
        name: 'Add Performance Indexes',
        version: 2,
        description: 'Add indexes for better query performance',
        up: `
          CREATE INDEX idx_users_email ON users(email);
          CREATE INDEX idx_users_tenant_id ON users(tenant_id);
          CREATE INDEX idx_products_sku ON products(sku);
          CREATE INDEX idx_products_tenant_id ON products(tenant_id);
          CREATE INDEX idx_sales_created_at ON sales(created_at);
          CREATE INDEX idx_sales_store_id ON sales(store_id);
        `,
        down: `
          DROP INDEX IF EXISTS idx_users_email;
          DROP INDEX IF EXISTS idx_users_tenant_id;
          DROP INDEX IF EXISTS idx_products_sku;
          DROP INDEX IF EXISTS idx_products_tenant_id;
          DROP INDEX IF EXISTS idx_sales_created_at;
          DROP INDEX IF EXISTS idx_sales_store_id;
        `,
        timestamp: Date.now(),
        executed: false,
      },
      {
        id: '003_add_audit_tables',
        name: 'Add Audit Tables',
        version: 3,
        description: 'Add audit logging tables',
        up: `
          CREATE TABLE audit_logs (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID NOT NULL,
            tenant_id UUID NOT NULL,
            action VARCHAR(100) NOT NULL,
            resource VARCHAR(100) NOT NULL,
            resource_id UUID,
            details JSONB,
            ip_address INET,
            user_agent TEXT,
            created_at TIMESTAMP DEFAULT NOW()
          );
          
          CREATE TABLE security_events (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            event_type VARCHAR(50) NOT NULL,
            severity VARCHAR(20) NOT NULL,
            description TEXT NOT NULL,
            user_id UUID,
            tenant_id UUID,
            metadata JSONB,
            created_at TIMESTAMP DEFAULT NOW()
          );
        `,
        down: `
          DROP TABLE IF EXISTS security_events;
          DROP TABLE IF EXISTS audit_logs;
        `,
        timestamp: Date.now(),
        executed: false,
      },
    ];

    defaultMigrations.forEach(migration => {
      this.migrations.set(migration.id, migration);
    });

    // Set current version to highest executed migration
    const executedMigrations = Array.from(this.migrations.values())
      .filter(m => m.executed)
      .sort((a, b) => b.version - a.version);
    
    this.currentVersion = executedMigrations.length > 0 ? executedMigrations[0].version : 0;
  }

  // Get all migrations
  getMigrations(): Migration[] {
    return Array.from(this.migrations.values()).sort((a, b) => a.version - b.version);
  }

  // Get pending migrations
  getPendingMigrations(): Migration[] {
    return this.getMigrations().filter(m => !m.executed && m.version > this.currentVersion);
  }

  // Get migration by ID
  getMigration(id: string): Migration | null {
    return this.migrations.get(id) || null;
  }

  // Run migration
  async runMigration(migrationId: string): Promise<MigrationResult> {
    const migration = this.migrations.get(migrationId);
    if (!migration) {
      return {
        success: false,
        migrationId,
        error: 'Migration not found',
      };
    }

    if (migration.executed) {
      return {
        success: false,
        migrationId,
        error: 'Migration already executed',
      };
    }

    const startTime = Date.now();

    try {
      // Backup before migration if enabled
      if (this.config.backupBeforeMigration) {
        await this.createBackup();
      }

      // Execute migration
      if (!this.config.dryRun) {
        await this.executeMigration(migration);
      }

      // Mark as executed
      migration.executed = true;
      migration.executedAt = Date.now();
      this.currentVersion = Math.max(this.currentVersion, migration.version);

      return {
        success: true,
        migrationId,
        duration: Date.now() - startTime,
      };
    } catch (error) {
      return {
        success: false,
        migrationId,
        error: error instanceof Error ? error.message : 'Migration failed',
        duration: Date.now() - startTime,
      };
    }
  }

  // Execute migration SQL
  private async executeMigration(migration: Migration): Promise<void> {
    // In production, this would execute SQL against the database
    // For now, we'll simulate execution
    await new Promise(resolve => setTimeout(resolve, 100));
    
    console.log(`Executing migration: ${migration.name}`);
    console.log(`SQL: ${migration.up}`);
  }

  // Rollback migration
  async rollbackMigration(migrationId: string): Promise<MigrationResult> {
    const migration = this.migrations.get(migrationId);
    if (!migration) {
      return {
        success: false,
        migrationId,
        error: 'Migration not found',
      };
    }

    if (!migration.executed) {
      return {
        success: false,
        migrationId,
        error: 'Migration not executed',
      };
    }

    const startTime = Date.now();

    try {
      // Execute rollback
      if (!this.config.dryRun) {
        await this.executeRollback(migration);
      }

      // Mark as not executed
      migration.executed = false;
      migration.executedAt = undefined;
      migration.rollbackAt = Date.now();
      this.currentVersion = migration.version - 1;

      return {
        success: true,
        migrationId,
        duration: Date.now() - startTime,
      };
    } catch (error) {
      return {
        success: false,
        migrationId,
        error: error instanceof Error ? error.message : 'Rollback failed',
        duration: Date.now() - startTime,
      };
    }
  }

  // Execute rollback SQL
  private async executeRollback(migration: Migration): Promise<void> {
    // In production, this would execute rollback SQL
    // For now, we'll simulate execution
    await new Promise(resolve => setTimeout(resolve, 100));
    
    console.log(`Rolling back migration: ${migration.name}`);
    console.log(`SQL: ${migration.down}`);
  }

  // Run all pending migrations
  async runAllMigrations(): Promise<MigrationResult[]> {
    const pendingMigrations = this.getPendingMigrations();
    const results: MigrationResult[] = [];

    for (const migration of pendingMigrations) {
      const result = await this.runMigration(migration.id);
      results.push(result);

      if (!result.success) {
        break; // Stop on first failure
      }
    }

    return results;
  }

  // Rollback all migrations
  async rollbackAllMigrations(): Promise<MigrationResult[]> {
    const executedMigrations = this.getMigrations()
      .filter(m => m.executed)
      .sort((a, b) => b.version - a.version); // Rollback in reverse order

    const results: MigrationResult[] = [];

    for (const migration of executedMigrations) {
      const result = await this.rollbackMigration(migration.id);
      results.push(result);

      if (!result.success) {
        break; // Stop on first failure
      }
    }

    return results;
  }

  // Create backup before migration
  private async createBackup(): Promise<void> {
    // In production, this would create a database backup
    // For now, we'll simulate backup
    await new Promise(resolve => setTimeout(resolve, 500));
    console.log('Creating backup before migration...');
  }

  // Get migration status
  getStatus(): {
    currentVersion: number;
    totalMigrations: number;
    executedMigrations: number;
    pendingMigrations: number;
    lastMigration?: Migration;
  } {
    const migrations = this.getMigrations();
    const executedMigrations = migrations.filter(m => m.executed);
    const pendingMigrations = migrations.filter(m => !m.executed);
    const lastMigration = executedMigrations.sort((a, b) => b.version - a.version)[0];

    return {
      currentVersion: this.currentVersion,
      totalMigrations: migrations.length,
      executedMigrations: executedMigrations.length,
      pendingMigrations: pendingMigrations.length,
      lastMigration,
    };
  }

  // Validate migrations
  validateMigrations(): { valid: boolean; errors: string[] } {
    const errors: string[] = [];
    const migrations = this.getMigrations();

    // Check for duplicate versions
    const versions = new Set<number>();
    for (const migration of migrations) {
      if (versions.has(migration.version)) {
        errors.push(`Duplicate version: ${migration.version}`);
      }
      versions.add(migration.version);
    }

    // Check for gaps in versions
    const sortedVersions = Array.from(versions).sort((a, b) => a - b);
    for (let i = 1; i < sortedVersions.length; i++) {
      if (sortedVersions[i] !== sortedVersions[i - 1] + 1) {
        errors.push(`Version gap: ${sortedVersions[i - 1]} -> ${sortedVersions[i]}`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}

// Singleton instance
let migrationManager: MigrationManager | null = null;

export function getMigrationManager(config?: Partial<MigrationConfig>): MigrationManager {
  if (!migrationManager) {
    migrationManager = new MigrationManager(config);
  }
  return migrationManager;
}

export function initializeMigrationManager(config?: Partial<MigrationConfig>): MigrationManager {
  migrationManager = new MigrationManager(config);
  return migrationManager;
}

export function destroyMigrationManager(): void {
  migrationManager = null;
}

// Convenience functions
export function getMigrations(): Migration[] {
  return getMigrationManager().getMigrations();
}

export function getPendingMigrations(): Migration[] {
  return getMigrationManager().getPendingMigrations();
}

export function getMigration(id: string): Migration | null {
  return getMigrationManager().getMigration(id);
}

export async function runMigration(migrationId: string): Promise<MigrationResult> {
  return getMigrationManager().runMigration(migrationId);
}

export async function rollbackMigration(migrationId: string): Promise<MigrationResult> {
  return getMigrationManager().rollbackMigration(migrationId);
}

export async function runAllMigrations(): Promise<MigrationResult[]> {
  return getMigrationManager().runAllMigrations();
}

export async function rollbackAllMigrations(): Promise<MigrationResult[]> {
  return getMigrationManager().rollbackAllMigrations();
}

export function getMigrationStatus() {
  return getMigrationManager().getStatus();
}

export function validateMigrations() {
  return getMigrationManager().validateMigrations();
}
