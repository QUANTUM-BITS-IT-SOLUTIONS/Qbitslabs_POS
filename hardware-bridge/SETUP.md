# Hardware Bridge Setup Guide

This guide will help you set up the Qbitslabs POS Hardware Bridge for your retail environment.

## Prerequisites

### System Requirements
- **Operating System**: Windows 10+, macOS 10.15+, or Linux (Ubuntu 20.04+)
- **Node.js**: Version 18.0.0 or higher
- **RAM**: Minimum 512MB, recommended 1GB
- **Storage**: 100MB free space
- **Network**: Internet connection for cloud POS access

### Hardware Requirements
- **Barcode Scanner**: USB HID or serial scanner
- **Thermal Printer**: ESC/POS compatible (58mm or 80mm)
- **Cash Drawer**: USB or serial connected
- **Weighing Scale**: USB or serial (RS-232) connected

## Installation Steps

### 1. Install Node.js

Download and install Node.js from [nodejs.org](https://nodejs.org/):

```bash
# Verify installation
node --version
npm --version
```

### 2. Download Hardware Bridge

```bash
# Clone or download the hardware bridge
cd /path/to/qbitslabs-pos
cd hardware-bridge
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure the Bridge

Copy the example configuration:

```bash
cp config.example.json config.json
```

Edit `config.json` with your settings:

```json
{
  "port": 8080,
  "host": "127.0.0.1",
  "allowedOrigins": [
    "https://your-pos-domain.com",
    "http://localhost:3000"
  ],
  "pairingCode": "your-secure-pairing-code-here",
  "devices": {
    "scanner": {
      "enabled": true,
      "type": "usb"
    },
    "printer": {
      "enabled": true,
      "type": "escpos",
      "width": 80,
      "paperWidth": "80mm"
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

**Important Configuration Notes:**

- **pairingCode**: Choose a secure code for pairing with the web app
- **allowedOrigins**: Add your POS domain to allowed origins
- **port**: Default is 8080, change if needed
- **devices**: Enable/disable devices as needed

### 5. Start the Bridge

```bash
# Development mode (with auto-reload)
npm run dev

# Production mode
npm start
```

You should see:
```
Hardware Bridge started on 127.0.0.1:8080
WebSocket server ready for connections
```

### 6. Connect Hardware Devices

#### Barcode Scanner
- Connect via USB or serial
- Most scanners work automatically
- Test by scanning a barcode

#### Thermal Printer
- Connect via USB or network
- Install printer drivers if needed
- Test with a sample receipt

#### Cash Drawer
- Connect to printer or USB
- Usually controlled via printer
- Test kick command

#### Weighing Scale
- Connect via USB or serial
- Note the COM port (Windows) or /dev/ttyUSB* (Linux)
- Configure baud rate (usually 9600)

## Web Application Integration

### 1. Access Hardware Settings

In your POS web application:
1. Go to **Admin** → **Hardware Settings**
2. Enter the bridge URL: `ws://127.0.0.1:8080`
3. Enter the pairing code you configured
4. Click **Connect**

### 2. Verify Connection

- Check connection status shows "Connected"
- Verify all devices show "Connected" status
- Test each device using the "Test" button

### 3. Configure POS Settings

- Set default printer
- Configure receipt width (58mm or 80mm)
- Enable/disable hardware features
- Set scale units (kg, g, lb)

## Troubleshooting

### Bridge Won't Start

**Problem**: `Error: Port 8080 is already in use`

**Solution**:
```bash
# Find process using port 8080
netstat -ano | findstr :8080  # Windows
lsof -i :8080                  # macOS/Linux

# Kill the process or change port in config.json
```

### Devices Not Detected

**Problem**: Devices show "Disconnected" status

**Solutions**:
1. Check physical connections
2. Verify device drivers are installed
3. Check device permissions
4. Restart the bridge service
5. Check bridge logs for errors

### Printer Issues

**Problem**: Printing fails or produces garbled output

**Solutions**:
1. Verify printer is ESC/POS compatible
2. Check paper width setting (58mm vs 80mm)
3. Ensure printer drivers are installed
4. Test with different paper widths
5. Check printer connection

### Scale Reading Issues

**Problem**: Scale readings are inaccurate or unstable

**Solutions**:
1. Calibrate the scale
2. Check serial port settings
3. Verify baud rate matches scale
4. Ensure scale is on stable surface
5. Check for electromagnetic interference

### Connection Issues

**Problem**: Web app can't connect to bridge

**Solutions**:
1. Verify bridge is running
2. Check firewall settings
3. Ensure correct bridge URL
4. Verify pairing code is correct
5. Check browser console for errors

## Security Considerations

### Network Security
- Bridge runs on localhost by default
- Only accepts connections from allowed origins
- Uses pairing code for authentication
- No arbitrary command execution

### Device Security
- Only predefined commands are allowed
- No filesystem access
- No shell command execution
- Rate limiting prevents abuse

### Best Practices
- Use strong pairing codes
- Keep bridge updated
- Monitor logs for suspicious activity
- Restrict network access if possible

## Maintenance

### Regular Tasks
- Check bridge logs weekly
- Update Node.js and dependencies
- Test all devices monthly
- Backup configuration files

### Log Files
- `logs/bridge.log` - Main activity log
- `logs/errors.log` - Error log
- Rotate logs regularly

### Updates
```bash
# Update dependencies
npm update

# Restart bridge
npm stop
npm start
```

## Support

For technical support:
- Check the troubleshooting section
- Review bridge logs
- Contact Qbitslabs support
- Include error messages and logs

## Next Steps

1. Complete hardware testing procedures
2. Configure POS settings
3. Train staff on hardware usage
4. Set up regular maintenance schedule
5. Monitor system performance
