import { haversineDistanceKm, isValidCoordinates } from '../distance-calculator/haversine.js';
import { validateRadiusKm } from '../../../security/input-validation/location-input.js';

export function filterBusinessesByRadius(businesses, center, radiusKm) {
  if (!Array.isArray(businesses)) throw new TypeError('Businesses must be an array.');
  if (!isValidCoordinates(center)) throw new TypeError('A valid search center is required to calculate distances.');
  const radius = validateRadiusKm(radiusKm);
  return businesses
    .filter((business) => isValidCoordinates(business?.coordinates))
    .map((business) => ({ ...business, distanceKm: haversineDistanceKm(center, business.coordinates), distanceType: 'straight-line' }))
    .filter((business) => business.distanceKm <= radius)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}
