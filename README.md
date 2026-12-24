# bellezza-live
Launch layer (Cloudflare Pages project `bellezza-live`) in front of Adnan's site https://bellezza-lash-beauty-spa.pages.dev.
- `src/index.js` proxy + rewrites, `src/pages.js` SEO copy and the two added pages, `public/_l` css, tracking, PDFs. `./deploy.sh`, then `./check.sh`.
- Preview hosts are always noindex; only www.blashbeautyspa.com is indexable.
- **LIVE since 2026-12-24** (www CNAME switched; GA4 G-2ZBY54YHD2). DNS before launch: `dns-before-launch-2026-12-24.txt`.
- How it went live: attach www.blashbeautyspa.com to this Pages project, then in Wix DNS change CNAME `www` from `cdn3.wixdns.net` to `bellezza-live.pages.dev`. Leave every other record (email!) alone. Keep the Wix site: it redirects the bare domain to www.
- Roll back: set the `www` CNAME back to `cdn3.wixdns.net`.
- Gift cards are sold by the client's Ecwid store 26385233 (added through Wix), so keep that app.

## New client offer and Client Manager
`/new-client-offer` (src/home.js, public/_l/site.js) is the separate 50% off form. `src/crm.js` adds the Form column, filter and pipeline lane to /admin/admin.js; check the `x-crm-offer` header says `on`.
