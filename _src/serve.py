"""Local preview server that behaves like Cloudflare Pages: /menus -> menus.html, 404.html, Range support.
Usage: python3 _src/serve.py [port]"""
import http.server, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def translate_path(self, path):
        p = super().translate_path(path)
        if not os.path.exists(p) and os.path.exists(p + '.html'): return p + '.html'
        return p
    def send_head(self):
        p = self.translate_path(self.path)
        if not os.path.exists(p) and not self.path.startswith('/assets'):
            self.path = '/404.html'
        rng = self.headers.get('Range')
        if rng and os.path.isfile(p):
            size = os.path.getsize(p); a, _, b = rng.replace('bytes=', '').partition('-')
            a = int(a or 0); b = int(b) if b else size - 1; b = min(b, size - 1)
            f = open(p, 'rb'); f.seek(a)
            self.send_response(206); self.send_header('Content-Type', self.guess_type(p))
            self.send_header('Content-Range', f'bytes {a}-{b}/{size}'); self.send_header('Content-Length', str(b - a + 1))
            self.send_header('Accept-Ranges', 'bytes'); self.end_headers()
            self._range = b - a + 1; return f
        return super().send_head()
    def copyfile(self, src, dst):
        n = getattr(self, '_range', None)
        if n is None: return super().copyfile(src, dst)
        while n > 0:
            chunk = src.read(min(65536, n))
            if not chunk: break
            dst.write(chunk); n -= len(chunk)
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1]) if len(sys.argv) > 1 else 8781), H).serve_forever()
