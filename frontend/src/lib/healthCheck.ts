// Health check endpoints for monitoring and load balancing

export interface HealthCheck {
  name: string;
  status: 'healthy' | 'degraded' | 'unhealthy';
  message?: string;
  timestamp: number;
  responseTime?: number;
  details?: Record<string, any>;
}

export interface HealthCheckConfig {
  timeout: number;
  interval: number;
  retries: number;
  enableDetailedChecks: boolean;
}

export interface ServiceHealth {
  name: string;
  status: 'healthy' | 'degraded' | 'unhealthy';
  lastCheck: number;
  responseTime: number;
  error?: string;
  details?: Record<string, any>;
}

class HealthChecker {
  private checks: Map<string, () => Promise<HealthCheck>> = new Map();
  private serviceHealth: Map<string, ServiceHealth> = new Map();
  private config: HealthCheckConfig;
  private intervalId: NodeJS.Timeout | null = null;

  constructor(config: Partial<HealthCheckConfig> = {}) {
    this.config = {
      timeout: 5000, // 5 seconds
      interval: 30000, // 30 seconds
      retries: 3,
      enableDetailedChecks: true,
      ...config,
    };

    this.initializeDefaultChecks();
  }

  // Initialize default health checks
  private initializeDefaultChecks(): void {
    // Database health check
    this.registerCheck('database', async () => {
      const startTime = Date.now();
      try {
        // Simulate database check
        await new Promise(resolve => setTimeout(resolve, 100));
        
        return {
          name: 'database',
          status: 'healthy',
          timestamp: Date.now(),
          responseTime: Date.now() - startTime,
          details: {
            connections: 10,
            maxConnections: 100,
            queryTime: 50,
          },
        };
      } catch (error) {
        return {
          name: 'database',
          status: 'unhealthy',
          message: error instanceof Error ? error.message : 'Database connection failed',
          timestamp: Date.now(),
          responseTime: Date.now() - startTime,
        };
      }
    });

    // Redis health check
    this.registerCheck('redis', async () => {
      const startTime = Date.now();
      try {
        // Simulate Redis check
        await new Promise(resolve => setTimeout(resolve, 50));
        
        return {
          name: 'redis',
          status: 'healthy',
          timestamp: Date.now(),
          responseTime: Date.now() - startTime,
          details: {
            memory: '512MB',
            connections: 5,
            uptime: '24h',
          },
        };
      } catch (error) {
        return {
          name: 'redis',
          status: 'unhealthy',
          message: error instanceof Error ? error.message : 'Redis connection failed',
          timestamp: Date.now(),
          responseTime: Date.now() - startTime,
        };
      }
    });

    // API health check
    this.registerCheck('api', async () => {
      const startTime = Date.now();
      try {
        // Simulate API check
        await new Promise(resolve => setTimeout(resolve, 200));
        
        return {
          name: 'api',
          status: 'healthy',
          timestamp: Date.now(),
          responseTime: Date.now() - startTime,
          details: {
            version: '1.0.0',
            uptime: '48h',
            requests: 10000,
          },
        };
      } catch (error) {
        return {
          name: 'api',
          status: 'unhealthy',
          message: error instanceof Error ? error.message : 'API check failed',
          timestamp: Date.now(),
          responseTime: Date.now() - startTime,
        };
      }
    });

    // Disk space health check
    this.registerCheck('disk', async () => {
      const startTime = Date.now();
      try {
        // Simulate disk check
        await new Promise(resolve => setTimeout(resolve, 30));
        
        return {
          name: 'disk',
          status: 'healthy',
          timestamp: Date.now(),
          responseTime: Date.now() - startTime,
          details: {
            total: '500GB',
            used: '250GB',
            available: '250GB',
            usage: '50%',
          },
        };
      } catch (error) {
        return {
          name: 'disk',
          status: 'unhealthy',
          message: error instanceof Error ? error.message : 'Disk check failed',
          timestamp: Date.now(),
          responseTime: Date.now() - startTime,
        };
      }
    });

    // Memory health check
    this.registerCheck('memory', async () => {
      const startTime = Date.now();
      try {
        // Simulate memory check
        await new Promise(resolve => setTimeout(resolve, 20));
        
        return {
          name: 'memory',
          status: 'healthy',
          timestamp: Date.now(),
          responseTime: Date.now() - startTime,
          details: {
            total: '8GB',
            used: '4GB',
            available: '4GB',
            usage: '50%',
          },
        };
      } catch (error) {
        return {
          name: 'memory',
          status: 'unhealthy',
          message: error instanceof Error ? error.message : 'Memory check failed',
          timestamp: Date.now(),
          responseTime: Date.now() - startTime,
        };
      }
    });
  }

  // Register health check
  registerCheck(name: string, checkFn: () => Promise<HealthCheck>): void {
    this.checks.set(name, checkFn);
  }

