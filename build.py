"""Build the static GitHub Pages entry point from src/ and checked-in assets."""
import argparse
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / "assets"
STYLES = ("site", "events", "guests", "live", "winter", "cards", "polish", "tickets")
SCRIPTS = ("vessels", "app", "winter", "events", "guests", "cards", "bill", "start")
FONTS = ("font2", "font1", "font0", "latin", "cyrillic")


def read(name):
    return (ROOT / "src" / name).read_text(encoding="utf-8")


def js(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")


def catalog_images(rebuild):
    images, thumbnails = {}, {}
    small = ASSETS / "small"
    for path in sorted(ASSETS.glob("*.webp")):
        key = path.stem
        images[key] = path.relative_to(ROOT).as_posix()
        if key in ("posters", "live-mic", "winter-mic") or path.stat().st_size < 25000:
            continue
        mini = small / path.name
        if rebuild:
            small.mkdir(exist_ok=True)
            size = {"live-burger": "960x480>", "winter-burger": "960x480>",
                    "logo": "144x144>"}.get(key, "480x376>")
            subprocess.run(["convert", str(path), "-resize", size, "-quality", "82", str(mini)], check=True)
        if mini.exists() and mini.stat().st_size < path.stat().st_size * 0.89:
            thumbnails[key] = mini.relative_to(ROOT).as_posix()
    return images, thumbnails


def render(rebuild=False):
    images, thumbs = catalog_images(rebuild)
    data = {name: json.loads(read(f"{name.lower()}.json")) for name in ("RULES", "MENU", "PROGRAM", "ICONS")}
    menu = data["MENU"]
    items = [item for section in menu["sections"] for group in section["groups"] for item in group["items"]]
    missing = {item["img"] for item in items + menu["sets"] + menu["extras"] if item.get("img")} - images.keys()
    if missing:
        raise ValueError(f"Missing menu photos: {sorted(missing)}")
    ids = [event["id"] for event in data["PROGRAM"]["events"]]
    if len(set(ids)) != len(ids):
        raise ValueError("Duplicate event IDs")
    data.update(THUMBS=thumbs, IMG=images)
    values = "\n".join(f"const {name}={js(value)};" for name, value in data.items())
    styles = "\n".join(read(name + ".css") for name in STYLES)
    scripts = "\n".join(read(name + ".js") for name in SCRIPTS)
    fonts = "\n  ".join(f'<link rel="preload" href="assets/{f}.woff" as="font" type="font/woff" crossorigin>' for f in FONTS)
    html = read("page.html.in").replace("<style>", fonts + "\n  <style>")
    html = html.replace("assets/logo.webp", thumbs.get("logo", images["logo"]))
    html = html.replace("/* styles */", styles).replace("/* logic */", scripts).replace("/* data */", values)
    licenses = "\n".join(path.read_text(encoding="utf-8") for path in sorted(ROOT.glob("*-LICENSE.txt")))
    html = html.replace("</body>", f"<!-- {licenses} -->\n</body>")
    for path in set(re.findall(r"assets/[\w./-]+\.(?:webp|png|woff|jpg)", html)):
        if not (ROOT / path).is_file():
            raise FileNotFoundError(path)
    return html


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    flags = parser.add_mutually_exclusive_group()
    flags.add_argument("--check", action="store_true", help="Verify that index.html is current")
    flags.add_argument("--thumbnails", action="store_true", help="Regenerate catalog thumbnails with ImageMagick")
    args = parser.parse_args()
    page = render(args.thumbnails).encode("utf-8")
    target = ROOT / "index.html"
    if args.check:
        if target.read_bytes() != page:
            raise SystemExit("index.html has changed. Run python3 build.py")
    else:
        target.write_bytes(page)
    print(f"index.html · {len(page)} bytes")
