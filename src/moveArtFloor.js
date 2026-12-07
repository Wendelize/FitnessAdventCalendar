// The floor moves: lying, sitting, kneeling and planking. Each pose is a function of t (0 at the
// start position, 1 at the end position); the loops in FLOOR_LOOPS play them. See moveRig.js for the
// drawing kit and moveArt.js for how the loops are used.

import {
  canvas, side, lerp, reach, sweep, hold, repLoop, alternatingLoop,
  limb, torso, hand, shift, mat, floor, head, bend, chair, wallBehind, angleOf, iso, isoFloor, isoSlab,
} from "./moveRig.js";

// A face-up head lying on the mat at the head end (left) of a body, seen in profile.
const faceUpHead = (c, [x, y]) => head(c, x, y, -90, 180);
// A foot at the end of a leg: a short 2px block pointing along deg (toes), or flat on the floor.
const foot = (c, [x, y], deg, far, len = 3) => c.line(x, y, ...reach(x, y, deg, len), side(far, "h", "H"), 2);
const flatShoe = (c, [x, y], far, dir = 1) => c.rect(dir > 0 ? x - 1 : x - 3, y + 1, 5, 2, side(far, "h", "H"));

// --- Glute bridges --------------------------------------------------------------------------------
// On the back with the knees bent and the feet flat; the hips lift until the thighs and torso make a
// straight line from the shoulders to the knees, then lower slowly.
function gluteBridgePose(t) {
  const c = canvas();
  mat(c);
  const shoulder = [18, 19];
  const hip = [Math.round(lerp(30, 31, t)), Math.round(lerp(19, 13, t))];
  const ankle = [42, 19];
  const leg = (far) => {
    const knee = bend(hip, ankle, 8, 8, -1);
    const col = side(far, "n", "N");
    limb(c, shift(hip, far), shift(knee, far), col);
    limb(c, shift(knee, far), shift(ankle, far), col);
    flatShoe(c, shift(ankle, far), far);
  };
  leg(true);
  limb(c, shift([19, 19], true), shift([27, 20], true), "R"); // arms flat on the mat
  torso(c, hip, shoulder);
  c.rect(hip[0] - 1, hip[1] - 1, 4, 4, "n");
  faceUpHead(c, [12, 19]);
  limb(c, [19, 19], [27, 20], "r");
  hand(c, [28, 20]);
  leg(false);
  return c.rows();
}

// --- Leg drops -------------------------------------------------------------------------------------
// On the back with the legs straight up; they lower together to just above the floor and lift again
// without the lower back arching. The easier version lowers one leg at a time.
function legDropsPose(tNear, tFar) {
  const c = canvas();
  mat(c);
  const hip = [30, 19], shoulder = [18, 19];
  const leg = (far, t) => {
    const deg = lerp(-90, -8, t);
    const ankle = reach(...hip, deg, 15);
    limb(c, shift(hip, far), shift(ankle, far), side(far, "n", "N"));
    foot(c, shift(ankle, far), deg - 90, far);
  };
  leg(true, tFar);
  torso(c, hip, shoulder);
  c.rect(hip[0] - 1, hip[1] - 1, 4, 4, "n");
  faceUpHead(c, [12, 19]);
  limb(c, [19, 20], [27, 20], "r"); // arms by the sides, palms pressing the mat
  hand(c, [28, 20]);
  leg(false, tNear);
  return c.rows();
}

