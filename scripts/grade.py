"""
Film finish for the renders made by world.py: bloom, halation, a gentle curve and split toning.

    python scripts/grade.py <in.png|folder> <out.png|folder> [--bloom 0.5] [--warm 0.5] [--lift 0.0] [--gain 1.0] [--workers 6]
"""
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter


def option(name, default):
    return float(sys.argv[sys.argv.index(name) + 1]) if name in sys.argv else default


def load(path):

    return np.asarray(Image.open(path).convert("RGB"), dtype=np.float32) / 255


def blur(img, radius):
    """Blur at a reduced size: wide glows cost no more than small ones."""
    h, w = img.shape[:2]
    k = max(1, int(radius / 4))
    small = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).resize((max(2, w // k), max(2, h // k)), Image.BOX)
    return np.asarray(small.filter(ImageFilter.GaussianBlur(radius / k)).resize((w, h), Image.BICUBIC), dtype=np.float32) / 255


def grade(img, bloom=0.5, warm=0.5, lift=0.0, gain=1.0):
    h, w = img.shape[:2]
    img = img * gain
    luma = img @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    hot = img * np.clip((luma - 0.62) / 0.38, 0, 1)[..., None]
    u = w / 1920
    glow = blur(hot, 9 * u) * 0.45 + blur(hot, 34 * u) * 0.35 + blur(hot, 120 * u) * 0.35
    halo = blur(hot, 20 * u) * np.array([0.32, 0.07, 0.02], dtype=np.float32)
    img = 1 - (1 - np.clip(img, 0, 1)) * (1 - np.clip(glow * bloom + halo * bloom, 0, 1))
    # Curve: firm shadows, soft shoulder.
    img = np.clip(img + lift, 0, 1)
    img = img * 0.35 + (img * img * (3 - 2 * img)) * 0.65
    luma = (img @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32))[..., None]
    img = luma + (img - luma) * (1.1 + 0.08 * warm)
    cool, hotc = np.array([-0.012, 0.002, 0.022]), np.array([0.018, 0.004, -0.02])
    img = img + (cool * (1 - luma) ** 3 + hotc * luma) * warm
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    r = np.hypot((x / w - 0.5) * 1.05, (y / h - 0.5))
    img = img * (1 - 0.42 * np.clip((r - 0.32) / 0.42, 0, 1) ** 1.6)[..., None]
    # A little noise keeps dark gradients from banding once compressed.
    noise = np.random.default_rng(3).normal(0, 0.0035, (h, w, 1))
    return np.clip(img + noise, 0, 1)


def run(job):
    src, dest, kw = job
    Image.fromarray((grade(load(src), **kw) * 255 + 0.5).astype(np.uint8)).save(dest, compress_level=1)


if __name__ == "__main__":
    src, dest = Path(sys.argv[1]), Path(sys.argv[2])
    kw = dict(bloom=option("--bloom", 0.5), warm=option("--warm", 0.5), lift=option("--lift", 0.0), gain=option("--gain", 1.0))
    if src.is_dir():
        dest.mkdir(parents=True, exist_ok=True)
        with ProcessPoolExecutor(int(option("--workers", 6))) as pool:
            list(pool.map(run, [(f, dest / f.name, kw) for f in sorted(src.glob("*.png"))]))
    else:
        run((src, dest, kw))
