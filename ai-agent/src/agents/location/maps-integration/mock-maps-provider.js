import { MapsProvider } from './maps-provider.js';
import { createMapMarker } from './map-data.js';

export class MockMapsProvider extends MapsProvider {
  async createMarkers(businesses) {
    if (!Array.isArray(businesses)) throw new TypeError('Businesses must be an array.');
    return businesses.filter((business) => business?.coordinates).map(createMapMarker);
  }
}
