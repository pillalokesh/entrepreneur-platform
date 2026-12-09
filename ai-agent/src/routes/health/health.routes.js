export function getHealth(config) {
  return {
    service: config.serviceName,
    status: 'ok',
    version: config.serviceVersion,
    runtime: { status: 'running' },
  };
}

export function getReadiness(config) {
  const ready = Boolean(config.bridgeSecret);
  return {
    status: ready ? 'ready' : 'not_ready',
    checks: { bridgeAuthenticationConfigured: ready },
  };
}
