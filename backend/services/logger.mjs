const RESERVED_FIELDS = new Set(['timestamp', 'level', 'message']);

export function createLogger(sink = (line) => process.stdout.write(`${line}\n`)) {
  function write(level, message, fields) {
    const record = {
      timestamp: new Date().toISOString(),
      level,
      message
    };
    if (fields && typeof fields === 'object') {
      for (const [key, value] of Object.entries(fields)) {
        if (RESERVED_FIELDS.has(key) || value instanceof Error) continue;
        record[key] = value;
      }
    }
    sink(JSON.stringify(record));
  }

  return {
    info(message, fields) { write('info', message, fields); },
    warn(message, fields) { write('warn', message, fields); },
    error(message, fields) { write('error', message, fields); }
  };
}
