import { cp, mkdir, rm, writeFile } from 'node:fs/promises';

const productionBuild = process.argv.includes('--production');
const productionOrigin = 'https://entrepreneur-platform.pages.dev';
const normalizeBase = value => value.replace(/\/+$/, '');
const apiBaseUrl = normalizeBase(process.env.VITE_API_BASE_URL || (productionBuild
  ? 'https://entrepreneur-platform-production.up.railway.app/api'
  : 'http://localhost:5000/api'));
const publicWebsiteUrl = normalizeBase(process.env.PUBLIC_WEBSITE_URL || (productionBuild
  ? productionOrigin
  : 'http://localhost:3000'));
const customerAppUrl = normalizeBase(process.env.CUSTOMER_APP_URL || (productionBuild
  ? `${publicWebsiteUrl}/customer`
  : 'http://localhost:3001'));
const entrepreneurAppUrl = normalizeBase(process.env.ENTREPRENEUR_APP_URL || (productionBuild
  ? `${publicWebsiteUrl}/entrepreneur`
  : 'http://localhost:3002'));

const output = new URL('./dist/', import.meta.url);
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
for (const file of ['index.html', 'styles.css', 'app.js', 'auth-redirect.js', 'config.js', 'data']) {
  await cp(new URL(`./${file}`, import.meta.url), new URL(`./dist/${file}`, import.meta.url), { recursive: true });
}

if (productionBuild || process.env.VITE_API_BASE_URL || process.env.CUSTOMER_APP_URL || process.env.ENTREPRENEUR_APP_URL || process.env.PUBLIC_WEBSITE_URL) {
  await writeFile(new URL('./dist/config.js', import.meta.url), `window.API_BASE_URL=${JSON.stringify(apiBaseUrl)};window.CUSTOMER_APP_URL=${JSON.stringify(customerAppUrl)};window.ENTREPRENEUR_APP_URL=${JSON.stringify(entrepreneurAppUrl)};\n`);
}

if (productionBuild) {
  for (const [appName, sourceName] of [['customer', 'customer-app'], ['entrepreneur', 'entrepreneur-app']]) {
    const source = new URL(`../${sourceName}/`, import.meta.url);
    const destination = new URL(`./dist/${appName}/`, import.meta.url);
    await mkdir(destination, { recursive: true });
    for (const file of ['index.html', 'styles.css', 'marketplace.css', 'app.js']) {
      await cp(new URL(file, source), new URL(file, destination));
    }
    await writeFile(new URL('config.js', destination), `window.API_BASE_URL=${JSON.stringify(apiBaseUrl)};window.PUBLIC_WEBSITE_URL=${JSON.stringify(publicWebsiteUrl)};\n`);
  }
}

console.log(productionBuild
  ? 'Production site and dashboards built in dist/.'
  : 'Static site built in dist/');