// --- Window wiper ----------------------------------------------------------------------------------
// Isometric, from above one corner of the mat: on the back with the head up-left and the hips
// down-right, arms out wide, the raised legs sweep down toward the viewer's side like a wiper blade,
// stop short of the mat, come back up and sweep away to the other side.
function windowWiperPose(t) {
  const c = canvas();
  const p = iso(27, 13);
  isoFloor(c, p, -15, 11, -8, 7);
  // Face up: the ponytail lies on the mat beyond the crown.
  head(c, ...p(-9, 0, 3), null, 150, { tail: [p(-12, 0, 0), p(-13, 0, 0), p(-14, 1, 0)].map(([x, y]) => [x, y - 1]) });
  isoSlab(c, p, -7, 5, -3, 3, 2, "r"); // torso lying flat, up to the neck
  isoSlab(c, p, 4, 7, -3, 3, 2, "n"); // hips
  limb(c, p(-4, -3, 2), p(-4, -10, 1), "r"); hand(c, p(-4, -11, 1)); // arms out in a T, palms on the mat
  limb(c, p(-4, 3, 2), p(-4, 10, 1), "r"); hand(c, p(-4, 11, 1));
  const tilt = (75 * t * Math.PI) / 180; // from straight up; positive sweeps toward the viewer
  [-1.5, 1.5].forEach((y) => {
    const hip = [6, y, 2];
    const ankle = [hip[0], hip[1] + 13 * Math.sin(tilt), hip[2] + 13 * Math.cos(tilt)];
    limb(c, p(...hip), p(...ankle), "n");
    const [sx, sy] = p(...ankle);
    c.rect(sx - 1, sy - 1, 4, 2, "h"); // soles
  });
  return c.rows();
}
const wiperLoop = () => [...hold(2, 0), ...sweep(5, 0, 1), ...hold(2, 1), ...sweep(5, 1, 0), ...hold(2, 0), ...sweep(5, 0, -1), ...hold(2, -1), ...sweep(5, -1, 0)].map(windowWiperPose);

// --- Russian twist ---------------------------------------------------------------------------------
// Facing the viewer, sitting with the knees bent and the heels off the floor, leaning back a little;
// the hands are together and the torso turns them from one side to the other.
function russianTwistPose(t) {
  const c = canvas();
  const p = iso(25, 18);
  isoFloor(c, p, -7, 11, -6, 5);
  // Sitting facing down-right, leaning back; the twist turns the shoulders around the spine.
  const hip = [0, 0, 2], shoulderAt = [-3, 0, 10];
  const turn = (-50 * t * Math.PI) / 180; // the shoulders' turn: positive t brings the hands to the near side
  const shoulder = (s) => [shoulderAt[0] - Math.sin(turn) * 2.5 * s, Math.cos(turn) * 2.5 * s, shoulderAt[2]];
  const theta = (-60 * t * Math.PI) / 180;
  const hands = [-1 + 7 * Math.cos(theta), 7 * Math.sin(theta), 8];
  const leg = (s, far) => {
    const knee = [6, s * 2.5, 9], foot = [10, s * 2.5, 4];
    const col = side(far, "n", "N");
    limb(c, p(0, s * 1.5, 2), p(...knee), col);
    limb(c, p(...knee), p(...foot), col);
    const [fx, fy] = p(...foot);
    c.rect(fx, fy + 1, 3, 2, side(far, "h", "H"));
  };
  const arm = (s, far) => {
    const col = side(far, "r", "R");
    limb(c, p(...shoulder(s)), p(...hands), col);
  };
  // Painter's order: the far arm and leg, the body, the near leg, then the near arm and the hands.
  arm(-1, true);
  leg(-1, true);
  torso(c, p(...hip), p(...shoulderAt));
  isoSlab(c, p, -1, 2, -2, 2, 2, "n");
  head(c, ...p(-4, 0, 14), 30, -90);
  leg(1, false);
  arm(1, false);
  const [hx, hy] = p(...hands);
  c.rect(hx - 1, hy, 4, 2, "s");
  return c.rows();
}
const twistLoop = () => [...sweep(5, 0, 1), ...hold(2, 1), ...sweep(5, 1, 0), ...sweep(5, 0, -1), ...hold(2, -1), ...sweep(5, -1, 0)].map(russianTwistPose);

