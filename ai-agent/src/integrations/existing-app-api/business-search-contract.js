import { sanitizeText, validateRadiusKm } from '../../security/input-validation/location-input.js';
import { isValidCoordinates } from '../../agents/location/distance-calculator/haversine.js';

export function validateBusinessSearchRequest(input) {
  const category = sanitizeText(input?.category, 100);
  if (!category) throw new TypeError('A search category is required.');
  const location = input?.location;
  if (!location || (location.kind === 'coordinates' && !isValidCoordinates(location.coordinates)) || (location.kind === 'manual' && !sanitizeText(location.query, 160))) {
    throw new TypeError('A valid location context is required.');
  }
  if (!['coordinates', 'manual'].includes(location.kind)) throw new TypeError('Unsupported location context.');
  return { category, location, radiusKm: validateRadiusKm(input.radiusKm) };
}

export function validateBusinessSearchResponse(response) {
  if (!response || !Array.isArray(response.businesses)) throw new TypeError('Business search response is invalid.');
  const center = response.searchCenter;
  if (center !== undefined && center !== null && !isValidCoordinates(center)) throw new TypeError('Business search center is invalid.');
  const businesses = response.businesses.map((item) => {
    if (!item || typeof item.id !== 'string' || typeof item.name !== 'string') throw new TypeError('Business result is invalid.');
    const coordinates = item.coordinates;
    if (coordinates !== null && coordinates !== undefined && !isValidCoordinates(coordinates)) throw new TypeError('Business coordinates are invalid.');
    return { id: item.id, name: sanitizeText(item.name, 160), category: sanitizeText(item.category ?? '', 100), address: sanitizeText(item.address ?? '', 240), coordinates: coordinates ? { latitude: Number(coordinates.latitude), longitude: Number(coordinates.longitude) } : null, isMock: item.isMock === true };
  });
  return { businesses, searchCenter: center ? { latitude: Number(center.latitude), longitude: Number(center.longitude) } : null };
}
