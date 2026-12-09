import { HttpError } from '../utils/http-error.js';

export function readJsonBody(request, { maxBytes, timeoutMs }) {
  const declaredLength = request.headers['content-length'];
  if (declaredLength !== undefined && (!/^\d+$/.test(declaredLength) || Number(declaredLength) > maxBytes)) {
    return Promise.reject(new HttpError(413, 'REQUEST_TOO_LARGE', 'Request body exceeds the allowed size.'));
  }

  const mediaType = request.headers['content-type']?.split(';', 1)[0].trim().toLowerCase();
  if (mediaType !== 'application/json') return Promise.reject(new HttpError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Content-Type must be application/json.'));

  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let settled = false;
    const finish = (error, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      request.off('data', onData);
      request.off('end', onEnd);
      request.off('error', onError);
      request.off('aborted', onAborted);
      if (error) reject(error);
      else resolve(value);
    };
    const onData = (chunk) => {
      totalBytes += chunk.byteLength;
      if (totalBytes > maxBytes) {
        finish(new HttpError(413, 'REQUEST_TOO_LARGE', 'Request body exceeds the allowed size.'));
        request.resume();
        return;
      }
      chunks.push(chunk);
    };
    const onEnd = () => {
      try { finish(null, JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { finish(new HttpError(400, 'INVALID_JSON', 'Request body must contain valid JSON.')); }
    };
    const onError = () => finish(new HttpError(400, 'INVALID_REQUEST_BODY', 'Request body could not be read.'));
    const onAborted = () => finish(new HttpError(400, 'REQUEST_ABORTED', 'Request body was interrupted.'));
    const timer = setTimeout(() => {
      finish(new HttpError(408, 'REQUEST_TIMEOUT', 'Request timed out.'));
      request.resume();
    }, timeoutMs);
    request.on('data', onData);
    request.once('end', onEnd);
    request.once('error', onError);
    request.once('aborted', onAborted);
  });
}
