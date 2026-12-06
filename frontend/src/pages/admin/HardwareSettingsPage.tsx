import { useState, useEffect } from 'react';
import { useHardwareBridge } from '@/hooks/useHardwareBridge';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/stores/uiStore';
import { formatDateTime } from '@/lib/utils';
import { 
  Wifi, 
  WifiOff, 
  Printer, 
  Scan, 
  Scale, 
  DollarSign,
  RefreshCw,
  CheckCircle,
  XCircle,
  AlertCircle
} from 'lucide-react';

export function HardwareSettingsPage() {
  const [bridgeUrl, setBridgeUrl] = useState('ws://127.0.0.1:8080');
  const [pairingCode, setPairingCode] = useState('');
  
  const { 
    isConnected, 
    isPaired, 
    status, 
    error, 
    loading, 
    connect, 
    disconnect, 
    refreshStatus,
    client 
  } = useHardwareBridge({ bridgeUrl, pairingCode });

  const handleConnect = async () => {
    if (!pairingCode.trim()) {
      toast.error('Please enter a pairing code');
      return;
    }
    await connect();
  };

  const handleTestDevice = async (deviceType: string) => {
    try {
      let result;
      switch (deviceType) {
        case 'scanner':
          result = await client.testScanner();
          break;
        case 'printer':
          result = await client.testPrinter();
          break;
        case 'cashDrawer':
          result = await client.testCashDrawer();
          break;
        case 'scale':
          result = await client.testScale();
          break;
        default:
          throw new Error('Unknown device type');
      }
      
      if (result.success) {
        toast.success(`${deviceType} test successful`);
      } else {
        toast.error(`${deviceType} test failed: ${result.error}`);
      }
    } catch (error) {
      toast.error(`Failed to test ${deviceType}: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const getDeviceIcon = (deviceType: string) => {
    switch (deviceType) {
      case 'scanner': return <Scan className="h-4 w-4" />;
      case 'printer': return <Printer className="h-4 w-4" />;
      case 'cashDrawer': return <DollarSign className="h-4 w-4" />;
      case 'scale': return <Scale className="h-4 w-4" />;
      default: return <AlertCircle className="h-4 w-4" />;
    }
  };

  const getDeviceStatusBadge = (deviceStatus: any) => {
    if (!deviceStatus) return <Badge variant="secondary">Unknown</Badge>;
    
    switch (deviceStatus.status) {
      case 'connected':
        return <Badge variant="success">Connected</Badge>;
      case 'disconnected':
        return <Badge variant="destructive">Disconnected</Badge>;
      case 'error':
        return <Badge variant="destructive">Error</Badge>;
      default:
        return <Badge variant="secondary">Unknown</Badge>;
    }
  };

  if (loading) {
    return (
      <div className="page-container">
        <Skeleton className="mb-4 h-8 w-56" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="page-container">
      <PageHeader
        title="Hardware Settings"
        description="Configure and manage hardware devices connected to the POS system."
      />

      {/* Connection Status */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {isConnected ? <Wifi className="h-5 w-5 text-success" /> : <WifiOff className="h-5 w-5 text-destructive" />}
            Hardware Bridge Connection
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Connection Status</p>
                <p className="text-sm text-muted-foreground">
                  {isConnected ? 'Connected to hardware bridge' : 'Not connected'}
                </p>
              </div>
              <div className="flex gap-2">
                {isConnected ? (
                  <Button variant="outline" onClick={disconnect}>
                    Disconnect
                  </Button>
                ) : (
                  <Button onClick={handleConnect} loading={loading}>
                    Connect
                  </Button>
                )}
                <Button variant="outline" onClick={refreshStatus} disabled={!isPaired}>
                  <RefreshCw className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {isPaired && status && (
              <div className="rounded-lg border bg-muted/50 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">Bridge Status</span>
                  <span className="text-xs text-muted-foreground">
                    {formatDateTime(status.bridge.timestamp)}
                  </span>
                </div>
                <div className="grid gap-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Version</span>
                    <span>{status.bridge.version}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Uptime</span>
                    <span>{Math.floor(status.bridge.uptime / 60)} minutes</span>
                  </div>
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3">
                <p className="text-sm text-destructive">{error}</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Connection Settings */}
      {!isConnected && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Connection Settings</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="bridge-url">Bridge URL</Label>
                <Input
                  id="bridge-url"
                  value={bridgeUrl}
                  onChange={(e) => setBridgeUrl(e.target.value)}
                  placeholder="ws://127.0.0.1:8080"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pairing-code">Pairing Code</Label>
                <Input
                  id="pairing-code"
                  type="password"
                  value={pairingCode}
                  onChange={(e) => setPairingCode(e.target.value)}
                  placeholder="Enter pairing code"
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Device Status */}
      {isPaired && status && (
        <Card>
          <CardHeader>
            <CardTitle>Connected Devices</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {Object.entries(status.devices).map(([deviceType, deviceStatus]) => (
                <div key={deviceType} className="flex items-center justify-between rounded-lg border p-4">
                  <div className="flex items-center gap-3">
                    {getDeviceIcon(deviceType)}
                    <div>
                      <p className="font-medium capitalize">{deviceType.replace(/([A-Z])/g, ' $1')}</p>
                      <p className="text-sm text-muted-foreground">
                        {deviceStatus.status === 'connected' ? 'Ready' : 'Not available'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {getDeviceStatusBadge(deviceStatus)}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleTestDevice(deviceType)}
                      disabled={deviceStatus.status !== 'connected'}
                    >
                      Test
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
