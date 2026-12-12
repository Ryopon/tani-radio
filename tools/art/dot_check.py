"""Check that a game screenshot has one dot size everywhere (floor, characters, UI, text).

usage: python dot_check.py shot.png [--base 480] [--tile 32] [--out outdir]

The game draws everything at its base resolution and the window scales that up with nearest
filtering (game/project.godot, stretch mode "viewport"). So in a screenshot, every pixel must equal
the other pixels of the same base pixel. With an integer scale s every s x s block is one colour;
with a fractional scale the blocks are 1 or 2 pixels wide but still one colour each.

For each base pixel we compare its screen pixels with their median. A tile fails when too many of
its base pixels are not one colour; that is something drawn finer than the base grid (a smooth
font, a scaled-down sprite, a UI layer at window resolution).

The second check looks the other way, inside the base image: a sprite scaled up, or a camera zoom,
makes dots k base pixels wide, so in that tile nearly every colour edge falls on one phase of a
k-pixel grid. Native one-pixel art has its edges on every phase. Give the game's base capture (the
--shot PNG) or a window capture (the base image is rebuilt from it first).

Writes report.json and a heat map: failing tiles in red (finer than the grid) or blue (coarser).
"""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image


def coarse_tiles(base, tile, tol, min_edges=40, share=0.9):
    """Tiles whose colour edges sit on a k-pixel grid (k = 2..4): dots bigger than one base pixel."""
    b = base.astype(np.int32)
    ex = np.abs(np.diff(b, axis=1)).sum(-1) > tol  # edge between x and x+1
    ey = np.abs(np.diff(b, axis=0)).sum(-1) > tol
    h, w = b.shape[:2]
    out = []
    for ty in range(0, h, tile):
        for tx in range(0, w, tile):
            xs = np.nonzero(ex[ty:ty + tile, tx:tx + tile])[1] + tx
            ys = np.nonzero(ey[ty:ty + tile, tx:tx + tile])[0] + ty
            if len(xs) < min_edges or len(ys) < min_edges:
                continue
            for k in (2, 3, 4):
                sx = np.bincount(xs % k, minlength=k).max() / len(xs)
                sy = np.bincount(ys % k, minlength=k).max() / len(ys)
                if sx >= share and sy >= share:
                    out.append({'tile': [tx // tile, ty // tile], 'base_xy': [tx, ty], 'dot': k})
                    break
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('shot')
    ap.add_argument('--base', type=int, default=480, help='base size of the shorter side (project.godot viewport)')
    ap.add_argument('--tile', type=int, default=32, help='tile size in base pixels for the report')
    ap.add_argument('--tol', type=float, default=24.0, help='largest colour difference (sum of RGB) inside one base pixel')
    ap.add_argument('--bad', type=float, default=0.05, help='share of mixed base pixels that fails a tile')
    ap.add_argument('--out', default=None)
    a = ap.parse_args()

    im = np.asarray(Image.open(a.shot).convert('RGB')).astype(np.int32)
    H, W = im.shape[:2]
    # stretch "viewport" + aspect "expand": the scale is set by the shorter side
    s = min(W, H) / a.base
    bw, bh = int(round(W / s)), int(round(H / s))
    # base pixel index of every screen pixel (same rule as nearest upscaling)
    bx = np.minimum((np.arange(W) / s).astype(int), bw - 1)
    by = np.minimum((np.arange(H) / s).astype(int), bh - 1)
    cell = by[:, None] * bw + bx[None, :]
    flat = im.reshape(-1, 3)
    cid = cell.reshape(-1)
    # the colour each base pixel should be: the median of its screen pixels
    order = np.argsort(cid, kind='stable')
    cid_s = cid[order]
    starts = np.r_[0, np.flatnonzero(np.diff(cid_s)) + 1]
    med = np.zeros((bw * bh, 3), np.int32)
    for c in range(3):
        v = flat[order, c]
        med[cid_s[starts], c] = [int(np.median(v[i:j])) for i, j in zip(starts, np.r_[starts[1:], len(v)])]
    diff = np.abs(flat - med[cid]).sum(1)
    mixed = np.zeros(bw * bh, bool)
    np.logical_or.at(mixed, cid, diff > a.tol)
    mixed = mixed.reshape(bh, bw)

    t = a.tile
    base_img = med.reshape(bh, bw, 3)
    coarse = coarse_tiles(base_img, t, a.tol)
    rows = []
    heat = np.zeros((int(np.ceil(bh / t)), int(np.ceil(bw / t))), np.float32)
    for ty in range(heat.shape[0]):
        for tx in range(heat.shape[1]):
            blk = mixed[ty * t:(ty + 1) * t, tx * t:(tx + 1) * t]
            heat[ty, tx] = blk.mean()
            if heat[ty, tx] > a.bad:
                rows.append({'tile': [tx, ty], 'base_xy': [tx * t, ty * t], 'mixed': round(float(heat[ty, tx]), 3)})
    report = {
        'shot': str(a.shot),
        'screen': [W, H],
        'scale': round(s, 4),
        'base': [bw, bh],
        'mixed_base_pixels': round(float(mixed.mean()), 4),
        'tiles': int(heat.size),
        'failing_tiles': rows,
        'coarse_tiles': coarse,
        'pass': not rows and not coarse,
    }
    out = Path(a.out) if a.out else Path(a.shot).with_suffix('')
    out.mkdir(parents=True, exist_ok=True)
    (out / 'report.json').write_text(json.dumps(report, indent=1) + '\n', encoding='utf-8')
    # heat map: the screenshot darkened, failing tiles tinted red, mixed base pixels marked
    vis = (im * 0.45).astype(np.uint8)
    mark = mixed[by][:, bx]
    vis[mark] = [255, 80, 80]
    for r in rows:
        x0, y0 = int(r['base_xy'][0] * s), int(r['base_xy'][1] * s)
        x1, y1 = min(W, int((r['base_xy'][0] + t) * s)), min(H, int((r['base_xy'][1] + t) * s))
        vis[y0:y1, x0:x1, 0] = np.maximum(vis[y0:y1, x0:x1, 0], 140)
    for r in coarse:
        x0, y0 = int(r['base_xy'][0] * s), int(r['base_xy'][1] * s)
        x1, y1 = min(W, int((r['base_xy'][0] + t) * s)), min(H, int((r['base_xy'][1] + t) * s))
        vis[y0:y1, x0:x1, 2] = np.maximum(vis[y0:y1, x0:x1, 2], 160)
    Image.fromarray(vis).save(out / 'heat.png')
    print(json.dumps({k: report[k] for k in ('scale', 'base', 'mixed_base_pixels', 'tiles', 'pass')}),
          f'{len(rows)} tiles finer than the grid, {len(coarse)} tiles with bigger dots')


if __name__ == '__main__':
    main()
