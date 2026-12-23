"""
Builds web-sized copies of the artwork in src/assets into src/media.
Originals are never modified. Re-run after adding or replacing images:

    pip install pillow
    python scripts/optimize-media.py
"""
import json
import re
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src" / "assets"
OUT = ROOT / "src" / "media"

# project id -> (screenshot folder, key art (case study), cover (card), icon)
PROJECTS = {
    "red-hood": ("RedHood", "RedHood-Banner.png", "RedHood-Banner.png", "RedHood.png"),
    "jetpack-journey": ("JetpackJourney", "JetpackJourney-Banner.png", "JetpackJourney-Banner.png", "JetpackJourney.png"),
    "shooter-game-ui": ("ShooterGameUI", "ShooterGameUI-Banner.png", "ShooterGameUI-Banner.png", "ShooterGameUI.png"),
    "badbot": ("BadBot", "BadBot-Banner.png", "BadBot-Banner.png", "BadBot.png"),
    "chaos-vehicles": ("ChaosVehicles", "ChaosVehicles-Banner.png", "ChaosVehicles-Banner.png", "ChaosVehicles.png"),
    "crystal-cavern": ("CrystalCavern", "CrystalCavern-Banner.png", "CrystalCavern-Banner.png", "CrystalCavern.png"),
    "horror-game-menu": ("HorrorGameMenu", "HorrorGameMenu-Banner.png", "HorrorGameMenu-Banner.png", "HorrorGameMenu.png"),
    "marble-run": ("MarbleRun", "MarbleRun-Banner.png", "MarbleRun-Banner.png", "MarbleRun.png"),
    "mars-marine": ("MarsMarine", "MarsMarine-Banner.png", "MarsMarine-Banner.png", "MarsMarine.png"),
    "chesstrix": ("Chesstrix", "Chesstrix-Banner.png", "Chess Banner.png", "Chesstrix.png"),
    "xo-quest": ("XO Quest", "XOQuest-Banner.png", "XOQuest-Banner.png", "XOQuest.png"),
    "think-sudoku": ("Sudoku", "ThinkSudoku-Banner.png", "Sudoku Banner.png", "Sudoku.png"),
    "spin-shot-pro": ("Spin Shot", "SpinShotPro-Banner.png", "SpinShot Banner.png", "SpinShot.jpg"),
    "zyyngo": ("Zyyngo", "Zyyngo-Banner.png", "Zyyngo Banner.png", "Zyyngo.png"),
    "ufo-io": ("UFO", "UFO-Banner.png", "UFO-Banner.png", "UFO.png"),
    "road-runner": ("RoadRunner", "RoadRunner-Banner.png", "RoadRunner-Banner.png", "RoadRunner.png"),
}


def natural(p: Path):
    return [int(t) if t.isdigit() else t.lower() for t in re.split(r"(\d+)", p.stem)]


def save(src: Path, dest: Path, max_w: int, quality: int = 80):
    im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
    if im.width > max_w:
        im = im.resize((max_w, round(im.height * max_w / im.width)), Image.LANCZOS)
    dest.parent.mkdir(parents=True, exist_ok=True)
    im.save(dest, "WEBP", quality=quality, method=6)
    return [im.width, im.height]


manifest = {}
for pid, (folder, key, cover, icon) in PROJECTS.items():
    entry = {
        "key": save(SRC / "case-study-banners" / key, OUT / pid / "key.webp", 1600, 82),
        "cover": save(SRC / "home-banners" / cover, OUT / pid / "cover.webp", 1024, 82),
        "icon": save(SRC / "project-icons" / icon, OUT / pid / "icon.webp", 192, 84),
        "shots": [],
    }
    files = sorted(
        (f for f in (SRC / "screenshots" / folder).iterdir() if f.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp")),
        key=natural,
    )
    for i, f in enumerate(files, 1):
        full = save(f, OUT / pid / f"shot-{i:02d}.webp", 1600, 80)
        save(f, OUT / pid / f"thumb-{i:02d}.webp", 640, 76)
        entry["shots"].append(full)
    manifest[pid] = entry

# Portrait: crop to a 4:5 frame centred on the subject.
im = Image.open(SRC / "Avatar.jpeg").convert("RGB")
w, h = im.size
cw = int(h * 0.8)
left = max(0, min(w - cw, int(w * 0.48 - cw / 2)))
im.crop((left, 0, left + cw, h)).save(OUT / "portrait.webp", "WEBP", quality=84, method=6)

(ROOT / "src" / "data" / "media.json").write_text(json.dumps(manifest, separators=(",", ":")) + "\n")
print(f"Processed {len(manifest)} projects")
