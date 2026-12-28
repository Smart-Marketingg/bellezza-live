#!/bin/bash
# Connects the website (Cloudflare Pages project "bellezza-live") to the CRM's Google script.
# Run it once, or again if the script's address or keys change. The keys are in the script editor:
# Project Settings > Script Properties. What you paste stays hidden and is only sent to Cloudflare.
# The change takes effect on the next ./deploy.sh.
set -euo pipefail
export PATH=~/.local/node/bin:$PATH CLOUDFLARE_ACCOUNT_ID=6823dcf6dd4cff0286bebf90b41d66e9
GAS_URL='https://script.google.com/macros/s/AKfycbwR4Q2icWc4GToU3_uf0HmC9zKJOUNg_SwDCmeRp2RzR2UZK1OD4YwctclRwmZgklxv/exec'
wr() { local w=~/.local/tools/wrangler/node_modules/wrangler/bin/wrangler.js; if [ -f "$w" ]; then node "$w" "$@"; else npx --yes wrangler@4 "$@"; fi; }
ask() { local v; read -rsp "Paste $1, then press Enter: " v; echo >&2; v="$(printf %s "$v" | tr -d '[:space:]')"
  [[ "$v" =~ ^[A-Za-z0-9_-]{64}$ ]] || { echo "That is not a full $1 (expected 64 characters). Nothing was changed." >&2; exit 1; }; printf %s "$v"; }
A="$(ask CRM_API_SECRET)"; B="$(ask COLLECT_SECRET)"
[ "$A" != "$B" ] || { echo "Both keys are the same. Copy each one from its own row. Nothing was changed."; exit 1; }
for e in preview production; do
  printf %s "$GAS_URL" | wr pages secret put GAS_URL --project-name bellezza-live --env "$e"
  printf %s "$A" | wr pages secret put CRM_API_SECRET --project-name bellezza-live --env "$e"
  printf %s "$B" | wr pages secret put COLLECT_SECRET --project-name bellezza-live --env "$e"
done
echo "Done. The website has the CRM settings."
