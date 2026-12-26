"""
Recolours the characters of scripts/toy-models.mjs to match the games they stand for.

    python -I scripts/toy-colours.py <folder with the original textures> src/art/toys
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

src, out = Path(sys.argv[1]), Path(sys.argv[2])


def shift(name, target, pick, hue, sat=1.0, val=1.0):
    im = Image.open(src / name).convert("RGB").resize((512, 512), Image.LANCZOS)
    a = np.asarray(im.convert("HSV")).astype(np.float32)
    h, s, v = a[..., 0] / 255 * 360, a[..., 1] / 255, a[..., 2] / 255
    m = pick(h, s, v)
    h, s, v = np.where(m, hue, h), np.where(m, np.clip(s * sat, 0, 1), s), np.where(m, np.clip(v * val, 0, 1), v)
    b = np.stack([h / 360 * 255, s * 255, v * 255], -1).round().clip(0, 255).astype(np.uint8)
    Image.fromarray(b, "HSV").convert("RGB").save(out / target, quality=92)


green = lambda h, s, v: (h > 75) & (h < 190) & (s > 0.18)
grey = lambda h, s, v: (s < 0.3) & (v > 0.12)
shift("rogue_texture.png", "red.webp", green, 356, 1.25, 1.35)
shift("rogue_texture.png", "violet.webp", green, 276, 1.1, 1.35)
shift("rogue_texture.png", "orange.webp", green, 26, 1.3, 1.7)
Image.open(src / "knight_texture.png").convert("RGB").resize((512, 512), Image.LANCZOS).save(out / "knight.webp", quality=92)
