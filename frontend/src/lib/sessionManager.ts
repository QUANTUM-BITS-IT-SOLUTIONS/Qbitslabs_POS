// Session management with timeout and idle detection

interface SessionConfig {
  idleTimeout: number; // milliseconds
  absoluteTimeout: number; // milliseconds
  warningTime: number; // milliseconds before timeout
}

const DEFAULT_CONFIG: SessionConfig = {
  idleTimeout: 30 * 60 * 1000, // 30 minutes
  absoluteTimeout: 8 * 60 * 60 * 1000, // 8 hours
  warningTime: 5 * 60 * 1000, // 5 minutes before timeout
};

class SessionManager {
  private config: SessionConfig;
  private lastActivity: number = Date.now();
  private sessionStart: number = Date.now();
  private warningTimer: NodeJS.Timeout | null = null;
  private timeoutTimer: NodeJS.Timeout | null = null;
  private onTimeout: (() => void) | null = null;
  private onWarning: ((timeLeft: number) => void) | null = null;

  constructor(config: Partial<SessionConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.startTimers();
  }

  private startTimers(): void {
    this.resetTimers();
  }

  private resetTimers(): void {
    this.clearTimers();
    
    // Set up idle timeout
    this.timeoutTimer = setTimeout(() => {
      this.handleTimeout();
    }, this.config.idleTimeout);

    // Set up warning
    this.warningTimer = setTimeout(() => {
      this.handleWarning();
    }, this.config.idleTimeout - this.config.warningTime);
  }

  private clearTimers(): void {
    if (this.warningTimer) {
      clearTimeout(this.warningTimer);
      this.warningTimer = null;
    }
    if (this.timeoutTimer) {
      clearTimeout(this.timeoutTimer);
      this.timeoutTimer = null;
    }
  }

  private handleWarning(): void {
    const timeLeft = this.config.idleTimeout - (Date.now() - this.lastActivity);
    if (this.onWarning) {
      this.onWarning(timeLeft);
    }
  }

  private handleTimeout(): void {
    // Check if absolute timeout has been reached
    if (Date.now() - this.sessionStart > this.config.absoluteTimeout) {
      this.logout();
      return;
    }

    // Check if idle timeout has been reached
    if (Date.now() - this.lastActivity > this.config.idleTimeout) {
      this.logout();
      return;
    }

    // Reset timers if still active
    this.resetTimers();
  }

  private logout(): void {
    if (this.onTimeout) {
      this.onTimeout();
    }
  }

  // Call this on any user activity
  updateActivity(): void {
    this.lastActivity = Date.now();
    this.resetTimers();
  }

  // Set timeout callback
  setOnTimeout(callback: () => void): void {
    this.onTimeout = callback;
  }

  // Set warning callback
  setOnWarning(callback: (timeLeft: number) => void): void {
    this.onWarning = callback;
  }

  // Get session info
  getSessionInfo(): { sessionStart: number; lastActivity: number; timeUntilTimeout: number } {
    return {
      sessionStart: this.sessionStart,
      lastActivity: this.lastActivity,
      timeUntilTimeout: this.config.idleTimeout - (Date.now() - this.lastActivity),
    };
  }

  // Extend session (for "stay logged in" functionality)
  extendSession(): void {
    this.lastActivity = Date.now();
    this.resetTimers();
  }

  // Destroy session manager
  destroy(): void {
    this.clearTimers();
  }
}

// Singleton instance
let sessionManager: SessionManager | null = null;

export function getSessionManager(config?: Partial<SessionConfig>): SessionManager {
  if (!sessionManager) {
    sessionManager = new SessionManager(config);
  }
  return sessionManager;
}

export function initializeSessionManager(config?: Partial<SessionConfig>): SessionManager {
  sessionManager = new SessionManager(config);
  return sessionManager;
}

export function destroySessionManager(): void {
  if (sessionManager) {
    sessionManager.destroy();
    sessionManager = null;
  }
}
