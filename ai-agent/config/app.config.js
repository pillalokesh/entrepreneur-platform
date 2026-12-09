import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const appConfig = Object.freeze({
  serviceName: 'entrepreneur-platform-ai-agent',
  serviceVersion: '0.1.0',
  host: '127.0.0.1',
  port: 3001,
  requestTimeoutMs: 10000,
  maxRequestBodyBytes: 16384,
  maxRadiusKm: 100,
  apiRequestTimeoutMs: 3000,
});

export function loadAppConfig(environment = process.env) {
  const effectiveEnvironment = environment === process.env ? { ...readLocalEnvironmentFile(), ...environment } : environment;
  const port = readInteger(effectiveEnvironment.AI_AGENT_PORT, appConfig.port, 0, 65535, 'AI_AGENT_PORT');
  const requestTimeoutMs = readInteger(effectiveEnvironment.AI_AGENT_REQUEST_TIMEOUT_MS, appConfig.requestTimeoutMs, 1, 120000, 'AI_AGENT_REQUEST_TIMEOUT_MS');
  const maxRequestBodyBytes = readInteger(effectiveEnvironment.AI_AGENT_MAX_REQUEST_BODY_BYTES, appConfig.maxRequestBodyBytes, 1, 1048576, 'AI_AGENT_MAX_REQUEST_BODY_BYTES');
  const host = effectiveEnvironment.AI_AGENT_HOST?.trim() || appConfig.host;
  const bridgeSecret = effectiveEnvironment.AI_BRIDGE_SHARED_SECRET || '';
  if (bridgeSecret && (Buffer.byteLength(bridgeSecret, 'utf8') < 32 || Buffer.byteLength(bridgeSecret, 'utf8') > 512 || !/^[A-Za-z0-9_-]+$/.test(bridgeSecret))) {
    throw new TypeError('AI_BRIDGE_SHARED_SECRET must be 32 to 512 base64url characters.');
  }
  return Object.freeze({ ...appConfig, host, port, requestTimeoutMs, maxRequestBodyBytes, bridgeSecret });
}

function readLocalEnvironmentFile() {
  const envPath = fileURLToPath(new URL('../.env', import.meta.url));
  let contents;
  try { contents = readFileSync(envPath, 'utf8'); }
  catch (error) { if (error.code === 'ENOENT') return {}; throw error; }
  const values = {};
  for (const line of contents.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const match = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(trimmed);
    if (!match) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    values[match[1]] = value;
  }
  return values;
}

function readInteger(value, fallback, minimum, maximum, name) {
  if (value === undefined || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < minimum || parsed > maximum) throw new TypeError(`${name} is invalid.`);
  return parsed;
}

