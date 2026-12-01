// Exercise illustrations: one to three pixel-art frames per move, from the start position to the
// end position, with arrows on the limbs that move. A frame is drawn from joint positions with the
// little canvas below, so a new move is a few lines of pose code rather than a hand-painted grid.
// Frames come out as character grids (one char per pixel, "." transparent), the same format as
// the scenery sprites in PixelRun.jsx.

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
};

function canvas() {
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
const side = (far, near, farShade) => (far ? farShade : near);

// --- Lying on the back, head to the left, feet to the right ---------------------------------------
const lying = {
  mat: (c) => c.rect(2, 22, 52, 2, "m"),
  // Face up: hair at the crown (left) and the back of the head (bottom), ponytail resting on the mat.
  headAndTorso: (c) => {
    c.sprite(11, 16, [".kss.", "kssss", "kssss", "kksss", "kkks.", ".kk.."]);
    c.dots([[8, 21], [9, 21], [10, 21]], "k");
    c.rect(16, 19, 1, 2, "s"); // neck
    c.rect(17, 18, 12, 4, "r"); // torso
    c.rect(29, 18, 4, 4, "n"); // hips
  },
  // Tabletop: thigh straight up from the hip, shin level with the floor.
  legBent: (c, far) => {
    const o = far ? -1 : 0;
    c.rect(31 + o, 8 + o, 2, 10, side(far, "n", "N"));
    c.rect(31 + o, 7 + o, 10, 2, side(far, "n", "N"));
    c.rect(41 + o, 8 + o, 4, 2, side(far, "h", "H"));
  },
  // Reaching long, hovering just above the mat.
  legLong: (c, far) => {
    const o = far ? -1 : 0;
    c.line(31 + o, 18 + o, 49 + o, 13 + o, side(far, "n", "N"));
    c.rect(50 + o, 12 + o, 4, 2, side(far, "h", "H"));
  },
  armOnKnee: (c, far) => {
    const o = far ? -1 : 0;
    c.line(18 + o, 18 + o, 28 + o, 8 + o, side(far, "r", "R"));
    c.rect(29 + o, 6 + o, 2, 2, side(far, "s", "S")); // palm on the knee
  },
  // Reaching long past the head, hovering.
  armOverhead: (c, far) => {
    const o = far ? -1 : 0;
    c.line(18 + o, 17 + o, 5 + o, 9 + o, side(far, "r", "R"));
    c.rect(3 + o, 8 + o, 2, 2, side(far, "s", "S"));
  },
  // The arm sweeps over and back, the leg sweeps out and down.
  reachArrows: (c) => {
    c.dots([[16, 2], [15, 2], [14, 2], [13, 2], [12, 2], [11, 3], [10, 3], [9, 4], [8, 5], [7, 6]], "a");
    c.dots([[6, 7], [6, 5], [6, 6], [7, 7], [8, 7]], "a");
    c.dots([[44, 2], [45, 2], [46, 2], [47, 2], [48, 3], [49, 4], [50, 5], [50, 6], [50, 7], [50, 8], [50, 9]], "a");
    c.dots([[48, 8], [49, 9], [50, 10], [51, 9], [52, 8]], "a");
  },
};

function frame(label, draw) {
  const c = canvas();
  draw(c);
  return { label, rows: c.rows() };
}

// Dead bug: palms press into the knees; one side holds the press while the other arm and leg
// reach out long, then back and switch sides.
const deadBug = [
  frame("START", (c) => {
    lying.mat(c);
    lying.legBent(c, true); lying.armOnKnee(c, true);
    lying.headAndTorso(c);
    lying.legBent(c, false); lying.armOnKnee(c, false);
  }),
  frame("REACH", (c) => {
    lying.mat(c);
    lying.legBent(c, true); lying.armOnKnee(c, true);
    lying.headAndTorso(c);
    lying.legLong(c, false); lying.armOverhead(c, false);
    lying.reachArrows(c);
  }),
  frame("SWITCH", (c) => {
    lying.mat(c);
    lying.legLong(c, true); lying.armOverhead(c, true);
    lying.headAndTorso(c);
    lying.legBent(c, false); lying.armOnKnee(c, false);
    lying.reachArrows(c);
  }),
];

export const MOVE_ART = {
  "dead-bug": deadBug,
};

// --- Animated loops -------------------------------------------------------------------------------
// The same rig with each limb driven by t, 0 at the start pose and 1 at full reach, so the in-between
// frames keep the limbs their length. A loop is a flat list of frames shown frameMs apart; a held pose
// is the same frame repeated.

const lerp = (a, b, t) => a + (b - a) * t;
const rad = (deg) => (deg * Math.PI) / 180;
const reach = (x, y, deg, len) => [Math.round(x + Math.cos(rad(deg)) * len), Math.round(y + Math.sin(rad(deg)) * len)];
const ease = (t) => t * t * (3 - 2 * t);

const lyingAt = {
  // The thigh swings from straight up to nearly level while the knee opens, the foot ends low and long.
  leg: (c, far, t) => {
    const o = far ? -1 : 0;
    const hip = [31 + o, 16 + o];
    const thigh = lerp(-90, -12, t), shin = lerp(0, -12, t);
    const knee = reach(...hip, thigh, 9);
    const ankle = reach(...knee, shin, 9);
    const toe = reach(...ankle, shin, 3);
    // Nearly straight, one line: two rounded segments would show a kink at the knee.
    if (Math.abs(thigh - shin) < 6) c.line(...hip, ...ankle, side(far, "n", "N"));
    else { c.line(...hip, ...knee, side(far, "n", "N")); c.line(...knee, ...ankle, side(far, "n", "N")); }
    c.line(ankle[0], ankle[1] + 1, toe[0], toe[1] + 1, side(far, "h", "H"));
  },
  // The straight arm sweeps up over the chest and back past the head.
  arm: (c, far, t) => {
    const o = far ? -1 : 0;
    const shoulder = [18 + o, 17 + o];
    const angle = lerp(-45, -150, t);
    const wrist = reach(...shoulder, angle, 13);
    const hand = reach(...shoulder, angle, 14);
    c.line(...shoulder, ...wrist, side(far, "r", "R"));
    c.rect(hand[0], hand[1], 2, 2, side(far, "s", "S"));
  },
};

// tNear and tFar: how far each side's arm and leg have reached.
const deadBugPose = (tNear, tFar) => {
  const c = canvas();
  lying.mat(c);
  lyingAt.leg(c, true, tFar); lyingAt.arm(c, true, tFar);
  lying.headAndTorso(c);
  lyingAt.leg(c, false, tNear); lyingAt.arm(c, false, tNear);
  return c.rows();
};

// Sweep 0 → 1 over `steps` frames, eased so the reach starts and lands softly.
const sweep = (steps, from, to) => Array.from({ length: steps }, (_, i) => lerp(from, to, ease((i + 1) / steps)));
const hold = (frames, t) => Array(frames).fill(t);

function deadBugLoop() {
  const out = sweep(5, 0, 1), back = sweep(5, 1, 0);
  const oneSide = [...hold(4, 0), ...out, ...hold(4, 1), ...back];
  return [
    ...oneSide.map((t) => deadBugPose(t, 0)),
    ...oneSide.map((t) => deadBugPose(0, t)),
  ];
}

export const MOVE_LOOPS = {
  "dead-bug": { frameMs: 130, frames: deadBugLoop() },
};
