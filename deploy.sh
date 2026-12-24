#!/bin/bash
# ./deploy.sh  -> publishes this folder to the Cloudflare Pages project "bellezza-live"
cd "$(dirname "$0")" && rm -rf dist && cp -R public dist && mkdir dist/_worker.js && cp src/*.js dist/_worker.js/
export PATH=~/.local/node/bin:$PATH CLOUDFLARE_ACCOUNT_ID=6823dcf6dd4cff0286bebf90b41d66e9
node ~/.local/tools/wrangler/node_modules/wrangler/bin/wrangler.js pages deploy dist --project-name bellezza-live --branch "${1:-main}" --commit-dirty=true
