// Performance monitoring and metrics collection

export interface PerformanceMetric {
  id: string;
  name: string;
  value: number;
  unit: string;
  timestamp: number;
  tags?: Record<string, string>;
  metadata?: Record<string, any>;
}

export interface PerformanceAlert {
  id: string;
  metricName: string;
  threshold: number;
  operator: '>' | '<' | '>=' | '<=' | '==' | '!=';
  severity: 'low' | 'medium' | 'high' | 'critical';
  enabled: boolean;
  lastTriggered?: number;
  cooldown: number;
}

export interface PerformanceConfig {
  enableMetrics: boolean;
  enableAlerts: boolean;
  metricsInterval: number;
  maxMetrics: number;
  retentionDays: number;
  alertCooldown: number;
}

export interface SystemMetrics {
  cpu: {
    usage: number;
    cores: number;
    loadAverage: number[];
  };
  memory: {
    total: number;
    used: number;
    free: number;
    usage: number;
  };
  disk: {
    total: number;
    used: number;
    free: number;
    usage: number;
  };
  network: {
    bytesIn: number;
    bytesOut: number;
    packetsIn: number;
    packetsOut: number;
  };
  process: {
    uptime: number;
    memoryUsage: number;
    cpuUsage: number;
  };
}

class PerformanceMonitor {
  private metrics: PerformanceMetric[] = [];
  private alerts: PerformanceAlert[] = [];
  private config: PerformanceConfig;
  private intervalId: NodeJS.Timeout | null = null;
  private systemMetrics: SystemMetrics | null = null;

  constructor(config: Partial<PerformanceConfig> = {}) {
    this.config = {
      enableMetrics: true,
      enableAlerts: true,
      metricsInterval: 60000, // 1 minute
      maxMetrics: 10000,
      retentionDays: 7,
      alertCooldown: 5 * 60 * 1000, // 5 minutes
      ...config,
    };

    this.initializeDefaultAlerts();
    this.startMetricsCollection();
  }

  // Initialize default alerts
  private initializeDefaultAlerts(): void {
    const defaultAlerts: PerformanceAlert[] = [
      {
        id: 'high-cpu-usage',
        metricName: 'cpu.usage',
        threshold: 80,
        operator: '>',
        severity: 'high',
        enabled: true,
        cooldown: 10 * 60 * 1000,
      },
      {
        id: 'high-memory-usage',
        metricName: 'memory.usage',
        threshold: 85,
        operator: '>',
        severity: 'high',
        enabled: true,
        cooldown: 10 * 60 * 1000,
      },
      {
        id: 'high-disk-usage',
        metricName: 'disk.usage',
        threshold: 90,
        operator: '>',
        severity: 'critical',
        enabled: true,
        cooldown: 10 * 60 * 1000,
      },
      {
        id: 'slow-response-time',
        metricName: 'api.response_time',
        threshold: 1000,
        operator: '>',
        severity: 'medium',
        enabled: true,
        cooldown: 5 * 60 * 1000,
      },
      {
        id: 'high-error-rate',
        metricName: 'api.error_rate',
        threshold: 5,
        operator: '>',
        severity: 'high',
        enabled: true,
        cooldown: 5 * 60 * 1000,
      },
    ];

    this.alerts = defaultAlerts;
  }

  // Start metrics collection
  private startMetricsCollection(): void {
    if (!this.config.enableMetrics) return;

    this.intervalId = setInterval(() => {
      this.collectSystemMetrics();
    }, this.config.metricsInterval);
  }

