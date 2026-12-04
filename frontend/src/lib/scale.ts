// Digital weighing-scale integration via the Web Serial API.
// Best-effort: returns null when the browser/hardware doesn't support it.

export interface ScaleReading {
  weightKg: number;
  stable: boolean;
}

interface SerialPortLike {
  open: (options: { baudRate: number }) => Promise<void>;
  close: () => Promise<void>;
  readable: ReadableStream<Uint8Array> | null;
}

interface SerialLike {
  requestPort: () => Promise<SerialPortLike>;
  getPorts: () => Promise<SerialPortLike[]>;
}

function serial(): SerialLike | null {
  const nav = navigator as Navigator & { serial?: SerialLike };
  return nav.serial ?? null;
}

export function scaleSupported(): boolean {
  return serial() !== null;
}

/**
 * Connect to a serial scale and stream weight readings.
 * Returns a stop function. Most Indian-market scales stream lines like
 * "ST,GS,+  0.375kg" or "0.375" at 9600 baud — we parse the first float.
 */
export async function connectScale(
  onReading: (r: ScaleReading) => void,
): Promise<() => Promise<void>> {
  const s = serial();
  if (!s) throw new Error('Web Serial API not supported in this browser');
  const port = await s.requestPort();
  await port.open({ baudRate: 9600 });

  const decoder = new TextDecoder();
  let buffer = '';
  let stopped = false;

  const pump = async () => {
    const reader = port.readable?.getReader();
    if (!reader) return;
    try {
      while (!stopped) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          const reading = parseScaleLine(line);
          if (reading) onReading(reading);
        }
      }
    } finally {
      reader.releaseLock();
    }
  };
  void pump();

  return async () => {
    stopped = true;
    try {
      await port.close();
    } catch {
      /* already closed */
    }
  };
}

/** Parse common scale output formats into kg. */
export function parseScaleLine(line: string): ScaleReading | null {
  const stable = /gs|st|ok/i.test(line);
  // Match a signed decimal optionally followed by a unit (kg/g).
  const m = line.match(/([+-]?\d+(?:\.\d+)?)\s*(kg|g)?/i);
  if (!m) return null;
  let v = parseFloat(m[1]);
  if (!Number.isFinite(v)) return null;
  const unit = (m[2] ?? 'kg').toLowerCase();
  if (unit === 'g') v /= 1000;
  if (v < 0) v = 0;
  return { weightKg: Math.round(v * 1000) / 1000, stable };
}
