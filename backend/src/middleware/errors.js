export function notFound(req, res) { res.status(404).json({ error: 'Route not found.' }); }
export function errorHandler(error, req, res, next) {
  if ((error.status || 500) >= 500) console.error(error);
  if (res.headersSent) return next(error);
  const status = error.status || 500;
  res.status(status).json({ error: status === 500 ? 'Something went wrong. Please try again.' : error.message, ...(error.details ? {details:error.details} : {}) });
}
export function validate(body, fields) {
  const errors = {};
  for (const [field, rules] of Object.entries(fields)) {
    const value = body[field];
    if (rules.required && (typeof value !== 'string' || !value.trim())) errors[field] = 'This field is required.';
    if (value != null && rules.max && String(value).length > rules.max) errors[field] = `Use ${rules.max} characters or fewer.`;
    if (value != null && value !== '' && rules.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) errors[field] = 'Enter a valid email address.';
  }
  if (Object.keys(errors).length) { const error = new Error('Please check the highlighted fields.'); error.status = 400; error.details = errors; throw error; }
}
