const { SerialPort } = require('serialport');
const { ReadlineParser } = require('@serialport/parser-readline');
const HID = require('node-hid');

let scannerDevice = null;
let scannerType = null;

// Initialize scanner
async function initializeScanner(config) {
  try {
    if (config.type === 'usb') {
      // Try to find USB HID scanner
      const devices = HID.devices();
      const scanner = devices.find(d => 
        d.usagePage === 0x01 && 
        (d.usage === 0x06 || d.usage === 0x07) // Keyboard or scanner
      );

      if (scanner) {
        scannerDevice = new HID.HID(scanner.path);
        scannerType = 'usb';
        console.log('USB scanner detected:', scanner.path);
        return true;
      }
    } else if (config.type === 'serial') {
      // Try to connect to serial scanner
      const port = new SerialPort({
        path: config.port || 'COM1',
        baudRate: config.baudRate || 9600
      });

      const parser = port.pipe(new ReadlineParser({ delimiter: '\r\n' }));
      
      port.on('open', () => {
        scannerDevice = port;
        scannerType = 'serial';
        console.log('Serial scanner connected:', config.port);
      });

      port.on('error', (err) => {
        console.error('Serial scanner error:', err);
      });

      return true;
    }
  } catch (error) {
    console.error('Scanner initialization error:', error);
  }

  return false;
}

// Read barcode
async function read(params, config) {
  return new Promise((resolve, reject) => {
    if (!scannerDevice) {
      reject(new Error('Scanner not initialized'));
      return;
    }

    const timeout = setTimeout(() => {
      reject(new Error('Scanner read timeout'));
    }, 5000);

    if (scannerType === 'usb') {
      scannerDevice.read((error, data) => {
        clearTimeout(timeout);
        if (error) {
          reject(error);
          return;
        }
        
        // Parse HID data
        const barcode = parseHIDData(data);
        resolve({ barcode, timestamp: new Date().toISOString() });
      });
    } else if (scannerType === 'serial') {
      const parser = scannerDevice.parser;
      parser.once('data', (data) => {
        clearTimeout(timeout);
        resolve({ barcode: data.trim(), timestamp: new Date().toISOString() });
      });
    }
  });
}

// Test scanner
async function test(params, config) {
  try {
    const result = await read(params, config);
    return { success: true, barcode: result.barcode };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// Get scanner status
async function getStatus(config) {
  return {
    status: scannerDevice ? 'connected' : 'disconnected',
    type: scannerType,
    device: scannerDevice ? 'detected' : 'not_found'
  };
}

// Parse HID data to barcode
function parseHIDData(data) {
  // HID data is typically 8 bytes per keypress
  // Convert to ASCII characters
  let barcode = '';
  
  for (let i = 0; i < data.length; i += 8) {
    const keyCode = data[i + 2]; // Key code is at offset 2
    
    // Map key codes to characters
    if (keyCode >= 0x04 && keyCode <= 0x1D) {
      // Letters A-Z
      barcode += String.fromCharCode(keyCode + 0x60);
    } else if (keyCode >= 0x1E && keyCode <= 0x27) {
      // Numbers 1-0
      barcode += String.fromCharCode(keyCode + 0x1E);
    } else if (keyCode === 0x28) {
      barcode += '\n'; // Enter
    } else if (keyCode === 0x2C) {
      barcode += ' '; // Space
    }
  }
  
  return barcode.trim();
}

// Cleanup
function cleanup() {
  if (scannerDevice) {
    if (scannerType === 'usb') {
      scannerDevice.close();
    } else if (scannerType === 'serial') {
      scannerDevice.close();
    }
    scannerDevice = null;
    scannerType = null;
  }
}

module.exports = {
  initialize: initializeScanner,
  read,
  test,
  getStatus,
  cleanup
};
