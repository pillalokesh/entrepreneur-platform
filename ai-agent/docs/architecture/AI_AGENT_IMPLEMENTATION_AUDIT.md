# AI Agent Implementation Audit

Audit date: 2026-12-09  
Branch checked: `feature/ai-agent`  
Scope: read-only codebase audit. No application implementation was changed during this audit.

## 1. Complete inventory and classification

The inspected tree contains 114 directories and 119 files: 94 zero-byte `.gitkeep` placeholders, five other zero-byte files, and 20 non-empty files. No directories are literally empty because the structure phase put `.gitkeep` files in placeholder directories. A `.gitkeep` marks a placeholder only; it does not represent an implementation.

### Non-empty file inventory

| Path | Classification | Audit finding |
| --- | --- | --- |
| `package.json` | Configuration | Node.js ESM package, Node >=20, `node --test`; no start script or dependencies. |
| `README.md` | Documentation | Brief project overview and test command. |
| `config/app.config.js` | Configuration / implemented | Sets maximum search radius (100 km) and adapter timeout (3000 ms). |
| `config/maps.config.js` | Configuration / partial | Selects mock provider and Google Maps directions URL base; no live provider settings. |
| `config/ai.config.js` | Empty file | No AI settings. |
| `config/security.config.js` | Empty file | No security settings. |
| `config/usage.config.js` | Empty file | No usage or cost settings. |
| `src/agents/location/distance-calculator/haversine.js` | Implemented | Coordinate range check and Haversine distance in kilometres. |
| `src/agents/location/location-detection/location.js` | Partial implementation | Normalizes caller coordinates or manual query/address/area/city/pincode. It does not geocode manual text. |
| `src/agents/location/nearby-search/radius-filter.js` | Implemented | Drops missing/invalid coordinates, calculates straight-line distances, filters, and sorts nearest first. |
| `src/agents/location/nearby-search/location-agent.js` | Partial implementation | Validates the request, calls an injected API client, filters results and optionally makes markers. It is a callable module, not an API endpoint or standalone service. |
| `src/agents/location/maps-integration/maps-provider.js` | Partial implementation | Minimal abstract class contract; no lifecycle or provider error model. |
| `src/agents/location/maps-integration/mock-maps-provider.js` | Implemented mock | Creates marker objects locally and performs no network requests. |
| `src/agents/location/maps-integration/map-data.js` | Implemented | Constructs business location and marker data from coordinates. |
| `src/agents/location/maps-integration/directions-url.js` | Partial implementation | Builds Google Maps URL for coordinates or an address marked `verified`; it does not verify the address itself. |
| `src/integrations/existing-app-api/business-search-contract.js` | Partial implementation | Validates/sanitizes a narrow request and response shape; not a deployed or authenticated backend adapter. |
| `src/integrations/existing-app-api/business-api-client.js` | Partial implementation | Injected adapter client, timeout/abort attempt, and generic errors. No real transport, credential handling, retries, or backend connection. |
| `src/integrations/existing-app-api/mock-business-api.js` | Implemented mock | Contains two explicitly mock-labelled listings and a fixed mock center. The fixed center is not a geocoder and must never be treated as real location resolution. |
| `src/security/authorization/caller.js` | Partial implementation | Checks boolean `authenticated` and `authorized` flags. It is not authentication, token verification, or a trusted request-context provider. |
| `src/security/input-validation/location-input.js` | Partial implementation | Removes control characters, bounds text length, and validates positive radius up to configured maximum. |
| `tests/unit/location-agent.test.js` | Test file | 12 unit-style tests for location, distance, filter, maps URL/provider, mock adapter, errors, and caller guard. |
| `docs/architecture/architecture.md` | Documentation only | High-level future separation and data-flow sketch. |
| `docs/architecture/location-agent.md` | Documentation only | Location modules, request/response shape, privacy assumptions, and test instructions. |
| `.env.example` | Empty file | No environment variables documented. |
| `.gitignore` | Empty file | No ignore rules. |

This audit document and `docs/development-roadmap/DEVELOPMENT_HANDOVER.md` are documentation created for this audit/hand-off. They are not executable modules.

### `.gitkeep` placeholder inventory

Each directory below contains a zero-byte `.gitkeep` and no implementation file (except `config/` and the location/API directories, which also contain the non-empty files listed above):

