"""Turn the line drawing of むいちゃん into the pixel sprite of her cut-in, with three faces.

usage: python cutin_sprite.py drawing.png [--height 80]

The drawing is a black outline, beige ears and back, a white belly and two dot eyes, on white or
transparent. Every pixel of the drawing is sorted into outline / beige / white / outside, then
each sprite pixel takes the class that covers its area (the outline wins from a third, so lines
stay unbroken). The eyes are found in the result and redrawn for each face:
frame 0 as drawn, frame 1 smiling (あはは！), frame 2 surprised (わっ！).
Writes game/art/mui_cutin.png and its entry in sprites.json (marked imported, so sprites.py keeps it).
"""
import argparse
import json
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

ART = Path(__file__).resolve().parents[2] / 'game' / 'art'
INK = (18, 14, 24)
BEIGE = (214, 200, 192)
WHITE = (246, 244, 241)


def outside_mask(rgb, alpha):
    """Background: transparent, or light pixels joined to the border without crossing the outline."""
    h, w = alpha.shape
    light = (rgb.sum(2) > 3 * 200) | (alpha < 128)
    out = np.zeros((h, w), bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if light[y, x] and not out[y, x]:
                out[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if light[y, x] and not out[y, x]:
                out[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and light[ny, nx] and not out[ny, nx]:
                out[ny, nx] = True
                q.append((ny, nx))
    return out | (alpha < 128)


def area(mask, H, W):
    """Share of each sprite pixel covered by the mask."""
    img = Image.fromarray((mask * 255).astype(np.uint8))
    return np.asarray(img.resize((W, H), Image.BOX)).astype(float) / 255


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('drawing')
    ap.add_argument('--height', type=int, default=80)
    ap.add_argument('--out', default=str(ART))
    a = ap.parse_args()

    im = Image.open(a.drawing).convert('RGBA')
    px = np.asarray(im).astype(int)
    rgb, alpha = px[..., :3], px[..., 3]
    out = outside_mask(rgb, alpha)
    ys, xs = np.nonzero(~out)
    rgb, out = rgb[ys.min():ys.max() + 1, xs.min():xs.max() + 1], out[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    ink = (rgb.sum(2) < 3 * 90) & ~out
    beige = (~ink) & (~out) & ((rgb[..., 0] - rgb[..., 2]) > 10) & (rgb.sum(2) < 3 * 235)
    white = (~ink) & (~out) & ~beige

    H = a.height
    W = round(H * rgb.shape[1] / rgb.shape[0])
    f_out, f_ink, f_beige, f_white = (area(m, H, W) for m in (out, ink, beige, white))
    cls = np.argmax(np.stack([f_beige, f_white]), 0) + 1  # 1 beige, 2 white
    cls[f_ink >= 0.34] = 3
    cls[f_out > 0.5] = 0

    # the two eyes: the largest ink blobs enclosed by white
    eyes = find_eyes(cls)
    frames = []
    for face in ('neutral', 'smile', 'surprise'):
        c = cls.copy()
        for (y0, x0, y1, x1) in eyes:
            c[y0:y1 + 1, x0:x1 + 1][c[y0:y1 + 1, x0:x1 + 1] == 3] = 2
        for (y0, x0, y1, x1) in eyes:
            draw_eye(c, face, (y0 + y1) / 2, (x0 + x1) / 2, y1 - y0 + 1, x1 - x0 + 1)
        frames.append(c)

    pal = np.array([(0, 0, 0, 0), BEIGE + (255,), WHITE + (255,), INK + (255,)], np.uint8)
    strip = np.concatenate([pal[c] for c in frames], axis=1)
    o = Path(a.out)
    Image.fromarray(strip).save(o / 'mui_cutin.png')
    man_path = o / 'sprites.json'
    man = json.loads(man_path.read_text(encoding='utf-8'))
    man['sprites']['mui_cutin'] = {'frame_w': W, 'frame_h': H, 'frames': 3, 'source': 'imported'}
    man_path.write_text(json.dumps(man, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(f'mui_cutin: 3 frames of {W}x{H}, eyes at {eyes}')


def find_eyes(cls):
    """Ink blobs that touch no beige and no outside: the eyes sit inside the white belly."""
    h, w = cls.shape
    seen = np.zeros_like(cls, bool)
    blobs = []
    for y in range(h):
        for x in range(w):
            if cls[y, x] != 3 or seen[y, x]:
                continue
            q, pts, touches = deque([(y, x)]), [], set()
            seen[y, x] = True
            while q:
                cy, cx = q.popleft()
                pts.append((cy, cx))
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    ny, nx = cy + dy, cx + dx
                    if not (0 <= ny < h and 0 <= nx < w):
                        touches.add(0)
                        continue
                    if cls[ny, nx] == 3 and not seen[ny, nx]:
                        seen[ny, nx] = True
                        q.append((ny, nx))
                    elif cls[ny, nx] != 3:
                        touches.add(int(cls[ny, nx]))
            if touches == {2}:
                p = np.array(pts)
                blobs.append((len(pts), tuple(p.min(0)) + tuple(p.max(0))))
    blobs.sort(reverse=True)
    if len(blobs) < 2:
        raise SystemExit('could not find the two eyes')
    return sorted([b[1] for b in blobs[:2]], key=lambda e: e[1])


def draw_eye(c, face, cy, cx, eh, ew):
    def put(y, x):
        y, x = int(np.floor(y + 0.5)), int(np.floor(x + 0.5))
        if 0 <= y < c.shape[0] and 0 <= x < c.shape[1]:
            c[y, x] = 3
    if face == 'neutral':
        # the drawn eyes come out a dot apart in width; one shape keeps them the same
        for y, row in enumerate(['.#.', '###', '###', '###', '.#.']):
            for x, ch in enumerate(row):
                if ch == '#':
                    put(cy - 2 + y, cx - 1 + x)
    elif face == 'smile':
        # an upside-down U, two dots wider than the eye: ∩
        half = ew // 2 + 1
        top = cy - 1
        for t in range(2):  # two dots thick, like the drawn lines
            for x in range(-half + 1, half):
                put(top + t, cx + x)
            for x in (-half - t, half + t):
                for y in range(1, 3):
                    put(top + y + t, cx + x)
    elif face == 'surprise':
        # a bigger round eye, the same shape for both eyes
        shape = ['.##.', '####', '####', '####', '####', '.##.']
        for y, row in enumerate(shape):
            for x, ch in enumerate(row):
                if ch == '#':
                    put(cy - 2.5 + y, cx - 1.5 + x)

if __name__ == '__main__':
    main()
