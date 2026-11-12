# Bellezza Lash & Beauty Spa — website redesign preview (2026)

Static site, no framework. `python3 _src/build.py` writes `index.html` and `404.html` from `content/*.json` (prices copied from the live Wix site), `_src/images.json` and `_src/film/hero.json`.

- Styles `assets/css/site.css`, behaviour `assets/js/site.js`, fonts self-hosted in `assets/fonts` (`_src/fonts.py`).
- Photos: sources in `_src/img-src/`, then `python3 _src/images.py` (WebP 640/1280 + `_src/images.json`).
- Hero films: cut list `_src/film/edl.json`, sources in `_research/media/raw/videos` (2026 Dropbox shoots, not in git), `python3 _src/film/build.py`; frame-check with `python3 _src/film/check.py <mp4> <sheet.jpg>`.
- Local preview: `python3 _src/serve.py 8796`. Tests: `node _src/test/interact.mjs <url> 1440,900 _src/test/t-home.js`, `node _src/test/cdp-shot.mjs <url> /tmp/x 390,1440 --full`, `node _src/test/phone-audit.mjs <url>`.
- Deploy preview: `zsh _src/deploy/deploy.sh` → https://bellezzalash.smart-marketing732.workers.dev (Worker + static assets; noindex).

Before launch: remove `noindex` (build.py head + robots.txt + `_headers`), connect `/api/request` (env vars in functions/api/request.js), confirm hours and prices with the client, add redirects for the old Wix URLs.
