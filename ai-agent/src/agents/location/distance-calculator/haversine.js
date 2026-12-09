const EARTH_RADIUS_KM = 6371.0088;

export function isValidCoordinates(value) {
  if (!value || typeof value !== 'object') return false;
  const latitude = Number(value.latitude);
  const longitude = Number(value.longitude);
  return Number.isFinite(latitude) && Number.isFinite(longitude) && latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
}

export function haversineDistanceKm(origin, destination) {
  if (!isValidCoordinates(origin) || !isValidCoordinates(destination)) throw new TypeError('Valid origin and destination coordinates are required.');
  const radians = (degrees) => degrees * Math.PI / 180;
  const lat1 = radians(Number(origin.latitude));
  const lat2 = radians(Number(destination.latitude));
  const deltaLat = lat2 - lat1;
  const deltaLon = radians(Number(destination.longitude) - Number(origin.longitude));
  const a = Math.sin(deltaLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
