"""
Draws every icon of the site from the one outline in src/ui/Emblem.jsx, so the tab, the bookmark and the page always match.

    python scripts/icons.py [path to chrome]

Writes public/favicon.svg, favicon.ico (16, 32, 48), apple-touch-icon.png, icon-192.png, icon-512.png and icon-maskable.png.
"""
import re
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

root = Path(__file__).resolve().parent.parent
chrome = sys.argv[1] if len(sys.argv) > 1 else r"C:\Program Files\Google\Chrome\Application\chrome.exe"
code = (root / "src/ui/Emblem.jsx").read_text(encoding="utf8")
P, D = (re.search(rf"{n}_PATH = '([^']+)'", code)[1] for n in "PD")


def tile(k, corner, small=False):
    """The mark on a night tile. Small sizes fill the tile and drop the fine shading, so they stay crisp."""
    at = 32 - 32 * k
    fine = "" if small else (
        f'<rect width="64" height="64" rx="{corner}" fill="url(#g)"/>'
        + (f'<rect x=".6" y=".6" width="62.8" height="62.8" rx="{corner - .6}" fill="none" stroke="#cdeee6" stroke-opacity=".22" stroke-width="1.2"/>' if corner else ""))
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs>'
        '<linearGradient id="n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16414b"/><stop offset="1" stop-color="#050d14"/></linearGradient>'
        '<radialGradient id="g" cx="45" cy="15" r="34" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#8fe3d0" stop-opacity=".34"/><stop offset="1" stop-color="#8fe3d0" stop-opacity="0"/></radialGradient>'
        '<linearGradient id="p" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#d3ebe7"/></linearGradient>'
        '<linearGradient id="d" x1=".9" y1="0" x2=".2" y2="1"><stop offset="0" stop-color="#d6fff3"/><stop offset="1" stop-color="#57c3ae"/></linearGradient></defs>'
        f'<rect width="64" height="64" rx="{corner}" fill="url(#n)"/>{fine}'
        f'<g transform="translate({at:.2f} {at:.2f}) scale({k})" fill-rule="evenodd"><path d="{P}" fill="url(#p)"/><path d="{D}" fill="url(#d)"/></g></svg>')


def shot(svg, size, dest, tmp):
    page = tmp / f"{dest.stem}-{size}.html"
    page.write_text(f"<style>html,body{{margin:0}}svg{{display:block;width:{size}px;height:{size}px}}</style>{svg}", encoding="utf8")
    big = tmp / f"{dest.stem}-{size}.png"
    subprocess.run([chrome, "--headless=new", "--disable-gpu", f"--user-data-dir={tmp / 'profile'}", "--default-background-color=00000000", "--force-device-scale-factor=1",
                    f"--window-size={max(size, 520)},{max(size, 520)}", f"--screenshot={big}", page.as_uri()], check=True, capture_output=True)
    img = Image.open(big).convert("RGBA").crop((0, 0, size, size))
    if dest.suffix == ".png":
        img.save(dest, optimize=True)
    return img


public = root / "public"
(public / "favicon.svg").write_text(tile(0.86, 14, True), encoding="utf8")
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as t:
    t = Path(t)
    sizes = [shot(tile(0.95 if s == 16 else 0.88, 12, True), s, t / "ico.x", t) for s in (16, 32, 48)]
    sizes[2].save(public / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)], append_images=sizes[:2])
    shot(tile(0.74, 0), 180, public / "apple-touch-icon.png", t)
    for s in (192, 512):
        shot(tile(0.76, 14), s, public / f"icon-{s}.png", t)
    shot(tile(0.60, 0), 512, public / "icon-maskable.png", t)
print("icons written")
