// Comprehensive logging system for application monitoring and debugging

export interface LogEntry {
  id: string;
  timestamp: number;
  level: 'debug' | 'info' | 'warn' | 'error' | 'fatal';
  message: string;
  context?: Record<string, any>;
  userId?: string;
  tenantId?: string;
  storeId?: string;
  terminalId?: string;
  requestId?: string;
  sessionId?: string;
  ipAddress?: string;
  userAgent?: string;
  url?: string;
  method?: string;
  statusCode?: number;
  duration?: number;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
}

export interface LogConfig {
  level: LogEntry['level'];
  format: 'json' | 'text';
  enableConsole: boolean;
  enableFile: boolean;
  enableRemote: boolean;
  remoteEndpoint?: string;
  maxEntries: number;
  retentionDays: number;
  enableSensitiveDataMasking: boolean;
  sensitiveFields: string[];
}

export interface LogFilter {
  level?: LogEntry['level'];
  userId?: string;
  tenantId?: string;
  storeId?: string;
  terminalId?: string;
  requestId?: string;
  sessionId?: string;
  startTime?: number;
  endTime?: number;
  search?: string;
  limit?: number;
}

class Logger {
  private entries: LogEntry[] = [];
  private config: LogConfig;
  private logLevels: Record<LogEntry['level'], number> = {
    debug: 0,
    info: 1,
    warn: 2,
    error: 3,
    fatal: 4,
  };

  constructor(config: Partial<LogConfig> = {}) {
    this.config = {
      level: 'info',
      format: 'json',
      enableConsole: true,
      enableFile: false,
      enableRemote: false,
      maxEntries: 10000,
      retentionDays: 30,
      enableSensitiveDataMasking: true,
      sensitiveFields: ['password', 'token', 'secret', 'key', 'creditCard', 'ssn'],
      ...config,
    };

    this.loadEntries();
  }

  // Log entry
  log(entry: Omit<LogEntry, 'id' | 'timestamp'>): LogEntry {
    const logEntry: LogEntry = {
      ...entry,
      id: this.generateId(),
      timestamp: Date.now(),
    };

    // Check log level
    if (this.logLevels[logEntry.level] < this.logLevels[this.config.level]) {
      return logEntry;
    }

    // Mask sensitive data
    if (this.config.enableSensitiveDataMasking) {
      logEntry.context = this.maskSensitiveData(logEntry.context);
    }

    this.entries.push(logEntry);
    this.saveEntries();

    // Output to console
    if (this.config.enableConsole) {
      this.outputToConsole(logEntry);
    }

    // Output to file
    if (this.config.enableFile) {
      this.outputToFile(logEntry);
    }

    // Output to remote
    if (this.config.enableRemote && this.config.remoteEndpoint) {
      this.outputToRemote(logEntry);
    }

    // Cleanup old entries
    this.cleanupOldEntries();

    return logEntry;
  }

  // Log with level
  debug(message: string, context?: Record<string, any>): LogEntry {
    return this.log({ level: 'debug', message, context });
  }

  info(message: string, context?: Record<string, any>): LogEntry {
    return this.log({ level: 'info', message, context });
  }

  warn(message: string, context?: Record<string, any>): LogEntry {
    return this.log({ level: 'warn', message, context });
  }

  error(message: string, context?: Record<string, any>, error?: Error): LogEntry {
    return this.log({ 
      level: 'error', 
      message, 
      context,
      error: error ? {
        name: error.name,
        message: error.message,
        stack: error.stack,
      } : undefined,
    });
  }

  fatal(message: string, context?: Record<string, any>, error?: Error): LogEntry {
    return this.log({ 
      level: 'fatal', 
      message, 
      context,
      error: error ? {
        name: error.name,
        message: error.message,
        stack: error.stack,
      } : undefined,
    });
  }

  // Log HTTP request
  logRequest(
    method: string,
    url: string,
    statusCode: number,
    duration: number,
    context?: Record<string, any>
  ): LogEntry {
    return this.log({
      level: statusCode >= 400 ? 'error' : 'info',
      message: `${method} ${url} - ${statusCode}`,
      context,
      method,
      url,
      statusCode,
      duration,
    });
  }

  // Log user action
  logUserAction(
    userId: string,
    action: string,
    resource: string,
    context?: Record<string, any>
  ): LogEntry {
    return this.log({
      level: 'info',
      message: `User action: ${action} on ${resource}`,
      context,
      userId,
    });
  }

