"""
Turns the renders of scripts/trees.py into the files the site uses: the mound fades out into the lake picture behind it.

    python scripts/export-trees.py <plans.json> <renders> [src/art/tree]
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

plans, renders, out = json.loads(Path(sys.argv[1]).read_text()), Path(sys.argv[2]), Path(sys.argv[3] if len(sys.argv) > 3 else "src/art/tree")
out.mkdir(parents=True, exist_ok=True)
ease = lambda t: (lambda c: c * c * (3 - 2 * c))(np.clip(t, 0, 1))
total = 0
for p in plans:
    file = renders / f"{p['name']}.png"
    if not file.exists():
        print("missing", file)
        continue
    a = np.asarray(Image.open(file).convert("RGBA")).astype(np.float32)
    if p["kind"] != "vine":
        k, m, h, w = a.shape[1] / (p["w"] + p["margin"] * 2), p["margin"], a.shape[0], a.shape[1]
        y, x = np.arange(h)[:, None] / k - m, np.arange(w)[None, :] / k - m
        far = np.abs(x - p["w"] / 2) / (p["w"] / 2 + m)
        # Softer toward the sides, so that no edge of the mound is ever seen.
        low = ease((p["h"] + m - 6 - y) / (44 + 30 * far)) * np.where(y > p["foot"] - 60, ease((1 - far) / 0.35), 1)
        a[..., 3] *= low
    file = out / f"{p['name']}.webp"
    Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA").save(file, quality=84, method=6, alpha_quality=88)
    total += file.stat().st_size
    print(p["name"], a.shape[1], a.shape[0], file.stat().st_size // 1024, "KB")
print(total // 1024, "KB in all")
