export const mockBusinesses = Object.freeze([
  { id: 'mock-pickle-001', name: 'Mock Homemade Pickle Seller', category: 'homemade pickles', address: 'Mock listing for local development', coordinates: { latitude: 17.6883, longitude: 83.2185 }, isMock: true },
  { id: 'mock-coaching-001', name: 'Mock Software Coaching Center', category: 'software coaching', address: 'Mock listing for local development', coordinates: { latitude: 17.6900, longitude: 83.2200 }, isMock: true },
]);

export class MockBusinessSearchAdapter {
  constructor({ businesses = mockBusinesses, searchCenter = { latitude: 17.6883, longitude: 83.2185 } } = {}) { this.businesses = businesses; this.searchCenter = searchCenter; }
  async search(request, { signal } = {}) {
    if (signal?.aborted) throw new Error('Request aborted.');
    const needle = request.category.toLocaleLowerCase();
    return { businesses: this.businesses.filter((item) => item.category.toLocaleLowerCase().includes(needle) || needle.includes(item.category.toLocaleLowerCase())), searchCenter: this.searchCenter };
  }
}
