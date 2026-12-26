"""
Turns the graded renders into the files the site loads (src/art).

    python scripts/export-art.py <graded folder> <depth folder>

Each place gets its picture in three sizes (two when upright), so every screen loads one that is as sharp
as the screen and no larger, and a soft map of the scene: red is depth, green is open water (the site makes
the lake ripple there) and blue is open sky (where stars flicker and fall).
"""
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image, ImageFilter

graded, depth = Path(sys.argv[1]), Path(sys.argv[2])
out = Path(__file__).resolve().parent.parent / "src" / "art"
out.mkdir(exist_ok=True)


def export(path):
    name = path.stem
    tall = name.endswith("-tall")
    img = Image.open(path).convert("RGB")
    sizes = {"": (1440, 2560), "-small": (1000, 1778)} if tall else {"": (3840, 2160), "-mid": (2560, 1440), "-small": (1500, 844)}
    for end, size in sizes.items():
        if size[0] > img.width:
            size = img.size
        img.resize(size, Image.LANCZOS).save(out / f"{name}{end}.webp", quality=90 if end else 87, method=5)
    size = (270, 480) if tall else (480, 270)
    near, water, sky = Image.open(depth / path.name).convert("RGB").split()
    # Growing the near shapes a little hides the seam when the camera leans.
    near = near.resize(size, Image.LANCZOS).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1.6))
    water = water.resize(size, Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.8))
    sky = sky.resize(size, Image.LANCZOS).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    Image.merge("RGB", (near, water, sky)).save(out / f"{name}-depth.webp", lossless=True, method=6)
    return name


with ThreadPoolExecutor(4) as pool:
    for name in pool.map(export, sorted(graded.glob("*.png"))):
        print(name)
