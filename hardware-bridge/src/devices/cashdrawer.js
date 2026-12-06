const escpos = require('escpos');
const USB = require('escpos-usb');

let drawerDevice = null;
let drawerType = null;

// Initialize cash drawer
async function initializeCashDrawer(config) {
  try {
    if (config.type === 'usb') {
      // Try to find USB cash drawer
      const device = new USB();
      const printer = new escpos.Printer(device);
      
      device.open((error) => {
        if (error) {
          console.error('USB cash drawer error:', error);
          return;
        }
        
        drawerDevice = printer;
        drawerType = 'usb';
        console.log('USB cash drawer connected');
      });
    }
  } catch (error) {
    console.error('Cash drawer initialization error:', error);
  }
}

// Kick cash drawer
async function kick(params, config) {
  return new Promise((resolve, reject) => {
    if (!drawerDevice) {
      reject(new Error('Cash drawer not initialized'));
      return;
    }

    try {
      // Send cash drawer kick command
      drawerDevice
        .cashdraw(0) // Pin 2
        .close(() => {
          resolve({ success: true, message: 'Cash drawer kicked successfully' });
        });
    } catch (error) {
      reject(error);
    }
  });
}

// Test cash drawer
async function test(params, config) {
  try {
    const result = await kick(params, config);
    return { success: true, message: 'Cash drawer test successful' };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// Get cash drawer status
async function getStatus(config) {
  return {
    status: drawerDevice ? 'connected' : 'disconnected',
    type: drawerType
  };
}

// Cleanup
function cleanup() {
  if (drawerDevice) {
    drawerDevice.close();
    drawerDevice = null;
    drawerType = null;
  }
}

module.exports = {
  initialize: initializeCashDrawer,
  kick,
  test,
  getStatus,
  cleanup
};
