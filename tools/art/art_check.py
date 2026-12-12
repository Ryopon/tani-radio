#!/usr/bin/env python3
"""Mechanical checks for generated pixel-art images.

usage: python art_check.py in.png outdir [--colors 32]

Writes into outdir:
  px_1x.png      the image rebuilt on its detected art-pixel grid (one art pixel = one pixel)
  px_4x.png      the same, blown up with nearest neighbour
  px_pal.png     the 1x image snapped to a palette of --colors colours
  value.png      greyscale of px_1x (value structure)
  squint.png     tiny blurred thumbnail (does the composition read at a glance?)
  report.json    grid period, regularity, colour counts, value spread
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter


def edge_profile(a, axis):
    d = np.abs(np.diff(a.astype(np.float32), axis=axis)).sum(-1)
    d = np.minimum(d, np.percentile(d, 99) + 1e-3)
    return d.sum(axis=1 - axis)


def find_period(p, lo=2.5, hi=16.0):
    """Strongest repeat length of an edge profile, with how sharp the peak is."""
    p = p - p.mean()
    n = len(p)
    spec = np.abs(np.fft.rfft(p * np.hanning(n)))
    f = np.fft.rfftfreq(n)
    band = (f > 1 / hi) & (f < 1 / lo)
    if not band.any():
        return None, 0.0
    i = int(np.argmax(np.where(band, spec, 0)))
    coarse = n / i
    x = np.arange(n) + 0.5
    pos = p - p.min()
    best = (0.0, coarse)
    for T in np.linspace(coarse * 0.97, coarse * 1.03, 121):
        c = abs((pos * np.exp(-2j * np.pi * x / T)).sum()) / (pos.sum() + 1e-9)
        if c > best[0]:
            best = (c, T)
    return float(best[1]), float(best[0])


def find_phase(p, T):
    x = np.arange(len(p)) + 0.5
    z = (p * np.exp(-2j * np.pi * x / T)).sum()
    return (np.angle(z) / (2 * np.pi) * T) % T


def cell_mode(block):
    """Dominant colour of the centre of a cell (robust to soft edges)."""
    h, w = block.shape[:2]
    y0, y1 = int(h * 0.2), max(int(h * 0.8), int(h * 0.2) + 1)
    x0, x1 = int(w * 0.2), max(int(w * 0.8), int(w * 0.2) + 1)
    c = block[y0:y1, x0:x1].reshape(-1, block.shape[2])
    q = (c >> 3).astype(np.int32)
    key = (q[:, 0] << 10) | (q[:, 1] << 5) | q[:, 2]
    vals, inv, counts = np.unique(key, return_inverse=True, return_counts=True)
    top = np.argmax(counts)
    return c[inv == top].mean(0)


def rebuild(a, Tx, Ty, px, py):
    xs = np.arange(px - Tx, a.shape[1] + Tx, Tx)
    ys = np.arange(py - Ty, a.shape[0] + Ty, Ty)
    xs = np.clip(np.round(xs).astype(int), 0, a.shape[1])
    ys = np.clip(np.round(ys).astype(int), 0, a.shape[0])
    xs, ys = np.unique(xs), np.unique(ys)
    out = np.zeros((len(ys) - 1, len(xs) - 1, a.shape[2]), np.float32)
    for j in range(len(ys) - 1):
        for i in range(len(xs) - 1):
            b = a[ys[j]:ys[j + 1], xs[i]:xs[i + 1]]
            if b.size:
                out[j, i] = cell_mode(b)
    return out.clip(0, 255).astype(np.uint8)


def oklab(rgb):
    c = rgb.astype(np.float32) / 255.0
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    l = c @ np.array([[0.4122214708, 0.2119034982, 0.0883024619],
                      [0.5363325363, 0.6806995451, 0.2817188376],
                      [0.0514459929, 0.1073969566, 0.6299787005]], np.float32)
    l = np.cbrt(l)
    return l @ np.array([[0.2104542553, 1.9779984951, 0.0259040371],
                         [0.7936177850, -2.4285922050, 0.7827717662],
                         [-0.0040720468, 0.4505937099, -0.8086757660]], np.float32)


def build_palette(small, n):
    """Most of the palette by population, plus a reserved quarter for saturated accents
    (glowing eyes, sunset, magic) that a plain median cut throws away."""
    flat = small.reshape(-1, 3)
    n_acc = max(4, n // 4)
    base = Image.fromarray(small).quantize(colors=n - n_acc, method=Image.Quantize.MEDIANCUT,
                                           dither=Image.Dither.NONE)
    pb = np.array(base.getpalette()[:3 * (n - n_acc)], np.uint8).reshape(-1, 3)
    lab = oklab(flat)
    chroma = np.hypot(lab[:, 1], lab[:, 2])
    acc = flat[chroma > np.percentile(chroma, 97)]
    if len(acc) >= n_acc:
        q = Image.fromarray(acc[None]).quantize(colors=n_acc, method=Image.Quantize.MEDIANCUT,
                                                dither=Image.Dither.NONE)
        pa = np.array(q.getpalette()[:3 * n_acc], np.uint8).reshape(-1, 3)
        pb = np.concatenate([pb, pa])
    return pb


def snap(small, pal):
    lab = oklab(small.reshape(-1, 3))
    pl = oklab(pal)
    idx = np.argmin(((lab[:, None, :] - pl[None]) ** 2).sum(-1), 1)
    return pal[idx].reshape(small.shape)


def main():
    src, outdir = Path(sys.argv[1]), Path(sys.argv[2])
    ncol = int(sys.argv[sys.argv.index("--colors") + 1]) if "--colors" in sys.argv else 32
    outdir.mkdir(parents=True, exist_ok=True)
    img = Image.open(src).convert("RGB")
    a = np.asarray(img)

    Tx, rx = find_period(edge_profile(a, 1))
    Ty, ry = find_period(edge_profile(a, 0))
    report = {"source": src.name, "size": list(img.size),
              "period": [round(Tx, 3), round(Ty, 3)], "regularity": [round(rx, 3), round(ry, 3)]}
    warn = []
    if min(rx, ry) < 0.15:
        warn.append("weak grid: the image may not be real pixel art (soft painting or mixed pixel sizes)")
    if abs(Tx - Ty) / max(Tx, Ty) > 0.06:
        warn.append("x and y pixel sizes differ by more than 6%")
    T = (Tx + Ty) / 2
    px = find_phase(edge_profile(a, 1), Tx)
    py = find_phase(edge_profile(a, 0), Ty)
    small = rebuild(a, Tx, Ty, px, py)
    s = Image.fromarray(small)
    s.save(outdir / "px_1x.png")
    s.resize((s.width * 4, s.height * 4), Image.NEAREST).save(outdir / "px_4x.png")
    report["art_pixels"] = [s.width, s.height]

    # how far does a rebuilt grid sit from the source? (high = not on one grid)
    back = np.asarray(s.resize(img.size, Image.NEAREST)).astype(np.float32)
    report["rebuild_error"] = round(float(np.abs(back - a).mean()), 2)

    uniq = len(np.unique(small.reshape(-1, 3), axis=0))
    report["colours_on_grid"] = uniq
    pal_rgb = build_palette(small, ncol)
    snapped = snap(small, pal_rgb)
    Image.fromarray(snapped).resize((s.width * 4, s.height * 4), Image.NEAREST).save(outdir / "px_pal.png")
    report["palette_error_at_%d" % ncol] = round(float(np.abs(snapped.astype(np.float32) - small).mean()), 2)
    sw = np.repeat(np.repeat(pal_rgb[None], 16, 0), 16, 1)
    Image.fromarray(sw.astype(np.uint8)).save(outdir / "palette.png")

    g = s.convert("L")
    g.resize((s.width * 4, s.height * 4), Image.NEAREST).save(outdir / "value.png")
    v = np.asarray(g).astype(np.float32)
    report["value"] = {"p5": float(np.percentile(v, 5)), "p50": float(np.percentile(v, 50)),
                       "p95": float(np.percentile(v, 95))}
    if report["value"]["p95"] - report["value"]["p5"] < 120:
        warn.append("narrow value range: lights and darks do not separate much")
    sq = img.resize((img.width // 16, img.height // 16), Image.BOX).filter(ImageFilter.GaussianBlur(1))
    sq.resize((sq.width * 4, sq.height * 4), Image.NEAREST).save(outdir / "squint.png")
    report["warnings"] = warn
    (outdir / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