```text
config/
deployment/{local,production,staging}/
docs/{api-contracts,architecture,cost-management,development-roadmap,security}/
src/agents/admin/{complaint-analysis,duplicate-detection,moderation-assistant,spam-detection}/
src/agents/customer/{course-discovery,product-discovery,service-discovery,smart-search,trainer-discovery}/
src/agents/entrepreneur/{business-analytics,business-growth,business-guidance,business-understanding,customer-conversion,enquiry-assistant,market-intelligence,marketing,post-creator,pricing-profit}/
src/agents/learning/{course-recommendation,learning-guidance,skill-discovery}/
src/agents/location/{distance-calculator,location-detection,maps-integration,nearby-search}/
src/agents/offers/{discount-filter,offer-discovery,offer-validation}/
src/constants/
src/core/{agent-router,context-manager,intent-detection,orchestrator,response-manager}/
src/integrations/{admin-api,customer-api,entrepreneur-api,existing-app-api,maps-api}/
src/middleware/
src/prompts/{admin,customer,entrepreneur,learning,location,offers,system}/
src/providers/{llm-provider,model-selector,provider-fallback}/
src/routes/{admin,customer,entrepreneur,health,orchestrator}/
src/security/{approval-workflow,authentication,authorization,data-protection,input-validation,prompt-injection,rate-limiting}/
src/services/{business-service,cache-service,language-service,location-service,notification-service,search-service}/
src/tools/{analytics-tools,calculation-tools,location-tools,offer-tools,search-tools}/
src/usage/{budget-controls,cost-tracking,token-tracking,user-quotas}/
src/utils/
src/validators/
tests/{agents,integration,mocks,security,unit}/
```

The braces above are compact path notation for the individual directories, not literal directory names. The 94 physical `.gitkeep` files were enumerated during the audit.

### Zero-byte non-`.gitkeep` files

- `.env.example`
- `.gitignore`
- `config/ai.config.js`
- `config/security.config.js`
- `config/usage.config.js`

## 2. Location Agent verification

- Coordinates: latitude and longitude range bounds are checked; numeric strings are coerced to numbers. Non-numeric and out-of-range values are rejected.
- Manual location: query, address, area, city, and pincode input are normalized. There is no geocoder. Manual text remains unresolved until an adapter returns a `searchCenter`.
- Haversine: implemented with a mean Earth radius and kilometre output. This is straight-line distance, not road distance.
- Radius: positive values up to 100 km are accepted; 1/3/5/10 are not enforced as the only options, allowing custom radii. Invalid, zero, and excessive values are rejected.
- Filtering/sorting: only results with valid coordinates are included; distances are computed and sorted ascending. Empty inputs return an empty array.
- Maps abstraction/mock: marker data and a mock provider exist. No mapping SDK or paid API is connected.
- Directions: URL construction works for valid coordinates or for a caller-provided address with `verified: true`. The boolean is not itself proof of verification; only trusted internal verified data should reach this helper.
- Business API contract: request/response shape validation and an injectable mock adapter/client exist. No actual existing-app API transport or authentication exists.
- Authorization: the location helper calls a boolean-flag guard. Since there is no HTTP server/auth middleware, this alone is not a security boundary and an untrusted caller must not be allowed to supply the context object.
- Errors: the adapter client maps upstream failures to generic codes/messages and supports a timeout with abort signal. The mock adapter is the only adapter implemented.
- Tests: see Testing Results below. They cover key happy/error paths but are not exhaustive security or integration tests.

## 3. Missing AI foundation

| Module | Status | Evidence |
| --- | --- | --- |
| Central orchestrator | Missing | `src/core/orchestrator/` is `.gitkeep` only. |
| Intent detection | Missing | `src/core/intent-detection/` is `.gitkeep` only. |
| Agent router | Missing | `src/core/agent-router/` is `.gitkeep` only. |
| Context manager | Missing | `src/core/context-manager/` is `.gitkeep` only. |
| Response manager | Missing | `src/core/response-manager/` is `.gitkeep` only. |
| LLM provider abstraction | Missing | `src/providers/llm-provider/` is `.gitkeep` only. |
| Model selector and fallback | Missing | Both provider directories are `.gitkeep` only. |
| Prompt management | Missing | All prompt directories contain `.gitkeep`; there are no prompt files or loader. |
| Customer agents | Missing | Customer agent folders are placeholders. |
| Entrepreneur agents | Missing | Entrepreneur agent folders are placeholders. |
| Admin agents and human approval | Missing | Admin agent and approval workflow folders are placeholders. |
| Existing-app data adapter | Partial | Contract and mock client exist; real approved authenticated API transport is absent. |
| Authentication/authorization boundary | Missing / partial helper | There is only a boolean assertion helper; no server, identity verification, role policy, or trusted middleware. |
| Rate limiting | Missing | Placeholder only. |
| Prompt injection protection | Missing | Placeholder only; no LLM/prompt path exists yet. |
| Token/cost tracking, quotas, budgets | Missing | Placeholder directories and empty config only. |
| Health route | Missing | Route directory placeholder only; package has no service entrypoint. |
| Error handling | Partial | Generic errors exist only in business API helper and location input; no service-wide error contract. |
| Frontend/backend integration | Missing | No routes or external connection. |

