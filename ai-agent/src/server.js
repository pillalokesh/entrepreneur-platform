import { pathToFileURL } from 'node:url';
import { loadAppConfig } from '../config/app.config.js';
import { createAiServer } from './app.js';

export async function startServer({ config = loadAppConfig(), logger = console } = {}) {
  const server = createAiServer({ config });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(config.port, config.host, () => {
      server.off('error', reject);
      resolve();
    });
  });

  const address = server.address();
  logger.info?.(`${config.serviceName} listening on ${typeof address === 'object' ? `${address.address}:${address.port}` : address}`);
  let closing;
  const close = () => {
    if (!closing) closing = new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    return closing;
  };
  return { server, close };
}

async function runFromCommandLine() {
  const service = await startServer();
  let shuttingDown = false;
  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.info(`Received ${signal}; shutting down.`);
    try { await service.close(); }
    catch { process.exitCode = 1; }
  };
  process.once('SIGINT', () => { void shutdown('SIGINT'); });
  process.once('SIGTERM', () => { void shutdown('SIGTERM'); });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runFromCommandLine().catch(() => {
    console.error('AI Agent service failed to start. Check local configuration.');
    process.exitCode = 1;
  });
}
