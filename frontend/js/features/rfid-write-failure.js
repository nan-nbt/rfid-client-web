export function createRfidResponseError(response, payload, fallbackMessage = 'Request failed.') {
  const status = response?.status;
  const message = payload?.error?.message || payload?.message || response?.statusText || fallbackMessage;
  const confirmedFailure = Number.isInteger(status)
    && status >= 400
    && status < 500
    && ![401, 403, 408].includes(status)
    && payload?.success === false
    && payload?.message !== 'Invalid API response';
  const error = new Error(`${status ?? 'Unknown status'}: ${message}`);
  error.status = status;
  error.confirmedFailure = confirmedFailure;
  return error;
}

export function shouldContinueAfterRfidWriteError(error) {
  return error?.confirmedFailure === true;
}
