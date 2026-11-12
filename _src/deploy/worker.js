// Bellezza preview: static assets, byte ranges for the hero films (iOS Safari needs 206), and the appointment form endpoint.
import { onRequestPost } from './request.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/api/request') {
      if (request.method === 'POST') return onRequestPost({ request, env, ctx });
      return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
    }
    const range = request.headers.get('Range');
    if (url.pathname.startsWith('/assets/video/') && range) {
      const res = await env.ASSETS.fetch(new Request(url.toString(), { method: 'GET' }));
      if (res.status !== 200) return res;
      const buf = await res.arrayBuffer();
      const size = buf.byteLength;
      const m = /bytes=(\d*)-(\d*)/.exec(range);
      let start = m && m[1] ? parseInt(m[1], 10) : 0;
      let end = m && m[2] ? parseInt(m[2], 10) : size - 1;
      if (m && !m[1] && m[2]) { start = Math.max(0, size - parseInt(m[2], 10)); end = size - 1; }
      if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
      end = Math.min(end, size - 1);
      const h = new Headers(res.headers);
      h.set('Content-Range', `bytes ${start}-${end}/${size}`);
      h.set('Content-Length', String(end - start + 1));
      h.set('Accept-Ranges', 'bytes');
      return new Response(buf.slice(start, end + 1), { status: 206, headers: h });
    }
    return env.ASSETS.fetch(request);
  },
};
