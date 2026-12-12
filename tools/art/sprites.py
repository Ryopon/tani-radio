"""Build the game's pixel sprites from text grids into game/art/.

usage: python sprites.py [outdir]   (default: ../../game/art)

Every sprite is drawn at one art pixel per pixel and the game never scales it (only flips it), so all
sprites share the same dot size as the floor and the UI, which the game also draws at its base
resolution (see game/project.godot). Colours come from one shared palette (PALETTE); check_sprites.py
checks that nothing else slipped in.

Grids: one character per pixel, '.' is transparent, other letters are PALETTE keys. Each sprite has
two frames (walk, hop or idle), written as two grids of the same size.
"""
import json
import math
import sys
from pathlib import Path

from PIL import Image

# One palette for every sprite, taken from the key visual (dusk forest, beige coat, glowing rabbit, shadows).
PALETTE = {
    'K': '#120e18',  # outline
    'H': '#5b3b2b',  # hair
    'h': '#3e281e',  # hair shade
    'W': '#f6f3ec',  # white fur, white streak
    'w': '#c9c2b8',  # fur shade
    'S': '#f2d5bd',  # skin
    's': '#d9ae92',  # skin shade, cheek
    'E': '#2a2238',  # eyes
    'C': '#d8c39c',  # coat
    'c': '#ad9670',  # coat shade
    'L': '#1f1d29',  # tights
    'B': '#3a2f3c',  # boots
    'G': '#e6bd5c',  # gold (hair clip, gem glow)
    'P': '#f4b6c8',  # pink (ears, cheeks)
    'D': '#1a1028',  # shadow body
    'd': '#2c1d42',  # shadow body light
    'V': '#8a5ae0',  # shadow rim (violet)
    'O': '#ff7a3c',  # glowing eye
    'Y': '#ffd27a',  # eye core
}

RYOPON_TOP = [
    "....KKKKKKKK....",
    "..KKWWWWWWWWKK..",
    ".KWWWWWWWWWWWWK.",
    ".KWWHHHHHHHHWWK.",
    "KWWHHHWHHHHHHWWK",
    "KWHHHWHHHHHGHHWK",
    "KWHhHSSSSSSShHWK",
    "KWHSSSSSSSSSSHWK",
    "KWHSSESSSSESSHWK",
    "KWHSSESSSSESSHWK",
    "KWWsSSSSSSSSsWWK",
    ".KWWSSSSSSSSWWK.",
    ".KwWWSSSSSSWWwK.",
    "..KwWWWWWWWWwK..",
    "..KCCwWWWWwCCK..",
    ".KCcCCCCCCCCcCK.",
    ".KCcCCCCCCCCcCK.",
    ".KCcCCCCCCCCcCK.",
    ".KSKCCCCCCCCKSK.",
    "..KKCCCcCCCCKK..",
    "...KCCCcCCCCK...",
    "...KccccccccK...",
]
RYOPON_LEGS_A = [
    "....KLLKKLLK....",
    "...KLLK..KLLK...",
    "...KLLK..KLLK...",
    "...KBBK..KBBK...",
    "...KKKK..KKKK...",
    "................",
]
RYOPON_LEGS_B = [
    "....KLLKKLLK....",
    ".....KLLKLLK....",
    ".....KLLKLLK....",
    ".....KBBKBBK....",
    ".....KKKKKKK....",
    "................",
]
# Frame B is the passing step: legs together, body one pixel lower.
RYOPON = {
    'size_note': 'faces the viewer; the game flips it to face left',
    'frames': [
        RYOPON_TOP + RYOPON_LEGS_A,
        ["................"] + RYOPON_TOP + RYOPON_LEGS_B[:-1],
    ],
}

MUI_A = [
    "...KK....KK...",
    "..KWWK..KWWK..",
    "..KWPK..KWPK..",
    "..KWPK..KWPK..",
    "..KWWK..KWWK..",
    "...KWKKKKWK...",
    "..KWWWWWWWWK..",
    ".KWWWWWWWWWWK.",
    ".KWWEWWWWEWWK.",
    ".KWWEWWWWEWWK.",
    ".KWPWWWWWWPWK.",
    ".KWWWWPPWWWWK.",
    "..KWWWWWWWWK..",
    "..KwWWWWWWwK..",
    "...KKwwwwKK...",
    "....KKKKKK....",
]
MUI_B = [
    "..KK......KK..",
    ".KWWK....KWWK.",
    ".KWPK....KWPK.",
    "..KWPK..KWPK..",
    "..KWWKKKKWWK..",
    "..KWWWWWWWWK..",
    ".KWWWWWWWWWWK.",
    ".KWWEWWWWEWWK.",
    ".KWWEWWWWEWWK.",
    ".KWPWWWWWWPWK.",
    ".KWWWWPPWWWWK.",
    ".KWWWWWWWWWWK.",
    "..KwWWWWWWwK..",
    "...KwwwwwwK...",
    "....KKKKKK....",
    "..............",
]
MUI = {'frames': [MUI_A, MUI_B]}

IMP_A = [
    "................",
    "..K..........K..",
    "..KK........KK..",
    "..KVK.KKKK.KVK..",
    "...KVKddddKVK...",
    "...KdDDDDDDdK...",
    "..KdDDDDDDDDdK..",
    "..KDDOODDOODDK..",
    "..KDDOYDDYODDK..",
    ".KVDDDDDDDDDDVK.",
    ".KVDDDDDDDDDDVK.",
    ".KVDDDDDDDDDDVK.",
    "..KVDDDDDDDDVK..",
    "..KVDKDDDDKDVK..",
    "...KK.KDDK.KK...",
    "......KKKK......",
]
IMP_B = [
    "................",
    "................",
    ".K............K.",
    ".KK..........KK.",
    "..KVK.KKKK.KVK..",
    "...KVKddddKVK...",
    "..KddDDDDDDddK..",
    ".KdDDOODDOODDdK.",
    ".KDDDOYDDYODDDK.",
    ".KVDDDDDDDDDDVK.",
    "KVDDDDDDDDDDDDVK",
    "KVDDDDDDDDDDDDVK",
    ".KVDDDDDDDDDDVK.",
    "..KKDDKDDKDDKK..",
    "...KKK.KK.KKK...",
    "................",
]
IMP = {'frames': [IMP_A, IMP_B]}


