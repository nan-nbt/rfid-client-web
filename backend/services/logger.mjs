export function createLogger(sink = (line) => process.stdout.write(`${line}\n`)) {
  function write(_level, message) {
    sink(`${new Date().toISOString()}: ${message}`);
  }

  return {
    info(message, fields) { write('info', message, fields); },
    warn(message, fields) { write('warn', message, fields); },
    error(message, fields) { write('error', message, fields); }
  };
}