  // Log security event
  logSecurityEvent(
    eventType: string,
    severity: 'low' | 'medium' | 'high' | 'critical',
    description: string,
    context?: Record<string, any>
  ): LogEntry {
    const level = severity === 'critical' ? 'fatal' : severity === 'high' ? 'error' : severity === 'medium' ? 'warn' : 'info';
    
    return this.log({
      level,
      message: `Security event: ${eventType} - ${description}`,
      context: {
        ...context,
        eventType,
        severity,
      },
    });
  }

  // Log performance metric
  logPerformance(
    metric: string,
    value: number,
    unit: string,
    context?: Record<string, any>
  ): LogEntry {
    return this.log({
      level: 'info',
      message: `Performance: ${metric} = ${value}${unit}`,
      context: {
        ...context,
        metric,
        value,
        unit,
      },
    });
  }

  // Get log entries
  getEntries(filter?: LogFilter): LogEntry[] {
    let filteredEntries = [...this.entries];

    if (filter) {
      if (filter.level) {
        filteredEntries = filteredEntries.filter(e => e.level === filter.level);
      }
      if (filter.userId) {
        filteredEntries = filteredEntries.filter(e => e.userId === filter.userId);
      }
      if (filter.tenantId) {
        filteredEntries = filteredEntries.filter(e => e.tenantId === filter.tenantId);
      }
      if (filter.storeId) {
        filteredEntries = filteredEntries.filter(e => e.storeId === filter.storeId);
      }
      if (filter.terminalId) {
        filteredEntries = filteredEntries.filter(e => e.terminalId === filter.terminalId);
      }
      if (filter.requestId) {
        filteredEntries = filteredEntries.filter(e => e.requestId === filter.requestId);
      }
      if (filter.sessionId) {
        filteredEntries = filteredEntries.filter(e => e.sessionId === filter.sessionId);
      }
      if (filter.startTime) {
        filteredEntries = filteredEntries.filter(e => e.timestamp >= filter.startTime!);
      }
      if (filter.endTime) {
        filteredEntries = filteredEntries.filter(e => e.timestamp <= filter.endTime!);
      }
      if (filter.search) {
        const searchLower = filter.search.toLowerCase();
        filteredEntries = filteredEntries.filter(e => 
          e.message.toLowerCase().includes(searchLower) ||
          JSON.stringify(e.context).toLowerCase().includes(searchLower)
        );
      }
    }

    // Sort by timestamp descending
    filteredEntries.sort((a, b) => b.timestamp - a.timestamp);

    // Apply limit
    if (filter?.limit) {
      filteredEntries = filteredEntries.slice(0, filter.limit);
    }

    return filteredEntries;
  }

  // Get log statistics
  getStatistics(): {
    totalEntries: number;
    entriesByLevel: Record<string, number>;
    entriesByUser: Record<string, number>;
    entriesByTenant: Record<string, number>;
    recentEntries: number;
    errorRate: number;
  } {
    const now = Date.now();
    const recentEntries = this.entries.filter(e => now - e.timestamp < 24 * 60 * 60 * 1000).length;
    const errorEntries = this.entries.filter(e => e.level === 'error' || e.level === 'fatal').length;
    const errorRate = this.entries.length > 0 ? (errorEntries / this.entries.length) * 100 : 0;

    const entriesByLevel: Record<string, number> = {};
    const entriesByUser: Record<string, number> = {};
    const entriesByTenant: Record<string, number> = {};

    this.entries.forEach(entry => {
      entriesByLevel[entry.level] = (entriesByLevel[entry.level] || 0) + 1;
      if (entry.userId) {
        entriesByUser[entry.userId] = (entriesByUser[entry.userId] || 0) + 1;
      }
      if (entry.tenantId) {
        entriesByTenant[entry.tenantId] = (entriesByTenant[entry.tenantId] || 0) + 1;
      }
    });

    return {
      totalEntries: this.entries.length,
      entriesByLevel,
      entriesByUser,
      entriesByTenant,
      recentEntries,
      errorRate,
    };
  }

  // Clear log entries
  clearEntries(): void {
    this.entries = [];
    this.saveEntries();
  }

  // Export logs
  exportLogs(format: 'json' | 'csv' = 'json'): string {
    if (format === 'json') {
      return JSON.stringify(this.entries, null, 2);
    } else {
      // CSV format
      const headers = ['timestamp', 'level', 'message', 'userId', 'tenantId', 'storeId', 'terminalId', 'requestId', 'sessionId', 'method', 'url', 'statusCode', 'duration'];
      const rows = this.entries.map(entry => [
        entry.timestamp,
        entry.level,
        entry.message,
        entry.userId || '',
        entry.tenantId || '',
        entry.storeId || '',
        entry.terminalId || '',
        entry.requestId || '',
        entry.sessionId || '',
        entry.method || '',
        entry.url || '',
        entry.statusCode || '',
        entry.duration || '',
      ]);
      
      return [headers, ...rows].map(row => row.join(',')).join('\n');
    }
  }

