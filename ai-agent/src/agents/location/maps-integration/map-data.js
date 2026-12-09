import { isValidCoordinates } from '../distance-calculator/haversine.js';

export function createBusinessLocation(business) {
  if (!business || typeof business.id !== 'string' || !isValidCoordinates(business.coordinates)) throw new TypeError('Business location requires an identifier and valid coordinates.');
  return { businessId: business.id, coordinates: { latitude: Number(business.coordinates.latitude), longitude: Number(business.coordinates.longitude) }, address: typeof business.address === 'string' ? business.address : '' };
}

export function createMapMarker(business) {
  const location = createBusinessLocation(business);
  return { id: location.businessId, position: location.coordinates, title: business.name, ...(Number.isFinite(business.distanceKm) ? { distanceKm: business.distanceKm } : {}) };
}
