# /// script
# requires-python = ">=3.10"
# dependencies = ["fonttools>=4.50", "pillow>=10.0"]
# ///
"""
Builds the files the link-preview cards (src/lib/og.tsx) read from
src/assets/og/. next/og (satori) cannot read woff2 or WebP and handles
variable fonts poorly, so the card needs static TTFs and a JPEG.

  - MonaSans-Regular.ttf, MonaSans-SemiBold.ttf: width 100, weights 400 and 600.
  - MonaSans-Display.ttf: width 112, weight 560, the site's display face
    (globals.css --display-stretch / --display-weight).
  - zakim-card.jpg: the Zakim dark wallpaper cropped to 1200x630.
  - portrait.jpg: the About photo at 192x192 for the byline on cards
    that have no results or list to show.

The fonts are instanced from the same Mona Sans variable font the site
loads (opsz pinned to 0, the text cut Google Fonts serves) and subset to
Latin, so the card and the page draw identical letters.

Run from frontend/ (uv installs fonttools and pillow on the fly):

    uv run scripts/build-og-assets.py
    uv run scripts/build-og-assets.py --crop-top 60   # move the wallpaper crop
"""

from __future__ import annotations

import argparse
import io
import tempfile
import urllib.request
import zipfile
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from PIL import Image

MONA_VERSION = "2.0.27"
MONA_ZIP = (
    f"https://github.com/github/mona-sans/releases/download/v{MONA_VERSION}/"
    f"mona-sans-variable-v{MONA_VERSION}.zip"
)
VF_MEMBER = "fonts/variable/MonaSansVF[wdth,opsz,wght].ttf"

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src/assets/og"
WALLPAPER = ROOT / "public/wallpapers/zakim-dark-desktop.webp"
PHOTO = ROOT / "public/devanshu-photo.png"
PORTRAIT_SIZE = 192

CARD_W, CARD_H = 1200, 630

# Basic Latin, Latin-1, general punctuation (curly quotes, ellipsis),
# arrows and the minus sign. Enough for every title the cards draw.
UNICODES = [
    *range(0x20, 0x7F),
    *range(0xA0, 0x100),
    *range(0x2010, 0x2028),
    *range(0x2030, 0x203B),
    *range(0x2190, 0x2194),
    0x2212,
]

INSTANCES = {
    "MonaSans-Regular.ttf": {"wdth": 100, "wght": 400, "opsz": 0},
    "MonaSans-SemiBold.ttf": {"wdth": 100, "wght": 600, "opsz": 0},
    "MonaSans-Display.ttf": {"wdth": 112, "wght": 560, "opsz": 0},
}


def load_variable_font(path: Path | None) -> bytes:
    if path:
        return path.read_bytes()
    print(f"Downloading Mona Sans {MONA_VERSION} variable fonts")
    with urllib.request.urlopen(MONA_ZIP) as res:
        data = res.read()
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        return z.read(VF_MEMBER)


def build_fonts(vf_bytes: bytes) -> None:
    for name, axes in INSTANCES.items():
        font = TTFont(io.BytesIO(vf_bytes))
        static = instancer.instantiateVariableFont(font, axes)
        opts = subset.Options()
        opts.layout_features = ["kern", "liga", "calt", "tnum", "case"]
        opts.name_IDs = ["*"]
        opts.notdef_outline = True
        sub = subset.Subsetter(opts)
        sub.populate(unicodes=UNICODES)
        sub.subset(static)
        dest = OUT / name
        static.save(dest)
        print(f"{dest.relative_to(ROOT)}  {dest.stat().st_size / 1024:.0f} KB")


def build_wallpaper(crop_top: int, quality: int) -> None:
    img = Image.open(WALLPAPER).convert("RGB")
    w, h = img.size
    crop_h = round(w * CARD_H / CARD_W)
    top = max(0, min(crop_top, h - crop_h))
    card = img.crop((0, top, w, top + crop_h)).resize((CARD_W, CARD_H), Image.LANCZOS)
    dest = OUT / "zakim-card.jpg"
    card.save(dest, "JPEG", quality=quality, optimize=True, progressive=True)
    print(f"{dest.relative_to(ROOT)}  {dest.stat().st_size / 1024:.0f} KB")


def build_portrait() -> None:
    img = Image.open(PHOTO)
    # Flatten any transparency onto the window color so the JPEG edge matches.
    bg = Image.new("RGB", img.size, (23, 30, 33))
    bg.paste(img, mask=img.getchannel("A") if img.mode == "RGBA" else None)
    side = min(bg.size)
    left = (bg.width - side) // 2
    top = (bg.height - side) // 2
    face = bg.crop((left, top, left + side, top + side)).resize((PORTRAIT_SIZE, PORTRAIT_SIZE), Image.LANCZOS)
    dest = OUT / "portrait.jpg"
    face.save(dest, "JPEG", quality=85, optimize=True)
    print(f"{dest.relative_to(ROOT)}  {dest.stat().st_size / 1024:.0f} KB")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--vf", type=Path, help="Local MonaSansVF[wdth,opsz,wght].ttf; downloaded when omitted")
    parser.add_argument("--crop-top", type=int, default=40, help="Wallpaper rows skipped above the crop, in source pixels")
    parser.add_argument("--quality", type=int, default=82)
    parser.add_argument("--skip-fonts", action="store_true")
    args = parser.parse_args()

    OUT.mkdir(parents=True, exist_ok=True)
    if not args.skip_fonts:
        build_fonts(load_variable_font(args.vf))
    build_wallpaper(args.crop_top, args.quality)
    build_portrait()


if __name__ == "__main__":
    main()
