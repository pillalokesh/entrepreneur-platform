# Location Agent and Maps foundation

## Architecture and data flow

An authenticated caller in the existing application backend is expected to pass an authorized request to the future AI service. The Location Agent validates the category, radius, and location context, then calls the `BusinessSearchAdapter` contract. That adapter represents an approved, authenticated backend API; this phase includes only a mock implementation and never accesses PostgreSQL. The response may include a verified `searchCenter` when a manual area or city query has been resolved by the approved API. Without a center, the agent returns no distance-filtered results rather than guessing coordinates.

For coordinate searches, the caller must supply coordinates. The agent does not read browser GPS. Frontend GPS use requires explicit consent and is outside this service. Manual city, area, address, or pincode text is sanitized and carried as unresolved context until the approved API returns a center.

## Module responsibilities

- `location-detection/location.js`: validates caller coordinates or normalizes manual location text.
- `distance-calculator/haversine.js`: validates latitude/longitude ranges and calculates great-circle distance in kilometres.
- `nearby-search/radius-filter.js`: excludes results without valid coordinates, filters to the requested radius, and sorts nearest first. Distances are straight-line distances, never road distances.
- `nearby-search/location-agent.js`: requires authenticated and authorized caller context, validates the request, invokes the API adapter, filters results, and optionally requests markers.
- `maps-integration/`: defines map marker/location data, a provider interface, a deterministic mock provider, and directions URL generation.
- `existing-app-api/`: defines the expected business-search contract, validation, safe timeout/failure handling, and clearly marked mock results.

## Search request and response

Request contract:

```json
{
  "category": "homemade pickles",
  "radiusKm": 3,
  "location": { "kind": "manual", "query": "Pendurthi" }
}
```

For authorized coordinates, use `"location": { "kind": "coordinates", "coordinates": { "latitude": 17.68, "longitude": 83.21 } }`. Radius accepts a positive number up to the configured 100 km maximum; common presets are 1, 3, 5, and 10 km.

The approved business API adapter returns `{ "businesses": [...], "searchCenter": { "latitude": 17.68, "longitude": 83.21 } }`. `searchCenter` may be null if a manual location could not be resolved. Each business requires an id and name; coordinates may be null. Only records with valid coordinates are distance-filtered. Mock records carry `isMock: true` and mock identifiers. No production listings are fabricated.

The Location Agent response contains `results`, `searchCenter`, `markers`, and `distanceType: "straight-line"`. Each result distance is in `distanceKm`. There is no road-distance or travel-time calculation.

## Maps and directions

Markers are generated only from business records with valid coordinates. `MapsProvider` is provider-independent; `MockMapsProvider` performs no external calls. `buildDirectionsUrl` creates a Google Maps directions link for validated destination coordinates or an explicitly verified address. A link does not imply road distance or live travel time. A future provider can implement the interface and be selected through `config/maps.config.js`; adding it will require an explicit later phase and its own credentials and cost review.

## Security and privacy

The agent helper requires trusted authenticated and authorized caller context; a raw request cannot grant itself authorization. The future API boundary must obtain that context from the approved backend bridge. Input text is bounded and control characters are removed. Coordinates and locations are never logged or persisted here. Errors exposed by the API client use stable codes and generic messages. The AI service must not connect to PostgreSQL and may obtain application data only through approved authenticated APIs. The service does not access browser GPS or expose another user's private location.

## Development and tests

Requires Node.js 20 or newer. From `ai-agent/`, run `npm test` (or `node --test`). The phase uses Node built-ins only; it has no paid LLM or Maps calls and no external service dependency.
