"""Bring a generated pixel-art sheet into the game as a two-frame sprite.

usage: python import_sprite.py sheet.png name [--dots W] [--colors N] [--preview out.png]

The sheet is what an image model drew from the prompts: two frames side by side on a flat green
(#00FF00) background, each dot shown as a big square. The model's dots are not exact, so this
finds the dot size (or takes it from --dots, the width of the first frame in dots), reads the
colour at the middle of every dot, keys out the green, and limits the colours. One dot of the
sheet becomes one pixel of game/art/<name>.png, so the sprite has the game's dot size.

The entry in game/art/sprites.json is marked "imported", so sprites.py keeps it.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image

ART = Path(__file__).resolve().parents[2] / 'game' / 'art'


def green_mask(im):
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    return (g > 140) & (g > r + 60) & (g > b + 60)


def frame_boxes(fg):
    """Split the sheet at the widest empty gap between the two frames."""
    cols = fg.any(0)
    xs = np.nonzero(cols)[0]
    x0, x1 = xs.min(), xs.max() + 1
    gaps, start = [], None
    for x in range(x0, x1):
        if not cols[x] and start is None:
            start = x
        elif cols[x] and start is not None:
            gaps.append((x - start, start, x))
            start = None
    if not gaps:
        raise SystemExit('could not find two frames side by side')
    _, g0, g1 = max(gaps)
    boxes = []
    for a, b in ((x0, g0), (g1, x1)):
        ys = np.nonzero(fg[:, a:b].any(1))[0]
        boxes.append((a, ys.min(), b, ys.max() + 1))
    return boxes


def runs(im, fg, box, axis):
    """Lengths of same-colour runs along rows (axis 1) or columns (axis 0) inside a frame."""
    x0, y0, x1, y1 = box
    sub = im[y0:y1, x0:x1]
    if axis == 0:
        sub = sub.transpose(1, 0, 2)
    out = []
    for line in sub[::2]:
        ch = np.nonzero(np.abs(np.diff(line, axis=0)).sum(1) > 70)[0]
        out.extend(np.diff(ch).tolist())
    r = np.array(out)
    return r[r >= 4]


def edges(im, box, axis):
    x0, y0, x1, y1 = box
    sub = im[y0:y1, x0:x1]
    d = np.abs(np.diff(sub, axis=1 - axis)).sum(2) > 70
    pos = np.nonzero(d.sum(axis))[0] + 1
    w = d.sum(axis)[pos - 1]
    return pos + (x0 if axis == 0 else y0), w


def find_pitch(rs):
    """The largest dot size that most run lengths are whole multiples of."""
    best = None
    for p in np.arange(6.0, 90.0, 0.1):
        k = np.round(rs / p)
        ok = (k >= 1) & (np.abs(rs - k * p) <= max(1.5, 0.12 * p))
        if ok.mean() >= 0.8:
            best = p
    if best is None:
        raise SystemExit('could not find the dot size; pass --dots')
    return best


def phase(pos, w, p):
    a = 2 * np.pi * pos / p
    return (np.angle((w * np.exp(1j * a)).sum()) / (2 * np.pi) * p) % p


def sample(im, green, box, p, ph):
    """Colour of each dot, read from its middle; None where it is background."""
    x0, y0, x1, y1 = box
    gx = ph[0] + np.floor((x0 - ph[0]) / p) * p
    gy = ph[1] + np.floor((y0 - ph[1]) / p) * p
    nx, ny = int(np.ceil((x1 - gx) / p)), int(np.ceil((y1 - gy) / p))
    rgb = np.zeros((ny, nx, 3), np.int32)
    alpha = np.zeros((ny, nx), bool)
    m = max(1, int(p * 0.25))
    for j in range(ny):
        for i in range(nx):
            cx, cy = int(gx + (i + 0.5) * p), int(gy + (j + 0.5) * p)
            ys, xs = slice(max(0, cy - m), cy + m + 1), slice(max(0, cx - m), cx + m + 1)
            gpix = green[ys, xs]
            if gpix.size == 0 or gpix.mean() > 0.5:
                continue
            alpha[j, i] = True
            rgb[j, i] = np.median(im[ys, xs][~gpix], axis=0)
    ys, xs = np.nonzero(alpha)
    return rgb[ys.min():ys.max() + 1, xs.min():xs.max() + 1], alpha[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def merge_colours(cols, dist):
    uniq, count = np.unique(cols, axis=0, return_counts=True)
    order = np.argsort(-count)
    centres, members = [], []
    for c, n in zip(uniq[order], count[order]):
        if centres:
            d = np.abs(np.array(centres) - c).sum(1)
            k = int(np.argmin(d))
            if d[k] <= dist:
                members[k].append((c, n))
                continue
        centres.append(c.astype(float))
        members.append([(c, n)])
    # each colour is the most common one of its group (a real colour of the sheet, not a mix)
    return np.array([max(m, key=lambda x: x[1])[0] for m in members])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('sheet')
    ap.add_argument('name')
    ap.add_argument('--dots', type=int, help='width of the first frame in dots (default: found from the sheet)')
    ap.add_argument('--merge', type=int, default=48, help='colours closer than this (sum of RGB) become one')
    ap.add_argument('--preview', help='also write the sprite enlarged next to the sheet')
    ap.add_argument('--out', default=str(ART))
    a = ap.parse_args()

    im = np.asarray(Image.open(a.sheet).convert('RGB')).astype(np.int32)
    green = green_mask(im)
    boxes = frame_boxes(~green)
    if a.dots:
        p = (boxes[0][2] - boxes[0][0]) / a.dots
    else:
        p = find_pitch(np.concatenate([runs(im, ~green, b, ax) for b in boxes for ax in (0, 1)]))
    frames = []
    for b in boxes:
        ph = [phase(*edges(im, b, ax), p) for ax in (0, 1)]
        frames.append(sample(im, green, b, p, ph))

    # one set of colours for both frames: merge only colours that are close, so a small but
    # different colour (eyes, a hair clip) is kept even when few dots have it
    cols = np.concatenate([rgb[al] for rgb, al in frames])
    pal = merge_colours(cols, a.merge)

    def snap(c):
        return pal[np.argmin(((pal[None] - c[:, None]) ** 2).sum(-1), axis=1)]

    W = max(rgb.shape[1] for rgb, _ in frames)
    H = max(rgb.shape[0] for rgb, _ in frames)
    strip = np.zeros((H, W * 2, 4), np.uint8)
    for k, (rgb, al) in enumerate(frames):
        h, w = al.shape
        # feet on one line, frames centred
        ox, oy = k * W + (W - w) // 2, H - h
        px = np.zeros((h, w, 4), np.uint8)
        px[al, :3] = snap(rgb[al])
        px[al, 3] = 255
        strip[oy:oy + h, ox:ox + w] = px
    out = Path(a.out)
    Image.fromarray(strip).save(out / f'{a.name}.png')
    man_path = out / 'sprites.json'
    man = json.loads(man_path.read_text(encoding='utf-8'))
    man['sprites'][a.name] = {'frame_w': W, 'frame_h': H, 'frames': 2, 'source': 'imported'}
    man_path.write_text(json.dumps(man, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(f'{a.name}: dot {p:.1f}px on the sheet, 2 frames of {W}x{H}, {len(pal)} colours')

    if a.preview:
        k = max(1, int(360 / H))
        big = Image.fromarray(strip).resize((W * 2 * k, H * k), Image.NEAREST)
        src = Image.open(a.sheet).convert('RGBA')
        src = src.resize((int(src.width * H * k / src.height), H * k))
        sheet = Image.new('RGBA', (src.width + big.width + 20, H * k), (40, 40, 48, 255))
        sheet.alpha_composite(src, (0, 0))
        sheet.alpha_composite(big, (src.width + 20, 0))
        sheet.save(a.preview)


if __name__ == '__main__':
    main()
