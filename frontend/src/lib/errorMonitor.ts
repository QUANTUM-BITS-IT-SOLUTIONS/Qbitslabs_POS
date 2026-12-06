// Error monitoring and alerting system

export interface ErrorEvent {
  id: string;
  timestamp: number;
  level: 'error' | 'warning' | 'info' | 'debug';
  message: string;
  stack?: string;
  context?: Record<string, any>;
  userId?: string;
  tenantId?: string;
  storeId?: string;
  terminalId?: string;
  url?: string;
  userAgent?: string;
  ipAddress?: string;
}

export interface AlertRule {
  id: string;
  name: string;
  condition: (event: ErrorEvent) => boolean;
  severity: 'low' | 'medium' | 'high' | 'critical';
  enabled: boolean;
  cooldown: number; // milliseconds
  lastTriggered?: number;
}

export interface Alert {
  id: string;
  ruleId: string;
  timestamp: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  event: ErrorEvent;
  acknowledged: boolean;
  acknowledgedBy?: string;
  acknowledgedAt?: number;
}

export interface ErrorMonitoringConfig {
  maxEvents: number;
  retentionDays: number;
  enableAlerts: boolean;
  alertCooldown: number;
  logToConsole: boolean;
  logToStorage: boolean;
  storageKey: string;
}

class ErrorMonitor {
  private events: ErrorEvent[] = [];
  private alerts: Alert[] = [];
  private rules: Map<string, AlertRule> = new Map();
  private config: ErrorMonitoringConfig;

  constructor(config: Partial<ErrorMonitoringConfig> = {}) {
    this.config = {
      maxEvents: 10000,
      retentionDays: 30,
      enableAlerts: true,
      alertCooldown: 5 * 60 * 1000, // 5 minutes
      logToConsole: true,
      logToStorage: true,
      storageKey: 'qbitslabs_error_events',
      ...config,
    };

    this.loadEvents();
    this.initializeDefaultRules();
  }

  // Initialize default alert rules
  private initializeDefaultRules(): void {
    const defaultRules: AlertRule[] = [
      {
        id: 'critical-error',
        name: 'Critical Error',
        condition: (event) => event.level === 'error',
        severity: 'critical',
        enabled: true,
        cooldown: 5 * 60 * 1000,
      },
      {
        id: 'high-frequency-errors',
        name: 'High Frequency Errors',
        condition: (event) => {
          const recentErrors = this.events.filter(e => 
            e.level === 'error' && 
            Date.now() - e.timestamp < 5 * 60 * 1000
          );
          return recentErrors.length > 10;
        },
        severity: 'high',
        enabled: true,
        cooldown: 10 * 60 * 1000,
      },
      {
        id: 'payment-errors',
        name: 'Payment Errors',
        condition: (event) => 
          event.level === 'error' && 
          event.context?.resource === 'payments',
        severity: 'high',
        enabled: true,
        cooldown: 5 * 60 * 1000,
      },
      {
        id: 'auth-errors',
        name: 'Authentication Errors',
        condition: (event) => 
          event.level === 'error' && 
          event.context?.resource === 'auth',
        severity: 'medium',
        enabled: true,
        cooldown: 5 * 60 * 1000,
      },
    ];

    defaultRules.forEach(rule => this.rules.set(rule.id, rule));
  }

  // Log error event
  logError(event: Omit<ErrorEvent, 'id' | 'timestamp'>): ErrorEvent {
    const errorEvent: ErrorEvent = {
      ...event,
      id: this.generateId(),
      timestamp: Date.now(),
    };

    this.events.push(errorEvent);
    this.saveEvents();

    // Log to console if enabled
    if (this.config.logToConsole) {
      console.error(`[ERROR] ${errorEvent.level}: ${errorEvent.message}`, errorEvent);
    }

    // Check alert rules
    if (this.config.enableAlerts) {
      this.checkAlertRules(errorEvent);
    }

    // Cleanup old events
    this.cleanupOldEvents();

    return errorEvent;
  }

  // Log error with context
  logErrorWithContext(
    message: string,
    level: ErrorEvent['level'] = 'error',
    context?: Record<string, any>,
    stack?: string
  ): ErrorEvent {
    return this.logError({
      level,
      message,
      stack,
      context,
    });
  }

  // Log exception
  logException(error: Error, context?: Record<string, any>): ErrorEvent {
    return this.logError({
      level: 'error',
      message: error.message,
      stack: error.stack,
      context,
    });
  }