// --- Donkey kicks ----------------------------------------------------------------------------------
// On hands and knees, facing left; one knee stays bent while its heel presses up toward the ceiling,
// then lowers back to the floor.
function donkeyKickPose(t) {
  const c = canvas();
  floor(c);
  const shoulder = [17, 12], hip = [34, 12];
  const leg = (far, tt) => {
    const thigh = lerp(90, -20, tt), shin = thigh - 90;
    const knee = reach(...hip, thigh, 10);
    const ankle = reach(...knee, shin, 8);
    const col = side(far, "n", "N");
    limb(c, shift(hip, far), shift(knee, far), col);
    limb(c, shift(knee, far), shift(ankle, far), col);
    if (tt < 0.1) c.rect(...shift([ankle[0], ankle[1]], far), 3, 2, side(far, "h", "H"));
    else foot(c, shift(ankle, far), shin + 90, far, 2);
  };
  const arm = (far) => {
    limb(c, shift(shoulder, far), shift([shoulder[0], 22], far), side(far, "r", "R"));
    hand(c, shift([shoulder[0] - 1, 22], far), far);
  };
  leg(true, 0); arm(true);
  torso(c, hip, shoulder);
  c.rect(hip[0] - 1, hip[1] - 1, 4, 4, "n");
  head(c, 11, 12, 135, 180);
  leg(false, t); arm(false);
  return c.rows();
}

// --- Hot potato ------------------------------------------------------------------------------------
// On one side with the back against a wall, head on the lower arm; the top leg lifts along the wall,
// heel pressing lightly into it, and lowers with control.
function hotPotatoPose(t) {
  const c = canvas();
  wallBehind(c, 22);
  mat(c);
  const shoulder = [17, 19], hip = [31, 19];
  // Everything flat on the mat: the lower leg along it, the lower arm stretched out under the head.
  // The feet point at the viewer, so each shows as its toe cap.
  limb(c, [31, 20], [46, 20], "N");
  c.rect(47, 19, 3, 3, "H");
  limb(c, [15, 20], [5, 20], "R");
  hand(c, [3, 20], true);
  torso(c, hip, shoulder);
  c.rect(hip[0] - 1, hip[1] - 1, 4, 4, "n");
  // Head resting on the arm, face to the viewer; the ponytail falls behind onto the floor.
  head(c, 11, 17, null, 180, { tail: [[8, 19], [7, 20], [6, 21], [5, 21]] });
  limb(c, [18, 18], [23, 14], "r"); // top arm, elbow up and the hand resting on the hip
  limb(c, [23, 14], [28, 16], "r");
  hand(c, [29, 16]);
  const deg = lerp(0, -52, t);
  const ankle = reach(31, 18, deg, 16);
  limb(c, [31, 18], ankle, "n");
  c.rect(ankle[0] + (t < 0.05 ? 1 : 0), ankle[1] - 1, 3, 3, "h");
  return c.rows();
}

// --- Dips ------------------------------------------------------------------------------------------
// Back to a chair with the hands on its seat and the heels on the floor; the elbows bend to lower the
// hips, then press straight again.
function dipsPose(t) {
  const c = canvas();
  floor(c);
  chair(c, 33, 15, 1);
  const hands = [34, 13];
  const hip = [27, Math.round(lerp(15, 19, t))];
  const shoulder = [30, Math.round(lerp(7, 11, t))];
  const ankle = [11, 21];
  const leg = (far) => {
    const knee = bend(hip, ankle, 9, 9, 1); // knee up
    const col = side(far, "n", "N");
    limb(c, shift(hip, far), shift(knee, far), col);
    limb(c, shift(knee, far), shift(ankle, far), col);
    c.rect(...shift([ankle[0] - 2, ankle[1] + 1], far), 5, 2, side(far, "h", "H")); // heel down, toes up
  };
  const arm = (far) => {
    const elbow = bend(shoulder, hands, 6, 6, -1);
    const col = side(far, "r", "R");
    limb(c, shift(shoulder, far), shift(elbow, far), col);
    limb(c, shift(elbow, far), shift(hands, far), col);
    hand(c, shift(hands, far), far);
  };
  leg(true); arm(true);
  torso(c, hip, shoulder);
  c.rect(hip[0] - 1, hip[1] - 1, 4, 4, "n");
  const torsoDeg = angleOf(hip, shoulder);
  head(c, ...reach(...shoulder, torsoDeg, 5), 180, torsoDeg);
  leg(false); arm(false);
  return c.rows();
}

