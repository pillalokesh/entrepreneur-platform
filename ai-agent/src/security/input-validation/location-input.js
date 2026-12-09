import { appConfig } from '../../../config/app.config.js';

export function sanitizeText(value, maxLength = 160) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

export function validateRadiusKm(value, maxRadiusKm = appConfig.maxRadiusKm) {
  const radius = Number(value);
  if (!Number.isFinite(radius) || radius <= 0 || radius > maxRadiusKm) throw new TypeError(`Radius must be greater than 0 and no more than ${maxRadiusKm} km.`);
  return radius;
}

