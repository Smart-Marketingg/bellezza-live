#!/bin/bash
# Uses this Mac's copy of wrangler when it exists, otherwise npx (sign in once with: npx wrangler login)
export PATH=~/.local/node/bin:$PATH CLOUDFLARE_ACCOUNT_ID=6823dcf6dd4cff0286bebf90b41d66e9
wr() { local w=~/.local/tools/wrangler/node_modules/wrangler/bin/wrangler.js; if [ -f "$w" ]; then node "$w" "$@"; else npx --yes wrangler@4 "$@"; fi; }
# ./deploy.sh  -> publishes this folder to the Cloudflare Pages project "bellezza-live"
cd "$(dirname "$0")" && rm -rf dist && cp -R public dist && mkdir dist/_worker.js && cp src/*.js dist/_worker.js/
wr pages deploy dist --project-name bellezza-live --branch "${1:-main}" --commit-dirty=true
