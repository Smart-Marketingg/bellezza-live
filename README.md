# bellezza-live

## Making a change (web team)

Live site: https://www.blashbeautyspa.com (its Client Manager is at /admin). This repository holds the code that is live.

1. Get the latest: `git clone https://github.com/Smart-Marketingg/bellezza-live.git` the first time, `git pull` after that. Always pull before editing.
2. First time only: `npx wrangler login`, signed in to Cloudflare as web@smartmarketingg.com (needs Node.js).
3. Edit: this layer holds the search text, the added pages and the offer (`src/`, `public/_l`). The base pages come from the separate `bellezza-lash-beauty-spa` project.
4. Preview: `./deploy.sh preview`.
5. Go live, only after approval: `./deploy.sh`, then `./check.sh`.
6. Save it: `git add -A && git commit -m "What changed" && git push`. Pushing does not publish the site; step 5 does. Do both so this copy always matches the live site.

Launch layer (Cloudflare Pages project `bellezza-live`) in front of Adnan's site https://bellezza-lash-beauty-spa.pages.dev.
- `src/index.js` proxy + rewrites, `src/pages.js` SEO copy and the two added pages, `public/_l` css, tracking, PDFs. `./deploy.sh`, then `./check.sh`.
- Preview hosts are always noindex; only www.blashbeautyspa.com is indexable.
- **LIVE since 2026-12-24** (www CNAME switched; GA4 G-2ZBY54YHD2). DNS before launch: `dns-before-launch-2026-12-24.txt`.
- How it went live: attach www.blashbeautyspa.com to this Pages project, then in Wix DNS change CNAME `www` from `cdn3.wixdns.net` to `bellezza-live.pages.dev`. Leave every other record (email!) alone. Keep the Wix site: it redirects the bare domain to www.
- Roll back: set the `www` CNAME back to `cdn3.wixdns.net`.
- Gift cards are sold by the client's Ecwid store 26385233 (added through Wix), so keep that app.

## New client offer and Client Manager
`/new-client-offer` (src/home.js, public/_l/site.js) is the separate 50% off form. `src/crm.js` adds the Form column, filter and pipeline lane to /admin/admin.js; check the `x-crm-offer` header says `on`.

## Client Manager back end (CRM)
The Client Manager's data and emails run on the Google Sheet **Bellezza Client Manager** and the script attached to it. Both belong to info@smartmarketingg.com; web@smartmarketingg.com is an Editor and a CRM Owner.
- Sheet: https://docs.google.com/spreadsheets/d/1C_3ZC88wNyfEtjiI37SawVtNOQkAOLC69oQvKx5Vi1k/edit (script: Extensions > Apps Script)
- `crm/apps-script/` is the copy of that script. `src/crm-api.js` and `src/request.js` connect the website to it.
- People and alert emails: change them in /admin (Team, Settings). No code needed.
- Signed consent forms (`src/consent.js`, `consent_` in Code.gs) are emailed with the signature to the same alert addresses and saved on the client's record (matched by phone or email plus first name, else a new record). The sheet tab is `Consents`; signature pictures are in the info@ Drive folder "Bellezza Signed Consent Forms". Deleting or erasing a client removes their forms too.

To change the script:
1. Edit `crm/apps-script/Code.gs` here and run `npm test`.
2. Paste the whole file into the script editor and save.
3. Deploy > Manage deployments > pencil > Version: **New version** > Deploy. Saving alone changes nothing on the site. Never use "New deployment": it makes a new address the site does not know.
4. Check that "Execute as" still says info@. If it does not, cancel and publish from the info@ account, because emails are sent by the account named there.
5. Commit and push, so this copy matches the script.

If the script's address or keys change, run `./crm/connect.sh`, then `./deploy.sh`. The keys are never saved in this repository.
Check: `/api/crm` answers with the header `x-crm-backend: own`. Without the keys the site falls back to the old back end on `bellezza-lash-beauty-spa`.