## 4. Security and privacy gaps

1. No HTTP service or authenticated integration boundary exists. The boolean authorization flags are safe only as a trusted internal dependency; they are forgeable if copied from raw client input.
2. No authorization policy maps a verified user/role to data visibility. Per-user location isolation is not enforced by a real API boundary.
3. No rate limiting, request size limits, abuse controls, or deployment/network policy exists.
4. The directions helper trusts `verified: true`; verification provenance is not represented. Only trusted backend data should be accepted.
5. The mock adapter returns a fixed center for manual locations. This is test-only behavior, not geocoding. Real search must fail closed when the approved API cannot resolve a center.
6. API response validation checks basic types and coordinates, but there is no signed/verified origin or authentication yet. `isMock` defaults false for records missing the flag, so the real transport must establish trusted provenance before production use.
7. Text sanitization bounds values/removes controls, but it is not prompt-injection protection, HTML escaping, or a complete schema validator.
8. No secrets are currently present; no API credentials are used. `.env.example` is empty.
9. No source code logs coordinates and there is no persistence/database access in the inspected source. This is a source inspection finding, not a runtime monitoring guarantee.

## 5. Dependency and runtime analysis

- `ai-agent/package.json` declares Node.js >=20, ES modules, and `node --test` only.
- The inspected runtime was Node v24.15.0. The code uses Node built-ins and has no runtime npm dependencies.
- There is no web framework, server entrypoint, start/dev script, lockfile, or deployed process configuration. It is not a runnable API service yet; its modules/tests run independently.
- No dependencies were installed during the audit. No existing backend/frontend dependencies are imported by the AI Agent.
- The actual backend package is separate and was not changed or used by this implementation.

## 6. Final architecture recommendation

Keep every AI module and service inside `ai-agent/`. When approved for implementation:

```text
Existing Search Bar
  -> Existing Backend authentication and role authorization
  -> Explicitly approved secure API bridge
  -> Independent AI Agent HTTP boundary
  -> Input/schema validation and rate controls
  -> Rule-based intent detection and agent router
  -> Relevant agent/orchestrator
  -> Authenticated, allowlisted application API adapter
  -> Structured response validation and response manager
  -> Existing backend/UI
```

The AI Agent must never access PostgreSQL directly. Business records, prices, offers, reviews, analytics, inventory, and availability must come from authorized application APIs; absent data must produce an explicit unavailable/unknown result instead of generated facts. Run deterministic location/rule/calculation work without LLM calls. A future LLM provider should be behind an interface with a mock mode, bounded context, prompt-injection defenses, data minimization, output validation, token/cost limits, quotas, and safe fallback. Admin actions with consequences must require human approval.

## 7. Ordered implementation roadmap

### Phase 2B — Independent service and trusted request boundary

- **Purpose:** Make the project runnable as a separately hosted service and establish health/error/request contracts without connecting the existing application.
- **Files/modules:** add a server entrypoint and `src/routes/health/`; implement shared request/response/error validation and trusted auth-context injection under `src/security/` and `src/middleware/`; update package scripts and README.
- **Inputs/outputs:** health request returns service status; future AI request envelope includes request id, verified caller/role context injected by trusted middleware, user message, optional location, and bounded metadata; responses use a versioned structured envelope.
- **Dependencies:** Node >=20; use built-ins unless a framework is explicitly selected. No existing backend edits. Production auth secret/key must not be invented or placed in source.
- **Security:** never accept `authenticated`/`authorized` flags from an untrusted body; trusted bridge credential verification; request size/time limits; generic errors; no coordinates in logs.
- **Tests:** health success, malformed/oversized requests, untrusted/invalid identity, safe error shape, process startup/shutdown.

