const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const WebSocket = require('ws');
const http = require('http');
const path = require('path');
const fs = require('fs');
const { createLogger, format, transports } = require('winston');
const { combine, timestamp, printf, colorize } = format;

// Load configuration
const configPath = path.join(__dirname, '..', 'config.json');
const config = fs.existsSync(configPath) ? JSON.parse(fs.readFileSync(configPath, 'utf8')) : {};

// Setup logging
const logFormat = printf(({ level, message, timestamp }) => {
  return `${timestamp} [${level}]: ${message}`;
});

const logger = createLogger({
  level: config.logging?.level || 'info',
  format: combine(
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    logFormat
  ),
  transports: [
    new transports.Console({
      format: combine(colorize(), logFormat)
    }),
    new transports.File({
      filename: config.logging?.file || 'logs/bridge.log',
      maxsize: config.logging?.maxSize || '10m',
      maxFiles: config.logging?.maxFiles || 5
    }),
    new transports.File({
      filename: config.logging?.errorFile || 'logs/errors.log',
      level: 'error',
      maxsize: config.logging?.maxSize || '10m',
      maxFiles: config.logging?.maxFiles || 5
    })
  ]
});

// Create Express app
const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Middleware
app.use(helmet());
app.use(cors({
  origin: config.allowedOrigins || ['http://localhost:3000'],
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate limiting
const limiter = rateLimit({
  windowMs: config.security?.rateLimit?.windowMs || 60000,
  max: config.security?.rateLimit?.max || 100,
  message: 'Too many requests, please try again later.'
});
app.use(limiter);

// WebSocket connection handling
wss.on('connection', (ws, req) => {
  const origin = req.headers.origin;
  const allowedOrigins = config.allowedOrigins || [];
  
  if (!allowedOrigins.includes(origin)) {
    logger.warn(`Rejected WebSocket connection from unauthorized origin: ${origin}`);
    ws.close(1008, 'Unauthorized origin');
    return;
  }

  logger.info(`WebSocket client connected from ${origin}`);

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      handleWebSocketMessage(ws, data);
    } catch (error) {
      logger.error(`WebSocket message error: ${error.message}`);
      ws.send(JSON.stringify({ type: 'error', message: 'Invalid message format' }));
    }
  });

  ws.on('close', () => {
    logger.info('WebSocket client disconnected');
  });

  ws.on('error', (error) => {
    logger.error(`WebSocket error: ${error.message}`);
  });
});

// Handle WebSocket messages
function handleWebSocketMessage(ws, data) {
  const { type, payload } = data;
  
  switch (type) {
    case 'pair':
      handlePairing(ws, payload);
      break;
    case 'command':
      handleCommand(ws, payload);
      break;
    case 'status':
      handleStatusRequest(ws);
      break;
    default:
      ws.send(JSON.stringify({ type: 'error', message: 'Unknown message type' }));
  }
}

// Handle pairing request
function handlePairing(ws, payload) {
  const { pairingCode } = payload;
  
  if (pairingCode !== config.pairingCode) {
    logger.warn('Invalid pairing code attempted');
    ws.send(JSON.stringify({ type: 'error', message: 'Invalid pairing code' }));
    return;
  }

  ws.isPaired = true;
  logger.info('Client paired successfully');
  ws.send(JSON.stringify({ type: 'paired', message: 'Successfully paired with hardware bridge' }));
}

// Handle device commands
function handleCommand(ws, payload) {
  if (!ws.isPaired) {
    ws.send(JSON.stringify({ type: 'error', message: 'Not paired with bridge' }));
    return;
  }

  const { deviceType, command, params } = payload;
  
  // Validate command
  if (!isValidCommand(deviceType, command)) {
    logger.warn(`Invalid command attempted: ${deviceType}.${command}`);
    ws.send(JSON.stringify({ type: 'error', message: 'Invalid command' }));
    return;
  }

  // Execute command
  executeDeviceCommand(deviceType, command, params)
    .then(result => {
      ws.send(JSON.stringify({ type: 'result', data: result }));
    })
    .catch(error => {
      logger.error(`Command execution error: ${error.message}`);
      ws.send(JSON.stringify({ type: 'error', message: error.message }));
    });
}

