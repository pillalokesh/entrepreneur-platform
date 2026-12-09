import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import net from 'node:net';
import { loadAppConfig } from '../../config/app.config.js';
import { startServer } from '../../src/server.js';

const SECRET = randomBytes(32).toString('base64url');

async function withServer(run, { secret = SECRET, maxBodyBytes = 16384, timeoutMs = 1000 } = {}) {
  const config = loadAppConfig({
    AI_AGENT_HOST: '127.0.0.1',
    AI_AGENT_PORT: '0',
    AI_AGENT_MAX_REQUEST_BODY_BYTES: String(maxBodyBytes),
    AI_AGENT_REQUEST_TIMEOUT_MS: String(timeoutMs),
    AI_BRIDGE_SHARED_SECRET: secret,
  });
  const service = await startServer({ config, logger: { info() {} } });
  const address = service.server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;
  try { await run({ service, baseUrl, port: address.port }); }
  finally { await service.close(); }
}

function makeRequest(overrides = {}) {
  return {
    requestId: 'req-test-001',
    userMessage: 'Find a local business',
    callerContext: { subject: 'test-user', role: 'customer' },
    ...overrides,
  };
}

function bridgeHeaders(secret = SECRET) {
  return { authorization: `Bearer ${secret}`, 'content-type': 'application/json' };
}

test('server starts successfully and binds an ephemeral local port', async () => {
  await withServer(async ({ service, port }) => {
    assert.equal(service.server.listening, true);
    assert.ok(port > 0);
  });
});

test('health endpoint returns minimal service identity and runtime status', async () => {
  await withServer(async ({ baseUrl }) => {
    const response = await fetch(`${baseUrl}/health`);
    const health = await response.json();
    assert.equal(response.status, 200);
    assert.deepEqual(health, { service: 'entrepreneur-platform-ai-agent', status: 'ok', version: '0.1.0', runtime: { status: 'running' } });
    assert.equal(JSON.stringify(health).includes(SECRET), false);
  });
});

test('readiness is successful when bridge authentication is configured', async () => {
  await withServer(async ({ baseUrl }) => {
    const response = await fetch(`${baseUrl}/ready`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'ready', checks: { bridgeAuthenticationConfigured: true } });
  });
});

test('readiness fails closed when bridge authentication is not configured', async () => {
  await withServer(async ({ baseUrl }) => {
    const response = await fetch(`${baseUrl}/ready`);
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { status: 'not_ready', checks: { bridgeAuthenticationConfigured: false } });
  }, { secret: '' });
});

test('unknown routes return a safe 404 envelope', async () => {
  await withServer(async ({ baseUrl }) => {
    const response = await fetch(`${baseUrl}/private`);
    assert.equal(response.status, 404);
    assert.equal((await response.json()).error.code, 'ROUTE_NOT_FOUND');
  });
});

test('unsupported methods return 405 and an Allow header', async () => {
  await withServer(async ({ baseUrl }) => {
    const response = await fetch(`${baseUrl}/health`, { method: 'POST' });
    assert.equal(response.status, 405);
    assert.equal(response.headers.get('allow'), 'GET');
  });
});

test('malformed JSON is rejected safely', async () => {
  await withServer(async ({ baseUrl }) => {
    const response = await fetch(`${baseUrl}/v1/requests`, { method: 'POST', headers: bridgeHeaders(), body: '{bad json' });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error.code, 'INVALID_JSON');
  });
});

test('oversized request body is rejected', async () => {
  await withServer(async ({ baseUrl }) => {
    const response = await fetch(`${baseUrl}/v1/requests`, { method: 'POST', headers: bridgeHeaders(), body: JSON.stringify(makeRequest({ userMessage: 'x'.repeat(500) })) });
    assert.equal(response.status, 413);
    assert.equal((await response.json()).error.code, 'REQUEST_TOO_LARGE');
  }, { maxBodyBytes: 128 });
});

test('missing bridge credential is rejected', async () => {
  await withServer(async ({ baseUrl }) => {
    const response = await fetch(`${baseUrl}/v1/requests`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(makeRequest()) });
    assert.equal(response.status, 401);
    assert.equal((await response.json()).error.code, 'BRIDGE_AUTHENTICATION_REQUIRED');
  });
});

test('missing server-side bridge secret fails closed', async () => {
  await withServer(async ({ baseUrl }) => {
    const response = await fetch(`${baseUrl}/v1/requests`, { method: 'POST', headers: bridgeHeaders(), body: JSON.stringify(makeRequest()) });
    assert.equal(response.status, 503);
    assert.equal((await response.json()).error.code, 'SERVICE_NOT_READY');
  }, { secret: '' });
});

