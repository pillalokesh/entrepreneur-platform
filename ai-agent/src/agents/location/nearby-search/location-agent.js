import { resolveLocation } from '../location-detection/location.js';
import { validateRadiusKm, sanitizeText } from '../../../security/input-validation/location-input.js';
import { filterBusinessesByRadius } from './radius-filter.js';
import { assertAuthorizedCaller } from '../../../security/authorization/caller.js';

export async function searchNearbyBusinesses(input, { businessApi, mapsProvider, callerContext }) {
  assertAuthorizedCaller(callerContext);
  if (!businessApi || typeof businessApi.search !== 'function') throw new TypeError('Business API client is required.');
  const category = sanitizeText(input?.category, 100);
  if (!category) throw new TypeError('A search category is required.');
  const location = resolveLocation(input?.location);
  const radiusKm = validateRadiusKm(input?.radiusKm);
  const result = await businessApi.search({ category, location, radiusKm });
  const center = location.kind === 'coordinates' ? location.coordinates : result.searchCenter;
  if (!center) return { results: [], searchCenter: null, message: 'The location could not be resolved for distance filtering.' };
  const results = filterBusinessesByRadius(result.businesses, center, radiusKm);
  const markers = mapsProvider ? await mapsProvider.createMarkers(results) : [];
  return { results, searchCenter: center, markers, distanceType: 'straight-line' };
}
