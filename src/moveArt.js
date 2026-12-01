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
  b: "#ffd54a", // resistance band
  w: "#9ad7ff", // sweat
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

// --- Animated loops -------------------------------------------------------------------------------
// The same rig with each limb driven by t, 0 at the start pose and 1 at full reach, so the in-between
// frames keep the limbs their length. A loop is a flat list of frames shown frameMs apart; a held pose
// is the same frame repeated.

const lerp = (a, b, t) => a + (b - a) * t;
const rad = (deg) => (deg * Math.PI) / 180;
const reach = (x, y, deg, len) => [Math.round(x + Math.cos(rad(deg)) * len), Math.round(y + Math.sin(rad(deg)) * len)];
const ease = (t) => t * t * (3 - 2 * t);

// Sweep 0 → 1 over `steps` frames, eased so the reach starts and lands softly.
const sweep = (steps, from, to) => Array.from({ length: steps }, (_, i) => lerp(from, to, ease((i + 1) / steps)));
const hold = (frames, t) => Array(frames).fill(t);

// --- Joint rig for the other moves ----------------------------------------------------------------
// Joints are pixel centres. A limb is a 2px line between two joints, the torso a 4px one; both stamp
// down and right of the centre, so a limb sits centred on the torso it hangs from. A pose function
// takes t (0 at the start position, 1 at the end position) and draws arrows only on the step frames,
// so the arrowed frames and the loop in-betweens come from the same code.

const limb = (c, [x0, y0], [x1, y1], col) => c.line(x0, y0, x1, y1, col, 2);
const torso = (c, [x0, y0], [x1, y1], col = "r") => c.line(x0 - 1, y0 - 1, x1 - 1, y1 - 1, col, 4);
const hand = (c, [x, y], far) => c.rect(x, y, 2, 2, side(far, "s", "S"));
const shift = ([x, y], far) => (far ? [x - 1, y - 1] : [x, y]);
const floor = (c) => c.rect(2, 24, 52, 2, "m");