  // Stop metrics collection
  private stopMetricsCollection(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  // Collect system metrics
  private async collectSystemMetrics(): Promise<void> {
    try {
      // Simulate system metrics collection
      const metrics: SystemMetrics = {
        cpu: {
          usage: Math.random() * 100,
          cores: 4,
          loadAverage: [0.5, 0.6, 0.7],
        },
        memory: {
          total: 8192,
          used: Math.random() * 8192,
          free: 0,
          usage: 0,
        },
        disk: {
          total: 500000,
          used: Math.random() * 500000,
          free: 0,
          usage: 0,
        },
        network: {
          bytesIn: Math.random() * 1000000,
          bytesOut: Math.random() * 1000000,
          packetsIn: Math.random() * 10000,
          packetsOut: Math.random() * 10000,
        },
        process: {
          uptime: process.uptime(),
          memoryUsage: process.memoryUsage().heapUsed / 1024 / 1024,
          cpuUsage: Math.random() * 100,
        },
      };

      // Calculate derived metrics
      metrics.memory.free = metrics.memory.total - metrics.memory.used;
      metrics.memory.usage = (metrics.memory.used / metrics.memory.total) * 100;
      metrics.disk.free = metrics.disk.total - metrics.disk.used;
      metrics.disk.usage = (metrics.disk.used / metrics.disk.total) * 100;

      this.systemMetrics = metrics;

      // Record metrics
      this.recordMetric('cpu.usage', metrics.cpu.usage, '%');
      this.recordMetric('memory.usage', metrics.memory.usage, '%');
      this.recordMetric('memory.used', metrics.memory.used, 'MB');
      this.recordMetric('disk.usage', metrics.disk.usage, '%');
      this.recordMetric('disk.used', metrics.disk.used, 'MB');
      this.recordMetric('network.bytes_in', metrics.network.bytesIn, 'bytes');
      this.recordMetric('network.bytes_out', metrics.network.bytesOut, 'bytes');
      this.recordMetric('process.uptime', metrics.process.uptime, 'seconds');
      this.recordMetric('process.memory', metrics.process.memoryUsage, 'MB');
      this.recordMetric('process.cpu', metrics.process.cpuUsage, '%');

      // Check alerts
      if (this.config.enableAlerts) {
        this.checkAlerts();
      }
    } catch (error) {
      console.error('Failed to collect system metrics:', error);
    }
  }

  // Record metric
  recordMetric(name: string, value: number, unit: string, tags?: Record<string, string>, metadata?: Record<string, any>): void {
    if (!this.config.enableMetrics) return;

    const metric: PerformanceMetric = {
      id: this.generateId(),
      name,
      value,
      unit,
      timestamp: Date.now(),
      tags,
      metadata,
    };

    this.metrics.push(metric);
    this.cleanupOldMetrics();
  }

  // Record API response time
  recordApiResponseTime(endpoint: string, method: string, duration: number, statusCode: number): void {
    this.recordMetric('api.response_time', duration, 'ms', {
      endpoint,
      method,
      statusCode: statusCode.toString(),
    });
  }

  // Record API error rate
  recordApiErrorRate(endpoint: string, method: string, error: boolean): void {
    this.recordMetric('api.error_rate', error ? 1 : 0, 'count', {
      endpoint,
      method,
    });
  }

  // Record database query time
  recordDatabaseQueryTime(query: string, duration: number, rowsAffected?: number): void {
    this.recordMetric('database.query_time', duration, 'ms', {
      query: query.substring(0, 100), // Truncate long queries
    }, {
      rowsAffected,
    });
  }

  // Record cache hit rate
  recordCacheHitRate(cacheName: string, hit: boolean): void {
    this.recordMetric('cache.hit_rate', hit ? 1 : 0, 'count', {
      cacheName,
    });
  }

  // Check alerts
  private checkAlerts(): void {
    for (const alert of this.alerts) {
      if (!alert.enabled) continue;

      // Check cooldown
      if (alert.lastTriggered && Date.now() - alert.lastTriggered < alert.cooldown) {
        continue;
      }

      // Get latest metric value
      const latestMetric = this.getLatestMetric(alert.metricName);
      if (!latestMetric) continue;

      // Check condition
      const shouldTrigger = this.evaluateCondition(latestMetric.value, alert.threshold, alert.operator);
      
      if (shouldTrigger) {
        this.triggerAlert(alert, latestMetric);
      }
    }
  }

  // Evaluate condition
  private evaluateCondition(value: number, threshold: number, operator: string): boolean {
    switch (operator) {
      case '>':
        return value > threshold;
      case '<':
        return value < threshold;
      case '>=':
        return value >= threshold;
      case '<=':
        return value <= threshold;
      case '==':
        return value === threshold;
      case '!=':
        return value !== threshold;
      default:
        return false;
    }
  }

  // Trigger alert
  private triggerAlert(alert: PerformanceAlert, metric: PerformanceMetric): void {
    alert.lastTriggered = Date.now();
    
    console.warn(`[PERFORMANCE ALERT] ${alert.severity}: ${alert.metricName} = ${metric.value}${metric.unit} (threshold: ${alert.threshold})`);
  }

  // Get latest metric value
  private getLatestMetric(name: string): PerformanceMetric | null {
    const metrics = this.metrics
      .filter(m => m.name === name)
      .sort((a, b) => b.timestamp - a.timestamp);
    
    return metrics.length > 0 ? metrics[0] : null;
  }

  // Get metrics
  getMetrics(filter?: {
    name?: string;
    startTime?: number;
    endTime?: number;
    limit?: number;
  }): PerformanceMetric[] {
    let filteredMetrics = [...this.metrics];

    if (filter) {
      if (filter.name) {
        filteredMetrics = filteredMetrics.filter(m => m.name === filter.name);
      }
      if (filter.startTime) {
        filteredMetrics = filteredMetrics.filter(m => m.timestamp >= filter.startTime!);
      }
      if (filter.endTime) {
        filteredMetrics = filteredMetrics.filter(m => m.timestamp <= filter.endTime!);
      }
    }

    // Sort by timestamp descending
    filteredMetrics.sort((a, b) => b.timestamp - a.timestamp);

    // Apply limit
    if (filter?.limit) {
      filteredMetrics = filteredMetrics.slice(0, filter.limit);
    }

    return filteredMetrics;
  }

  // Get system metrics
  getSystemMetrics(): SystemMetrics | null {
    return this.systemMetrics;
  }

  // Get performance statistics
  getStatistics(): {
    totalMetrics: number;
    metricsByName: Record<string, number>;
    averageValues: Record<string, number>;
    recentMetrics: number;
    activeAlerts: number;
  } {
    const now = Date.now();
    const recentMetrics = this.metrics.filter(m => now - m.timestamp < 24 * 60 * 60 * 1000).length;
    const activeAlerts = this.alerts.filter(a => a.enabled).length;

    const metricsByName: Record<string, number> = {};
    const valuesByName: Record<string, number[]> = {};

    this.metrics.forEach(metric => {
      metricsByName[metric.name] = (metricsByName[metric.name] || 0) + 1;
      if (!valuesByName[metric.name]) {
        valuesByName[metric.name] = [];
      }
      valuesByName[metric.name].push(metric.value);
    });

    const averageValues: Record<string, number> = {};
    for (const [name, values] of Object.entries(valuesByName)) {
      averageValues[name] = values.reduce((sum, val) => sum + val, 0) / values.length;
    }

    return {
      totalMetrics: this.metrics.length,
      metricsByName,
      averageValues,
      recentMetrics,
      activeAlerts,
    };
  }

  // Get alerts
  getAlerts(): PerformanceAlert[] {
    return [...this.alerts];
  }

  // Add alert
  addAlert(alert: PerformanceAlert): void {
    this.alerts.push(alert);
  }

  // Remove alert
  removeAlert(alertId: string): boolean {
    const index = this.alerts.findIndex(a => a.id === alertId);
    if (index > -1) {
      this.alerts.splice(index, 1);
      return true;
    }
    return false;
  }

  // Update alert
  updateAlert(alertId: string, updates: Partial<PerformanceAlert>): PerformanceAlert | null {
    const alert = this.alerts.find(a => a.id === alertId);
    if (!alert) return null;

    Object.assign(alert, updates);
    return alert;
  }

  // Cleanup old metrics
  private cleanupOldMetrics(): void {
    const cutoffTime = Date.now() - (this.config.retentionDays * 24 * 60 * 60 * 1000);
    this.metrics = this.metrics.filter(m => m.timestamp > cutoffTime);

    // Keep only max metrics
    if (this.metrics.length > this.config.maxMetrics) {
      this.metrics = this.metrics.slice(-this.config.maxMetrics);
    }
  }

  // Generate unique ID
  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
  }

