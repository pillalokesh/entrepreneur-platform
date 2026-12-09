export function assertAuthorizedCaller(context) {
  if (context?.authenticated !== true || context?.authorized !== true) {
    const error = new Error('An authenticated and authorized caller is required.');
    error.code = 'CALLER_NOT_AUTHORIZED';
    throw error;
  }
  return { subject: typeof context.subject === 'string' ? context.subject : undefined };
}
