# tools/art: checks for generated game art

Scripts for checking art made with an image model before it goes into `game/`. The flow and the reasons are in the game design doc (section 「ビジュアルの作り方と確かめ方」).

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
