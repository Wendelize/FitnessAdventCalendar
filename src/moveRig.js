// The drawing kit for the exercise illustrations: a little pixel canvas, the palette, and a joint rig
// that draws a limb, a torso or a head from joint positions, so a new move is a few lines of pose code
// rather than a hand-painted grid. Frames come out as character grids (one char per pixel, "."
// transparent), the same format as the scenery sprites in PixelRun.jsx. The moves themselves live in
// moveArt.js (and the files it gathers).

export const FRAME_W = 56;
export const FRAME_H = 26;

export const MOVE_PALETTE = {
  m: "#b4c6d2", // mat
  k: "#4a2415", // hair
  s: "#f3be9b", // skin, near side
  S: "#d9a383", // skin, far side
  r: "#d9333e", // top, near side
  R: "#b8555c", // top, far side
  n: "#1c2b4b", // pants, near side
  N: "#566583", // pants, far side
  h: "#3b4254", // shoe, near side
  H: "#6b7488", // shoe, far side
  a: "#2f7bff", // motion arrow
  b: "#ffd54a", // resistance band
  w: "#9ad7ff", // sweat
  c: "#8a5a3a", // chair
  C: "#c9956a", // chair seat
  W: "#c6d4da", // wall
  B: "#9aacb6", // wall baseboard
};

export function canvas() {
  const grid = Array.from({ length: FRAME_H }, () => Array(FRAME_W).fill("."));
  const px = (x, y, c) => { if (x >= 0 && x < FRAME_W && y >= 0 && y < FRAME_H) grid[y][x] = c; };
  const rect = (x, y, w, h, c) => { for (let yy = y; yy < y + h; yy += 1) for (let xx = x; xx < x + w; xx += 1) px(xx, yy, c); };
  // Bresenham line that stamps a size×size block at every step: a limb of even thickness at any angle.
  const line = (x0, y0, x1, y1, c, size = 2) => {
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy, x = x0, y = y0;
    for (;;) {
      rect(x, y, size, size, c);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x += sx; }
      if (e2 <= dx) { err += dx; y += sy; }
    }
  };
  const dots = (points, c) => points.forEach(([x, y]) => px(x, y, c));
  const sprite = (x, y, rows) => rows.forEach((row, yy) => [...row].forEach((ch, xx) => ch !== "." && px(x + xx, y + yy, ch)));
  return { px, rect, line, dots, sprite, rows: () => grid.map((row) => row.join("")) };
}

// Colours for a limb: the near side (facing the viewer) is bright and drawn last; the far side is
// muted and sits one pixel up and left so it peeks out behind the near limb.
export const side = (far, near, farShade) => (far ? farShade : near);

export function frame(label, draw) {
  const c = canvas();
  draw(c);
  return { label, rows: c.rows() };
}
export const stepFrames = (label, rows) => ({ label, rows });

// --- Animated loops -------------------------------------------------------------------------------
// A pose is driven by t, 0 at the start pose and 1 at full reach, so the in-between frames keep the
// limbs their length. A loop is a flat list of frames shown frameMs apart; a held pose is the same
// frame repeated.

