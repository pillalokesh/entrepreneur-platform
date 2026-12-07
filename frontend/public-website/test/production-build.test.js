import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { createDashboardRedirectUrl } from '../auth-redirect.js';

const publicSource = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const frontendSource = resolve(publicSource, '..');
const apiUrl = 'https://entrepreneur-platform-production.up.railway.app/api';
const publicUrl = 'https://entrepreneur-platform.pages.dev';
const customerUrl = `${publicUrl}/customer`;
const entrepreneurUrl = `${publicUrl}/entrepreneur`;

async function createBuildFixture() {
  const root = await mkdtemp(join(tmpdir(), 'entrepreneur-platform-build-'));
  const fixtureFrontend = join(root, 'frontend');
  await mkdir(fixtureFrontend, { recursive: true });
  for (const [appName, sourceDir, files] of [
    ['public-website', publicSource, ['build.mjs', 'index.html', 'styles.css', 'app.js', 'auth-redirect.js', 'config.js', 'package.json']],
    ['customer-app', join(frontendSource, 'customer-app'), ['index.html', 'styles.css', 'app.js', 'config.js']],
    ['entrepreneur-app', join(frontendSource, 'entrepreneur-app'), ['index.html', 'styles.css', 'app.js', 'config.js']],
  ]) {
    const destination = join(fixtureFrontend, appName);
    await cp(sourceDir, destination, { recursive: true, filter: sourcePath => !sourcePath.split(/[\\/]/).includes('dist') });
    for (const file of files) await cp(join(sourceDir, file), join(destination, file));
  }
  await cp(join(publicSource, 'data'), join(fixtureFrontend, 'public-website', 'data'), { recursive: true });
  return { root, publicDir: join(fixtureFrontend, 'public-website') };
}

function runBuild(publicDir, production) {
  const env = { ...process.env };
  for (const name of ['VITE_API_BASE_URL', 'PUBLIC_WEBSITE_URL', 'CUSTOMER_APP_URL', 'ENTREPRENEUR_APP_URL']) delete env[name];
  const result = spawnSync(process.execPath, ['build.mjs', ...(production ? ['--production'] : [])], {
    cwd: publicDir,
    env,
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
}

test('production build publishes both dashboards with same-origin routes and Railway API config', async t => {
  const fixture = await createBuildFixture();
  t.after(() => rm(fixture.root, { recursive: true, force: true }));
  runBuild(fixture.publicDir, true);

  const dist = join(fixture.publicDir, 'dist');
  const publicConfig = await readFile(join(dist, 'config.js'), 'utf8');
  assert.match(publicConfig, new RegExp(apiUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(publicConfig, new RegExp(customerUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(publicConfig, new RegExp(entrepreneurUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));

  for (const [route, redirectUrl] of [['customer', customerUrl], ['entrepreneur', entrepreneurUrl]]) {
    const appDir = join(dist, route);
    for (const asset of ['index.html', 'styles.css', 'marketplace.css', 'app.js', 'config.js']) {
      assert.ok((await readFile(join(appDir, asset))).length > 0, `${route}/${asset} should be published`);
    }
    const config = await readFile(join(appDir, 'config.js'), 'utf8');
    assert.match(config, new RegExp(apiUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(config, new RegExp(publicUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.ok(redirectUrl.startsWith(`${publicUrl}/${route}`));
  }
});

test('normal build retains localhost config and does not bundle production dashboards', async t => {
  const fixture = await createBuildFixture();
  t.after(() => rm(fixture.root, { recursive: true, force: true }));
  runBuild(fixture.publicDir, false);

  const dist = join(fixture.publicDir, 'dist');
  const config = await readFile(join(dist, 'config.js'), 'utf8');
  assert.match(config, /http:\/\/localhost:5000\/api/);
  await assert.rejects(readFile(join(dist, 'customer', 'index.html')));
  await assert.rejects(readFile(join(dist, 'entrepreneur', 'index.html')));
});

test('login redirects use same-origin dashboard directories and keep handoff data in the URL fragment', () => {
  const user = { id: 7, email: 'person@example.test', roles: ['customer', 'entrepreneur'] };
  const customerRedirect = new URL(createDashboardRedirectUrl('customer', 'token-value', user, { customer: customerUrl, entrepreneur: entrepreneurUrl }));
  const entrepreneurRedirect = new URL(createDashboardRedirectUrl('entrepreneur', 'token-value', user, { customer: customerUrl, entrepreneur: entrepreneurUrl }));

  assert.equal(customerRedirect.origin, publicUrl);
  assert.equal(customerRedirect.pathname, '/customer/');
  assert.equal(entrepreneurRedirect.origin, publicUrl);
  assert.equal(entrepreneurRedirect.pathname, '/entrepreneur/');
  for (const redirect of [customerRedirect, entrepreneurRedirect]) {
    assert.equal(redirect.search, '');
    const handoff = new URLSearchParams(redirect.hash.slice(1));
    assert.equal(handoff.get('session'), 'token-value');
    assert.deepEqual(JSON.parse(handoff.get('user')), user);
  }
});

test('both dashboard entries consume the fragment session, persist it, and remove it from the address bar', async () => {
  for (const appName of ['customer-app', 'entrepreneur-app']) {
    const source = await readFile(join(frontendSource, appName, 'app.js'), 'utf8');
    assert.match(source, /new URLSearchParams\(location\.hash\.slice\(1\)\)/);
    assert.match(source, /localStorage\.setItem\('ep_token'/);
    assert.match(source, /localStorage\.setItem\('ep_user'/);
    assert.match(source, /history\.replaceState\(null,''?,location\.pathname\+location\.search\)/);
    assert.match(source, /brand'\)\.href=window\.PUBLIC_WEBSITE_URL/);
  }
});
