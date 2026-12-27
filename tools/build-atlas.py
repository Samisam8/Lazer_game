#!/usr/bin/env python3
"""Mission 7 — small-asset texture atlas builder.

Packs the small pictures that boot loads one by one (temporary weapons /
pickups, crate pictures and daily-chest pictures) into one WebP
image plus a Phaser JSON-Hash atlas. The atlas is written at WebP quality 95
with a full-quality alpha plane; the builder also measures the pixel PSNR of
every frame against its source and stops if a frame drops under 38 dB.

Run from the repo root:  python3 tools/build-atlas.py
Output: dist/game/assets/atlas/small.webp + small.json
"""
import json
import math
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAME = os.path.join(ROOT, 'dist', 'game')
OUT = os.path.join(GAME, 'assets', 'atlas')

# atlas frame name -> source picture
FRAMES = [
    ('pk_beam', 'assets/sprite/pickups/pk_beam.webp'),
    ('pk_homing', 'assets/sprite/pickups/pk_homing.webp'),
    ('pk_triple', 'assets/sprite/pickups/pk_triple.webp'),
    ('crate_ok', 'assets/sprite/crates/crate_ok.webp'),
    ('crate_hurt', 'assets/sprite/crates/crate_hurt.webp'),
    ('crate_broken', 'assets/sprite/crates/crate_broken.webp'),
    ('chest_closed', 'assets/sprite/chest/chest_closed.webp'),
    ('chest_open', 'assets/sprite/chest/chest_open.webp'),
]

PAD = 4
QUALITY = 95
MIN_PSNR = 38.0


def premultiplied(im):
    """RGBA bytes with colour scaled by alpha: hidden colour under alpha 0
    does not count, visible pixels count exactly as the eye sees them."""
    b = bytearray(im.tobytes())
    for i in range(0, len(b), 4):
        a = b[i + 3]
        if a == 0:
            b[i] = b[i + 1] = b[i + 2] = 0
        elif a != 255:
            b[i] = b[i] * a // 255
            b[i + 1] = b[i + 1] * a // 255
            b[i + 2] = b[i + 2] * a // 255
    return bytes(b)


def psnr(a, b):
    """PSNR of two same-size pictures, measured on premultiplied RGBA."""
    da = premultiplied(a)
    db = premultiplied(b)
    se = 0
    for i in range(len(da)):
        d = da[i] - db[i]
        se += d * d
    mse = se / len(da)
    if mse == 0:
        return 99.0
    return 10.0 * math.log10((255.0 * 255.0) / mse)


def pack(imgs):
    """Shelf pack, tallest first, two 128 px pictures per row."""
    imgs = sorted(imgs, key=lambda t: (-t[1].height, -t[1].width, t[0]))
    target_w = max(im.width for _, im, _ in imgs) * 2 + PAD * 3
    x = y = PAD
    row_h = 0
    pos = {}
    for name, im, rel in imgs:
        w, h = im.size
        if x + w + PAD > target_w and x > PAD:
            x = PAD
            y += row_h + PAD
            row_h = 0
        pos[name] = (x, y, w, h)
        x += w + PAD
        row_h = max(row_h, h)
    used_w = max(x for x, _, _, _ in pos.values()) + max(w for _, _, w, _ in pos.values()) + PAD
    return pos, used_w, y + row_h + PAD


def main():
    imgs = []
    for name, rel in FRAMES:
        p = os.path.join(GAME, rel)
        im = Image.open(p).convert('RGBA')
        imgs.append((name, im, rel))
    pos, atlas_w, atlas_h = pack(imgs)
    atlas = Image.new('RGBA', (atlas_w, atlas_h), (0, 0, 0, 0))
    frames = {}
    for name, im, rel in imgs:
        fx, fy, w, h = pos[name]
        atlas.paste(im, (fx, fy))
        frames[name] = {
            'frame': {'x': fx, 'y': fy, 'w': w, 'h': h},
            'rotated': False,
            'trimmed': False,
            'spriteSourceSize': {'x': 0, 'y': 0, 'w': w, 'h': h},
            'sourceSize': {'w': w, 'h': h},
        }
    os.makedirs(OUT, exist_ok=True)
    webp = os.path.join(OUT, 'small.webp')
    atlas.save(webp, 'WEBP', quality=QUALITY, method=6, alpha_quality=100)
    # quality gate: decode the saved atlas and compare every frame with its source
    back = Image.open(webp).convert('RGBA')
    worst = 99.0
    for name, im, rel in imgs:
        fx, fy, w, h = pos[name]
        cut = back.crop((fx, fy, fx + w, fy + h))
        p = psnr(im, cut)
        worst = min(worst, p)
        if p < MIN_PSNR:
            raise SystemExit('QUALITY FAILED: %s PSNR %.2f dB < %.1f dB' % (name, p, MIN_PSNR))
    data = {
        'frames': frames,
        'meta': {
            'app': 'LDD atlas builder (tools/build-atlas.py)',
            'version': '1.0',
            'image': 'small.webp',
            'format': 'RGBA8888',
            'size': {'w': atlas_w, 'h': atlas_h},
            'scale': '1',
            'quality': 'webp-q%d-alpha100' % QUALITY,
            'minPsnrDb': round(worst, 2),
        },
    }
    with open(os.path.join(OUT, 'small.json'), 'w') as f:
        json.dump(data, f, separators=(',', ':'))
    src_bytes = sum(os.path.getsize(os.path.join(GAME, rel)) for _, rel in FRAMES)
    print('atlas %dx%d  %d frames  %d bytes (webp q%d)  sources %d bytes in %d files' % (
        atlas_w, atlas_h, len(frames), os.path.getsize(webp), QUALITY, src_bytes, len(imgs)))
    print('json  %d bytes  worst frame PSNR %.2f dB' % (os.path.getsize(os.path.join(OUT, 'small.json')), worst))


if __name__ == '__main__':
    main()
