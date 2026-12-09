export class HttpError extends Error {
  constructor(statusCode, code, message, headers = {}) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    this.code = code;
    this.headers = headers;
  }
}

export function toSafeError(error) {
  if (error instanceof HttpError) return error;
  return new HttpError(500, 'INTERNAL_ERROR', 'The request could not be completed.');
}
