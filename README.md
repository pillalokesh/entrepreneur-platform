# Entrepreneur Platform

A city-first local discovery platform with a public website, independent customer and entrepreneur apps, an Express REST API, and PostgreSQL storage. The existing public site's layout and styles remain in place; its directory and authentication now use the API.

## Structure

```text
frontend/
  public-website/     Existing common entry point (static site)
  customer-app/       Customer discovery, profile and enquiries
  entrepreneur-app/   Business studio, offerings, enquiries and demand
backend/
  migrations/         Tracked PostgreSQL schema changes
  src/config/         PostgreSQL pool
  src/middleware/     Authentication, validation and errors
  src/routes/         REST endpoints
  src/services/       Authentication service
  seeds/              Repeatable local development seed
  tests/              PostgreSQL-backed API integration test
```

All frontends are independent, dependency-free browser applications. Each has a separate `package.json`, `build.mjs`, and local static server. The default URLs are API `http://localhost:5000/api`, public site `http://localhost:3000`, customer app `http://localhost:3001`, and entrepreneur app `http://localhost:3002`. For Cloudflare Pages builds, set `VITE_API_BASE_URL` for all three apps and `CUSTOMER_APP_URL` plus `ENTREPRENEUR_APP_URL` for the public site; set `PUBLIC_WEBSITE_URL` for the two dashboards. The build writes those values into generated `config.js` files, so the app origins and Railway API are configurable without code changes.

## Prerequisites and local setup

- Node.js 20 or newer and npm
- The existing PostgreSQL 17 container, exposed at `localhost:5432`, with database `entrepreneur_platform` and role `entrepreneur_admin`
- The local password for that PostgreSQL role

For a friend's own machine, install Node.js 20+ and Docker Desktop, then start a private local PostgreSQL 17 container. In PowerShell, choose a local password and use a named volume for persistence:

```powershell
$dbPassword = Read-Host "Choose a local PostgreSQL password"
docker run --name entrepreneur-postgres `
  -e POSTGRES_DB=entrepreneur_platform `
  -e POSTGRES_USER=entrepreneur_admin `
  -e "POSTGRES_PASSWORD=$dbPassword" `
  -p 127.0.0.1:5432:5432 `
  -v entrepreneur-platform-pgdata:/var/lib/postgresql/data `
  -d postgres:17
```

Use that person's own password in their ignored `backend/.env`. Do not reuse or send another developer's local password.

Do not create another database/container. In PowerShell:

```powershell
Copy-Item backend/.env.example backend/.env
# Edit backend/.env and set DATABASE_URL password and a random JWT_SECRET (32+ characters).
cd backend
npm.cmd install
npm.cmd run migrate
npm.cmd run seed
npm.cmd run dev
```

`npm run migrate` applies only unapplied migrations transactionally and records them in `schema_migrations`. It stops if application tables exist without a migration record. `npm run migrate:rollback` rolls back the initial schema only when every migrated table is empty; it refuses without dropping anything when data exists. Seed accounts are local development accounts; seed reruns preserve their existing credentials/data and only add missing records.

Run the PostgreSQL-backed API integration suite from `backend/` with `npm.cmd test` in PowerShell. It creates uniquely named test accounts and removes them and its search events afterward.

Health check: `http://localhost:5000/api/health` (checks the database too).

In three additional terminals, build and serve each independent frontend:

```powershell
cd frontend/public-website
npm.cmd run build
npm.cmd start              # http://localhost:3000
```

```powershell
cd frontend/customer-app
npm.cmd run build
npm.cmd start              # http://localhost:3001
```

```powershell
cd frontend/entrepreneur-app
npm.cmd run build
npm.cmd start              # http://localhost:3002
```

The apps' static servers serve their respective `dist/` folders. The public build copies the existing site assets plus `config.js`. Its source files remain under `frontend/public-website/`.

## Local development accounts

After running the seed command:

| Experience | Email | Password |
|---|---|---|
| Customer | `customer@example.local` | `LocalDemo2026!` |
| Entrepreneur | `maker@example.local` | `LocalDemo2026!` |

These are development-only credentials. Seed passwords are hashed with bcrypt before storage. Change or remove local demo accounts before sharing a non-local environment.

## Authentication and roles

Registration creates either a customer or entrepreneur role. A user can have both roles: the entrepreneur dashboard can add customer access from its role settings. Passwords are bcrypt hashed; successful login/registration returns a signed JWT. Frontends store the token in browser local storage and send `Authorization: Bearer <token>` for protected calls. Logout clears local session data. API authorization checks roles on every protected route. The public site's account forms call real auth endpoints and send users to their role app.

## API endpoints

All routes are under `/api` and return JSON.

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/health` | Public | API and PostgreSQL health |
| POST | `/auth/register` | Public | Create account (`email`, `password`, `role`, `name`, optional `city`, `locality`) |
| POST | `/auth/login` | Public | Sign in (`email`, `password`) |
| GET | `/auth/me` | Signed in | Current account identity and roles |
| GET | `/categories` | Public | Business categories |
| GET | `/businesses?q=&city=&category=` | Public | Search published businesses, city prioritized |
| GET | `/businesses/:id` | Public | Business profile and offerings |
| GET/PUT | `/profile/customer` | Customer | Load/update customer profile |
| GET/PUT | `/profile/business` | Entrepreneur | Load/update business profile |
| GET | `/profile` | Signed in | Load account and primary profile |
| PUT | `/profile/roles` | Signed in | Update one or both account roles |
| GET | `/offerings` | Entrepreneur | List business products and services |
| POST | `/offerings` | Entrepreneur | Add product or service |
| POST | `/enquiries` | Customer | Send business enquiry |
| GET | `/entrepreneur/enquiries` | Entrepreneur | View business enquiries |
| GET | `/entrepreneur/demand` | Entrepreneur | Searches in the business city, last 30 days |

Business/profile APIs accept JSON. Search inputs are query parameters. The server validates required fields and bounds, uses parameterized SQL, Helmet headers, a restricted CORS allowlist, and centralized JSON error handling.

## Deployment notes

For Railway, set `DATABASE_URL`, a random `JWT_SECRET`, `NODE_ENV=production`, `PORT` (Railway provides it), and `FRONTEND_URL` as a comma-separated allowlist of the Cloudflare Pages origins. Run `npm run migrate` as a release/pre-deploy command before starting the API with `npm start`. Railway private PostgreSQL URLs are supported through `DATABASE_URL`; no local host is hardcoded in backend production configuration. Set `VITE_API_BASE_URL` for each Pages build, and set the app-origin variables described in the setup section. This repository does not configure or execute deployments.

## Current limitations

- GPS radius/geocoding is not included; proximity prioritizes an exact city or locality text match.
- Contact details are available on business API records when supplied; per-field privacy controls are not implemented.
- Enquiry status can be viewed but is not editable in the UI; offerings cannot yet be edited or deleted.
- The existing `entrepreneur-postgres` container reports a `0.0.0.0:5432` port binding. Keep the host protected by its firewall, or recreate the same container with a loopback-only binding while preserving its data volume before using it on an untrusted network.
