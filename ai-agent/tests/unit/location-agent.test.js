import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidCoordinates, haversineDistanceKm } from '../../src/agents/location/distance-calculator/haversine.js';
import { filterBusinessesByRadius } from '../../src/agents/location/nearby-search/radius-filter.js';
import { resolveLocation, LocationInputError } from '../../src/agents/location/location-detection/location.js';
import { buildDirectionsUrl } from '../../src/agents/location/maps-integration/directions-url.js';
import { MockMapsProvider } from '../../src/agents/location/maps-integration/mock-maps-provider.js';
import { MockBusinessSearchAdapter } from '../../src/integrations/existing-app-api/mock-business-api.js';
import { createBusinessApiClient, BusinessApiError } from '../../src/integrations/existing-app-api/business-api-client.js';
import { searchNearbyBusinesses } from '../../src/agents/location/nearby-search/location-agent.js';

const center = { latitude: 17.6883, longitude: 83.2185 };
const callerContext = { authenticated: true, authorized: true, subject: 'test-caller' };

test('accepts valid coordinates and rejects invalid coordinate ranges', () => {
  assert.equal(isValidCoordinates(center), true);
  assert.equal(isValidCoordinates({ latitude: 91, longitude: 0 }), false);
  assert.equal(isValidCoordinates({ latitude: 0, longitude: -181 }), false);
  assert.equal(isValidCoordinates({ latitude: 'north', longitude: 0 }), false);
});

test('calculates Haversine distance in kilometres', () => {
  assert.ok(Math.abs(haversineDistanceKm({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 1 }) - 111.195) < 0.02);
  assert.throws(() => haversineDistanceKm({}, center), /Valid origin/);
});

test('filters by radius and sorts nearest first without adding road-distance claims', () => {
  const results = filterBusinessesByRadius([
    { id: 'far', coordinates: { latitude: 17.70, longitude: 83.22 } },
    { id: 'near', coordinates: { latitude: 17.689, longitude: 83.219 } },
    { id: 'missing', coordinates: null },
  ], center, 3);
  assert.deepEqual(results.map((item) => item.id), ['near', 'far']);
  assert.equal(results[0].distanceType, 'straight-line');
  assert.throws(() => filterBusinessesByRadius([], center, 0));
});

test('returns an empty list for empty input', () => assert.deepEqual(filterBusinessesByRadius([], center, 3), []));

test('accepts sanitized manual location text without silently resolving coordinates', () => {
  assert.deepEqual(resolveLocation({ area: '  Pendurthi\n ' }), { kind: 'manual', query: 'Pendurthi', source: 'caller-input' });
});

test('reports missing or invalid location safely', () => {
  assert.throws(() => resolveLocation(undefined), (error) => error instanceof LocationInputError && error.code === 'LOCATION_REQUIRED');
  assert.throws(() => resolveLocation({ coordinates: { latitude: 99, longitude: 0 } }), (error) => error.code === 'INVALID_COORDINATES');
});

test('builds directions URLs only for valid coordinates or verified addresses', () => {
  const url = new URL(buildDirectionsUrl({ coordinates: center }));
  assert.equal(url.searchParams.get('destination'), `${center.latitude},${center.longitude}`);
  assert.equal(new URL(buildDirectionsUrl({ verified: true, address: 'Pendurthi' })).searchParams.get('destination'), 'Pendurthi');
  assert.throws(() => buildDirectionsUrl({ address: 'unverified' }));
  assert.throws(() => buildDirectionsUrl({ coordinates: { latitude: 91, longitude: 0 } }));
});

test('mock maps provider makes map markers from verified business coordinates', async () => {
  const markers = await new MockMapsProvider().createMarkers([{ id: 'b1', name: 'Mock business', coordinates: center, distanceKm: 1.2 }, { id: 'b2', name: 'Unknown', coordinates: null }]);
  assert.deepEqual(markers, [{ id: 'b1', position: center, title: 'Mock business', distanceKm: 1.2 }]);
});

test('mock business adapter labels its development data and validates the contract', async () => {
  const client = createBusinessApiClient({ adapter: new MockBusinessSearchAdapter() });
  const result = await client.search({ category: 'homemade pickles', location: { kind: 'manual', query: 'Pendurthi' }, radiusKm: 3 });
  assert.equal(result.businesses.length, 1);
  assert.equal(result.businesses[0].isMock, true);
  assert.deepEqual(result.searchCenter, center);
});

test('handles API timeout and API failure with safe error messages', async () => {
  const slow = createBusinessApiClient({ adapter: { search: () => new Promise(() => {}) }, timeoutMs: 10 });
  await assert.rejects(slow.search({ category: 'pickles', location: { kind: 'manual', query: 'Pendurthi' }, radiusKm: 3 }), (error) => error instanceof BusinessApiError && error.code === 'API_TIMEOUT' && !error.message.includes('Pendurthi'));
  const failed = createBusinessApiClient({ adapter: { search: async () => { throw new Error('private upstream detail'); } } });
  await assert.rejects(failed.search({ category: 'pickles', location: { kind: 'manual', query: 'Pendurthi' }, radiusKm: 3 }), (error) => error.code === 'API_UNAVAILABLE' && !error.message.includes('private upstream'));
});

test('location agent requires an authorized caller and computes only straight-line results', async () => {
  const businessApi = createBusinessApiClient({ adapter: new MockBusinessSearchAdapter() });
  await assert.rejects(searchNearbyBusinesses({ category: 'pickles', radiusKm: 3, location: { coordinates: center } }, { businessApi }), (error) => error.code === 'CALLER_NOT_AUTHORIZED');
  const result = await searchNearbyBusinesses({ category: 'pickles', radiusKm: 3, location: { coordinates: center } }, { businessApi, mapsProvider: new MockMapsProvider(), callerContext });
  assert.equal(result.results[0].isMock, true);
  assert.equal(result.distanceType, 'straight-line');
  assert.equal(result.markers[0].id, result.results[0].id);
});

test('manual search does not invent a center when approved API cannot resolve it', async () => {
  const businessApi = { search: async () => ({ businesses: [], searchCenter: null }) };
  const result = await searchNearbyBusinesses({ category: 'pickles', radiusKm: 3, location: { city: 'Pendurthi' } }, { businessApi, callerContext });
  assert.deepEqual(result.results, []);
  assert.equal(result.searchCenter, null);
});
