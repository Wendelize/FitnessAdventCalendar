"""Draws the app icons in public/ from the closed red gift sprite (PixelGift in src/PixelRun.jsx).

Run from the repo root: python tools/pwa-icons/make_icons.py
Writes favicon.svg, apple-touch-icon.png and icons/*.png. Needs Pillow.
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = ROOT / "public"

NIGHT = "#0f1a36"
STAR = "#fff6d6"
BOX, LID, RIBBON, DARK = "#d9363f", "#b4262e", "#ffd966", "#4f1620"

# The closed gift from PixelGift, as (x, y, w, h, colour, opacity) in its 14x14 grid.
GIFT = [
    (3, 2, 3, 2, RIBBON, 1), (8, 2, 3, 2, RIBBON, 1), (6, 1, 2, 3, RIBBON, 1),
    (4, 3, 1, 1, DARK, .35), (9, 3, 1, 1, DARK, .35),
    (1, 4, 12, 3, DARK, 1), (2, 5, 10, 1, LID, 1),
    (2, 7, 10, 7, DARK, 1), (3, 8, 8, 5, BOX, 1),
    (6, 5, 2, 8, RIBBON, 1), (3, 10, 8, 1, RIBBON, .55),
]
GIFT_SIZE = 14

# Stars twinkling around the gift, as fractions of the canvas.
STARS = [(.14, .16), (.83, .12), (.9, .52), (.1, .7), (.78, .86)]


def rgb(hex_colour):
    return tuple(int(hex_colour[i:i + 2], 16) for i in (1, 3, 5))


def blend(under, over, opacity):
    return tuple(round(u + (o - u) * opacity) for u, o in zip(under, over))


def icon(size, gift_share, stars=True):
    """A square icon with the gift centred, taking gift_share of the width, drawn in whole pixels."""
    cell = max(1, int(size * gift_share / GIFT_SIZE))
    img = Image.new("RGB", (size, size), rgb(NIGHT))
    px = img.load()
    if stars:
        dot = max(1, cell // 2)
        for fx, fy in STARS:
            x0, y0 = int(fx * size), int(fy * size)
            for x in range(x0, min(size, x0 + dot)):
                for y in range(y0, min(size, y0 + dot)):
                    px[x, y] = rgb(STAR)
    left = top = (size - cell * GIFT_SIZE) // 2
    top += cell // 2  # the bow is light at the top; sit the box a touch low so it reads centred
    for gx, gy, gw, gh, colour, opacity in GIFT:
        for x in range(left + gx * cell, left + (gx + gw) * cell):
            for y in range(top + gy * cell, top + (gy + gh) * cell):
                px[x, y] = blend(px[x, y], rgb(colour), opacity)
    return img


def favicon_svg():
    rects = "".join(
        f'<rect x="{x + 1}" y="{y + 1}" width="{w}" height="{h}" fill="{c}"'
        + (f' opacity="{o}"' if o < 1 else "") + "/>"
        for x, y, w, h, c, o in GIFT
    )
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">'
        f'<rect width="16" height="16" rx="2" fill="{NIGHT}"/>{rects}</svg>\n'
    )


def main():
    (PUBLIC / "icons").mkdir(parents=True, exist_ok=True)
    icon(192, .72).save(PUBLIC / "icons" / "icon-192.png", optimize=True)
    icon(512, .72).save(PUBLIC / "icons" / "icon-512.png", optimize=True)
    # Maskable icons get cropped to as little as the centre 80% circle, so the gift stays well inside it.
    icon(512, .56).save(PUBLIC / "icons" / "maskable-512.png", optimize=True)
    icon(180, .66).save(PUBLIC / "apple-touch-icon.png", optimize=True)
    (PUBLIC / "favicon.svg").write_text(favicon_svg(), encoding="utf-8")


if __name__ == "__main__":
    main()
