export function apiOrigin(value, production = false) {
  if (!value && production) throw new Error('NEXT_PUBLIC_API_URL must be set at build time');
  const url = new URL(value || 'http://localhost:5000');
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('NEXT_PUBLIC_API_URL must be an HTTP(S) origin without /api or credentials');
  }
  if (production && url.protocol !== 'https:') throw new Error('Production API origin must use HTTPS');
  return url.origin;
}