  // Mask sensitive data
  private maskSensitiveData(context?: Record<string, any>): Record<string, any> | undefined {
    if (!context) return context;

    const masked = { ...context };
    
    for (const field of this.config.sensitiveFields) {
      if (masked[field]) {
        masked[field] = '***MASKED***';
      }
    }

    return masked;
  }

  // Output to console
  private outputToConsole(entry: LogEntry): void {
    const timestamp = new Date(entry.timestamp).toISOString();
    const level = entry.level.toUpperCase();
    
    if (this.config.format === 'json') {
      console.log(JSON.stringify({ timestamp, level, ...entry }));
    } else {
      console.log(`[${timestamp}] [${level}] ${entry.message}`);
      if (entry.context) {
        console.log('Context:', entry.context);
      }
      if (entry.error) {
        console.log('Error:', entry.error);
      }
    }
  }

  // Output to file
  private outputToFile(entry: LogEntry): void {
    // In production, this would write to a file
    // For now, we'll just log to console
    console.log('File log:', entry);
  }

  // Output to remote
  private outputToRemote(entry: LogEntry): void {
    // In production, this would send to remote logging service
    // For now, we'll just log to console
    console.log('Remote log:', entry);
  }

  // Cleanup old entries
  private cleanupOldEntries(): void {
    const cutoffTime = Date.now() - (this.config.retentionDays * 24 * 60 * 60 * 1000);
    this.entries = this.entries.filter(e => e.timestamp > cutoffTime);

    // Keep only max entries
    if (this.entries.length > this.config.maxEntries) {
      this.entries = this.entries.slice(-this.config.maxEntries);
    }
  }

  // Load entries from storage
  private loadEntries(): void {
    try {
      const stored = localStorage.getItem('qbitslabs_logs');
      if (stored) {
        this.entries = JSON.parse(stored);
      }
    } catch (error) {
      console.error('Failed to load log entries:', error);
      this.entries = [];
    }
  }

  // Save entries to storage
  private saveEntries(): void {
    try {
      localStorage.setItem('qbitslabs_logs', JSON.stringify(this.entries));
    } catch (error) {
      console.error('Failed to save log entries:', error);
    }
  }

  // Generate unique ID
  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
  }
}

// Singleton instance
let logger: Logger | null = null;

export function getLogger(config?: Partial<LogConfig>): Logger {
  if (!logger) {
    logger = new Logger(config);
  }
  return logger;
}

export function initializeLogger(config?: Partial<LogConfig>): Logger {
  logger = new Logger(config);
  return logger;
}

export function destroyLogger(): void {
  logger = null;
}

// Convenience functions
export function logDebug(message: string, context?: Record<string, any>): LogEntry {
  return getLogger().debug(message, context);
}

export function logInfo(message: string, context?: Record<string, any>): LogEntry {
  return getLogger().info(message, context);
}

export function logWarn(message: string, context?: Record<string, any>): LogEntry {
  return getLogger().warn(message, context);
}

export function logError(message: string, context?: Record<string, any>, error?: Error): LogEntry {
  return getLogger().error(message, context, error);
}

export function logFatal(message: string, context?: Record<string, any>, error?: Error): LogEntry {
  return getLogger().fatal(message, context, error);
}

export function logRequest(method: string, url: string, statusCode: number, duration: number, context?: Record<string, any>): LogEntry {
  return getLogger().logRequest(method, url, statusCode, duration, context);
}

export function logUserAction(userId: string, action: string, resource: string, context?: Record<string, any>): LogEntry {
  return getLogger().logUserAction(userId, action, resource, context);
}

export function logSecurityEvent(eventType: string, severity: 'low' | 'medium' | 'high' | 'critical', description: string, context?: Record<string, any>): LogEntry {
  return getLogger().logSecurityEvent(eventType, severity, description, context);
}

export function logPerformance(metric: string, value: number, unit: string, context?: Record<string, any>): LogEntry {
  return getLogger().logPerformance(metric, value, unit, context);
}

export function getLogEntries(filter?: LogFilter): LogEntry[] {
  return getLogger().getEntries(filter);
}

export function getLogStatistics() {
  return getLogger().getStatistics();
}

export function clearLogEntries(): void {
  getLogger().clearEntries();
}

export function exportLogs(format: 'json' | 'csv' = 'json'): string {
  return getLogger().exportLogs(format);
}
