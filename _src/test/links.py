"""Check every internal href/src/srcset/poster/data-* asset on every built page returns 200 (no redirects followed).
Usage: python3 _src/test/links.py http://127.0.0.1:8793"""
import re, sys, os, glob, urllib.request, urllib.error
base = sys.argv[1].rstrip('/')
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None
op = urllib.request.build_opener(NoRedirect)
urls, bad = set(), []
for f in glob.glob(f'{ROOT}/*.html'):
    h = open(f).read()
    for u in re.findall(r'(?:href|src|poster|data-av1|data-h264|data-full)="(/[^"#?]*)', h): urls.add((u, os.path.basename(f)))
    for ss in re.findall(r'srcset="([^"]+)"', h):
        for part in ss.split(','):
            u = part.strip().split(' ')[0]
            if u.startswith('/'): urls.add((u, os.path.basename(f)))
for u in sorted({u for u, _ in urls}):
    try:
        r = op.open(urllib.request.Request(base + u, method='HEAD')); code = r.status
    except urllib.error.HTTPError as e: code = e.code
    except Exception as e: code = str(e)
    if code != 200: bad.append((u, code, sorted({f for x, f in urls if x == u})[:3]))
print(len({u for u, _ in urls}), 'internal URLs checked;', len(bad), 'bad')
for b in bad: print('BAD', b)