def boss_grid(frame, w=44, h=40):
    """The big shadow (大影) is drawn from shapes at its own size, never by scaling the imp."""
    g = [['.'] * w for _ in range(h)]
    cx, cy = w / 2 - 0.5, h * 0.58
    rx, ry = w * 0.42, h * 0.38
    for y in range(h):
        for x in range(w):
            # a lumpy body: the edge wobbles a little with the angle
            a = math.atan2(y - cy, x - cx)
            wob = 1.0 + 0.06 * math.sin(a * 7 + frame * 1.3)
            r = math.hypot((x - cx) / rx, (y - cy) / ry)
            if r < 0.86 * wob:
                g[y][x] = 'D' if r < 0.62 * wob or y > cy else 'd'
            elif r < 1.0 * wob:
                g[y][x] = 'V'
    # horns
    for side in (-1, 1):
        bx = cx + side * rx * 0.55
        for k in range(9):
            y = int(cy - ry * 0.75 - k)
            x = int(round(bx + side * k * 0.45))
            half = (8 - k) // 3
            for dx in range(-half, half + 1):
                if 0 <= y < h and 0 <= x + dx < w:
                    g[y][x + dx] = 'V'
    # arms: down in frame 0, raised in frame 1
    for side in (-1, 1):
        for k in range(10):
            if frame == 0:
                x, y = int(cx + side * (rx + k * 0.15)), int(cy + k * 0.9)
            else:
                x, y = int(cx + side * (rx - 1 + k * 0.35)), int(cy - k * 1.3)
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    xx, yy = x + dx, y + dy
                    if 0 <= xx < w and 0 <= yy < h:
                        g[yy][xx] = 'V' if (abs(dx) == 1 or abs(dy) == 1) and g[yy][xx] == '.' else 'D'
    # eyes: two big, two small
    for ex, ey, big in ((-6, -4, True), (5, -4, True), (-11, 1, False), (11, 1, False)):
        x, y = int(cx + ex), int(cy + ey)
        pts = [(0, 0), (1, 0), (0, 1), (1, 1)] if big else [(0, 0), (1, 0)]
        for dx, dy in pts:
            g[y + dy][x + dx] = 'O'
        g[y][x] = 'Y'
    # mouth
    my = int(cy + 5 + frame)
    for x in range(int(cx - 6), int(cx + 7)):
        g[my][x] = 'K'
        if (x + frame) % 3 == 0:
            g[my - 1][x] = 'K'
    # outline around everything
    out = [row[:] for row in g]
    for y in range(h):
        for x in range(w):
            if g[y][x] == '.' and any(
                0 <= y + dy < h and 0 <= x + dx < w and g[y + dy][x + dx] not in '.K'
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
            ):
                out[y][x] = 'K'
    return [''.join(r) for r in out]


BOSS = {'frames': [boss_grid(0), boss_grid(1)]}

SPRITES = {'ryopon': RYOPON, 'mui': MUI, 'imp': IMP, 'boss': BOSS}


def hex_rgb(s):
    return tuple(int(s[i:i + 2], 16) for i in (1, 3, 5))


def render(grid):
    h = len(grid)
    w = len(grid[0])
    for i, row in enumerate(grid):
        if len(row) != w:
            raise ValueError(f'row {i} is {len(row)} wide, expected {w}: {row!r}')
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    for y, row in enumerate(grid):
        for x, ch in enumerate(row):
            if ch == '.':
                continue
            if ch not in PALETTE:
                raise ValueError(f'unknown colour {ch!r} at {x},{y}')
            im.putpixel((x, y), hex_rgb(PALETTE[ch]) + (255,))
    return im


def main():
    args = [x for x in sys.argv[1:] if not x.startswith('--')]
    out = Path(args[0]) if args else Path(__file__).resolve().parents[2] / 'game' / 'art'
    out.mkdir(parents=True, exist_ok=True)
    manifest = {'palette': PALETTE, 'sprites': {}}
    # sprites brought in by import_sprite.py are kept (pass --all to draw every sprite from the grids again)
    old = out / 'sprites.json'
    if old.exists() and '--all' not in sys.argv:
        for name, d in json.loads(old.read_text(encoding='utf-8'))['sprites'].items():
            if d.get('source') == 'imported':
                manifest['sprites'][name] = d
    for name, spec in SPRITES.items():
        if name in manifest['sprites']:
            print(f'{name}: kept the imported art')
            continue
        frames = [render(f) for f in spec['frames']]
        sizes = {f.size for f in frames}
        if len(sizes) != 1:
            raise ValueError(f'{name}: frames differ in size {sizes}')
        w, h = frames[0].size
        # frames side by side in one strip; the game cuts it with the frame count
        strip = Image.new('RGBA', (w * len(frames), h), (0, 0, 0, 0))
        for i, f in enumerate(frames):
            strip.paste(f, (i * w, 0))
        strip.save(out / f'{name}.png')
        manifest['sprites'][name] = {'frame_w': w, 'frame_h': h, 'frames': len(frames)}
        print(f'{name}: {len(frames)} frames of {w}x{h}')
    (out / 'sprites.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
