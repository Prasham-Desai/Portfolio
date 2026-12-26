"""Shrinks the scanned textures (Poly Haven, CC0) that the Lantern Garden is dressed in.

    python -I scripts/garden-textures.py <assets>/tex src/art/garden
"""
import sys
from pathlib import Path
from PIL import Image

source, out = Path(sys.argv[1]), Path(sys.argv[2])
# name on the site, asset, size of the colours, size of the relief
SET = (("gravel", "gravel_floor_02", 1024, 768), ("stone", "mossy_rock", 1024, 768), ("roof", "grey_roof_tiles_02", 1024, 768),
       ("plaster", "grey_plaster_02", 768, 512), ("planks", "dark_planks", 768, 512),
       ("forest", "forrest_ground_01", 1024, 768), ("pebbles", "pebble_ground_01", 768, 512))
for name, asset, size, relief in SET:
    for end, file, px, quality in (("", "Diffuse", size, 72), ("-nor", "nor_gl", relief, 66)):
        to = out / f"{name}{end}.webp"
        Image.open(source / asset / f"{file}.jpg").convert("RGB").resize((px, px), Image.LANCZOS).save(to, quality=quality, method=6)
        print(f"{to.name} {to.stat().st_size // 1024} KB")