### Phase 2C — Rule-based intent, router, orchestrator, response envelope

- **Purpose:** Route known requests deterministically before any model call and establish a small working vertical slice.
- **Files/modules:** `src/core/intent-detection/`, `agent-router/`, `orchestrator/`, `context-manager/`, `response-manager/`, routing constants, and mock agent contract.
- **Inputs/outputs:** normalized request plus trusted caller context -> explicit intent/agent/required data -> typed response or safe unsupported-intent response.
- **Dependencies:** Phase 2B request contract; location search module can be the first callable agent.
- **Security:** allowlisted agent names, bounded context, no role escalation, never synthesize records or business facts.
- **Tests:** each supported intent, ambiguous/unsupported input, route allowlist, authorization preservation, output schema and error paths.

### Phase 2D — Authenticated application-data adapter and customer search vertical slice

- **Purpose:** Replace mock-only results with approved factual data when the application team provides a stable API contract and credentials flow.
- **Files/modules:** `src/integrations/existing-app-api/`, `customer-api/`, customer discovery modules, validators, and integration tests. No changes to existing backend until separately approved.
- **Inputs/outputs:** allowlisted search filters/category/radius/location -> validated factual records and provenance -> structured customer result; empty or unavailable data remains explicit.
- **Dependencies:** approved API contract, authentication scheme, service endpoint, data permissions, and ownership approval. These are not currently available in this repository.
- **Security:** service-to-service auth, least privilege, tenant/user scoping, timeout/response limits, no direct database access, no logging of sensitive locations.
- **Tests:** contract fixtures, auth rejection, timeout, malformed response, tenant isolation, no invented data, redaction.

### Phase 2E — Prompt/LLM abstraction in mock mode

- **Purpose:** Add model-assisted language understanding only where deterministic routing is insufficient.
- **Files/modules:** provider interface/mock provider, model selector/fallback, prompt loader, and orchestrator integration under `src/providers/`, `src/prompts/`, and `src/core/`.
- **Inputs/outputs:** minimized approved context plus prompt version -> provider result -> schema-validated response.
- **Dependencies:** Phase 2C, approved privacy/data-retention policy, and later explicit provider selection/credentials.
- **Security/cost:** injection-resistant instruction/data separation, no secrets/PII in prompts by default, strict token/time limits, fallback, per-user quotas, monthly budget controls, audit-safe metrics.
- **Tests:** mock provider deterministic responses, injection attempts, malformed model output, provider timeout/fallback, token/cost accounting, budget rejection.

### Phase 2F — Domain agents and operational controls

- **Purpose:** Add customer, entrepreneur, and admin agents incrementally after core/data/security interfaces stabilize.
- **Files/modules:** relevant `src/agents/`, `src/tools/`, `src/usage/`, security, route modules and test suites.
- **Inputs/outputs:** domain-specific validated requests and approved source data -> purpose-specific structured answers/actions.
- **Dependencies:** Phase 2C–2E and domain/API contracts; sensitive admin workflows require human approval.
- **Tests:** per-agent unit/integration/security tests, factual grounding, authorization matrix, quotas, moderation approval, cost budgets, failure handling.

## 8. Search-bar integration readiness

The Location Agent is not connected to a search bar. There is no frontend route, existing-backend bridge, AI HTTP endpoint, or approved production business API. The future flow must begin with existing backend authentication/authorization and pass only an explicitly scoped request through a secure bridge. The AI Agent must not connect to PostgreSQL. The mock adapter is development-only and must not be surfaced as genuine marketplace inventory.

## 9. Testing results

Command executed from `ai-agent/`:

```text
npm.cmd test
```

Actual result: 12 tests, 12 passed, 0 failed, 0 skipped, 0 cancelled. The suite covers coordinate validity, Haversine distance, radius filtering/order, empty results, manual/missing location, directions URL, mock maps, mock API, timeout/failure, caller guard, and unresolved manual location. No external integrations or production security properties were tested.

## 10. Recommended next task

Implement **Phase 2B — Independent AI service runtime and trusted request boundary** inside `ai-agent/` only. First agree on the service request envelope and trusted bridge authentication contract; build health and request handling without connecting to the existing backend or database. This is the prerequisite for an orchestrator and for any future search-bar integration.
