import xss from 'xss';

/**
 * Strips MongoDB operator keys ($...) and dotted paths from plain objects
 * and applies XSS sanitization to string leaf values.
 */
export function sanitizeValue(value: unknown): unknown {
  if (typeof value === 'string') {
    return xss(value).trim();
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item));
  }
  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (key.startsWith('$') || key.includes('.')) {
        continue;
      }
      clean[key] = sanitizeValue(val);
    }
    return clean;
  }
  return value;
}

export function sanitizePlainText(input: string): string {
  return xss(input, { whiteList: {}, stripIgnoreTag: true }).trim();
}
