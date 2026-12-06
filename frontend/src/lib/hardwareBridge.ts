// Hardware Bridge Client for Browser Integration
// This module provides a clean API for the web application to communicate with the hardware bridge

export interface HardwareBridgeConfig {
  bridgeUrl?: string;
  pairingCode?: string;
}

export interface DeviceStatus {
  status: 'connected' | 'disconnected' | 'error';
  type?: string;
  error?: string;
  [key: string]: any;
}

export interface BridgeStatus {
  bridge: {
    version: string;
    uptime: number;
    timestamp: string;
  };
  devices: Record<string, DeviceStatus>;
}

export interface ScanResult {
  barcode: string;
  timestamp: string;
}

export interface PrintResult {
  success: boolean;
  message: string;
}

export interface ScaleResult {
  weight: number;
  unit: string;
  stable: boolean;
  timestamp: string;
}

export interface CommandResult {
  success: boolean;
  message?: string;
  data?: any;
  error?: string;
}

export class HardwareBridgeClient {
  private bridgeUrl: string;
  private pairingCode: string;
  private ws: WebSocket | null = null;
  private isConnected = false;
  private isPaired = false;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private messageHandlers = new Map<string, Function[]>();
  private pendingRequests = new Map<number, { resolve: Function; reject: Function }>();
  private requestId = 0;

  constructor(config: HardwareBridgeConfig = {}) {
    this.bridgeUrl = config.bridgeUrl || 'ws://127.0.0.1:8080';
    this.pairingCode = config.pairingCode || '';
  }

  // Connect to hardware bridge
  async connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(this.bridgeUrl);

        this.ws.onopen = () => {
          console.log('Connected to hardware bridge');
          this.isConnected = true;
          this.reconnectAttempts = 0;
          this._pair();
          resolve();
        };

        this.ws.onmessage = (event) => {
          this._handleMessage(event.data);
        };

        this.ws.onclose = () => {
          console.log('Disconnected from hardware bridge');
          this.isConnected = false;
          this.isPaired = false;
          this._attemptReconnect();
        };

