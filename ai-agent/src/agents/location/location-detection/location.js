import { sanitizeText } from '../../../security/input-validation/location-input.js';
import { isValidCoordinates } from '../distance-calculator/haversine.js';

export class LocationInputError extends Error {
  constructor(code, message) { super(message); this.name = 'LocationInputError'; this.code = code; }
}

export function resolveLocation(input) {
  if (!input || typeof input !== 'object') throw new LocationInputError('LOCATION_REQUIRED', 'A location is required.');
  if (input.coordinates !== undefined) {
    if (!isValidCoordinates(input.coordinates)) throw new LocationInputError('INVALID_COORDINATES', 'Location coordinates are invalid.');
    return { kind: 'coordinates', coordinates: { latitude: Number(input.coordinates.latitude), longitude: Number(input.coordinates.longitude) }, source: 'authorized-caller' };
  }
  const text = sanitizeText(input.query ?? input.address ?? input.area ?? input.city ?? input.pincode, 160);
  if (!text) throw new LocationInputError('LOCATION_REQUIRED', 'A location is required.');
  return { kind: 'manual', query: text, source: 'caller-input' };
}
