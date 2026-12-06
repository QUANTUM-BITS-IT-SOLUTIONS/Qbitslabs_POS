import { useEffect, useState, useCallback } from 'react';
import { HardwareBridgeClient, initializeHardwareBridge, getHardwareBridge } from '@/lib/hardwareBridge';
import type { BridgeStatus, DeviceStatus } from '@/lib/hardwareBridge';
import { toast } from '@/stores/uiStore';

export interface HardwareState {
  isConnected: boolean;
  isPaired: boolean;
  status: BridgeStatus | null;
  error: string | null;
  loading: boolean;
}

export function useHardwareBridge(config?: { bridgeUrl?: string; pairingCode?: string }) {
  const [state, setState] = useState<HardwareState>({
    isConnected: false,
    isPaired: false,
    status: null,
    error: null,
    loading: false
  });

  const client = getHardwareBridge(config);

  const connect = useCallback(async () => {
    setState(prev => ({ ...prev, loading: true, error: null }));
    
    try {
      await initializeHardwareBridge(config || {});
      setState(prev => ({ ...prev, isConnected: true, isPaired: true, loading: false }));
      toast.success('Hardware bridge connected');
    } catch (error) {
      setState(prev => ({ 
        ...prev, 
        isConnected: false, 
        isPaired: false, 
        error: error instanceof Error ? error.message : 'Connection failed',
        loading: false 
      }));
      toast.error('Failed to connect to hardware bridge');
    }
  }, [config]);

  const disconnect = useCallback(() => {
    client.disconnect();
    setState({
      isConnected: false,
      isPaired: false,
      status: null,
      error: null,
      loading: false
    });
  }, [client]);

  const refreshStatus = useCallback(async () => {
    if (!state.isPaired) return;
    
    try {
      const status = await client.getStatus();
      setState(prev => ({ ...prev, status }));
    } catch (error) {
      setState(prev => ({ 
        ...prev, 
        error: error instanceof Error ? error.message : 'Status request failed' 
      }));
    }
  }, [client, state.isPaired]);

  // Auto-connect on mount
  useEffect(() => {
    if (config?.pairingCode) {
      connect();
    }

    // Listen for connection events
    client.on('paired', () => {
      setState(prev => ({ ...prev, isPaired: true }));
    });

    client.on('disconnected', () => {
      setState(prev => ({ ...prev, isConnected: false, isPaired: false }));
    });

    client.on('error', (error: string) => {
      setState(prev => ({ ...prev, error }));
    });

    return () => {
      disconnect();
    };
  }, [config?.pairingCode, connect, disconnect, client]);

  // Auto-refresh status
  useEffect(() => {
    if (state.isPaired) {
      const interval = setInterval(refreshStatus, 30000); // Refresh every 30 seconds
      return () => clearInterval(interval);
    }
  }, [state.isPaired, refreshStatus]);

  return {
    ...state,
    connect,
    disconnect,
    refreshStatus,
    client
  };
}
