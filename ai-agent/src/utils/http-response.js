export function sendJson(response, statusCode, body, headers = {}) {
  if (response.headersSent || response.destroyed) return;
  const payload = Buffer.from(JSON.stringify(body));
  response.writeHead(statusCode, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': payload.byteLength,
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    ...headers,
  });
  response.end(payload);
}

export function errorEnvelope(requestId, error) {
  return {
    requestId: requestId ?? null,
    status: 'error',
    message: error.message,
    selectedAgent: null,
    result: null,
    error: { code: error.code },
  };
}