  // Check alert rules
  private checkAlertRules(event: ErrorEvent): void {
    for (const rule of this.rules.values()) {
      if (!rule.enabled) continue;
      
      // Check cooldown
      if (rule.lastTriggered && Date.now() - rule.lastTriggered < rule.cooldown) {
        continue;
      }
      
      // Check condition
      if (rule.condition(event)) {
        this.triggerAlert(rule, event);
      }
    }
  }

  // Trigger alert
  private triggerAlert(rule: AlertRule, event: ErrorEvent): void {
    const alert: Alert = {
      id: this.generateId(),
      ruleId: rule.id,
      timestamp: Date.now(),
      severity: rule.severity,
      message: `Alert: ${rule.name} - ${event.message}`,
      event,
      acknowledged: false,
    };

    this.alerts.push(alert);
    rule.lastTriggered = Date.now();

    // Log alert
    console.warn(`[ALERT] ${alert.severity}: ${alert.message}`);
  }

  // Get error events
  getEvents(filters?: {
    level?: ErrorEvent['level'];
    userId?: string;
    tenantId?: string;
    startTime?: number;
    endTime?: number;
    limit?: number;
  }): ErrorEvent[] {
    let filteredEvents = [...this.events];

    if (filters) {
      if (filters.level) {
        filteredEvents = filteredEvents.filter(e => e.level === filters.level);
      }
      if (filters.userId) {
        filteredEvents = filteredEvents.filter(e => e.userId === filters.userId);
      }
      if (filters.tenantId) {
        filteredEvents = filteredEvents.filter(e => e.tenantId === filters.tenantId);
      }
      if (filters.startTime) {
        filteredEvents = filteredEvents.filter(e => e.timestamp >= filters.startTime!);
      }
      if (filters.endTime) {
        filteredEvents = filteredEvents.filter(e => e.timestamp <= filters.endTime!);
      }
    }

    // Sort by timestamp descending
    filteredEvents.sort((a, b) => b.timestamp - a.timestamp);

    // Apply limit
    if (filters?.limit) {
      filteredEvents = filteredEvents.slice(0, filters.limit);
    }

    return filteredEvents;
  }

  // Get alerts
  getAlerts(filters?: {
    severity?: Alert['severity'];
    acknowledged?: boolean;
    startTime?: number;
    endTime?: number;
    limit?: number;
  }): Alert[] {
    let filteredAlerts = [...this.alerts];

    if (filters) {
      if (filters.severity) {
        filteredAlerts = filteredAlerts.filter(a => a.severity === filters.severity);
      }
      if (filters.acknowledged !== undefined) {
        filteredAlerts = filteredAlerts.filter(a => a.acknowledged === filters.acknowledged);
      }
      if (filters.startTime) {
        filteredAlerts = filteredAlerts.filter(a => a.timestamp >= filters.startTime!);
      }
      if (filters.endTime) {
        filteredAlerts = filteredAlerts.filter(a => a.timestamp <= filters.endTime!);
      }
    }

    // Sort by timestamp descending
    filteredAlerts.sort((a, b) => b.timestamp - a.timestamp);

    // Apply limit
    if (filters?.limit) {
      filteredAlerts = filteredAlerts.slice(0, filters.limit);
    }

    return filteredAlerts;
  }

  // Acknowledge alert
  acknowledgeAlert(alertId: string, acknowledgedBy: string): boolean {
    const alert = this.alerts.find(a => a.id === alertId);
    if (!alert) return false;

    alert.acknowledged = true;
    alert.acknowledgedBy = acknowledgedBy;
    alert.acknowledgedAt = Date.now();

    return true;
  }

  // Get alert rules
  getAlertRules(): AlertRule[] {
    return Array.from(this.rules.values());
  }

  // Add alert rule
  addAlertRule(rule: AlertRule): void {
    this.rules.set(rule.id, rule);
  }

  // Remove alert rule
  removeAlertRule(ruleId: string): boolean {
    return this.rules.delete(ruleId);
  }

  // Update alert rule
  updateAlertRule(ruleId: string, updates: Partial<AlertRule>): AlertRule | null {
    const rule = this.rules.get(ruleId);
    if (!rule) return null;

    const updatedRule = { ...rule, ...updates };
    this.rules.set(ruleId, updatedRule);
    return updatedRule;
  }