test('invalid bridge credential is rejected without revealing either credential', async () => {
  await withServer(async ({ baseUrl }) => {
    const invalidSecret = randomBytes(36).toString('base64url');
    const response = await fetch(`${baseUrl}/v1/requests`, { method: 'POST', headers: bridgeHeaders(invalidSecret), body: JSON.stringify(makeRequest()) });
    const responseText = await response.text();
    assert.equal(response.status, 401);
    assert.equal(responseText.includes(invalidSecret), false);
    assert.equal(responseText.includes(SECRET), false);
  });
});

test('valid bridge credential is accepted but processing is explicitly unimplemented', async () => {
  await withServer(async ({ baseUrl }) => {
    const response = await fetch(`${baseUrl}/v1/requests`, { method: 'POST', headers: bridgeHeaders(), body: JSON.stringify(makeRequest()) });
    const body = await response.json();
    assert.equal(response.status, 501);
    assert.equal(body.status, 'not_implemented');
    assert.equal(body.error.code, 'PROCESSING_NOT_IMPLEMENTED');
  });
});

test('untrusted caller authentication booleans are rejected as unknown fields', async () => {
  await withServer(async ({ baseUrl }) => {
    const request = makeRequest({ callerContext: { subject: 'forged-user', role: 'customer', authenticated: true, authorized: true } });
    const response = await fetch(`${baseUrl}/v1/requests`, { method: 'POST', headers: bridgeHeaders(), body: JSON.stringify(request) });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error.code, 'INVALID_REQUEST');
  });
});

test('unsupported roles are rejected', async () => {
  await withServer(async ({ baseUrl }) => {
    const response = await fetch(`${baseUrl}/v1/requests`, { method: 'POST', headers: bridgeHeaders(), body: JSON.stringify(makeRequest({ callerContext: { subject: 'user', role: 'superuser' } })) });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error.code, 'UNSUPPORTED_ROLE');
  });
});

test('invalid request envelope is rejected', async () => {
  await withServer(async ({ baseUrl }) => {
    const response = await fetch(`${baseUrl}/v1/requests`, { method: 'POST', headers: bridgeHeaders(), body: JSON.stringify({ requestId: '', userMessage: '', callerContext: {} }) });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error.code, 'INVALID_REQUEST_ID');
  });
});

test('request id is preserved in the not-implemented response', async () => {
  await withServer(async ({ baseUrl }) => {
    const response = await fetch(`${baseUrl}/v1/requests`, { method: 'POST', headers: bridgeHeaders(), body: JSON.stringify(makeRequest({ requestId: 'trace:abc-123' })) });
    assert.equal((await response.json()).requestId, 'trace:abc-123');
  });
});

test('request body timeout returns a generic 408 response', async () => {
  await withServer(async ({ port }) => {
    const rawResponse = await new Promise((resolve, reject) => {
      const socket = net.connect(port, '127.0.0.1');
      let received = '';
      const timer = setTimeout(() => { socket.destroy(); reject(new Error('Timed out waiting for HTTP timeout response.')); }, 2000);
      socket.on('connect', () => socket.write(`POST /v1/requests HTTP/1.1\r\nHost: 127.0.0.1\r\nAuthorization: Bearer ${SECRET}\r\nContent-Type: application/json\r\nContent-Length: 100\r\nConnection: close\r\n\r\n{`));
      socket.on('data', (chunk) => { received += chunk.toString(); });
      socket.on('end', () => { clearTimeout(timer); resolve(received); });
      socket.on('error', (error) => { clearTimeout(timer); reject(error); });
    });
    assert.match(rawResponse, /408 Request Timeout/);
    assert.match(rawResponse, /REQUEST_TIMEOUT/);
  }, { timeoutMs: 50 });
});

test('server shuts down gracefully', async () => {
  const config = loadAppConfig({ AI_AGENT_HOST: '127.0.0.1', AI_AGENT_PORT: '0', AI_BRIDGE_SHARED_SECRET: SECRET });
  const service = await startServer({ config, logger: { info() {} } });
  assert.equal(service.server.listening, true);
  await service.close();
  assert.equal(service.server.listening, false);
});

test('environment configuration validates ports and bridge secret length', () => {
  assert.throws(() => loadAppConfig({ AI_AGENT_PORT: '70000' }), /AI_AGENT_PORT is invalid/);
  assert.throws(() => loadAppConfig({ AI_BRIDGE_SHARED_SECRET: 'too-short' }), /32 to 512 base64url characters/);
  assert.throws(() => loadAppConfig({ AI_BRIDGE_SHARED_SECRET: `${SECRET}!` }), /32 to 512 base64url characters/);
});
