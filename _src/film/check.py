"""Frame sheet of a built hero film: one frame every 1/RATE seconds with its timestamp, to check cuts, colour and stray text.
Usage: python3 _src/film/check.py assets/video/hero-b.mp4 out.jpg [rate=2]"""
import os, subprocess, sys, tempfile
from PIL import Image, ImageDraw

FF = '/Users/emilioduran/Library/Python/3.9/lib/python/site-packages/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v7.1'
src, out = sys.argv[1], sys.argv[2]
rate = float(sys.argv[3]) if len(sys.argv) > 3 else 2
tmp = tempfile.mkdtemp()
subprocess.run([FF, '-v', 'error', '-i', src, '-vf', f'fps={rate},scale=180:-1', f'{tmp}/f%03d.jpg'], check=True)
fr = sorted(os.listdir(tmp))
cols = 12
rows = (len(fr) + cols - 1) // cols
w, h = Image.open(f'{tmp}/{fr[0]}').size
sheet = Image.new('RGB', (cols * w, rows * (h + 16)), 'black')
d = ImageDraw.Draw(sheet)
for i, f in enumerate(fr):
    x, y = (i % cols) * w, (i // cols) * (h + 16)
    sheet.paste(Image.open(f'{tmp}/{f}'), (x, y + 16))
    d.text((x + 3, y + 2), f'{i / rate:.1f}s', fill='yellow')
sheet.save(out, quality=80)
print(len(fr), 'frames', sheet.size)
