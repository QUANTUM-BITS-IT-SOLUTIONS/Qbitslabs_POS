const { SerialPort } = require('serialport');
const { ReadlineParser } = require('@serialport/parser-readline');

let scaleDevice = null;
let scaleConfig = null;
let currentWeight = 0;
let isStable = false;

// Initialize scale
async function initializeScale(config) {
  try {
    if (config.type === 'serial') {
      const port = new SerialPort({
        path: config.port || 'COM3',
        baudRate: config.baudRate || 9600,
        dataBits: config.dataBits || 8,
        stopBits: config.stopBits || 1,
        parity: config.parity || 'none'
      });

      const parser = port.pipe(new ReadlineParser({ delimiter: '\r\n' }));
      
      port.on('open', () => {
        scaleDevice = port;
        scaleConfig = config;
        console.log('Serial scale connected:', config.port);
        
        // Start reading weight
        startWeightReading();
      });

      port.on('error', (err) => {
        console.error('Serial scale error:', err);
      });

      port.on('close', () => {
        console.log('Serial scale disconnected');
        scaleDevice = null;
        currentWeight = 0;
        isStable = false;
      });

      return true;
    }
  } catch (error) {
    console.error('Scale initialization error:', error);
  }

  return false;
}

// Start reading weight
function startWeightReading() {
  if (!scaleDevice) return;

  const parser = scaleDevice.parser;
  
  parser.on('data', (data) => {
    try {
      const weight = parseWeight(data);
      if (weight !== null) {
        currentWeight = weight;
        isStable = checkStable(weight);
      }
    } catch (error) {
      console.error('Weight parsing error:', error);
    }
  });
}

// Parse weight from scale data
function parseWeight(data) {
  // Common scale protocols: CAS, Mettler, etc.
  // This is a simplified parser - adjust based on your scale protocol
  
  const trimmed = data.trim();
  
  // Try to extract numeric value
  const match = trimmed.match(/(-?\d+\.?\d*)/);
  if (match) {
    return parseFloat(match[1]);
  }
  
  return null;
}

// Check if weight is stable
function checkStable(weight) {
  // Simple stability check - weight hasn't changed significantly
  // In production, implement more sophisticated stability detection
  return Math.abs(weight - currentWeight) < 0.01;
}

// Read current weight
async function read(params, config) {
  return new Promise((resolve, reject) => {
    if (!scaleDevice) {
      reject(new Error('Scale not initialized'));
      return;
    }

    // Wait for stable reading
    const checkStable = setInterval(() => {
      if (isStable) {
        clearInterval(checkStable);
        resolve({
          weight: currentWeight,
          unit: config.unit || 'kg',
          stable: isStable,
          timestamp: new Date().toISOString()
        });
      }
    }, 100);

    // Timeout after 5 seconds
    setTimeout(() => {
      clearInterval(checkStable);
      reject(new Error('Scale reading timeout'));
    }, 5000);
  });
}

// Tare scale
async function tare(params, config) {
  return new Promise((resolve, reject) => {
    if (!scaleDevice) {
      reject(new Error('Scale not initialized'));
      return;
    }

    try {
      // Send tare command (protocol-specific)
      scaleDevice.write('T\r\n');
      resolve({ success: true, message: 'Tare command sent' });
    } catch (error) {
      reject(error);
    }
  });
}

// Zero scale
async function zero(params, config) {
  return new Promise((resolve, reject) => {
    if (!scaleDevice) {
      reject(new Error('Scale not initialized'));
      return;
    }

    try {
      // Send zero command (protocol-specific)
      scaleDevice.write('Z\r\n');
      resolve({ success: true, message: 'Zero command sent' });
    } catch (error) {
      reject(error);
    }
  });
}

// Test scale
async function test(params, config) {
  try {
    const result = await read(params, config);
    return { success: true, weight: result.weight, unit: result.unit };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// Get scale status
async function getStatus(config) {
  return {
    status: scaleDevice ? 'connected' : 'disconnected',
    type: config.type,
    currentWeight: currentWeight,
    isStable: isStable,
    unit: config.unit || 'kg'
  };
}

// Cleanup
function cleanup() {
  if (scaleDevice) {
    scaleDevice.close();
    scaleDevice = null;
    scaleConfig = null;
    currentWeight = 0;
    isStable = false;
  }
}

module.exports = {
  initialize: initializeScale,
  read,
  tare,
  zero,
  test,
  getStatus,
  cleanup
};
