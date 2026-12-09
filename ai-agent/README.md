Independent AI Agent project. All AI implementation lives in this directory.

The Location Agent and provider-independent Maps foundation are documented in [docs/architecture/location-agent.md](docs/architecture/location-agent.md). The independent Node.js HTTP runtime is described in [docs/architecture/AI_SERVICE_RUNTIME.md](docs/architecture/AI_SERVICE_RUNTIME.md), and its bridge/request contracts are in [docs/api-contracts/AI_REQUEST_API.md](docs/api-contracts/AI_REQUEST_API.md) and [docs/security/TRUSTED_BRIDGE_AUTHENTICATION.md](docs/security/TRUSTED_BRIDGE_AUTHENTICATION.md).

Requires Node.js 20 or newer. Copy `.env.example` to `.env`, set the bridge secret to a unique random base64url-safe value of 32–512 characters, then run `npm start` from this directory. The service reads `.env` without overriding process environment variables. `npm run dev` starts Node's watch mode. Run `npm test` to execute all tests.

The service is independent and does not connect to the existing backend, PostgreSQL, the frontend, an LLM, or a Maps provider. `POST /v1/requests` authenticates the bridge and validates its request, then returns HTTP 501 with an explicit not-implemented response. No AI response or marketplace results are fabricated.
