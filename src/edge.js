/**
 * Shared by the Worker (src/worker.js) and Cloudflare Pages (functions/_middleware.js):
 * security and cache headers, noindex for non-production hosts, old Wix redirects and the canonical host.
 */
import { hosts } from './request.js';

// Defaults used when the host does not set these variables (Pages projects start with none).
export function settings(env = {}) {
  const pick = (k, d) => (env[k] === undefined ? d : env[k]);
  return {
    ...env,
    PRODUCTION_HOSTS: pick('PRODUCTION_HOSTS', 'www.blashbeautyspa.com'),
    CANONICAL_HOST: pick('CANONICAL_HOST', 'www.blashbeautyspa.com'),
    REQUEST_TO: pick('REQUEST_TO', 'blashbeautyspa@gmail.com'),
    REQUEST_FROM: pick('REQUEST_FROM', ''),
  };
}

// SHA-256 of the one inline script on every page: document.documentElement.classList.add('js');
// scripts/build.mjs recomputes it from the pages and fails the build if this value is stale.
const INLINE_SCRIPT_HASH = "'sha256-/x7W7R75k8Roq0WaVRQX9blP4OufE5xbAdzklGxsgpw='";

const CSP = [
  "default-src 'self'",
  `script-src 'self' ${INLINE_SCRIPT_HASH}`,
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "media-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Opener-Policy': 'same-origin',
};

const IMMUTABLE = /^\/assets\/(css\/bz\.[0-9a-f]{10}\.css|js\/bz\.[0-9a-f]{10}\.js|img\/.+-v\d+\.(webp|jpg)|video\/.+-v\d+\.(webp|mp4)|fonts\/.+\.woff2)$/;

export function withHeaders(response, url, env, extra = {}) {
  const res = new Response(response.body, response);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.headers.set(k, v);
  if (url.protocol === 'https:' && hosts(env.PRODUCTION_HOSTS).includes(url.hostname)) {
    res.headers.set('Strict-Transport-Security', 'max-age=31536000');
  }
  if (!hosts(env.PRODUCTION_HOSTS).includes(url.hostname)) {
    res.headers.set('X-Robots-Tag', 'noindex, nofollow'); // previews, workers.dev, localhost
  }
  // https only: upgrading would break plain-http local development
  res.headers.set('Content-Security-Policy', url.protocol === 'https:' ? `${CSP}; upgrade-insecure-requests` : CSP);
  // our cache rules win over the asset server's defaults
  const type = res.headers.get('Content-Type') || '';
  let cache = 'public, max-age=3600';
  if (res.status >= 400) cache = 'no-store';
  else if (IMMUTABLE.test(url.pathname)) cache = 'public, max-age=31536000, immutable';
  else if (type.includes('text/html')) cache = 'public, max-age=0, must-revalidate';
  if (url.pathname === '/admin' || url.pathname.startsWith('/admin/')) {
    // the CRM app: never cached, never indexed
    cache = 'no-store';
    res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }
  res.headers.set('Cache-Control', extra.cache || cache);
  return res;
}

// Old Wix addresses -> new pages (threading-tinting, facials, waxing, hydralips, makeup-application, gift-cards and gallery keep their own pages), so links and search results keep working after the domain moves (301 = permanent)
export const REDIRECTS = {
  '/eyelash-extentions': '/lash-extensions',
  '/eyelash-extensions': '/lash-extensions',
  '/cancellation-policy': '/faq#cancellation',
};


// A redirect response for old addresses and the bare domain, or null.
export function redirectFor(url, env) {
  const moved = REDIRECTS[url.pathname.replace(/\/+$/, '').toLowerCase()];
  if (moved) return Response.redirect(new URL(moved, url.origin).toString(), 301);
  const canonical = (env.CANONICAL_HOST || '').toLowerCase();
  if (canonical && url.hostname === canonical.replace(/^www\./, '') && url.hostname !== canonical) {
    const u = new URL(url); u.hostname = canonical; u.protocol = 'https:';
    return Response.redirect(u.toString(), 301);
  }
  return null;
}
