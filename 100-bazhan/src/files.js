// Віддає файли застосунку. Їх складає build.mjs.
import { FILES } from '../.build/files.js';

export const body = path => FILES[path]?.body;
export const file = request => {
  const { pathname } = new URL(request.url), f = Object.hasOwn(FILES, pathname) ? FILES[pathname] : pathname === '/' ? FILES['/index.html'] : null;
  if (!f) return new Response('Немає такої сторінки', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { allow: 'GET, HEAD' } });
  const headers = { 'content-type': f.type, etag: f.tag, 'cache-control': 'public, max-age=0, must-revalidate', 'x-content-type-options': 'nosniff' };
  if ((request.headers.get('if-none-match') || '').replaceAll('W/', '').split(/,\s*/).includes(f.tag)) return new Response(null, { status: 304, headers });
  return new Response(request.method === 'HEAD' ? null : f.body, { headers });
};