// A 5×6 head centred on (cx, cy): skin, with hair over the crown (crownDeg, where the top of the head
// points) and down the back of the head, away from where the face points. faceDeg null is a face
// turned to the viewer, which shows hair on the crown only. She has a ponytail: it is drawn first,
// behind the head, tied at the back of the crown and hanging with gravity, so it peeks out wherever
// the head is turned; on the floor (floorY) it lies flat instead. A pose that knows better (the tail
// resting on the back, say) passes its own tail pixels.
const HEAD = [".sss.", "sssss", "sssss", "sssss", "sssss", ".sss."];
function head(c, cx, cy, faceDeg, crownDeg, { far = false, floorY = 22, tail = null } = {}) {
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
function arrowHead(c, [x, y], deg) {
  const snapped = Math.round(deg / 45) * 45;
  c.px(x, y, "a");
  [-1, 1].forEach((w) => {
    const wingDeg = snapped + 180 + w * 45, diagonal = Math.round(wingDeg / 45) % 2 !== 0;
    for (let k = 1; k <= 2; k += 1) c.px(...reach(x, y, wingDeg, diagonal ? k * Math.SQRT2 : k), "a");
  });
}
function arcArrow(c, cx, cy, r, fromDeg, toDeg) {
  const steps = Math.max(2, Math.round((r * Math.abs(toDeg - fromDeg)) / 57));
  for (let i = 0; i <= steps; i += 1) c.px(...reach(cx, cy, lerp(fromDeg, toDeg, i / steps), r), "a");
  arrowHead(c, reach(cx, cy, toDeg, r), toDeg + (toDeg > fromDeg ? 90 : -90));
}
function straightArrow(c, x0, y0, x1, y1) {
  const len = Math.hypot(x1 - x0, y1 - y0), deg = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
  for (let i = 0; i <= len; i += 1) c.px(...reach(x0, y0, deg, i), "a");
  arrowHead(c, [x1, y1], deg);
}

// Sit-ups: knees bent and feet flat, arms straight; the torso curls up from the mat around the hips
// while the hands reach for the knees, then lowers.
function sitUpPose(t, arrows = false) {
  const c = canvas();
  lying.mat(c);
  const hip = [30, 19];
  const torsoDeg = lerp(180, 292, t);
  const shoulder = reach(...hip, torsoDeg, 11);
  const headAt = reach(...shoulder, torsoDeg, 5);
  const faceDeg = torsoDeg + 90;
  const armDeg = lerp(-80, 35, t);
  const legs = (far) => {
    const col = side(far, "n", "N");
    limb(c, shift([32, 19], far), shift([38, 12], far), col);
    limb(c, shift([38, 12], far), shift([44, 20], far), col);
    c.rect(...shift([44, 20], far), 4, 2, side(far, "h", "H"));
  };
  const arm = (far) => {
    limb(c, shift(shoulder, far), shift(reach(...shoulder, armDeg, 7), far), side(far, "r", "R"));
    hand(c, shift(reach(...shoulder, armDeg, 8), far), far);
  };
  legs(true); arm(true);
  torso(c, hip, shoulder);
  c.rect(hip[0] - 1, hip[1] - 1, 4, 4, "n");
  head(c, ...headAt, faceDeg, torsoDeg);
  legs(false); arm(false);
  if (arrows) arcArrow(c, hip[0], hip[1] + 1, 20, 192, 280);
  return c.rows();
}

// --- Holds -----------------------------------------------------------------------------------------
// A hold has one position, so the effort shows instead: the hips tremble (shake, in pixels) and sweat
// drops fly off the head. Each drop is a 2px tear at origin, travelling along step; its phase picks
// how far it has flown, null hides it.
const sweat = (c, [x, y], [sx, sy], phase) => {
  if (phase == null) return;
  c.px(Math.round(x + sx * phase), Math.round(y + sy * phase), "w");
  c.px(Math.round(x + sx * phase), Math.round(y + sy * phase) + 1, "w");
};

// Side plank: on one forearm with the feet stacked, facing the viewer, the free arm straight up;
// shoulder, hip and ankle held in one straight line.
function sidePlankPose({ shake = 0, drops = [1, 1] } = {}) {
  const c = canvas();
  lying.mat(c);
  const shoulder = [13, 10], ankle = [42, 20];
  const hip = [28, 15 + shake];
  const bodyDeg = (Math.atan2(hip[1] - shoulder[1], hip[0] - shoulder[0]) * 180) / Math.PI;
  limb(c, shift(hip, true), shift(ankle, true), "N");
  c.rect(41, 19, 4, 2, "H");
  torso(c, shoulder, hip);
  c.rect(hip[0] - 1, hip[1] - 1, 4, 4, "n");
  limb(c, hip, ankle, "n");
  c.rect(42, 20, 4, 2, "h");
  limb(c, shoulder, [14, 20], "r"); // supporting upper arm, elbow under the shoulder
  limb(c, [14, 20], [19, 20], "r"); // forearm flat on the mat
  hand(c, [20, 20]);
  limb(c, shoulder, [13, 3], "r"); // free arm straight up
  hand(c, [13, 1]);
  const [hx, hy] = reach(...shoulder, bodyDeg + 180, 5);
  // The ponytail hangs straight down below the tilted head.
  head(c, hx, hy, null, bodyDeg + 180, { tail: [[hx - 1, hy + 3], [hx - 1, hy + 4], [hx - 1, hy + 5], [hx - 1, hy + 6]] });
  sweat(c, [8, 2], [0, -1], drops[0]); // off the top of the head
  sweat(c, [4, 6], [-1, 0.5], drops[1]); // off the far side of the face
  return c.rows();
}

// Plank: on the forearms with the toes tucked, face down, head to heels held in one straight line.
function plankPose({ shake = 0, drops = [1, 1] } = {}) {
  const c = canvas();
  lying.mat(c);
  const shoulder = [16, 11];
  const hip = [30, 14 + shake];
  const ankle = [45, 18];
  const bodyDeg = (Math.atan2(hip[1] - shoulder[1], hip[0] - shoulder[0]) * 180) / Math.PI;
  const leg = (far) => {
    limb(c, shift(hip, far), shift(ankle, far), side(far, "n", "N"));
    c.rect(...shift([ankle[0] + 1, ankle[1] + 1], far), 2, 3, side(far, "h", "H")); // on the toes
  };
  leg(true);
  torso(c, shoulder, hip);
  c.rect(hip[0] - 1, hip[1] - 1, 4, 4, "n");
  leg(false);
  limb(c, shoulder, [16, 20], "r"); // upper arm, elbow under the shoulder
  limb(c, [16, 20], [11, 20], "r"); // forearm flat on the mat, pointing ahead
  hand(c, [9, 20]);
  const [hx, hy] = reach(...shoulder, bodyDeg + 180, 5);
  // Face down, the ponytail falls over the back of the head and rests along the upper back.
  head(c, hx, hy, 90, bodyDeg + 180, { tail: [[hx + 3, hy - 2], [hx + 4, hy - 1], [hx + 5, hy], [hx + 6, hy], [hx + 7, hy], [hx + 8, hy + 1]] });
  sweat(c, [12, 13], [0, 2], drops[0]); // off the chin, down to the hand
  sweat(c, [7, 6], [-1, -1], drops[1]); // off the forehead
  return c.rows();
}

// The hold loop (about 3 s): mostly still, one short tremor burst in the hips and a single twitch
// later, with two sweat drops on their own rhythms.
const SHAKES = [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, -1, 0, 0, 0];
function holdLoop(pose) {
  return SHAKES.map((shake, i) => {
    const first = i >= 3 && i < 7 ? i - 3 : null;
    const second = i >= 14 && i < 18 ? i - 14 : null;
    return pose({ shake, drops: [first, second] });
  });
}

// Squats: standing side-on; the hips sit back and down while the knees travel forward and the arms
// reach ahead for balance, then the person drives back up to standing.
function squatPose(t, arrows = false) {
  const c = canvas();
  floor(c);
  const ankle = [26, 22];
  const knee = reach(...ankle, lerp(-90, -60, t), 5);
  const hip = reach(...knee, lerp(-90, -168, t), 5);
  const torsoDeg = lerp(-90, -62, t);
  const shoulder = reach(...hip, torsoDeg, 5);
  const headAt = reach(...shoulder, torsoDeg, 4);
  const armDeg = lerp(62, -4, t);
  const leg = (far) => {
    const col = side(far, "n", "N");
    limb(c, shift(hip, far), shift(knee, far), col);
    limb(c, shift(knee, far), shift(ankle, far), col);
    c.rect(...shift([ankle[0] - 2, 22], far), 6, 2, side(far, "h", "H"));
  };
  const arm = (far) => {
    const wrist = reach(...shoulder, armDeg, 7);
    limb(c, shift(shoulder, far), shift(wrist, far), side(far, "r", "R"));
    hand(c, shift(reach(...shoulder, armDeg, 8), far), far);
  };
  leg(true); arm(true);
  torso(c, hip, shoulder);
  c.rect(hip[0] - 1, hip[1] - 1, 4, 3, "n");
  head(c, ...headAt, torsoDeg + 90, torsoDeg);
  leg(false); arm(false);
  if (arrows) straightArrow(c, 21, 8, 18, 14);
  return c.rows();
}

// Crab walk: facing the viewer in a shallow squat with a band above the knees, stepping sideways
// one foot at a time. feetL and feetR are the feet's x positions; liftL and liftR lift a stepping foot.
function crabPose(feetL, feetR, liftL = 0, liftR = 0, arrowDir = 0) {
  const c = canvas();
  floor(c);
  const cx = Math.round((feetL + feetR) / 2);
  const leg = (foot, lift, hipX, out) => {
    const ankle = [foot, 21 - lift];
    const knee = [Math.round(lerp(hipX, foot, 0.55)) + out, 19 - Math.round(lift / 2)];
    limb(c, [hipX, 15], knee, "n");
    limb(c, knee, ankle, "n");
    c.rect(foot - 1, ankle[1] + 1, 4, 2, "h");
    return knee;
  };
  // Arms hang a little out from the body, hands by the hips.
  limb(c, [cx - 3, 8], [cx - 5, 13], "r"); hand(c, [cx - 6, 14]);
  limb(c, [cx + 3, 8], [cx + 5, 13], "r"); hand(c, [cx + 6, 14]);
  c.rect(cx - 2, 7, 6, 7, "r"); // shirt
  c.rect(cx - 2, 14, 6, 2, "n"); // hips
  head(c, cx + 1, 4, null, -90);
  const kneeL = leg(feetL, liftL, cx - 2, -1);
  const kneeR = leg(feetR, liftR, cx + 2, 1);
  // The band sits just above the knees and stretches with the stance.
  const bandL = reach(cx - 2, 15, (Math.atan2(kneeL[1] - 15, kneeL[0] - cx + 2) * 180) / Math.PI, 3);
  const bandR = reach(cx + 2, 15, (Math.atan2(kneeR[1] - 15, kneeR[0] - cx - 2) * 180) / Math.PI, 3);
  c.rect(bandL[0], bandL[1], bandR[0] - bandL[0] + 2, 2, "b");
  if (arrowDir) straightArrow(c, cx + arrowDir * 11, 18, cx + arrowDir * 18, 18);
  return c.rows();
}

const stepFrames = (label, rows) => ({ label, rows });

const sitUps = [stepFrames("START", sitUpPose(0)), stepFrames("CURL UP", sitUpPose(1, true))];
const sidePlank = [stepFrames("HOLD", sidePlankPose())];
const plank = [stepFrames("HOLD", plankPose())];
const squats = [stepFrames("START", squatPose(0)), stepFrames("SIT BACK", squatPose(1, true))];
const crabWalk = [
  stepFrames("START", crabPose(20, 28)),
  stepFrames("STEP", crabPose(20, 36, 0, 0, 1)),
  stepFrames("FOLLOW", crabPose(28, 36, 0, 0, 1)),
];

export const MOVE_ART = {
  "dead-bug": deadBug,
  "sit-ups": sitUps,
  "side-plank": sidePlank,
  "crab-walk": crabWalk,
  squats,
  plank,
};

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

function deadBugLoop() {
  const out = sweep(5, 0, 1), back = sweep(5, 1, 0);
  const oneSide = [...hold(4, 0), ...out, ...hold(4, 1), ...back];
  return [
    ...oneSide.map((t) => deadBugPose(t, 0)),
    ...oneSide.map((t) => deadBugPose(0, t)),
  ];
}

// Out to the end position, hold, and back: a rep of a two-position move.
const repLoop = (pose) => [...hold(3, 0), ...sweep(6, 0, 1), ...hold(3, 1), ...sweep(6, 1, 0)].map((t) => pose(t));

// Two strides to the right, then two back to the left; each step is the stepping foot lifting and
// landing, then a beat with both feet down.
function crabWalkLoop() {
  const frames = [];
  const step = (fromL, fromR, toL, toR) => {
    sweep(3, 0, 1).forEach((t, i) => {
      const lift = i === 1 ? 2 : 1;
      frames.push(crabPose(Math.round(lerp(fromL, toL, t)), Math.round(lerp(fromR, toR, t)), toL !== fromL ? lift : 0, toR !== fromR ? lift : 0));
    });
    frames.push(crabPose(toL, toR));
  };
  step(16, 24, 16, 32); step(16, 32, 24, 32); step(24, 32, 24, 40); step(24, 40, 32, 40);
  step(32, 40, 24, 40); step(24, 40, 24, 32); step(24, 32, 16, 32); step(16, 32, 16, 24);
  return frames;
}

export const MOVE_LOOPS = {
  "dead-bug": { frameMs: 130, frames: deadBugLoop() },
  "sit-ups": { frameMs: 130, frames: repLoop(sitUpPose) },
  "side-plank": { frameMs: 130, frames: holdLoop(sidePlankPose) },
  "crab-walk": { frameMs: 130, frames: crabWalkLoop() },
  squats: { frameMs: 130, frames: repLoop(squatPose) },
  plank: { frameMs: 130, frames: holdLoop(plankPose) },
};
