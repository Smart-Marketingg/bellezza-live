"""Make responsive WebP copies of the photos in _src/img-src -> assets/img/<name>-<w>.webp, and _src/images.json (name -> [w, h, widths]).
Usage: python3 _src/images.py"""
import json, os
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT = f'{ROOT}/_src/img-src', f'{ROOT}/assets/img'
os.makedirs(OUT, exist_ok=True)
meta = {}
for f in sorted(os.listdir(SRC)):
    name, ext = os.path.splitext(f)
    im = Image.open(f'{SRC}/{f}')
    if ext.lower() == '.png' and name.startswith('logo') or name in ('best-of-2025',):
        im.save(f'{OUT}/{name}.webp', 'WEBP', quality=90, method=6, lossless=False); im.save(f'{OUT}/{name}.png', optimize=True)
        meta[name] = [im.width, im.height, []]; continue
    im = im.convert('RGB'); W, H = im.size; widths = []
    for tw in sorted(set(min(w, W) for w in (640, 1280))):
        if widths and tw < widths[-1] * 1.2: continue      # skip near-duplicate sizes (720 next to 640)
        th = round(H * tw / W)
        im.resize((tw, th), Image.LANCZOS).save(f'{OUT}/{name}-{tw}.webp', 'WEBP', quality=74, method=6)
        widths.append(tw)
    meta[name] = [W, H, widths]
json.dump(meta, open(f'{ROOT}/_src/images.json', 'w'), indent=0)
print(len(meta), 'images')
