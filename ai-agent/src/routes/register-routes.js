import { getHealth, getReadiness } from './health/health.routes.js';
import { handleAiRequest } from './orchestrator/requests.routes.js';
import { authenticateBridge } from '../security/authentication/bridge-auth.js';
import { readJsonBody } from '../middleware/read-json-body.js';
import { HttpError } from '../utils/http-error.js';

export async function dispatchRequest(request, config) {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  if (pathname === '/health') {
    if (request.method !== 'GET') throw methodNotAllowed('GET');
    return { statusCode: 200, body: getHealth(config) };
  }
  if (pathname === '/ready') {
    if (request.method !== 'GET') throw methodNotAllowed('GET');
    const readiness = getReadiness(config);
    return { statusCode: readiness.status === 'ready' ? 200 : 503, body: readiness };
  }
  if (pathname === '/v1/requests') {
    if (request.method !== 'POST') throw methodNotAllowed('POST');
    authenticateBridge(request, config.bridgeSecret);
    request.body = await readJsonBody(request, { maxBytes: config.maxRequestBodyBytes, timeoutMs: config.requestTimeoutMs });
    return handleAiRequest(request, config);
  }
  throw new HttpError(404, 'ROUTE_NOT_FOUND', 'The requested route was not found.');
}

function methodNotAllowed(allowed) {
  return new HttpError(405, 'METHOD_NOT_ALLOWED', 'The HTTP method is not supported for this route.', { allow: allowed });
}
