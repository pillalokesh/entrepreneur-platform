# Public Website

This directory contains the existing public-facing Entrepreneur Platform static site. It uses native browser JavaScript and a Node.js build script; no npm packages are required.

## Build

```sh
npm run build
```

The command runs `node build.mjs` and creates the production site in `dist/`. For a Cloudflare Pages build launched from the repository root, use working directory `frontend/public-website`, build command `npm run build`, and output directory `dist` (equivalent repository-root path: `frontend/public-website/dist`).

The existing source layout is kept intact: `index.html`, `app.js`, `styles.css`, and `data/` are the site source files. Images used by the existing site are remote Unsplash URLs.
