// Request deduplication to prevent duplicate API calls

export interface DeduplicationConfig {
  enabled: boolean;
  ttl: number; // Time to live in milliseconds
  maxSize: number;
  enableLogging: boolean;
}

export interface DeduplicationEntry {
  id: string;
  key: string;
  request: {
    method: string;
    url: string;
    headers: Record<string, string>;
    body?: any;
  };
  response?: any;
  status: 'pending' | 'completed' | 'failed';
  timestamp: number;
  expiresAt: number;
  retryCount: number;
}

export interface DeduplicationResult {
  isDuplicate: boolean;
  entry?: DeduplicationEntry;
  shouldWait: boolean;
  waitTime?: number;
}

class RequestDeduplicator {
  private entries: Map<string, DeduplicationEntry> = new Map();
  private config: DeduplicationConfig;
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor(config: Partial<DeduplicationConfig> = {}) {
    this.config = {
      enabled: true,
      ttl: 30000, // 30 seconds
      maxSize: 1000,
      enableLogging: true,
      ...config,
    };

    if (this.config.enabled) {
      this.startCleanup();
    }
  }

  // Start cleanup interval
  private startCleanup(): void {
    if (this.cleanupInterval) return;

    this.cleanupInterval = setInterval(() => {
      this.cleanupExpiredEntries();
    }, 60000); // Clean up every minute
  }

  // Stop cleanup interval
  private stopCleanup(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }

  // Generate deduplication key
  private generateKey(request: {
    method: string;
    url: string;
    headers: Record<string, string>;
    body?: any;
  }): string {
    const keyData = {
      method: request.method,
      url: request.url,
      headers: request.headers,
      body: request.body,
    };

    return JSON.stringify(keyData);
  }

  // Check if request is duplicate
  checkDuplicate(request: {
    method: string;
    url: string;
    headers: Record<string, string>;
    body?: any;
  }): DeduplicationResult {
    if (!this.config.enabled) {
      return { isDuplicate: false, shouldWait: false };
    }

    const key = this.generateKey(request);
    const existingEntry = this.entries.get(key);

    if (!existingEntry) {
      return { isDuplicate: false, shouldWait: false };
    }

    // Check if entry is expired
    if (Date.now() > existingEntry.expiresAt) {
      this.entries.delete(key);
      return { isDuplicate: false, shouldWait: false };
    }

    // Check if entry is still pending
    if (existingEntry.status === 'pending') {
      const waitTime = existingEntry.expiresAt - Date.now();
      return {
        isDuplicate: true,
        entry: existingEntry,
        shouldWait: true,
        waitTime,
      };
    }

    // Check if entry is completed
    if (existingEntry.status === 'completed') {
      return {
        isDuplicate: true,
        entry: existingEntry,
        shouldWait: false,
      };
    }

    // Check if entry is failed
    if (existingEntry.status === 'failed') {
      return { isDuplicate: false, shouldWait: false };
    }

    return { isDuplicate: false, shouldWait: false };
  }

  // Add request to deduplication
  addRequest(request: {
    method: string;
    url: string;
    headers: Record<string, string>;
    body?: any;
  }): DeduplicationEntry {
    const key = this.generateKey(request);
    const id = this.generateId();
    const now = Date.now();

    const entry: DeduplicationEntry = {
      id,
      key,
      request,
      status: 'pending',
      timestamp: now,
      expiresAt: now + this.config.ttl,
      retryCount: 0,
    };

    this.entries.set(key, entry);

    // Cleanup if max size exceeded
    if (this.entries.size > this.config.maxSize) {
      this.cleanupOldestEntries();
    }

    if (this.config.enableLogging) {
      console.log(`[Deduplication] Added request: ${request.method} ${request.url}`);
    }

    return entry;
  }

  // Mark request as completed
  markCompleted(key: string, response: any): boolean {
    const entry = this.entries.get(key);
    if (!entry) return false;

    entry.status = 'completed';
    entry.response = response;

    if (this.config.enableLogging) {
      console.log(`[Deduplication] Marked request as completed: ${entry.request.method} ${entry.request.url}`);
    }

    return true;
  }

  // Mark request as failed
  markFailed(key: string, error: any): boolean {
    const entry = this.entries.get(key);
    if (!entry) return false;

    entry.status = 'failed';
    entry.retryCount++;

    if (this.config.enableLogging) {
      console.log(`[Deduplication] Marked request as failed: ${entry.request.method} ${entry.request.url}`);
    }

    return true;
  }

  // Get entry by key
  getEntry(key: string): DeduplicationEntry | null {
    return this.entries.get(key) || null;
  }