// --- Twisting back raises --------------------------------------------------------------------------
// Face down with the hands at the temples; the chest lifts a little off the floor, turns gently to
// one side at the top, lowers, and the next lift turns to the other side.
function backRaisePose(t, sideTurn) {
  const c = canvas();
  mat(c);
  const hip = [31, 20];
  const torsoDeg = lerp(180, 208, t); // past 180 is up: the chest and head lift off the mat
  const shoulder = reach(...hip, torsoDeg, 11);
  const headAt = reach(...shoulder, torsoDeg, 5);
  // The twist shows in the elbows: the one turning toward the viewer drops, the other rises.
  const twist = Math.round(2 * t) * (sideTurn === 0 ? 1 : -1);
  const leg = (far) => {
    limb(c, shift(hip, far), shift([48, 20], far), side(far, "n", "N"));
    foot(c, shift([49, 20], far), 90, far, 2);
  };
  // Hands at the temples: the upper arm reaches ahead to an elbow beside the face, the forearm
  // folds back up to the temple.
  const arm = (far) => {
    const elbow = [headAt[0] - 3, headAt[1] + 1 + (far ? -twist : twist)];
    const col = side(far, "r", "R");
    limb(c, shift(shoulder, far), shift(elbow, far), col);
    limb(c, shift(elbow, far), shift([headAt[0] - 1, headAt[1] - 3], far), col);
    hand(c, shift([headAt[0], headAt[1] - 3], far), far);
  };
  leg(true); arm(true);
  torso(c, hip, shoulder);
  c.rect(hip[0] - 1, hip[1] - 1, 4, 4, "n");
  const [hx, hy] = headAt;
  head(c, hx, hy, 90 + (torsoDeg - 180) * 0.5, torsoDeg, { tail: [[hx + 3, hy - 3], [hx + 4, hy - 3], [hx + 5, hy - 2], [hx + 6, hy - 2], [hx + 7, hy - 2]] });
  leg(false); arm(false);
  return c.rows();
}

// --- Mountain climbers -----------------------------------------------------------------------------
// From a high plank facing left, one knee drives toward the chest while the other leg stretches
// back, then they swap; the hips stay level.
function mountainClimberPose(u) {
  const c = canvas();
  floor(c);
  const shoulder = [15, 9], hip = [31, 12];
  const leg = (far, t) => {
    // t 0: leg stretched back on its toes; t 1: knee tucked under the chest.
    const knee = [Math.round(lerp(39, 22, t)), Math.round(lerp(16, 13, t))];
    const ankle = [Math.round(lerp(46, 26, t)), Math.round(lerp(20, 19, t))];
    const col = side(far, "n", "N");
    limb(c, shift(hip, far), shift(knee, far), col);
    limb(c, shift(knee, far), shift(ankle, far), col);
    c.rect(...shift([ankle[0] + 1, ankle[1] + 1], far), 2, 3, side(far, "h", "H"));
  };
  const arm = (far) => {
    limb(c, shift(shoulder, far), shift([15, 22], far), side(far, "r", "R"));
    hand(c, shift([14, 22], far), far);
  };
  leg(true, 1 - u); arm(true);
  torso(c, hip, shoulder);
  c.rect(hip[0] - 1, hip[1] - 1, 4, 4, "n");
  const bodyDeg = angleOf(shoulder, hip);
  const [hx, hy] = reach(...shoulder, bodyDeg + 180, 5);
  head(c, hx, hy, 90, bodyDeg + 180, { tail: [[hx + 3, hy - 2], [hx + 4, hy - 1], [hx + 5, hy], [hx + 6, hy], [hx + 7, hy]] });
  leg(false, u); arm(false);
  return c.rows();
}
const climberLoop = () => [...sweep(4, 0, 1), ...hold(1, 1), ...sweep(4, 1, 0), ...hold(1, 0)].map(mountainClimberPose);

