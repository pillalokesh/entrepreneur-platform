# AI Request API Contract

Base URL for local development: `http://127.0.0.1:3001`.

## `GET /health`

Unauthenticated liveness response, HTTP 200:

```json
{
  "service": "entrepreneur-platform-ai-agent",
  "status": "ok",
  "version": "0.1.0",
  "runtime": { "status": "running" }
}
```

## `GET /ready`

Reports readiness without revealing configuration. Returns HTTP 200 with `status: "ready"` when the bridge secret is configured, or HTTP 503 with `status: "not_ready"` otherwise.

## `POST /v1/requests`

Headers: `Content-Type: application/json`, `Authorization: Bearer <bridge-secret>`.

Example request:

```json
{
  "requestId": "req-2026-0001",
  "userMessage": "Find homemade pickles near Pendurthi",
  "callerContext": { "subject": "user-123", "role": "customer" },
  "locationContext": { "kind": "manual", "query": "Pendurthi" },
  "metadata": { "locale": "en-IN" }
}
```

`callerContext` is accepted only after the shared bridge credential is verified. Its `subject` and allowlisted role are assertions made by that trusted bridge, not by an unauthenticated frontend. Do not expose the bridge secret to a browser. Allowed roles are `customer`, `entrepreneur`, and `admin`. Unknown fields are rejected. `requestId` is 1–128 characters from letters, digits, `.`, `_`, `:`, and `-`. `userMessage` is 1–4000 characters. Optional location is either `{ "kind": "coordinates", "coordinates": { "latitude": 17.68, "longitude": 83.21 } }` or `{ "kind": "manual", "query": "Pendurthi" }`. Metadata is limited to 16 scalar entries with bounded keys/strings.

Until orchestration is implemented, a valid request returns HTTP 501:

```json
{
  "requestId": "req-2026-0001",
  "status": "not_implemented",
  "message": "AI request processing is not implemented yet.",
  "selectedAgent": null,
  "result": null,
  "error": { "code": "PROCESSING_NOT_IMPLEMENTED" }
}
```

Errors use `{ "requestId": null, "status": "error", "message": "...", "selectedAgent": null, "result": null, "error": { "code": "..." } }`. Expected statuses include 400 malformed/invalid request, 401 missing or invalid bridge credential, 404 unknown route, 405 unsupported method, 408 request-body timeout, 413 body too large, 415 non-JSON content, 501 processing not implemented, and 503 service not configured/ready.

The bridge is not connected to the existing backend. This endpoint does not run an agent, return business data, call an LLM, or access a database.
