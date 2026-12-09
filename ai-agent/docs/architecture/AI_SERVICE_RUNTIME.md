# AI Service Runtime

## Runtime

The AI Agent runs as an independent Node.js 20+ ES module service using the built-in `node:http` server. No framework or runtime dependency is required. Start locally with `npm start`; use `npm run dev` for Node watch mode. Copy `.env.example` to `.env` and set a unique `AI_BRIDGE_SHARED_SECRET` of at least 32 bytes before sending AI requests. The built-in service does not load `.env` automatically; export the variables in the shell or use the environment-loading mechanism of the local process manager. No dotenv dependency was added.

The default bind is `127.0.0.1:3001`. The unauthenticated `GET /health` is a liveness check and returns service name, status, version and a minimal runtime status. `GET /ready` reports whether bridge authentication is configured. Neither endpoint returns secrets, user details, internal paths or environment values.

`POST /v1/requests` is protected by the bridge bearer credential. It enforces JSON content type, configured body size and request timeout; parses JSON safely; validates a versioned envelope and allowlisted role; and returns HTTP 501 with an honest `PROCESSING_NOT_IMPLEMENTED` result. There is no orchestrator or LLM call. Generic errors use a consistent JSON envelope; unknown routes return 404 and unsupported methods return 405 with `Allow`.

## Process and error handling

`src/server.js` loads environment-backed config, starts the server, and installs SIGINT/SIGTERM graceful-close handlers. `src/app.js` constructs the HTTP server and central error boundary. Route matching lives in `src/routes/register-routes.js`; endpoint behavior is split into health and request route modules. Body parsing, bridge authentication, request validation, and response/error helpers are separate modules. The server logs only its listening address and shutdown signal; request messages, caller identity, coordinates, credentials and bodies are not logged.

The request timeout currently bounds receipt of the request body. The AI request handler itself is synchronous and returns not-implemented; future asynchronous orchestration must also have a separately enforced processing deadline and cancellation behavior.

## Configuration

Configuration names/defaults are documented in `.env.example`. The bridge secret is mandatory for the protected request endpoint; if absent, the service fails closed with 503 and readiness reports `not_ready`. The development bind defaults to loopback. Environment parsing validates port, timeout, body-size limits and secret format/length. No actual secret is stored in the repository.

## Location Agent compatibility

The request contract accepts optional coordinate or manual location context. The current route deliberately does not invoke the Location Agent. The existing location module remains an internal callable component for a future orchestrator. No geocoding, business API transport, Google Maps SDK, paid service or external network integration is introduced here.
