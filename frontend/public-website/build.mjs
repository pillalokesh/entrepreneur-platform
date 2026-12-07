import { cp, mkdir, rm, writeFile } from 'node:fs/promises';

const output = new URL('./dist/', import.meta.url);
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
for (const file of ['index.html', 'styles.css', 'app.js', 'config.js', 'data']) {
  await cp(new URL(`./${file}`, import.meta.url), new URL(`./dist/${file}`, import.meta.url), { recursive: true });
}
if (process.env.VITE_API_BASE_URL || process.env.CUSTOMER_APP_URL || process.env.ENTREPRENEUR_APP_URL) await writeFile(new URL('./dist/config.js', import.meta.url), `window.API_BASE_URL=${JSON.stringify((process.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/$/, ''))};window.CUSTOMER_APP_URL=${JSON.stringify((process.env.CUSTOMER_APP_URL || 'http://localhost:3001').replace(/\/$/, ''))};window.ENTREPRENEUR_APP_URL=${JSON.stringify((process.env.ENTREPRENEUR_APP_URL || 'http://localhost:3002').replace(/\/$/, ''))};\n`);
console.log('Static site built in dist/');