export const lerp = (a, b, t) => a + (b - a) * t;
export const rad = (deg) => (deg * Math.PI) / 180;
export const reach = (x, y, deg, len) => [Math.round(x + Math.cos(rad(deg)) * len), Math.round(y + Math.sin(rad(deg)) * len)];
export const ease = (t) => t * t * (3 - 2 * t);
export const angleOf = ([x0, y0], [x1, y1]) => (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;

// Sweep 0 → 1 over `steps` frames, eased so the reach starts and lands softly.
export const sweep = (steps, from, to) => Array.from({ length: steps }, (_, i) => lerp(from, to, ease((i + 1) / steps)));
export const hold = (frames, t) => Array(frames).fill(t);

// Out to the end position, hold, and back: a rep of a two-position move.
export const repLoop = (pose) => [...hold(3, 0), ...sweep(6, 0, 1), ...hold(3, 1), ...sweep(6, 1, 0)].map((t) => pose(t));
// One rep on one side, then the same rep on the other: a move that alternates sides.
export const alternatingLoop = (pose) => [...repLoop((t) => pose(t, 0)), ...repLoop((t) => pose(t, 1))];

// --- Joint rig ------------------------------------------------------------------------------------
// Joints are pixel centres. A limb is a 2px line between two joints, the torso a 4px one; both stamp
// down and right of the centre, so a limb sits centred on the torso it hangs from.

export const limb = (c, [x0, y0], [x1, y1], col) => c.line(x0, y0, x1, y1, col, 2);
export const torso = (c, [x0, y0], [x1, y1], col = "r") => c.line(x0 - 1, y0 - 1, x1 - 1, y1 - 1, col, 4);
export const hand = (c, [x, y], far) => c.rect(x, y, 2, 2, side(far, "s", "S"));
export const shift = ([x, y], far) => (far ? [x - 1, y - 1] : [x, y]);
export const floor = (c) => c.rect(2, 24, 52, 2, "m");
export const mat = (c) => c.rect(2, 22, 52, 2, "m");
// A shoe lying flat on the ground under an ankle, toes pointing along dir (-1 left, 1 right).
export const shoe = (c, [x, y], dir, far) => c.rect(dir < 0 ? x - 3 : x - 1, y + 2, 6, 2, side(far, "h", "H"));

// The middle joint (knee, elbow) of a two-bone limb from a to b with bone lengths l1 and l2: the
// joint bends out to the side given by dir (1 clockwise of a→b on screen, -1 the other way). If the
// ends are further apart than the bones reach, the limb is drawn straight.
export function bend([ax, ay], [bx, by], l1, l2, dir = 1) {
  const d = Math.hypot(bx - ax, by - ay) || 0.001;
  const reachable = Math.min(d, l1 + l2 - 0.01);
  const along = (l1 * l1 - l2 * l2 + reachable * reachable) / (2 * reachable);
  const out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const ux = (bx - ax) / d, uy = (by - ay) / d;
  return [Math.round(ax + ux * along - uy * out * dir), Math.round(ay + uy * along + ux * out * dir)];
}

// A 5×6 head centred on (cx, cy): skin, with hair over the crown (crownDeg, where the top of the head
// points) and down the back of the head, away from where the face points. faceDeg null is a face
// turned to the viewer, which shows hair on the crown only. She has a ponytail: it is drawn first,
// behind the head, tied at the back of the crown and hanging with gravity, so it peeks out wherever
// the head is turned; on the floor (floorY) it lies flat instead. A pose that knows better (the tail
// resting on the back, say) passes its own tail pixels.
const HEAD = [".sss.", "sssss", "sssss", "sssss", "sssss", ".sss."];
export function head(c, cx, cy, faceDeg, crownDeg, { far = false, floorY = 22, tail = null } = {}) {
  const [fx, fy] = faceDeg == null ? [0, 0] : [Math.cos(rad(faceDeg)), Math.sin(rad(faceDeg))];
  const [tx, ty] = [Math.cos(rad(crownDeg)), Math.sin(rad(crownDeg))];
  if (tail) {
    tail.forEach(([x, y]) => c.px(x, y, "k"));
  } else if (faceDeg == null) {
    for (let k = 0; k < 4; k += 1) c.px(cx - 3, cy - 1 + k, "k");
  } else {
    let x = cx - fx * 3 + tx * 2, y = cy - fy * 3 + ty * 2;
    const len = Math.hypot(-fx * 0.4 + tx * 0.6, -fy * 0.4 + ty * 0.6 + 1);
    const dx = (-fx * 0.4 + tx * 0.6) / len, dy = (-fy * 0.4 + ty * 0.6 + 1) / len;
    let grounded = false;
    for (let k = 0; k < 5; k += 1) {
      if (!grounded && Math.round(y) >= floorY) { grounded = true; y = floorY - 1; x = Math.round(x); }
      c.px(Math.round(x), Math.round(y), "k");
      if (grounded) x += Math.sign(dx) || -1;
      else { x += dx; y += dy; }
    }
  }
  HEAD.forEach((row, yy) => [...row].forEach((ch, xx) => {
    if (ch === ".") return;
    const dx = xx - 2, dy = yy - 2.5;
    const back = -(dx * fx + dy * fy), top = dx * tx + dy * ty;
    const hair = top > 1.4 || back > 0.9 || (back > 0.3 && top > 0.4);
    c.px(cx - 2 + xx, cy - 3 + yy, hair ? "k" : side(far, "s", "S"));
  }));
}

// Dotted blue arrows: a chevron at the tip, pointing along deg. The chevron snaps to the nearest 45°
// so its wings are clean pixel runs or diagonals.
export function arrowHead(c, [x, y], deg) {
  const snapped = Math.round(deg / 45) * 45;
  c.px(x, y, "a");
  [-1, 1].forEach((w) => {
    const wingDeg = snapped + 180 + w * 45, diagonal = Math.round(wingDeg / 45) % 2 !== 0;
    for (let k = 1; k <= 2; k += 1) c.px(...reach(x, y, wingDeg, diagonal ? k * Math.SQRT2 : k), "a");
  });
}
export function arcArrow(c, cx, cy, r, fromDeg, toDeg) {
  const steps = Math.max(2, Math.round((r * Math.abs(toDeg - fromDeg)) / 57));
  for (let i = 0; i <= steps; i += 1) c.px(...reach(cx, cy, lerp(fromDeg, toDeg, i / steps), r), "a");
  arrowHead(c, reach(cx, cy, toDeg, r), toDeg + (toDeg > fromDeg ? 90 : -90));
}
export function straightArrow(c, x0, y0, x1, y1) {
  const len = Math.hypot(x1 - x0, y1 - y0), deg = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
  for (let i = 0; i <= len; i += 1) c.px(...reach(x0, y0, deg, i), "a");
  arrowHead(c, [x1, y1], deg);
}

// --- Holds -----------------------------------------------------------------------------------------
// A hold has one position, so the effort shows instead: the hips tremble (shake, in pixels) and sweat
// drops fly off the head. Each drop is a 2px tear at origin, travelling along step; its phase picks
// how far it has flown, null hides it.
export const sweat = (c, [x, y], [sx, sy], phase) => {
  if (phase == null) return;
  c.px(Math.round(x + sx * phase), Math.round(y + sy * phase), "w");
  c.px(Math.round(x + sx * phase), Math.round(y + sy * phase) + 1, "w");
};

// The hold loop (about 3 s): mostly still, one short tremor burst in the hips and a single twitch
// later, with two sweat drops on their own rhythms.
const SHAKES = [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, -1, 0, 0, 0];
export function holdLoop(pose) {
  return SHAKES.map((shake, i) => {
    const first = i >= 3 && i < 7 ? i - 3 : null;
    const second = i >= 14 && i < 18 ? i - 14 : null;
    return pose({ shake, drops: [first, second] });
  });
}

// --- Isometric view ---------------------------------------------------------------------------------
// A 3D point (x forward-right, y forward-left, z up, in pixels) projected onto the frame with its
// origin at screen (ox, oy): +x runs down-right, +y down-left, +z straight up. Things with a larger
// x + y are nearer the viewer, so they are drawn later.
export const iso = (ox, oy) => (x, y, z) => [Math.round(ox + (x - y) * 0.866), Math.round(oy + (x + y) * 0.5 - z)];
// A filled patch of the floor from x0..x1 by y0..y1, seen in that projection.
export function isoFloor(c, p, x0, x1, y0, y1, col = "m") {
  for (let x = x0; x <= x1; x += 1) for (let y = y0; y <= y1; y += 1) c.rect(...p(x, y, 0), 2, 1, col);
}
// A filled slab at height z, the same way: a torso or a pelvis seen from above and the side.
export const isoSlab = (c, p, x0, x1, y0, y1, z, col) => {
  for (let x = x0; x <= x1; x += 1) for (let y = y0; y <= y1; y += 1) c.rect(...p(x, y, z), 2, 1, col);
};

// --- Props -----------------------------------------------------------------------------------------
// A kitchen chair seen from the side, its seat at seatY, standing on the floor with its back at the
// right (dir 1) or the left (dir -1) of x, the seat's near edge.
export function chair(c, x, seatY = 15, dir = 1) {
  const w = 9;
  const left = dir > 0 ? x : x - w + 1;
  c.rect(left, seatY, w, 2, "C"); // seat
  c.rect(left + 1, seatY + 2, 1, 24 - seatY - 2, "c"); // front leg
  c.rect(left + w - 2, seatY + 2, 1, 24 - seatY - 2, "c"); // back leg
  const backX = dir > 0 ? left + w - 2 : left + 1;
  c.rect(backX, seatY - 9, 2, 9, "c"); // backrest post
  c.rect(backX + (dir > 0 ? -1 : 0), seatY - 9, 3, 2, "c"); // top rail
}

// A wall right behind the person: a tinted band with a baseboard where it meets the floor.
export function wallBehind(c, floorY = 22) {
  c.rect(0, 0, FRAME_W, floorY, "W");
  c.rect(0, floorY - 1, FRAME_W, 1, "B");
}
// A wall seen edge-on at x, from the floor up, the person facing it.
export function wallSide(c, x) {
  c.rect(x, 0, 2, 24, "B");
  c.rect(x + (x < FRAME_W / 2 ? -3 : 2), 0, 3, 24, "W");
}
