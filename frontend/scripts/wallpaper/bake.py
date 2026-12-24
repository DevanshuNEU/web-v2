"""Bake the Zakim sky phases to WebP for the desktop.

Usage (from frontend/):
    python3 scripts/wallpaper/bake.py [--draft] [--defaults] [theme[:phase] ...]

Renders scripts/wallpaper/zakim.js in Chrome via Playwright and writes
public/wallpapers/zakim-{theme}-desktop-{phase}.webp at 2880x1800, stepping the
WebP quality down until each file is under 300 KB.

The two original looks (dark at dusk, light at dawn) are not re-rendered by
default: their phase files are copies of zakim-{theme}-desktop.webp, which
saved preferences and the first-paint preload still point at. Pass --defaults
to re-render those too (it rewrites both names). --draft renders 1440x900
files into .context/tmp/wall/drafts instead, for a quick look.

The phone crop is not baked here.
"""
import base64
import os
import shutil
import sys

from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
FRONTEND = os.path.abspath(os.path.join(HERE, "..", ".."))
CHROME = os.environ.get("CHROME", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
THEMES = ["dark", "light"]
PHASES = ["dawn", "day", "dusk", "night"]
DEFAULT_PHASE = {"dark": "dusk", "light": "dawn"}
LIMIT = 300_000

args = [a for a in sys.argv[1:] if not a.startswith("-")]
draft = "--draft" in sys.argv
redo_defaults = "--defaults" in sys.argv
OUT = os.path.join(FRONTEND, "..", ".context", "tmp", "wall", "drafts") if draft else os.path.join(FRONTEND, "public", "wallpapers")
os.makedirs(OUT, exist_ok=True)
W, H = (1440, 900) if draft else (2880, 1800)

jobs = []
for theme in THEMES:
    for phase in PHASES:
        if args and theme not in args and f"{theme}:{phase}" not in args:
            continue
        jobs.append((theme, phase))

JS = open(os.path.join(HERE, "zakim.js")).read()

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME)
    page = browser.new_page()
    page.set_content("<!doctype html><body></body>")
    page.add_script_tag(content=JS)
    for theme, phase in jobs:
        name = f"zakim-{theme}-desktop-{phase}.webp"
        is_default = phase == DEFAULT_PHASE[theme]
        if is_default and not redo_defaults and not draft:
            shutil.copyfile(os.path.join(OUT, f"zakim-{theme}-desktop.webp"), os.path.join(OUT, name))
            print(f"{name} copied from zakim-{theme}-desktop.webp")
            continue
        q = 0.9
        while True:
            data = page.evaluate(
                """async ([theme, phase, w, h, q]) => {
                  const c = document.createElement('canvas');
                  Zakim.render(c, { theme, phase, w, h });
                  const bl = await new Promise((r) => c.toBlob(r, 'image/webp', q));
                  const a = new Uint8Array(await bl.arrayBuffer()); let s = '';
                  for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192));
                  return btoa(s);
                }""",
                [theme, phase, W, H, q],
            )
            raw = base64.b64decode(data)
            if len(raw) < LIMIT or q < 0.3:
                break
            q -= 0.08
        with open(os.path.join(OUT, name), "wb") as f:
            f.write(raw)
        if is_default and redo_defaults and not draft:
            with open(os.path.join(OUT, f"zakim-{theme}-desktop.webp"), "wb") as f:
                f.write(raw)
        print(f"{name} {W}x{H} q={q:.2f} {len(raw) / 1000:.0f} KB")
    browser.close()
