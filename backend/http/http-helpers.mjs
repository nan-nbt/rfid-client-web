export function jsonResponse(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(JSON.stringify(payload));
}

export function errorPayload(status, message, error = message) {
  return { success: false, status_code: status, message, error: { message: error } };
}
