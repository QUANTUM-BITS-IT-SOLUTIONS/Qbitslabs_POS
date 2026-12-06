const escpos = require('escpos');
const USB = require('escpos-usb');
const Network = require('escpos-network');

let printerDevice = null;
let printerType = null;

// Initialize printer
async function initializePrinter(config) {
  try {
    if (config.type === 'usb') {
      // Try to find USB printer
      const device = new USB();
      const printer = new escpos.Printer(device);
      
      device.open((error) => {
        if (error) {
          console.error('USB printer error:', error);
          return;
        }
        
        printerDevice = printer;
        printerType = 'usb';
        console.log('USB printer connected');
      });
    } else if (config.type === 'network') {
      // Network printer
      const device = new Network(config.host, config.port || 9100);
      const printer = new escpos.Printer(device);
      
      device.open((error) => {
        if (error) {
          console.error('Network printer error:', error);
          return;
        }
        
        printerDevice = printer;
        printerType = 'network';
        console.log('Network printer connected:', config.host);
      });
    }
  } catch (error) {
    console.error('Printer initialization error:', error);
  }
}

// Print receipt
async function print(params, config) {
  return new Promise((resolve, reject) => {
    if (!printerDevice) {
      reject(new Error('Printer not initialized'));
      return;
    }

    const { data, width = 80 } = params;
    
    try {
      // Set paper width
      printerDevice.model = escpos.Models.Generic;
      
      // Print receipt data
      printerDevice
        .font('a')
        .align('ct')
        .size(1, 1)
        .text(data)
        .feed(3)
        .cut()
        .close(() => {
          resolve({ success: true, message: 'Receipt printed successfully' });
        });
    } catch (error) {
      reject(error);
    }
  });
}

// Test printer
async function test(params, config) {
  try {
    const testData = `
================================
       PRINTER TEST PAGE
================================
Date: ${new Date().toLocaleString()}
Status: OK
================================
    `;
    
    const result = await print({ data: testData, width: config.width || 80 }, config);
    return { success: true, message: 'Test print successful' };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// Get printer status
async function getStatus(config) {
  return {
    status: printerDevice ? 'connected' : 'disconnected',
    type: printerType,
    paperWidth: config.paperWidth || '80mm'
  };
}

// Cleanup
function cleanup() {
  if (printerDevice) {
    printerDevice.close();
    printerDevice = null;
    printerType = null;
  }
}

module.exports = {
  initialize: initializePrinter,
  print,
  test,
  getStatus,
  cleanup
};
