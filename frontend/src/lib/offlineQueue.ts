// Offline queue with retry mechanism for transaction safety

export interface QueuedRequest {
  id: string;
  method: string;
  url: string;
  headers: Record<string, string>;
  body?: any;
  timestamp: number;
  retryCount: number;
  maxRetries: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  error?: string;
}

export interface OfflineQueueConfig {
  maxRetries: number;
  retryDelay: number;
  maxQueueSize: number;
  storageKey: string;
}

class OfflineQueue {
  private queue: QueuedRequest[] = [];
  private config: OfflineQueueConfig;
  private isOnline: boolean = navigator.onLine;
  private processing: boolean = false;
  private listeners: Set<(event: string, data?: any) => void> = new Set();

  constructor(config: Partial<OfflineQueueConfig> = {}) {
    this.config = {
      maxRetries: 3,
      retryDelay: 5000, // 5 seconds
      maxQueueSize: 100,
      storageKey: 'qbitslabs_offline_queue',
      ...config,
    };

    this.loadQueue();
    this.setupEventListeners();
  }

  // Add request to queue
  async addRequest(request: Omit<QueuedRequest, 'id' | 'timestamp' | 'retryCount' | 'status'>): Promise<string> {
    if (this.queue.length >= this.config.maxQueueSize) {
      throw new Error('Offline queue is full');
    }

    const id = this.generateId();
    const queuedRequest: QueuedRequest = {
      ...request,
      id,
      timestamp: Date.now(),
      retryCount: 0,
      maxRetries: this.config.maxRetries,
      status: 'pending',
    };

    this.queue.push(queuedRequest);
    this.saveQueue();
    this.emit('requestAdded', queuedRequest);

    // Try to process immediately if online
    if (this.isOnline) {
      this.processQueue();
    }

    return id;
  }

  // Process queue
  async processQueue(): Promise<void> {
    if (this.processing || !this.isOnline) return;

    this.processing = true;

    try {
      for (const request of this.queue) {
        if (request.status !== 'pending' && request.status !== 'failed') continue;

        request.status = 'processing';
        this.emit('requestProcessing', request);

        try {
          const response = await this.executeRequest(request);
          request.status = 'completed';
          this.emit('requestCompleted', { request, response });
        } catch (error) {
          request.retryCount++;
          request.error = error instanceof Error ? error.message : 'Unknown error';

          if (request.retryCount >= request.maxRetries) {
            request.status = 'failed';
            this.emit('requestFailed', request);
          } else {
            request.status = 'pending';
            // Schedule retry
            setTimeout(() => {
              this.processQueue();
            }, this.config.retryDelay * request.retryCount);
          }
        }
      }

      // Remove completed requests
      this.queue = this.queue.filter(r => r.status !== 'completed');
      this.saveQueue();
    } finally {
      this.processing = false;
    }
  }

  // Execute request
  private async executeRequest(request: QueuedRequest): Promise<any> {
    const response = await fetch(request.url, {
      method: request.method,
      headers: request.headers,
      body: request.body ? JSON.stringify(request.body) : undefined,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return response.json();
  }

  // Get queue status
  getQueueStatus(): { pending: number; processing: number; failed: number; total: number } {
    return {
      pending: this.queue.filter(r => r.status === 'pending').length,
      processing: this.queue.filter(r => r.status === 'processing').length,
      failed: this.queue.filter(r => r.status === 'failed').length,
      total: this.queue.length,
    };
  }

  // Get all requests
  getAllRequests(): QueuedRequest[] {
    return [...this.queue];
  }

  // Get request by ID
  getRequest(id: string): QueuedRequest | null {
    return this.queue.find(r => r.id === id) || null;
  }

  // Remove request
  removeRequest(id: string): boolean {
    const index = this.queue.findIndex(r => r.id === id);
    if (index > -1) {
      this.queue.splice(index, 1);
      this.saveQueue();
      return true;
    }
    return false;
  }

  // Clear queue
  clearQueue(): void {
    this.queue = [];
    this.saveQueue();
  }

  // Retry failed requests
  retryFailed(): void {
    this.queue.forEach(r => {
      if (r.status === 'failed') {
        r.status = 'pending';
        r.retryCount = 0;
        r.error = undefined;
      }
    });
    this.saveQueue();
    this.processQueue();
  }

  // Setup event listeners
  private setupEventListeners(): void {
    window.addEventListener('online', () => {
      this.isOnline = true;
      this.emit('online');
      this.processQueue();
    });

    window.addEventListener('offline', () => {
      this.isOnline = false;
      this.emit('offline');
    });
  }

  // Load queue from storage
  private loadQueue(): void {
    try {
      const stored = localStorage.getItem(this.config.storageKey);
      if (stored) {
        this.queue = JSON.parse(stored);
      }
    } catch (error) {
      console.error('Failed to load offline queue:', error);
      this.queue = [];
    }
  }

  // Save queue to storage
  private saveQueue(): void {
    try {
      localStorage.setItem(this.config.storageKey, JSON.stringify(this.queue));
    } catch (error) {
      console.error('Failed to save offline queue:', error);
    }
  }

  // Generate unique ID
  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
  }

  // Event emitter
  private emit(event: string, data?: any): void {
    this.listeners.forEach(listener => listener(event, data));
  }

  // Add event listener
  on(listener: (event: string, data?: any) => void): void {
    this.listeners.add(listener);
  }

  // Remove event listener
  off(listener: (event: string, data?: any) => void): void {
    this.listeners.delete(listener);
  }

  // Check if online
  isOnlineStatus(): boolean {
    return this.isOnline;
  }

  // Destroy queue
  destroy(): void {
    this.listeners.clear();
    window.removeEventListener('online', () => {});
    window.removeEventListener('offline', () => {});
  }
}

// Singleton instance
let offlineQueue: OfflineQueue | null = null;

export function getOfflineQueue(config?: Partial<OfflineQueueConfig>): OfflineQueue {
  if (!offlineQueue) {
    offlineQueue = new OfflineQueue(config);
  }
  return offlineQueue;
}

export function initializeOfflineQueue(config?: Partial<OfflineQueueConfig>): OfflineQueue {
  offlineQueue = new OfflineQueue(config);
  return offlineQueue;
}

export function destroyOfflineQueue(): void {
  if (offlineQueue) {
    offlineQueue.destroy();
    offlineQueue = null;
  }
}

// Convenience functions
export async function queueRequest(request: Omit<QueuedRequest, 'id' | 'timestamp' | 'retryCount' | 'status'>): Promise<string> {
  return getOfflineQueue().addRequest(request);
}

export function getQueueStatus() {
  return getOfflineQueue().getQueueStatus();
}

export function getAllQueuedRequests(): QueuedRequest[] {
  return getOfflineQueue().getAllRequests();
}

export function removeQueuedRequest(id: string): boolean {
  return getOfflineQueue().removeRequest(id);
}

export function clearOfflineQueue(): void {
  getOfflineQueue().clearQueue();
}

export function retryFailedRequests(): void {
  getOfflineQueue().retryFailed();
}

export function isOfflineQueueOnline(): boolean {
  return getOfflineQueue().isOnlineStatus();
}
