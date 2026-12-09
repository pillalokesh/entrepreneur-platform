import { validateBusinessSearchRequest, validateBusinessSearchResponse } from './business-search-contract.js';
import { appConfig } from '../../../config/app.config.js';

export class BusinessApiError extends Error {
  constructor(code, message) { super(message); this.name = 'BusinessApiError'; this.code = code; }
}

export function createBusinessApiClient({ adapter, timeoutMs = appConfig.apiRequestTimeoutMs }) {
  if (!adapter || typeof adapter.search !== 'function') throw new TypeError('A business search adapter is required.');
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new TypeError('Timeout must be a positive number.');
  return {
    async search(input) {
      const request = validateBusinessSearchRequest(input);
      const controller = new AbortController();
      let timer;
      try {
        const timeout = new Promise((_, reject) => { timer = setTimeout(() => { controller.abort(); reject(new BusinessApiError('API_TIMEOUT', 'Business search is temporarily unavailable.')); }, timeoutMs); });
        const result = await Promise.race([adapter.search(request, { signal: controller.signal }), timeout]);
        return validateBusinessSearchResponse(result);
      } catch (error) {
        if (error instanceof BusinessApiError) throw error;
        throw new BusinessApiError('API_UNAVAILABLE', 'Business search is temporarily unavailable.');
      } finally { clearTimeout(timer); }
    },
  };
}