  // Destroy performance monitor
  destroy(): void {
    this.stopMetricsCollection();
    this.metrics = [];
    this.alerts = [];
  }
}

// Singleton instance
let performanceMonitor: PerformanceMonitor | null = null;

export function getPerformanceMonitor(config?: Partial<PerformanceConfig>): PerformanceMonitor {
  if (!performanceMonitor) {
    performanceMonitor = new PerformanceMonitor(config);
  }
  return performanceMonitor;
}

export function initializePerformanceMonitor(config?: Partial<PerformanceConfig>): PerformanceMonitor {
  performanceMonitor = new PerformanceMonitor(config);
  return performanceMonitor;
}

export function destroyPerformanceMonitor(): void {
  if (performanceMonitor) {
    performanceMonitor.destroy();
    performanceMonitor = null;
  }
}

// Convenience functions
export function recordMetric(name: string, value: number, unit: string, tags?: Record<string, string>, metadata?: Record<string, any>): void {
  getPerformanceMonitor().recordMetric(name, value, unit, tags, metadata);
}

export function recordApiResponseTime(endpoint: string, method: string, duration: number, statusCode: number): void {
  getPerformanceMonitor().recordApiResponseTime(endpoint, method, duration, statusCode);
}

export function recordApiErrorRate(endpoint: string, method: string, error: boolean): void {
  getPerformanceMonitor().recordApiErrorRate(endpoint, method, error);
}

export function recordDatabaseQueryTime(query: string, duration: number, rowsAffected?: number): void {
  getPerformanceMonitor().recordDatabaseQueryTime(query, duration, rowsAffected);
}

export function recordCacheHitRate(cacheName: string, hit: boolean): void {
  getPerformanceMonitor().recordCacheHitRate(cacheName, hit);
}

export function getMetrics(filter?: {
  name?: string;
  startTime?: number;
  endTime?: number;
  limit?: number;
}): PerformanceMetric[] {
  return getPerformanceMonitor().getMetrics(filter);
}

export function getSystemMetrics(): SystemMetrics | null {
  return getPerformanceMonitor().getSystemMetrics();
}

export function getPerformanceStatistics() {
  return getPerformanceMonitor().getStatistics();
}

export function getPerformanceAlerts(): PerformanceAlert[] {
  return getPerformanceMonitor().getAlerts();
}

export function addPerformanceAlert(alert: PerformanceAlert): void {
  getPerformanceMonitor().addAlert(alert);
}

export function removePerformanceAlert(alertId: string): boolean {
  return getPerformanceMonitor().removeAlert(alertId);
}

export function updatePerformanceAlert(alertId: string, updates: Partial<PerformanceAlert>): PerformanceAlert | null {
  return getPerformanceMonitor().updateAlert(alertId, updates);
}
