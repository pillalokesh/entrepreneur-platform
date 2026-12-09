import { createServer } from 'node:http';
import { loadAppConfig } from '../config/app.config.js';
import { dispatchRequest } from './routes/register-routes.js';
import { errorEnvelope, sendJson } from './utils/http-response.js';
import { toSafeError } from './utils/http-error.js';

export function createAiServer({ config = loadAppConfig() } = {}) {
  const server = createServer({ maxHeaderSize: 8192 }, async (request, response) => {
    try {
      const result = await dispatchRequest(request, config);
      sendJson(response, result.statusCode, result.body, result.headers);
    } catch (cause) {
      const error = toSafeError(cause);
      const closeConnection = error.statusCode === 401 || error.statusCode === 413 || error.statusCode === 408;
      if (closeConnection) {
        response.shouldKeepAlive = false;
        response.setHeader('connection', 'close');
        if (!request.complete) request.resume();
      }
      sendJson(response, error.statusCode, errorEnvelope(null, error), error.headers);
    }
  });
  server.requestTimeout = config.requestTimeoutMs;
  server.headersTimeout = Math.max(config.requestTimeoutMs, 1000);
  server.keepAliveTimeout = 5000;
  return server;
}
