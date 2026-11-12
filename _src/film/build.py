"""Build the homepage hero films from Smart Marketing's 2026 Bellezza shoots (Dropbox, downloaded read-only).
Usage: python3 _src/film/build.py [track ...]      tracks: hero-phone hero-a hero-b hero-c (default: all)
Sources: _research/media/raw/videos/<shoot>/<file> (not in git). Cut list: _src/film/edl.json.
Writes assets/video/<track>.mp4 (H.264), <track>-av1.mp4, <track>-poster.webp and _src/film/hero.json.

- iPhone clips (March / October) are HLG: tone-mapped to Rec.709.
- June clips are Sony proxies stored anamorphic (1920x1080, SAR 81:256 = 9:16) in S-Log: un-squeezed and
  run through the A7S3 neutral LUT (the same camera LUT the 360 Lash film uses)."""
import json, os, subprocess, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = f'{ROOT}/_research/media/raw/videos'
SEG = os.path.expanduser('~/Projects/work/bellezza-film/seg')
OUT = f'{ROOT}/assets/video'
FF = os.path.expanduser('~/Library/Python/3.9/lib/python/site-packages/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v7.1')
EDL = json.load(open(f'{ROOT}/_src/film/edl.json'))
FILES = {os.path.splitext(f)[0]: f'{SRC}/{d}/{f}' for d in sorted(os.listdir(SRC)) if os.path.isdir(f'{SRC}/{d}') for f in os.listdir(f'{SRC}/{d}')}
SLOW, XF = EDL.get('slow', 1.1), EDL.get('xfade', 0.3)
GRADE = EDL.get('grade', 'eq=contrast=1.04:saturation=1.06')
LUT = os.path.expanduser(EDL.get('lut', ''))
TONEMAP = ('zscale=tin=arib-std-b67:min=bt2020nc:pin=bt2020:t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,'
           'tonemap=mobius:desat=0:param=0.35,zscale=t=bt709:m=bt709:r=tv,format=yuv420p')
SPEC = {  # w, h, h264 crf, av1 crf
    'hero-phone': (720, 1280, 29, 46),
    'hero-a': (608, 1080, 30, 47),
    'hero-b': (608, 1080, 30, 47),
    'hero-c': (608, 1080, 30, 47),
}
OPTS = EDL.get('opts', {})
os.makedirs(SEG, exist_ok=True); os.makedirs(OUT, exist_ok=True)
_probe = {}


def run(*a):
    subprocess.run([FF, '-v', 'error', '-y', *a], check=True)


def info(path):
    if path not in _probe:
        r = subprocess.run([FF, '-hide_banner', '-i', path], capture_output=True, text=True)
        _probe[path] = r.stderr
    return _probe[path]


def seg(track, i, key, st, du, W, H, slow):
    src = FILES[key]
    meta = info(src)
    pre = ''
    if 'SAR 81:256' in meta:
        pre += 'scale=608:1080,setsar=1,'
    if 'arib-std-b67' in meta:
        pre += TONEMAP + ','
    elif key.startswith('SMRT_') and LUT:
        pre += f"lut3d='{LUT}',"
    fit = f"scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H}"
    vf = f'{pre}{fit},setsar=1,{GRADE},setpts={slow}*(PTS-STARTPTS),fps=30,format=yuv420p'
    out = f'{SEG}/{track}_{i:02d}.mp4'
    run('-ss', f'{st:.3f}', '-t', f'{du:.3f}', '-i', src, '-an', '-vf', vf, '-c:v', 'libx264', '-crf', '12', '-preset', 'fast', out)
    return out, du * slow


def build(track):
    W, H, crf, crfa = SPEC[track]
    o = OPTS.get(track, {})
    slow, xf = o.get('slow', SLOW), o.get('xfade', XF)
    parts = [seg(track, i, x[0], x[1], x[2], W, H, slow) for i, x in enumerate(EDL['tracks'][track])]
    inputs = sum([['-i', p] for p, _ in parts], [])
    fc, last, t = [], '0:v', parts[0][1]
    for k in range(1, len(parts)):
        off = t - xf
        fc.append(f'[{last}][{k}:v]xfade=transition=fade:duration={xf}:offset={off:.3f}[x{k}]')
        last, t = f'x{k}', off + parts[k][1]
    master = f'{SEG}/{track}_master.mp4'
    run(*inputs, '-filter_complex', ';'.join(fc), '-map', f'[{last}]', '-c:v', 'libx264', '-crf', '10', '-preset', 'fast', '-pix_fmt', 'yuv420p', master)
    h264 = f'{OUT}/{track}.mp4'
    run('-i', master, '-an', '-c:v', 'libx264', '-profile:v', 'high', '-crf', str(crf), '-preset', 'slow', '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart', '-g', '60', h264)
    av1 = f'{OUT}/{track}-av1.mp4'
    run('-i', master, '-an', '-c:v', 'libsvtav1', '-crf', str(crfa), '-preset', '5', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-g', '60', av1)
    jpg = f'{SEG}/{track}-poster.jpg'
    run('-ss', str(o.get('poster', 0.4)), '-i', master, '-frames:v', '1', '-q:v', '2', jpg)
    Image.open(jpg).save(f'{OUT}/{track}-poster.webp', 'WEBP', quality=72, method=6)
    print(f'{track}: {t:.1f}s  h264 {os.path.getsize(h264) // 1000} KB  av1 {os.path.getsize(av1) // 1000} KB', flush=True)


def manifest():
    v = lambda t: {'h264': f'/assets/video/{t}.mp4', 'av1': f'/assets/video/{t}-av1.mp4', 'poster': f'/assets/video/{t}-poster.webp'}
    json.dump({'phone': v('hero-phone'), 'panels': [v('hero-a'), v('hero-b'), v('hero-c')], 'alt': EDL['alt']},
              open(f'{ROOT}/_src/film/hero.json', 'w'), indent=1)


if __name__ == '__main__':
    for tr in sys.argv[1:] or list(SPEC):
        build(tr)
    if all(os.path.exists(f'{OUT}/{t}.mp4') for t in SPEC):
        manifest(); print('wrote _src/film/hero.json')