        this.ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          reject(error);
        };

        // Timeout for connection
        setTimeout(() => {
          if (!this.isConnected) {
            reject(new Error('Connection timeout'));
          }
        }, 5000);

      } catch (error) {
        reject(error);
      }
    });
  }

  // Pair with bridge
  private _pair(): void {
    if (!this.pairingCode) {
      console.warn('No pairing code provided');
      return;
    }

    this._sendMessage({
      type: 'pair',
      payload: { pairingCode: this.pairingCode }
    });
  }

  // Handle incoming messages
  private _handleMessage(data: string): void {
    try {
      const message = JSON.parse(data);
      
      switch (message.type) {
        case 'paired':
          this.isPaired = true;
          console.log('Successfully paired with hardware bridge');
          this._emit('paired', message);
          break;
        
        case 'result':
          this._handleResult(message);
          break;
        
        case 'status':
          this._emit('status', message.data);
          break;
        
        case 'error':
          this._emit('error', message.message);
          break;
        
        default:
          console.warn('Unknown message type:', message.type);
      }
    } catch (error) {
      console.error('Message parsing error:', error);
    }
  }

  // Handle command results
  private _handleResult(message: any): void {
    const requestId = message.requestId;
    if (requestId && this.pendingRequests.has(requestId)) {
      const { resolve, reject } = this.pendingRequests.get(requestId)!;
      this.pendingRequests.delete(requestId);
      
      if (message.error) {
        reject(new Error(message.error));
      } else {
        resolve(message.data);
      }
    }
  }

  // Send message to bridge
  private _sendMessage(message: any): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    } else {
      throw new Error('Not connected to hardware bridge');
    }
  }

  // Send command and wait for result
  private async _sendCommand(deviceType: string, command: string, params: any = {}): Promise<any> {
    if (!this.isPaired) {
      throw new Error('Not paired with hardware bridge');
    }

    const requestId = ++this.requestId;
    
    return new Promise((resolve, reject) => {
      this.pendingRequests.set(requestId, { resolve, reject });
      
      this._sendMessage({
        type: 'command',
        requestId,
        payload: {
          deviceType,
          command,
          params
        }
      });
      
      // Timeout after 10 seconds
      setTimeout(() => {
        if (this.pendingRequests.has(requestId)) {
          this.pendingRequests.delete(requestId);
          reject(new Error('Command timeout'));
        }
      }, 10000);
    });
  }

  // Attempt to reconnect
  private _attemptReconnect(): void {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      console.log(`Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);
      
      setTimeout(() => {
        this.connect().catch(error => {
          console.error('Reconnect failed:', error);
        });
      }, this.reconnectDelay * this.reconnectAttempts);
    } else {
      console.error('Max reconnect attempts reached');
      this._emit('disconnected', { reason: 'max_reconnect_attempts' });
    }
  }

  // Event emitter
  private _emit(event: string, data: any): void {
    if (this.messageHandlers.has(event)) {
      this.messageHandlers.get(event)!.forEach(handler => handler(data));
    }
  }

  // Register event handler
  on(event: string, handler: Function): void {
    if (!this.messageHandlers.has(event)) {
      this.messageHandlers.set(event, []);
    }
    this.messageHandlers.get(event)!.push(handler);
  }

  // Remove event handler
  off(event: string, handler: Function): void {
    if (this.messageHandlers.has(event)) {
      const handlers = this.messageHandlers.get(event)!;
      const index = handlers.indexOf(handler);
      if (index > -1) {
        handlers.splice(index, 1);
      }
    }
  }

  // Scanner methods
  async scanBarcode(): Promise<ScanResult> {
    return this._sendCommand('scanner', 'read');
  }

  async testScanner(): Promise<CommandResult> {
    return this._sendCommand('scanner', 'test');
  }

  // Printer methods
  async printReceipt(data: string, width: number = 80): Promise<PrintResult> {
    return this._sendCommand('printer', 'print', { data, width });
  }

  async testPrinter(): Promise<CommandResult> {
    return this._sendCommand('printer', 'test');
  }

  // Cash drawer methods
  async kickCashDrawer(): Promise<CommandResult> {
    return this._sendCommand('cashDrawer', 'kick');
  }

  async testCashDrawer(): Promise<CommandResult> {
    return this._sendCommand('cashDrawer', 'test');
  }

  // Scale methods
  async readScale(): Promise<ScaleResult> {
    return this._sendCommand('scale', 'read');
  }

  async tareScale(): Promise<CommandResult> {
    return this._sendCommand('scale', 'tare');
  }

  async zeroScale(): Promise<CommandResult> {
    return this._sendCommand('scale', 'zero');
  }

  async testScale(): Promise<CommandResult> {
    return this._sendCommand('scale', 'test');
  }

  // Get device status
  async getStatus(): Promise<BridgeStatus> {
    if (!this.isPaired) {
      throw new Error('Not paired with hardware bridge');
    }

    return new Promise((resolve, reject) => {
      this._sendMessage({ type: 'status' });
      
      // Listen for status response
      const handler = (status: BridgeStatus) => {
        this.off('status', handler);
        resolve(status);
      };
      
      this.on('status', handler);
      
      // Timeout after 5 seconds
      setTimeout(() => {
        this.off('status', handler);
        reject(new Error('Status request timeout'));
      }, 5000);
    });
  }

  // Disconnect
  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.isConnected = false;
    this.isPaired = false;
  }
}

// Export for use in web application
export default HardwareBridgeClient;

// Singleton instance
let bridgeClient: HardwareBridgeClient | null = null;

export function getHardwareBridge(config?: HardwareBridgeConfig): HardwareBridgeClient {
  if (!bridgeClient) {
    bridgeClient = new HardwareBridgeClient(config);
  }
  return bridgeClient;
}

export function initializeHardwareBridge(config: HardwareBridgeConfig): Promise<void> {
  bridgeClient = new HardwareBridgeClient(config);
  return bridgeClient.connect();
}