  // Get entry by request
  getEntryByRequest(request: {
    method: string;
    url: string;
    headers: Record<string, string>;
    body?: any;
  }): DeduplicationEntry | null {
    const key = this.generateKey(request);
    return this.entries.get(key) || null;
  }

  // Remove entry
  removeEntry(key: string): boolean {
    return this.entries.delete(key);
  }

  // Remove entry by request
  removeEntryByRequest(request: {
    method: string;
    url: string;
    headers: Record<string, string>;
    body?: any;
  }): boolean {
    const key = this.generateKey(request);
    return this.entries.delete(key);
  }

  // Cleanup expired entries
  private cleanupExpiredEntries(): void {
    const now = Date.now();
    const expiredKeys: string[] = [];

    for (const [key, entry] of this.entries.entries()) {
      if (now > entry.expiresAt) {
        expiredKeys.push(key);
      }
    }

    expiredKeys.forEach(key => {
      this.entries.delete(key);
      if (this.config.enableLogging) {
        console.log(`[Deduplication] Cleaned up expired entry: ${key}`);
      }
    });
  }

  // Cleanup oldest entries
  private cleanupOldestEntries(): void {
    const entries = Array.from(this.entries.entries())
      .sort((a, b) => a[1].timestamp - b[1].timestamp);

    const entriesToRemove = entries.slice(0, this.entries.size - this.config.maxSize);

    entriesToRemove.forEach(([key]) => {
      this.entries.delete(key);
      if (this.config.enableLogging) {
        console.log(`[Deduplication] Cleaned up oldest entry: ${key}`);
      }
    });
  }

  // Get statistics
  getStatistics(): {
    totalEntries: number;
    pendingEntries: number;
    completedEntries: number;
    failedEntries: number;
    expiredEntries: number;
  } {
    const entries = Array.from(this.entries.values());
    const now = Date.now();

    return {
      totalEntries: entries.length,
      pendingEntries: entries.filter(e => e.status === 'pending').length,
      completedEntries: entries.filter(e => e.status === 'completed').length,
      failedEntries: entries.filter(e => e.status === 'failed').length,
      expiredEntries: entries.filter(e => now > e.expiresAt).length,
    };
  }

  // Clear all entries
  clear(): void {
    this.entries.clear();
    if (this.config.enableLogging) {
      console.log('[Deduplication] Cleared all entries');
    }
  }

  // Generate unique ID
  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
  }

  // Destroy deduplicator
  destroy(): void {
    this.stopCleanup();
    this.entries.clear();
  }
}

// Singleton instance
let requestDeduplicator: RequestDeduplicator | null = null;

export function getRequestDeduplicator(config?: Partial<DeduplicationConfig>): RequestDeduplicator {
  if (!requestDeduplicator) {
    requestDeduplicator = new RequestDeduplicator(config);
  }
  return requestDeduplicator;
}

export function initializeRequestDeduplicator(config?: Partial<DeduplicationConfig>): RequestDeduplicator {
  requestDeduplicator = new RequestDeduplicator(config);
  return requestDeduplicator;
}

export function destroyRequestDeduplicator(): void {
  if (requestDeduplicator) {
    requestDeduplicator.destroy();
    requestDeduplicator = null;
  }
}

// Convenience functions
export function checkDuplicate(request: {
  method: string;
  url: string;
  headers: Record<string, string>;
  body?: any;
}): DeduplicationResult {
  return getRequestDeduplicator().checkDuplicate(request);
}

export function addRequest(request: {
  method: string;
  url: string;
  headers: Record<string, string>;
  body?: any;
}): DeduplicationEntry {
  return getRequestDeduplicator().addRequest(request);
}

export function markCompleted(key: string, response: any): boolean {
  return getRequestDeduplicator().markCompleted(key, response);
}

export function markFailed(key: string, error: any): boolean {
  return getRequestDeduplicator().markFailed(key, error);
}

export function getEntry(key: string): DeduplicationEntry | null {
  return getRequestDeduplicator().getEntry(key);
}

export function getEntryByRequest(request: {
  method: string;
  url: string;
  headers: Record<string, string>;
  body?: any;
}): DeduplicationEntry | null {
  return getRequestDeduplicator().getEntryByRequest(request);
}

export function removeEntry(key: string): boolean {
  return getRequestDeduplicator().removeEntry(key);
}

export function removeEntryByRequest(request: {
  method: string;
  url: string;
  headers: Record<string, string>;
  body?: any;
}): boolean {
  return getRequestDeduplicator().removeEntryByRequest(request);
}

export function getDeduplicationStatistics() {
  return getRequestDeduplicator().getStatistics();
}

export function clearDeduplicationEntries(): void {
  getRequestDeduplicator().clear();
}
