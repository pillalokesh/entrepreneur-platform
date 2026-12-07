# Backend API

Node.js 20+, Express and PostgreSQL REST API. See the repository root README for complete local setup, API details, roles, seed accounts, and Railway/Cloudflare preparation.

Quick start (from `backend/`): copy `.env.example` to `.env`, set `DATABASE_URL` and a 32+ character random `JWT_SECRET`, then run `npm.cmd install`, `npm.cmd run migrate`, `npm.cmd run seed`, and `npm.cmd run dev` in Windows PowerShell.

Migrations in `migrations/` are recorded in `schema_migrations` and applied transactionally. Migration startup stops if app tables exist without a migration record. Rollback removes the initial schema only when every migrated table is empty; it refuses when any rows exist. Run the PostgreSQL-backed API integration suite with `npm test`.