// Handle status request
function handleStatusRequest(ws) {
  if (!ws.isPaired) {
    ws.send(JSON.stringify({ type: 'error', message: 'Not paired with bridge' }));
    return;
  }

  getDeviceStatus()
    .then(status => {
      ws.send(JSON.stringify({ type: 'status', data: status }));
    })
    .catch(error => {
      logger.error(`Status request error: ${error.message}`);
      ws.send(JSON.stringify({ type: 'error', message: error.message }));
    });
}

// Validate command
function isValidCommand(deviceType, command) {
  const validCommands = {
    scanner: ['read', 'test'],
    printer: ['print', 'test', 'status'],
    cashDrawer: ['kick', 'test'],
    scale: ['read', 'test', 'tare', 'zero']
  };

  return validCommands[deviceType]?.includes(command) || false;
}

// Execute device command
async function executeDeviceCommand(deviceType, command, params) {
  const deviceConfig = config.devices?.[deviceType];
  
  if (!deviceConfig?.enabled) {
    throw new Error(`Device type ${deviceType} is not enabled`);
  }

  // Load device driver
  const driver = require(`./devices/${deviceType}`);
  
  if (!driver[command]) {
    throw new Error(`Command ${command} not supported for ${deviceType}`);
  }

  return await driver[command](params, deviceConfig);
}

// Get device status
async function getDeviceStatus() {
  const status = {
    bridge: {
      version: '1.0.0',
      uptime: process.uptime(),
      timestamp: new Date().toISOString()
    },
    devices: {}
  };

  for (const [deviceType, deviceConfig] of Object.entries(config.devices || {})) {
    if (deviceConfig.enabled) {
      try {
        const driver = require(`./devices/${deviceType}`);
        status.devices[deviceType] = await driver.getStatus(deviceConfig);
      } catch (error) {
        status.devices[deviceType] = {
          status: 'error',
          error: error.message
        };
      }
    }
  }

  return status;
}

// REST API endpoints
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

app.get('/devices', async (req, res) => {
  try {
    const status = await getDeviceStatus();
    res.json(status.devices);
  } catch (error) {
    logger.error(`Devices endpoint error: ${error.message}`);
    res.status(500).json({ error: error.message });
  }
});

app.post('/print', async (req, res) => {
  try {
    const { deviceId, data, width } = req.body;
    const result = await executeDeviceCommand('printer', 'print', { data, width });
    res.json(result);
  } catch (error) {
    logger.error(`Print endpoint error: ${error.message}`);
    res.status(500).json({ error: error.message });
  }
});

app.get('/scale/read', async (req, res) => {
  try {
    const { deviceId } = req.query;
    const result = await executeDeviceCommand('scale', 'read', { deviceId });
    res.json(result);
  } catch (error) {
    logger.error(`Scale read endpoint error: ${error.message}`);
    res.status(500).json({ error: error.message });
  }
});

app.post('/cashdrawer/kick', async (req, res) => {
  try {
    const { deviceId } = req.body;
    const result = await executeDeviceCommand('cashDrawer', 'kick', { deviceId });
    res.json(result);
  } catch (error) {
    logger.error(`Cash drawer kick endpoint error: ${error.message}`);
    res.status(500).json({ error: error.message });
  }
});

// Start server
const PORT = config.port || 8080;
const HOST = config.host || '127.0.0.1';

server.listen(PORT, HOST, () => {
  logger.info(`Hardware Bridge started on ${HOST}:${PORT}`);
  logger.info(`WebSocket server ready for connections`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  logger.info('Shutting down Hardware Bridge...');
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

process.on('SIGTERM', () => {
  logger.info('Shutting down Hardware Bridge...');
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});