  // Unregister health check
  unregisterCheck(name: string): boolean {
    return this.checks.delete(name);
  }

  // Run health check
  async runHealthCheck(name?: string): Promise<HealthCheck | HealthCheck[]> {
    if (name) {
      const checkFn = this.checks.get(name);
      if (!checkFn) {
        throw new Error(`Health check '${name}' not found`);
      }
      return checkFn();
    }

    const results: HealthCheck[] = [];
    for (const [checkName, checkFn] of this.checks.entries()) {
      try {
        const result = await checkFn();
        results.push(result);
        this.updateServiceHealth(checkName, result);
      } catch (error) {
        const errorResult: HealthCheck = {
          name: checkName,
          status: 'unhealthy',
          message: error instanceof Error ? error.message : 'Health check failed',
          timestamp: Date.now(),
        };
        results.push(errorResult);
        this.updateServiceHealth(checkName, errorResult);
      }
    }

    return results;
  }

  // Update service health
  private updateServiceHealth(name: string, check: HealthCheck): void {
    this.serviceHealth.set(name, {
      name,
      status: check.status,
      lastCheck: check.timestamp,
      responseTime: check.responseTime || 0,
      error: check.message,
      details: check.details,
    });
  }

  // Get service health
  getServiceHealth(name?: string): ServiceHealth | ServiceHealth[] {
    if (name) {
      const health = this.serviceHealth.get(name);
      if (!health) {
        throw new Error(`Service health '${name}' not found`);
      }
      return health;
    }

    return Array.from(this.serviceHealth.values());
  }

  // Get overall health status
  getOverallHealth(): {
    status: 'healthy' | 'degraded' | 'unhealthy';
    services: ServiceHealth[];
    timestamp: number;
  } {
    const services = Array.from(this.serviceHealth.values());
    
    let overallStatus: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';
    
    for (const service of services) {
      if (service.status === 'unhealthy') {
        overallStatus = 'unhealthy';
        break;
      } else if (service.status === 'degraded') {
        overallStatus = 'degraded';
      }
    }

    return {
      status: overallStatus,
      services,
      timestamp: Date.now(),
    };
  }

  // Start periodic health checks
  startPeriodicChecks(): void {
    if (this.intervalId) return;

    this.intervalId = setInterval(async () => {
      await this.runHealthCheck();
    }, this.config.interval);
  }

  // Stop periodic health checks
  stopPeriodicChecks(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  // Get health check statistics
  getStatistics(): {
    totalChecks: number;
    healthyServices: number;
    degradedServices: number;
    unhealthyServices: number;
    averageResponseTime: number;
  } {
    const services = Array.from(this.serviceHealth.values());
    const totalChecks = services.length;
    const healthyServices = services.filter(s => s.status === 'healthy').length;
    const degradedServices = services.filter(s => s.status === 'degraded').length;
    const unhealthyServices = services.filter(s => s.status === 'unhealthy').length;
    const averageResponseTime = services.reduce((sum, s) => sum + s.responseTime, 0) / totalChecks;

    return {
      totalChecks,
      healthyServices,
      degradedServices,
      unhealthyServices,
      averageResponseTime,
    };
  }
}

// Singleton instance
let healthChecker: HealthChecker | null = null;

export function getHealthChecker(config?: Partial<HealthCheckConfig>): HealthChecker {
  if (!healthChecker) {
    healthChecker = new HealthChecker(config);
  }
  return healthChecker;
}

export function initializeHealthChecker(config?: Partial<HealthCheckConfig>): HealthChecker {
  healthChecker = new HealthChecker(config);
  return healthChecker;
}

export function destroyHealthChecker(): void {
  if (healthChecker) {
    healthChecker.stopPeriodicChecks();
    healthChecker = null;
  }
}

// Convenience functions
export function registerHealthCheck(name: string, checkFn: () => Promise<HealthCheck>): void {
  getHealthChecker().registerCheck(name, checkFn);
}

export function unregisterHealthCheck(name: string): boolean {
  return getHealthChecker().unregisterCheck(name);
}

export async function runHealthCheck(name?: string): Promise<HealthCheck | HealthCheck[]> {
  return getHealthChecker().runHealthCheck(name);
}

export function getServiceHealth(name?: string): ServiceHealth | ServiceHealth[] {
  return getHealthChecker().getServiceHealth(name);
}

export function getOverallHealth() {
  return getHealthChecker().getOverallHealth();
}

export function startPeriodicHealthChecks(): void {
  getHealthChecker().startPeriodicChecks();
}

export function stopPeriodicHealthChecks(): void {
  getHealthChecker().stopPeriodicChecks();
}

export function getHealthStatistics() {
  return getHealthChecker().getStatistics();
}
