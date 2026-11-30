"""Builds the Pixel Ski Run slope (concept 08) from source.png.

Usage:  python tools/pixel-run-slope/build.py [bands]    (needs Pillow and numpy)

What it does
  1. Removes the skiers from the trail by copying the trail onto itself along its own direction.
  2. Makes the run tall enough to scroll by repeating one zigzag band of the art `bands` times
     (default 3), hiding each seam under a row of synthetic pixel pines in the art's palette.
  3. Traces the trail centreline from hand-read control points and spaces 24 gift spots along it,
     plus a skier stand-point a little up the trail from each gift.

Outputs: src/assets/pixel-run-slope.png and src/pixelRunTrail.js. With --debug it also writes a
marked-up preview next to this script.
"""
import json
import math
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
BANDS = next((int(a) for a in sys.argv[1:] if a.isdigit()), 3)
DEBUG = "--debug" in sys.argv
TILE_A, TILE_B = 314, 496  # source rows of the repeating zigzag band [a, b)
TILE_H = TILE_B - TILE_A
GIFT_START, GIFT_END_MARGIN, SKIER_LEAD = 26.0, 34.0, 52.0  # path lengths in image pixels
PALETTE = [(6, 31, 35), (20, 64, 54), (35, 89, 73)]  # tree body, mid, lit flank
# Lift cables as y = a0 + a1*x + a2*x^2 in source pixels (they sag), and the cabins hanging from them.
CABLE_A = (304.0, -1.447, 0.00157)
CABLE_B = (341.5, -1.873, 0.00361)
CABINS = [((95, 163, 113, 189), CABLE_A), ((85, 192, 102, 215), CABLE_B), ((52, 230, 74, 261), CABLE_B),
          ((3, 291, 20, 312), CABLE_A), ((5, 318, 24, 342), CABLE_B)]

# Trail centreline control points in source-image coordinates.
CTRL = [
    (300, 128), (292, 136), (262, 152), (190, 187), (150, 207), (160, 221), (215, 234), (268, 250), (296, 262),
    (280, 273), (244, 286), (176, 313), (108, 343), (92, 352), (105, 362), (137, 370), (225, 398), (290, 426),
    (306, 438), (292, 450), (251, 460), (180, 494), (108, 524), (52, 556), (40, 568), (48, 582), (100, 603),
    (140, 617), (168, 628), (190, 640),
]


def dilate(mask, k):
    out = mask.copy()
    for dy in range(-k, k + 1):
        for dx in range(-k, k + 1):
            out |= np.roll(np.roll(mask, dy, 0), dx, 1)
    return out


def components(mask):
    labels = np.zeros(mask.shape, dtype=int)
    n = 0
    for y0, x0 in zip(*np.nonzero(mask)):
        if labels[y0, x0]:
            continue
        n += 1
        q = deque([(y0, x0)])
        labels[y0, x0] = n
        while q:
            y, x = q.popleft()
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                yy, xx = y + dy, x + dx
                if 0 <= yy < mask.shape[0] and 0 <= xx < mask.shape[1] and mask[yy, xx] and not labels[yy, xx]:
                    labels[yy, xx] = n
                    q.append((yy, xx))
    return labels, n


def classify(img):
    r, g, b = img[..., 0], img[..., 1], img[..., 2]
    mx = np.maximum(np.maximum(r, g), b)
    near_white = np.minimum(np.minimum(r, g), b) > 215
    tree_green = (g > r + 12) & (g + 10 >= b) & (mx < 150)
    return near_white, tree_green


def catmull_rom(points, step=0.5):
    pts = [points[0]] + list(points) + [points[-1]]
    out = []
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[i + 1], pts[i + 2]
        steps = max(2, int(math.dist(p1, p2) / step))
        for k in range(steps):
            t = k / steps
            t2, t3 = t * t, t * t * t
            x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3)
            y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
            out.append((x, y))
    out.append(points[-1])
    return out


