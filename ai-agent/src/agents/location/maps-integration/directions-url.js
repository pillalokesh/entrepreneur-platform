import { mapsConfig } from '../../../../config/maps.config.js';
import { isValidCoordinates } from '../distance-calculator/haversine.js';
import { sanitizeText } from '../../../security/input-validation/location-input.js';

export function buildDirectionsUrl(destination, { baseUrl = mapsConfig.directionsBaseUrl } = {}) {
  const params = new URLSearchParams({ api: '1' });
  if (destination?.coordinates && isValidCoordinates(destination.coordinates)) {
    params.set('destination', `${Number(destination.coordinates.latitude)},${Number(destination.coordinates.longitude)}`);
  } else if (destination?.verified === true) {
    const address = sanitizeText(destination.address, 240);
    if (!address) throw new TypeError('A verified destination address is required.');
    params.set('destination', address);
  } else throw new TypeError('Directions require valid coordinates or a verified address.');
  return `${baseUrl}?${params.toString()}`;
}