  // Get error statistics
  getStatistics(): {
    totalEvents: number;
    eventsByLevel: Record<string, number>;
    eventsByResource: Record<string, number>;
    recentEvents: number;
    activeAlerts: number;
    criticalAlerts: number;
  } {
    const now = Date.now();
    const recentEvents = this.events.filter(e => now - e.timestamp < 24 * 60 * 60 * 1000).length;
    const activeAlerts = this.alerts.filter(a => !a.acknowledged).length;
    const criticalAlerts = this.alerts.filter(a => a.severity === 'critical' && !a.acknowledged).length;

    const eventsByLevel: Record<string, number> = {};
    const eventsByResource: Record<string, number> = {};

    this.events.forEach(event => {
      eventsByLevel[event.level] = (eventsByLevel[event.level] || 0) + 1;
      if (event.context?.resource) {
        eventsByResource[event.context.resource] = (eventsByResource[event.context.resource] || 0) + 1;
      }
    });

    return {
      totalEvents: this.events.length,
      eventsByLevel,
      eventsByResource,
      recentEvents,
      activeAlerts,
      criticalAlerts,
    };
  }

  // Cleanup old events
  private cleanupOldEvents(): void {
    const cutoffTime = Date.now() - (this.config.retentionDays * 24 * 60 * 60 * 1000);
    this.events = this.events.filter(e => e.timestamp > cutoffTime);

    // Keep only max events
    if (this.events.length > this.config.maxEvents) {
      this.events = this.events.slice(-this.config.maxEvents);
    }
  }

  // Load events from storage
  private loadEvents(): void {
    if (!this.config.logToStorage) return;

    try {
      const stored = localStorage.getItem(this.config.storageKey);
      if (stored) {
        this.events = JSON.parse(stored);
      }
    } catch (error) {
      console.error('Failed to load error events:', error);
      this.events = [];
    }
  }

  // Save events to storage
  private saveEvents(): void {
    if (!this.config.logToStorage) return;

    try {
      localStorage.setItem(this.config.storageKey, JSON.stringify(this.events));
    } catch (error) {
      console.error('Failed to save error events:', error);
    }
  }

  // Clear all events
  clearEvents(): void {
    this.events = [];
    this.alerts = [];
    this.saveEvents();
  }

  // Generate unique ID
  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
  }
}

// Singleton instance
let errorMonitor: ErrorMonitor | null = null;

export function getErrorMonitor(config?: Partial<ErrorMonitoringConfig>): ErrorMonitor {
  if (!errorMonitor) {
    errorMonitor = new ErrorMonitor(config);
  }
  return errorMonitor;
}

export function initializeErrorMonitor(config?: Partial<ErrorMonitoringConfig>): ErrorMonitor {
  errorMonitor = new ErrorMonitor(config);
  return errorMonitor;
}

export function destroyErrorMonitor(): void {
  errorMonitor = null;
}

// Convenience functions
export function logError(event: Omit<ErrorEvent, 'id' | 'timestamp'>): ErrorEvent {
  return getErrorMonitor().logError(event);
}

export function logErrorWithContext(
  message: string,
  level?: ErrorEvent['level'],
  context?: Record<string, any>,
  stack?: string
): ErrorEvent {
  return getErrorMonitor().logErrorWithContext(message, level, context, stack);
}

export function logException(error: Error, context?: Record<string, any>): ErrorEvent {
  return getErrorMonitor().logException(error, context);
}

export function getErrorEvents(filters?: {
  level?: ErrorEvent['level'];
  userId?: string;
  tenantId?: string;
  startTime?: number;
  endTime?: number;
  limit?: number;
}): ErrorEvent[] {
  return getErrorMonitor().getEvents(filters);
}

export function getAlerts(filters?: {
  severity?: Alert['severity'];
  acknowledged?: boolean;
  startTime?: number;
  endTime?: number;
  limit?: number;
}): Alert[] {
  return getErrorMonitor().getAlerts(filters);
}

export function acknowledgeAlert(alertId: string, acknowledgedBy: string): boolean {
  return getErrorMonitor().acknowledgeAlert(alertId, acknowledgedBy);
}

export function getAlertRules(): AlertRule[] {
  return getErrorMonitor().getAlertRules();
}

export function addAlertRule(rule: AlertRule): void {
  getErrorMonitor().addAlertRule(rule);
}

export function removeAlertRule(ruleId: string): boolean {
  return getErrorMonitor().removeAlertRule(ruleId);
}

export function updateAlertRule(ruleId: string, updates: Partial<AlertRule>): AlertRule | null {
  return getErrorMonitor().updateAlertRule(ruleId, updates);
}

export function getErrorStatistics() {
  return getErrorMonitor().getStatistics();
}

export function clearErrorEvents(): void {
  getErrorMonitor().clearEvents();
}
