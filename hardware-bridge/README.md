# Qbitslabs POS Hardware Bridge

A lightweight Node.js service that enables web-based POS to communicate with local hardware devices without Electron.

## Architecture

```
┌─────────────────┐     WebSocket/HTTP      ┌──────────────────┐
│   Web Browser   │◄───────────────────────►│  Hardware Bridge │
│  (Qbitslabs POS)│     Local Network       │   (Node.js)      │
└─────────────────┘                         └──────────────────┘
                                                    │
                                                    ▼
                                          ┌──────────────────┐
                                          │  Hardware Devices│
                                          │  - Barcode Scanner│
                                          │  - Thermal Printer│
                                          │  - Cash Drawer    │
                                          │  - Weighing Scale │
                                          └──────────────────┘
```

## Features

- **Device Detection**: Automatically detects connected USB/serial devices
- **Secure Communication**: Authenticated pairing with web application
- **Command Validation**: Only allows predefined safe commands
- **Origin Restriction**: Only accepts connections from authorized origins
- **Health Monitoring**: Real-time device status and error logging
- **Transaction Safety**: Ensures sales are saved before printing

## Installation

### Prerequisites

- Node.js 18+ installed
- USB drivers for your hardware devices
- Network access to Qbitslabs POS cloud

### Setup

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd qbitslabs-pos-hardware-bridge
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure the bridge**
   ```bash
   cp config.example.json config.json
   ```

   Edit `config.json`:
   ```json
   {
     "port": 8080,
     "host": "127.0.0.1",
     "allowedOrigins": [
       "https://your-pos-domain.com",
       "http://localhost:3000"
     ],
     "pairingCode": "your-secure-pairing-code",
     "devices": {
       "scanner": {
         "enabled": true,
         "type": "usb"
       },
       "printer": {
         "enabled": true,
         "type": "escpos",
         "width": 80
       },
       "cashDrawer": {
         "enabled": true,
         "type": "usb"
       },
       "scale": {
         "enabled": true,
         "type": "serial",
         "port": "COM3",
         "baudRate": 9600
       }
     }
   }
   ```

4. **Start the bridge**
   ```bash
   npm start
   ```

   Or for development:
   ```bash
   npm run dev
   ```

## Device Support

### Barcode Scanners
- USB HID scanners
- Serial scanners
- Bluetooth scanners (via serial)

### Thermal Printers
- ESC/POS compatible printers
- 58mm and 80mm paper widths
- Receipt printing and reprinting
- Cash drawer kick commands

### Cash Drawers
- USB-connected cash drawers
- Serial-connected cash drawers
- ESC/POS kick commands

### Weighing Scales
- USB scales
- Serial scales (RS-232)
- Weight reading and unit conversion
- Stable reading detection

## API Endpoints

### Health Check
```
GET /health
```
Returns bridge status and connected devices.

### Device List
```
GET /devices
```
Returns list of detected devices.

### Print Receipt
```
POST /print
{
  "deviceId": "printer-1",
  "data": "receipt-data",
  "width": 80
}
```

### Read Scale
```
GET /scale/read?deviceId=scale-1
```
Returns current weight reading.

### Cash Drawer Kick
```
POST /cashdrawer/kick
{
  "deviceId": "drawer-1"
}
```

## Security

- **Authentication**: Pairing code required for initial connection
- **Origin Validation**: Only accepts requests from allowed origins
- **Command Whitelist**: Only predefined safe commands are allowed
- **No Shell Access**: No arbitrary command execution
- **No Filesystem Access**: No direct file system operations
- **Rate Limiting**: Prevents abuse and DoS attacks

## Transaction Safety

The bridge ensures transaction safety by:

1. **Sale First**: Sales are always saved to cloud before printing
2. **Independent Retry**: Failed prints can be retried without affecting sales
3. **No Duplication**: Failed prints never create duplicate sales
4. **No Reversal**: Failed prints never reverse committed transactions

## Troubleshooting

### Device Not Detected
- Check USB/serial connections
- Verify device drivers are installed
- Check device permissions
- Restart the bridge service

### Print Failures
- Check printer paper and connections
- Verify printer is online
- Check printer drivers
- Review bridge logs for errors

### Scale Reading Issues
- Check scale connection
- Verify scale is calibrated
- Check serial port settings
- Review bridge logs for errors

## Logging

The bridge logs all activity to:
- Console output
- `logs/bridge.log` file
- `logs/errors.log` file

Log levels:
- `info`: Normal operations
- `warn`: Warnings and recoverable errors
- `error`: Critical errors

## Development

### Project Structure
```
hardware-bridge/
├── src/
│   ├── index.js          # Main entry point
│   ├── server.js         # HTTP/WebSocket server
│   ├── devices/          # Device drivers
│   │   ├── scanner.js
│   │   ├── printer.js
│   │   ├── cashdrawer.js
│   │   └── scale.js
│   ├── middleware/       # Security middleware
│   │   ├── auth.js
│   │   ├── origin.js
│   │   └── validation.js
│   └── utils/            # Utility functions
│       ├── logger.js
│       └── config.js
├── config.example.json
├── package.json
└── README.md
```

### Running Tests
```bash
npm test
```

### Building for Production
```bash
npm run build
```

## License

MIT License - See LICENSE file for details.
