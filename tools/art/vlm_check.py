#!/usr/bin/env python3
"""Ask a local vision model (Ollama) a fixed checklist about an image and get JSON back.

usage: python vlm_check.py image.png checklist.json [--model qwen3-vl:8b]
checklist.json: {"items": [{"id": "sword", "q": "Is the girl holding a large two-handed sword?"}, ...]}
"""
import base64
import io
import json
import sys
import time
import urllib.request

from PIL import Image


def ask(model, img_path, items, max_side=1024):
    im = Image.open(img_path).convert("RGB")
    im.thumbnail((max_side, max_side))
    buf = io.BytesIO()
    im.save(buf, "PNG")
    qs = "\n".join(f'- "{it["id"]}": {it["q"]}' for it in items)
    prompt = (
        "You are checking game art against a design checklist. Look at the image carefully.\n"
        "For each item answer with an object {\"why\": what you see, \"answer\": \"yes\"|\"no\"|\"unsure\"}.\n"
        "Reply with one JSON object keyed by item id, nothing else.\n" + qs
    )
    body = {
        "model": model,
        "stream": False,
        "think": False,
        "format": {"type": "object", "required": [it["id"] for it in items],
                   "properties": {it["id"]: {"type": "object", "required": ["why", "answer"],
                                             "properties": {"why": {"type": "string"},
                                                            "answer": {"enum": ["yes", "no", "unsure"]}}}
                                  for it in items}},
        "options": {"temperature": 0, "num_ctx": 8192},
        "messages": [{"role": "user", "content": prompt,
                      "images": [base64.b64encode(buf.getvalue()).decode()]}],
    }
    req = urllib.request.Request("http://127.0.0.1:11434/api/chat", data=json.dumps(body).encode(),
                                 headers={"Content-Type": "application/json"})
    t = time.time()
    with urllib.request.urlopen(req, timeout=600) as r:
        res = json.load(r)
    return json.loads(res["message"]["content"]), time.time() - t


def main():
    img, cl = sys.argv[1], sys.argv[2]
    model = sys.argv[sys.argv.index("--model") + 1] if "--model" in sys.argv else "qwen3-vl:8b"
    items = json.load(open(cl, encoding="utf-8"))["items"]
    ans, sec = ask(model, img, items)
    print(json.dumps({"image": img, "seconds": round(sec, 1), "answers": ans}, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
