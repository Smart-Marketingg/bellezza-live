#!/bin/bash
# ./check.sh [base] : pages, redirects, headers, SEO markers
B=${1:-https://bellezza-live.pages.dev}
for u in / /lash-lift /brow-lamination /lash-extensions /threading-tinting /waxing /facials /services /specials /gift-cards /sitemap.xml /llms.txt "/_l/polish.css?v=1" /_l/bellezza-lash-aftercare-guide.pdf /admin/ /nope; do curl -s -m 20 -o /dev/null -w "%{http_code} %{size_download} $u\n" "$B$u" & done; wait
for u in '/eyelash-extentions?utm_source=x&fbclid=1' /our-services /facial /eyelash-extension /copy-of-home-1 /about-us /contact-us /cancellation-policy /online-store/Bellezza-Gift-Card-p1 /eyelash-consent-form /copy-of-eyelash-consent-form /home; do curl -s -m 20 -o /dev/null -w "%{http_code} $u -> %{redirect_url}\n" "$B$u" & done; wait
curl -s -m 10 -I $B/ | grep -iE "robots|content-sec" | cut -c1-110
