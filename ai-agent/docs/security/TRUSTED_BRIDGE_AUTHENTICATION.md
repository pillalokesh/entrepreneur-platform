# Trusted Bridge Authentication

## Current development contract

The intended trust flow is:

```text
Frontend -> Existing backend authenticates user and authorizes role
          -> trusted backend bridge authenticates to AI service
          -> AI service validates bridge credential and request schema
```

The AI service currently authenticates only the bridge using `Authorization: Bearer <AI_BRIDGE_SHARED_SECRET>`. The configured secret must be 32–512 base64url-safe characters, is read from the environment, and is never returned or logged. Comparison hashes both values to fixed-length digests and uses Node's `timingSafeEqual`; missing configuration fails closed. Invalid and missing credentials produce generic errors.

After bridge authentication, the request may carry `callerContext.subject` and `callerContext.role`. The AI service treats those values as trusted assertions from the bridge because the shared bridge credential passed. Roles are allowlisted. The request schema rejects extra caller-context fields, including client-supplied `authenticated` or `authorized` booleans. The current endpoint does not use caller identity to fetch data or authorize domain operations because orchestration is not implemented.

## Not connected / limitations

- The existing backend does not call this service. There is no production caller identity assertion or real-user authentication integration.
- A static shared secret authenticates possession of a bridge credential, not an individual user. Any component holding the secret can assert a subject/role. Keep it only in server-side secret storage and rotate it through an operational procedure.
- This contract is a development boundary, not a complete production identity protocol. Before integration, define signed caller context or an equivalent authenticated channel, audience/issuer, expiry, replay protection, key rotation, TLS/network restrictions, and role/tenant scoping with the backend owner.
- Do not accept the bridge secret or caller identity from frontend code. Do not treat the earlier internal boolean authorization helper as proof of identity.
- The service does not connect to PostgreSQL, frontend, external APIs, LLMs or Maps.
