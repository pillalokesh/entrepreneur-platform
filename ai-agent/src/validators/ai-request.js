import { securityConfig } from '../../config/security.config.js';
import { isValidCoordinates } from '../agents/location/distance-calculator/haversine.js';
import { HttpError } from '../utils/http-error.js';

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}

function rejectUnknownKeys(value, allowed, field) {
  const unknown = Object.keys(value).find((key) => !allowed.includes(key));
  if (unknown) throw new HttpError(400, 'INVALID_REQUEST', `${field} contains an unsupported field.`);
}

export function validateAiRequest(value) {
  if (!isPlainObject(value)) throw new HttpError(400, 'INVALID_REQUEST', 'A JSON request object is required.');
  rejectUnknownKeys(value, ['requestId', 'userMessage', 'callerContext', 'locationContext', 'metadata'], 'Request');

  if (typeof value.requestId !== 'string' || !/^[A-Za-z0-9._:-]{1,128}$/.test(value.requestId) || value.requestId.length > securityConfig.maxRequestIdLength) {
    throw new HttpError(400, 'INVALID_REQUEST_ID', 'A valid requestId is required.');
  }
  if (typeof value.userMessage !== 'string' || !value.userMessage.trim() || value.userMessage.length > securityConfig.maxUserMessageLength) {
    throw new HttpError(400, 'INVALID_USER_MESSAGE', `userMessage must contain 1 to ${securityConfig.maxUserMessageLength} characters.`);
  }
  if (!isPlainObject(value.callerContext)) throw new HttpError(400, 'INVALID_CALLER_CONTEXT', 'A verified callerContext is required.');
  rejectUnknownKeys(value.callerContext, ['subject', 'role'], 'callerContext');
  if (typeof value.callerContext.subject !== 'string' || !value.callerContext.subject.trim() || value.callerContext.subject.length > securityConfig.maxCallerSubjectLength) {
    throw new HttpError(400, 'INVALID_CALLER_CONTEXT', 'callerContext.subject is invalid.');
  }
  if (!securityConfig.supportedRoles.includes(value.callerContext.role)) throw new HttpError(400, 'UNSUPPORTED_ROLE', 'callerContext.role is not supported.');

  const normalized = {
    requestId: value.requestId,
    userMessage: value.userMessage.trim(),
    callerContext: Object.freeze({ subject: value.callerContext.subject.trim(), role: value.callerContext.role }),
  };
  if (Object.hasOwn(value, 'locationContext')) normalized.locationContext = validateLocationContext(value.locationContext);
  if (Object.hasOwn(value, 'metadata')) normalized.metadata = validateMetadata(value.metadata);
  return Object.freeze(normalized);
}

function validateLocationContext(value) {
  if (!isPlainObject(value)) throw new HttpError(400, 'INVALID_LOCATION_CONTEXT', 'locationContext must be an object.');
  if (value.kind === 'coordinates') {
    rejectUnknownKeys(value, ['kind', 'coordinates'], 'locationContext');
    if (!isValidCoordinates(value.coordinates)) throw new HttpError(400, 'INVALID_LOCATION_CONTEXT', 'locationContext coordinates are invalid.');
    return Object.freeze({ kind: 'coordinates', coordinates: Object.freeze({ latitude: Number(value.coordinates.latitude), longitude: Number(value.coordinates.longitude) }) });
  }
  if (value.kind === 'manual') {
    rejectUnknownKeys(value, ['kind', 'query'], 'locationContext');
    if (typeof value.query !== 'string' || !value.query.trim() || value.query.length > securityConfig.maxLocationQueryLength) {
      throw new HttpError(400, 'INVALID_LOCATION_CONTEXT', 'locationContext.query is invalid.');
    }
    return Object.freeze({ kind: 'manual', query: value.query.trim() });
  }
  throw new HttpError(400, 'INVALID_LOCATION_CONTEXT', 'locationContext.kind is not supported.');
}

function validateMetadata(value) {
  if (!isPlainObject(value) || Object.keys(value).length > securityConfig.maxMetadataEntries) throw new HttpError(400, 'INVALID_METADATA', 'metadata must be a bounded object.');
  const safe = {};
  for (const [key, item] of Object.entries(value)) {
    if (!/^[A-Za-z][A-Za-z0-9_.-]{0,39}$/.test(key)) throw new HttpError(400, 'INVALID_METADATA', 'metadata contains an invalid key.');
    if (typeof item === 'string') {
      if (item.length > securityConfig.maxMetadataStringLength) throw new HttpError(400, 'INVALID_METADATA', 'metadata contains an oversized value.');
      safe[key] = item;
    } else if (item === null || typeof item === 'boolean' || (typeof item === 'number' && Number.isFinite(item))) safe[key] = item;
    else throw new HttpError(400, 'INVALID_METADATA', 'metadata values must be simple scalar values.');
  }
  return Object.freeze(safe);
}
