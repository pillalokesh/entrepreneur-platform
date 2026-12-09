import { createHash, timingSafeEqual } from 'node:crypto';
import { HttpError } from '../../utils/http-error.js';
import { securityConfig } from '../../../config/security.config.js';

function digest(value) {
  return createHash('sha256').update(value, 'utf8').digest();
}

export function hasValidBridgeCredential(headerValue, configuredSecret) {
  if (typeof configuredSecret !== 'string' || !configuredSecret) return false;
  if (typeof headerValue !== 'string') return false;
  const match = new RegExp(`^${securityConfig.bridgeAuthorizationScheme} ([^\\s]{1,512})$`, 'i').exec(headerValue);
  if (!match) return false;
  const suppliedDigest = digest(match[1]);
  const expectedDigest = digest(configuredSecret);
  return timingSafeEqual(suppliedDigest, expectedDigest);
}

export function authenticateBridge(request, configuredSecret) {
  if (!configuredSecret) throw new HttpError(503, 'SERVICE_NOT_READY', 'The service is not ready to accept requests.');
  if (!hasValidBridgeCredential(request.headers.authorization, configuredSecret)) {
    throw new HttpError(401, 'BRIDGE_AUTHENTICATION_REQUIRED', 'Valid bridge credentials are required.', { 'www-authenticate': 'Bearer realm="ai-agent"' });
  }
  return Object.freeze({ bridgeAuthenticated: true });
}
