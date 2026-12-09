import { authenticateBridge } from '../../security/authentication/bridge-auth.js';
import { validateAiRequest } from '../../validators/ai-request.js';

export function handleAiRequest(request, config) {
  authenticateBridge(request, config.bridgeSecret);
  const envelope = validateAiRequest(request.body);
  return {
    statusCode: 501,
    body: {
      requestId: envelope.requestId,
      status: 'not_implemented',
      message: 'AI request processing is not implemented yet.',
      selectedAgent: null,
      result: null,
      error: { code: 'PROCESSING_NOT_IMPLEMENTED' },
    },
  };
}
