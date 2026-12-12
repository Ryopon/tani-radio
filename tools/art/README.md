# tools/art: game art and its checks

Scripts that build the game's pixel sprites and check art before it goes into `game/`. The flow and the reasons are in the game design doc (section 「ビジュアルの作り方と確かめ方」).

They need Python 3 with Pillow and numpy.

## art_check.py

```powershell
python art_check.py in.png outdir --colors 32
```

Finds the art-pixel grid, rebuilds the image at one art pixel per pixel, and writes a palette version (a quarter of the colours are kept for saturated accents), a greyscale value check, a small blurred thumbnail and `report.json` (grid size, colour count, value range, warnings).

## vlm_check.py

```powershell
python vlm_check.py in.png checklist-example.json --model qwen3-vl:8b
```

Asks a local vision model through Ollama (`http://127.0.0.1:11434`) a yes/no checklist about the image and prints the answers as JSON. One answer per item is forced with a JSON schema. Write a checklist per asset from the design rules (costume, count of characters, no text, view angle).

## sprites.py

```powershell
python sprites.py
```

Builds the game's sprites (りょぽん, むいちゃん, 影小鬼, 大影) from text grids, except those brought in by import_sprite.py, into `game/art/`: one PNG strip per sprite with two frames side by side, and `sprites.json` with the frame sizes and the shared palette. One character is one art pixel. The big shadow is drawn from shapes at its own size, never by scaling the small one.

## import_sprite.py

```powershell
python import_sprite.py sheet.png ryopon
```

Brings a sheet drawn by an image model into the game: two frames side by side on a flat green (#00FF00) background, each dot drawn as a big square. It finds the dot size from the runs of equal colour (or takes it from `--dots`, the width of the first frame in dots, which also shrinks a sheet drawn too finely), reads the colour in the middle of every dot, keys out the green and merges only close colours, so small colours like eyes stay. One dot of the sheet becomes one pixel of `game/art/<name>.png`; the entry in `sprites.json` is marked `imported` and sprites.py keeps it (`--all` draws everything from the grids again). `--preview` writes the sheet and the result side by side.

## cutin_sprite.py

```powershell
python cutin_sprite.py local/art_src/mui_cutin.png
```

Makes the sprite of むいちゃん's cut-in from her line drawing (kept in `local/`, not in the repository): 80 pixels tall, four colours, three frames (as drawn, smiling, surprised). The outline wins a pixel from a third of its area, so lines stay unbroken; the eyes are found in the result and redrawn for each face.

## dot_check.py

```powershell
python dot_check.py shot_window.png --base 480
```

Checks that a screenshot of the game has one dot size everywhere. The game draws everything (floor, sprites, effects, UI, text) at its base resolution and the window scales that up with nearest filtering (`game/project.godot`), so:

- in a window capture, all screen pixels of one base pixel must be one colour; a tile where they are not has something drawn finer than the grid (smooth text, a shrunken sprite, a layer at window resolution)
- in the base image, colour edges must not all fall on a 2, 3 or 4 pixel grid; a tile where they do has dots bigger than one base pixel (a scaled-up sprite, a camera zoom)

It writes `report.json` and `heat.png` (finer tiles red, coarser tiles blue). The game saves both images with autoplay (see `game/README.md`): `--shot` writes the base image and `*_window.png`, and `--screen title|levelup|pause|result` shows a UI screen first.

