#!/bin/zsh
# Deploy the preview (Cloudflare Worker with static assets, noindex): https://bellezzalash.smart-marketing732.workers.dev
# Copies the built site (minus sources and research) next to the worker config, then `wrangler deploy`.
set -e
SITE=${0:A:h:h:h}
OUT=$TMPDIR/bellezza-deploy
rm -rf $OUT && mkdir -p $OUT/public
rsync -a --exclude '.git' --exclude '_src' --exclude '_research' --exclude '.claude' --exclude 'content' --exclude 'functions' --exclude '.gitignore' --exclude 'README.md' --exclude '.DS_Store' $SITE/ $OUT/public/
cp $SITE/_src/deploy/worker.js $SITE/_src/deploy/wrangler.jsonc $OUT/
cp $SITE/functions/api/request.js $OUT/request.js
cd $OUT && PATH=~/.local/node/bin:$PATH node ~/.local/tools/wrangler/node_modules/wrangler/bin/wrangler.js deploy
