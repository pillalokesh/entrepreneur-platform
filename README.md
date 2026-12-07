# Entrepreneur Platform

Entrepreneur Platform is organized as a monorepo for three separately managed frontend applications and a backend that will be developed later. The existing public website is preserved in `frontend/public-website/`.

## Repository structure

```text
frontend/
  public-website/      Existing public discovery website
  customer-app/        Scaffold for the authenticated customer application
  entrepreneur-app/    Scaffold for the authenticated entrepreneur application
backend/               Reserved for future backend development
```

The public website is a dependency-free static site built with native browser JavaScript and Node.js. The customer and entrepreneur directories contain only planned source folders and documentation; no authentication, demo pages, sample data, or backend behavior has been added. The backend contains only its README.

## Public website

The public site is the visitor entry point. It currently includes the home page, search, category browsing, sample business listings, responsive navigation, and preview-only login and signup actions. Its existing UI and functionality have been retained.

From `frontend/public-website/`, run:

```sh
npm run build
```

This runs `node build.mjs` and writes the production site to `frontend/public-website/dist/`. There are no npm dependencies to install. Cloudflare Pages can use build command `npm run build` and build output directory `frontend/public-website/dist` when its build runs from the repository root (or `dist` when its working directory is `frontend/public-website`). No deployment was performed as part of this restructuring.

## Customer and entrepreneur applications

`frontend/customer-app/` and `frontend/entrepreneur-app/` are structural scaffolds only. Their `src/` folders reserve components, pages, routes, services, and assets, with a `public/` directory for future static files. No framework, package manifest, build command, or application pages are configured yet; add those when the respective application implementation begins. This avoids introducing a framework or fake functionality before there is app code to build.

## Backend status

`backend/` is intentionally empty except for `README.md`. No API, authentication, database, or Docker configuration is included. Future authentication should use the backend response to determine the authorized roles and destination; role selection is not hardcoded in the frontend.

## Future CI/CD

The application repository is prepared for future independent pipelines. The infrastructure repository remains separate. Future frontend pipelines can check out this repository, enter `frontend/public-website/`, `frontend/customer-app/`, or `frontend/entrepreneur-app/`, and build that application independently once it has its own build configuration. The backend pipeline can later work in `backend/`. Jenkinsfiles, Terraform, Cloudflare settings, and deployment jobs are managed outside this repository and were not changed.