def make_tree(rng, h2, w2, tone):
    """A pine in the art's style, drawn on a half-resolution grid and doubled to match its chunky
    pixels. `tone` is "front" (dark body, lit left flank), "back" (mid body, lit flank) or "far"
    (flat mid tone). Edges are notched irregularly and some trees step in at a tier."""
    dark, mid, light = PALETTE
    body, flank = {"front": (dark, light), "back": (mid, light), "far": (mid, mid)}[tone]
    pm = np.zeros((h2, w2), dtype=bool)
    patch = np.zeros((h2, w2, 3), dtype=int)
    cx = w2 // 2
    tier = int(h2 * rng.uniform(0.4, 0.65)) if rng.random() < 0.45 else -1
    flank_share = rng.uniform(0.25, 0.5)
    notch_rows = set(int(v) for v in rng.integers(1, h2, size=max(1, h2 // 3)))
    for y in range(h2):
        hw = (w2 / 2) * (y / max(1, h2 - 1))
        if tier > 0 and y >= tier:
            hw -= 1.5 * (1 - (y - tier) / max(1, h2 - tier))
        hw = int(round(hw))
        if y in notch_rows and hw > 1:
            hw -= 1
        hw = max(0, min(cx, hw))
        for x in range(cx - hw, cx + hw + 1):
            if 0 <= x < w2:
                pm[y, x] = True
                patch[y, x] = body
        edge = cx - hw + max(1, int(2 * hw * flank_share))
        for x in range(cx - hw, edge):
            if 0 <= x < w2 and pm[y, x]:
                patch[y, x] = flank
    return np.repeat(np.repeat(patch, 2, axis=0), 2, axis=1), np.repeat(np.repeat(pm, 2, axis=0), 2, axis=1)


def stamp(canvas, sprite, x, y):
    patch, pm = sprite
    for yy, xx in zip(*np.nonzero(pm)):
        cy, cx = y + yy, x + xx
        if 0 <= cy < canvas.shape[0] and 0 <= cx < canvas.shape[1]:
            canvas[cy, cx] = patch[yy, xx]


def main():
    src = np.array(Image.open(HERE / "source.png").convert("RGB")).astype(int)
    H, W = src.shape[:2]
    spline = catmull_rom(CTRL)
    spl = np.array(spline)

    def nearest_on_trail(x, y):
        d = np.hypot(spl[:, 0] - x, spl[:, 1] - y)
        i = int(np.argmin(d))
        j0, j1 = max(0, i - 10), min(len(spl) - 1, i + 10)
        tx, ty = spl[j1] - spl[j0]
        nrm = math.hypot(tx, ty) or 1.0
        return float(d[i]), (tx / nrm, ty / nrm)

    # 1. skiers off the trail
    r, g, b = src[..., 0], src[..., 1], src[..., 2]
    near_white, tree_green = classify(src)
    red = (r > 120) & (r > g + 50) & (r > b + 50)
    labels, n = components(dilate(red, 3))
    clean = src.copy()
    removed = 0
    for i in range(1, n + 1):
        core = (labels == i) & red
        yy, xx = np.nonzero(core)
        if len(yy) == 0:
            continue
        x0, y0, x1, y1 = int(xx.min()), int(yy.min()), int(xx.max()), int(yy.max())
        dist, (tx, ty) = nearest_on_trail((x0 + x1) / 2, (y0 + y1) / 2)
        if y1 >= 600 or dist > 20:
            continue  # lodge guests and lift cabins stay
        removed += 1
        box = np.zeros((H, W), dtype=bool)
        box[max(0, y0 - 4):min(H, y1 + 15), max(0, x0 - 13):min(W, x1 + 13)] = True
        m = dilate(dilate(core, 2) | (box & dilate(core, 12) & ~near_white & ~tree_green), 1)
        for y, x in zip(*np.nonzero(m)):
            for d in (14, 28, 42, 56):
                sx, sy = int(round(x + d * tx)), int(round(y + d * ty))
                if not (0 <= sx < W and 0 <= sy < H and not m[sy, sx]):
                    sx, sy = int(round(x - d * tx)), int(round(y - d * ty))
                if 0 <= sx < W and 0 <= sy < H and not m[sy, sx]:
                    clean[y, x] = src[sy, sx]
                    break
    print(f"skiers removed: {removed}")

    # 1b. lift cabins off the cables (they come back as animated sprites): copy the cable onto itself
    def cable_y(curve, x):
        a0, a1, a2 = curve
        return a0 + a1 * x + a2 * x * x

    brown = (r > g + 15) & (g > b + 5) & (r > 70)
    background = (np.minimum(np.minimum(r, g), b) > 238) | ((b > 200) & (g > 150) & (r < 160))
    for (x0, y0, x1, y1), curve in CABINS:
        _, a1, a2 = curve
        slope = a1 + 2 * a2 * ((x0 + x1) / 2)
        nrm = math.hypot(1, slope)
        tx, ty = 1 / nrm, slope / nrm
        m = np.zeros((H, W), dtype=bool)
        m[y0:y1, x0:x1] = ~background[y0:y1, x0:x1] & ~brown[y0:y1, x0:x1]
        m = dilate(m, 1) & ~brown
        m[:y0 - 1] = False
        m[y1 + 1:] = False
        for y, x in zip(*np.nonzero(m)):
            for d in (-12, 12, -24, 24, -36, 36):
                sx, sy = int(round(x + d * tx)), int(round(y + d * ty))
                if 0 <= sx < W and 0 <= sy < H and not m[sy, sx] and not brown[sy, sx]:
                    clean[y, x] = src[sy, sx]
                    break

    # 2. the repeating band, with the lift fragment in its corner filled from the right
    band = clean[TILE_A:TILE_B].copy()
    b_white, b_tree = classify(band)
    shadow = (band[..., 2] > 185) & (band[..., 1] > 135)
    lift_box = np.zeros(band.shape[:2], dtype=bool)
    lift_box[0:36, 0:30] = True
    lift_mask = dilate(lift_box & ~b_white & ~b_tree & ~shadow, 1) & lift_box
    for y, x in zip(*np.nonzero(lift_mask)):
        for xx in range(x + 1, band.shape[1]):
            if not lift_mask[y, xx]:
                band[y, x] = band[y, xx]
                break

    # 3. compose and plant pines over the seams
    comp = np.concatenate([clean[:TILE_B]] + [band] * BANDS + [clean[TILE_B:]], axis=0)
    CH = comp.shape[0]

    def first_cross(samples, row, start=0):
        for i in range(start + 1, len(samples)):
            if samples[i - 1][1] < row <= samples[i][1]:
                return i
        raise ValueError(row)

    ia = first_cross(spline, TILE_A)
    ib = first_cross(spline, TILE_B, ia)
    path = list(spline[:ib])
    for k in range(BANDS):
        path += [(x, y + TILE_H * (k + 1)) for (x, y) in spline[ia:ib]]
    path += [(x, y + TILE_H * BANDS) for (x, y) in spline[ib:]]

    trail_x = spline[ib][0]
    rng = np.random.default_rng(5)
    for sy in [TILE_B + TILE_H * k for k in range(BANDS)]:
        plan = []
        wave = rng.uniform(0, math.tau)
        # far and back rows straddle the seam; the front row stands on the snow below it
        for x in range(-16, W + 8, 7):
            if trail_x - 66 < x < trail_x + 24 or rng.random() < 0.12:
                continue
            drift = int(5 * math.sin(x / 37 + wave))
            tone = "far" if rng.random() < 0.3 else "back"
            bottom = sy + drift + int(rng.integers(0, 9))
            h2 = int(rng.integers(16, 26))
            plan.append((bottom, x + int(rng.integers(-2, 3)), h2, tone))
        for x in range(-12, W + 8, 11):
            if trail_x - 62 < x < trail_x + 26 or rng.random() < 0.25:
                continue
            drift = int(5 * math.sin(x / 37 + wave))
            bottom = sy + drift + int(rng.integers(10, 24))
            h2 = int(rng.integers(12, 22))
            plan.append((bottom, x + int(rng.integers(-3, 4)), h2, "front"))
        for bottom, x, h2, tone in sorted(plan):
            sp = make_tree(rng, h2, max(6, int(h2 * rng.uniform(0.5, 0.78))), tone)
            stamp(comp, sp, x - sp[1].shape[1] // 2, bottom - sp[1].shape[0])
    Image.fromarray(comp.astype(np.uint8)).save(REPO / "src" / "assets" / "pixel-run-slope.png")
    print(f"slope {W} x {CH}")

    # 4. gift spots and skier stand-points along the path
    cum = [0.0]
    for i in range(1, len(path)):
        cum.append(cum[-1] + math.dist(path[i - 1], path[i]))
    total = cum[-1]
    end_s = total - GIFT_END_MARGIN

    def at_s(s):
        s = max(0.0, min(total, s))
        i = max(1, min(len(cum) - 1, int(np.searchsorted(cum, s))))
        t = (s - cum[i - 1]) / max(1e-6, cum[i] - cum[i - 1])
        x = path[i - 1][0] + (path[i][0] - path[i - 1][0]) * t
        y = path[i - 1][1] + (path[i][1] - path[i - 1][1]) * t
        j0, j1 = max(0, i - 12), min(len(path) - 1, i + 12)
        return round(x, 1), round(y, 1), "right" if path[j1][0] - path[j0][0] > 0 else "left"

    def tangent_at(s):
        s = max(0.0, min(total, s))
        i = max(1, min(len(cum) - 1, int(np.searchsorted(cum, s))))
        j0, j1 = max(0, i - 8), min(len(path) - 1, i + 8)
        tx, ty = path[j1][0] - path[j0][0], path[j1][1] - path[j0][1]
        nrm = math.hypot(tx, ty) or 1.0
        return tx / nrm, ty / nrm

    gifts, skier, gates = [], [], []
    gap = (end_s - GIFT_START) / 23
    for d in range(24):
        s = GIFT_START + gap * d
        x, y, direction = at_s(s)
        gifts.append({"day": d + 1, "x": x, "y": y, "dir": direction})
        x, y, direction = at_s(s - SKIER_LEAD)
        skier.append({"x": x, "y": y, "dir": direction})
        # a slalom gate a third of the way to the next gift, on alternating sides of the piste
        if d % 2 == 0 and d < 23:
            gs = s + gap * 0.36
            gx, gy, _ = at_s(gs)
            tx, ty = tangent_at(gs)
            side = 1 if (d // 2) % 2 == 0 else -1
            gates.append({"x": round(gx - ty * 9 * side, 1), "y": round(gy + tx * 9 * side, 1), "color": "red" if (d // 2) % 2 == 0 else "blue"})
    coarse = [(round(x, 1), round(y, 1)) for (x, y) in path[::16]] + [(round(path[-1][0], 1), round(path[-1][1], 1))]

    # 5. scenery the app animates: lift cables, sky stars, lodge windows, chimney
    lift = {name: [(x, round(cable_y(curve, x), 1)) for x in range(-24, top + 1, 8)]
            for name, curve, top in (("a", CABLE_A, 112), ("b", CABLE_B, 120))}
    sky_white = (np.arange(H)[:, None] < 105) & (r > 200) & (g > 200) & (b > 200)
    lab, n = components(sky_white)
    stars = []
    for i in range(1, n + 1):
        yy, xx = np.nonzero(lab == i)
        if len(yy) <= 4:
            stars.append((int(xx.min()), int(yy.min())))
    warm = (r > 200) & (g > 150) & (b < 120) & (np.arange(H)[:, None] > 540)
    lab, n = components(warm)
    windows = []
    for i in range(1, n + 1):
        yy, xx = np.nonzero(lab == i)
        w_, h_ = int(xx.max() - xx.min() + 1), int(yy.max() - yy.min() + 1)
        if w_ >= 5 and h_ >= 8:
            windows.append((int(xx.min()), int(yy.min()) + TILE_H * BANDS, w_, h_))
    data = {"width": W, "height": CH, "gifts": gifts, "skier": skier, "gates": gates, "path": coarse, "lift": lift,
            "stars": stars, "windows": windows, "chimney": (341, 557 + TILE_H * BANDS)}
    js = "// Generated by tools/pixel-run-slope/build.py. Coordinates are image pixels of pixel-run-slope.png.\n"
    js += "export const pixelRunTrail = " + json.dumps(data, separators=(",", ":")) + ";\n"
    (REPO / "src" / "pixelRunTrail.js").write_text(js)
    print(f"path length {total:.0f}, 24 gifts written")

    if DEBUG:
        dbg = Image.fromarray(comp.astype(np.uint8)).convert("RGB")
        draw = ImageDraw.Draw(dbg)
        draw.line(path, fill=(255, 0, 255), width=1)
        for gift in gifts:
            draw.rectangle([gift["x"] - 5, gift["y"] - 5, gift["x"] + 5, gift["y"] + 5], outline=(255, 220, 0))
            draw.text((gift["x"] + 7, gift["y"] - 6), str(gift["day"]), fill=(255, 0, 0))
        dbg.resize((W * 2, CH * 2), Image.NEAREST).save(HERE / "debug-preview.png")
        print("wrote debug-preview.png")


if __name__ == "__main__":
    main()