// --- Push-ups ----------------------------------------------------------------------------------------
// High plank facing left, hands under the shoulders; the elbows bend to lower the chest toward the
// floor with the body in one line, then press the floor away.
function pushUpPose(t) {
  const c = canvas();
  floor(c);
  const hands = [14, 22], ankle = [46, 20];
  // The body pivots on the toes: the shoulder drops while the line from shoulder to ankle stays straight.
  const shoulder = [15, Math.round(lerp(9, 15, t))];
  const hip = [Math.round(lerp(31, 31, t)), Math.round(lerp(13, 17, t))];
  const leg = (far) => {
    limb(c, shift(hip, far), shift(ankle, far), side(far, "n", "N"));
    c.rect(...shift([ankle[0] + 1, ankle[1] + 1], far), 2, 3, side(far, "h", "H"));
  };
  const arm = (far) => {
    const elbow = bend(shoulder, hands, 7, 7, -1);
    const col = side(far, "r", "R");
    limb(c, shift(shoulder, far), shift(elbow, far), col);
    limb(c, shift(elbow, far), shift(hands, far), col);
    hand(c, shift([hands[0] - 1, hands[1]], far), far);
  };
  leg(true); arm(true);
  torso(c, hip, shoulder);
  c.rect(hip[0] - 1, hip[1] - 1, 4, 4, "n");
  const bodyDeg = angleOf(shoulder, hip);
  const [hx, hy] = reach(...shoulder, bodyDeg + 180, 5);
  head(c, hx, hy, 90, bodyDeg + 180, { tail: [[hx + 3, hy - 2], [hx + 4, hy - 1], [hx + 5, hy], [hx + 6, hy], [hx + 7, hy]] });
  leg(false); arm(false);
  return c.rows();
}

// --- Shoulder push-ups, on the floor ----------------------------------------------------------------
// The stronger version: hands on the floor with the hips piked high, head between the arms; the
// elbows bend to lower the head toward the floor, then press back up.
function pikePushUpPose(t) {
  const c = canvas();
  floor(c);
  const hands = [34, 22], ankle = [14, 21];
  // The whole body tips forward over the hands as the elbows bend, like a real pike push-up: the hips
  // come forward and down with the shoulders, the legs pivoting on the feet.
  const hip = [Math.round(lerp(24, 26, t)), Math.round(lerp(8, 10, t))];
  const shoulder = [Math.round(lerp(28, 30, t)), Math.round(lerp(13, 16, t))];
  const leg = (far) => {
    limb(c, shift(hip, far), shift(ankle, far), side(far, "n", "N"));
    flatShoe(c, shift(ankle, far), far, 1); // toes toward the hands
  };
  const arm = (far) => {
    const elbow = bend(shoulder, hands, 5, 5, 1); // elbows forward, under the shoulders, the forearms ending upright
    const col = side(far, "r", "R");
    limb(c, shift(shoulder, far), shift(elbow, far), col);
    limb(c, shift(elbow, far), shift(hands, far), col);
    hand(c, shift([hands[0] + 1, hands[1]], far), far);
  };
  leg(true); arm(true);
  torso(c, hip, shoulder);
  c.rect(hip[0] - 1, hip[1] - 1, 4, 4, "n");
  const torsoDeg = angleOf(hip, shoulder);
  const [hx, hy] = reach(...shoulder, torsoDeg + 25, 4);
  // Head hanging between the arms, face toward the feet; the ponytail hangs straight down.
  head(c, hx, hy, 160, torsoDeg + 25, { tail: [[hx + 2, hy + 3], [hx + 2, hy + 4], [hx + 1, hy + 5]] });
  leg(false); arm(false);
  return c.rows();
}

export const FLOOR_LOOPS = {
  "glute-bridges": { frameMs: 130, frames: repLoop(gluteBridgePose) },
  "leg-drops": { frameMs: 130, frames: repLoop((t) => legDropsPose(t, t)) },
  "leg-drops-single": { frameMs: 130, frames: alternatingLoop((t, s) => legDropsPose(s === 0 ? t : 0, s === 1 ? t : 0)) },
  "window-wiper": { frameMs: 130, frames: wiperLoop() },
  "russian-twist": { frameMs: 130, frames: twistLoop() },
  "donkey-kicks": { frameMs: 130, frames: repLoop(donkeyKickPose) },
  "hot-potato": { frameMs: 130, frames: repLoop(hotPotatoPose) },
  dips: { frameMs: 130, frames: repLoop(dipsPose) },
  "twisting-back-raises": { frameMs: 130, frames: alternatingLoop(backRaisePose) },
  "mountain-climbers": { frameMs: 100, frames: climberLoop() },
  "push-ups": { frameMs: 130, frames: repLoop(pushUpPose) },
  "shoulder-push-ups-floor": { frameMs: 130, frames: repLoop(pikePushUpPose) },
};
