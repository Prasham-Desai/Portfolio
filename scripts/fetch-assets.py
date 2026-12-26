"""
Downloads the scanned models, textures and skies the scenes are built from (Poly Haven, CC0), and checks each
file against its published checksum. About 2 GB: keep the folder outside the repository.

    python -I scripts/fetch-assets.py <assets folder>
"""
import hashlib
import json
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

OUT = Path(sys.argv[1])
AGENT = {"User-Agent": "asset-fetch/1.0"}
MODELS = {name: "2k" for name in (
    "namaqualand_cliff_02", "rock_face_02", "rock_moss_set_01", "rock_moss_set_02", "namaqualand_boulder_02", "namaqualand_boulder_05",
    "grass_medium_01", "grass_medium_02", "fern_02", "shrub_04", "wooden_lantern_01", "modular_wooden_pier", "stone_01")}
MODELS["jacaranda_tree"] = "1k"
TEXTURES = ("japanese_stone_wall", "castle_wall_slates", "granite_wall", "cliff_side", "marble_cliff_02", "mossy_rock",
            "grey_roof_tiles_02", "gravel_floor_02", "dark_planks", "grey_plaster_02", "snow_02",
            "japanese_camphor_bark", "bark_willow", "forrest_ground_01", "forest_leaves_02", "mossy_cobblestone", "pebble_ground_01")
SKIES = ("kloppenheim_02_puresky", "qwantani_night_puresky")


def read(url, timeout=120):
    return urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=timeout).read()


def listing(name):
    return json.loads(read(f"https://api.polyhaven.com/files/{name}", 30))


def inside(root, relative):
    path = (root / relative).resolve()
    assert root.resolve() in path.parents, relative
    return path


def save(job):
    url, path, md5 = job
    if path.exists() and hashlib.md5(path.read_bytes()).hexdigest() == md5:
        return path.stat().st_size
    path.parent.mkdir(parents=True, exist_ok=True)
    for _ in range(3):
        try:
            data = read(url)
        except OSError:
            continue
        if hashlib.md5(data).hexdigest() == md5:
            path.write_bytes(data)
            return len(data)
    print("FAILED", url, flush=True)
    return 0


jobs = []
for name, size in MODELS.items():
    file = listing(name)["blend"][size]["blend"]
    jobs.append((file["url"], OUT / name / f"{name}.blend", file["md5"]))
    jobs += [(v["url"], inside(OUT / name, k), v["md5"]) for k, v in file.get("include", {}).items()]
for name in TEXTURES:
    files = listing(name)
    for kind in ("Diffuse", "nor_gl", "Rough", "Displacement", "AO"):
        file = files.get(kind, {}).get("2k", {}).get("jpg")
        if file:
            jobs.append((file["url"], OUT / "tex" / name / f"{kind}.jpg", file["md5"]))
for name in SKIES:
    file = listing(name)["hdri"]["4k"]["hdr"]
    jobs.append((file["url"], OUT / "sky" / f"{name}.hdr", file["md5"]))

with ThreadPoolExecutor(6) as pool:
    total = sum(pool.map(save, jobs))
print(f"{len(jobs)} files, {total / 1e6:.0f} MB")
