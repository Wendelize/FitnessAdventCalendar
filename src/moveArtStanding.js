// The standing moves. Side-on figures face right (as the squats do): forward is +x. Each pose is a
// function of t (0 at the start position, 1 at the end position); the loops in STANDING_LOOPS play
// them. See moveRig.js for the drawing kit and moveArt.js for how the loops are used.

import {
  canvas, side, lerp, reach, sweep, hold, repLoop, alternatingLoop,
  limb, torso, hand, shift, floor, head, bend, chair, wallSide, angleOf,
} from "./moveRig.js";

// A flat shoe under a planted foot, toes forward (right).
const plantedShoe = (c, [x, y], far) => c.rect(...shift([x - 2, y + 1], far), 6, 2, side(far, "h", "H"));
// A shoe on a foot in the air, hanging from the ankle along deg.
const airShoe = (c, [x, y], deg, far) => c.line(x, y, ...reach(x, y, deg, 2), side(far, "h", "H"), 2);

// --- Single-leg squat ------------------------------------------------------------------------------
// Standing on one leg in front of a chair with the other leg lifted a little ahead; the hips lower
// with control toward the seat and press back up before touching it.
function singleLegSquatPose(t) {
  const c = canvas();
  floor(c);
  chair(c, 22, 18, -1); // behind her: she faces right
  const ankle = [26, 22];
  const knee = reach(...ankle, lerp(-90, -60, t), 5);
  const hip = reach(...knee, lerp(-90, -168, t), 5);
  const torsoDeg = lerp(-90, -62, t);
  const shoulder = reach(...hip, torsoDeg, 5);
  const headAt = reach(...shoulder, torsoDeg, 4);
  const armDeg = lerp(62, -4, t);
  // The free leg (far side) reaches forward, straight, lifting as the hips sink so it stays off the floor.
  const freeKnee = reach(...hip, lerp(30, 8, t), 5), freeAnkle = reach(...freeKnee, lerp(45, 15, t), 5);
  limb(c, shift(hip, true), shift(freeKnee, true), "N");
  limb(c, shift(freeKnee, true), shift(freeAnkle, true), "N");
  airShoe(c, shift(freeAnkle, true), lerp(70, 40, t), true);
  const arm = (far) => {
    limb(c, shift(shoulder, far), shift(reach(...shoulder, armDeg, 7), far), side(far, "r", "R"));
    hand(c, shift(reach(...shoulder, armDeg, 8), far), far);
  };
  arm(true);
  torso(c, hip, shoulder);
  c.rect(hip[0] - 1, hip[1] - 1, 4, 3, "n");
  head(c, ...headAt, torsoDeg + 90, torsoDeg);
  limb(c, hip, knee, "n");
  limb(c, knee, ankle, "n");
  plantedShoe(c, ankle, false);
  arm(false);
  return c.rows();
}

// --- Lunges (reverse) -------------------------------------------------------------------------------
// Start on one leg with the other knee lifted in front; that leg steps back and both knees bend to
// lower toward the floor, then the front foot pushes back up to the start.
function lungePose(t) {
  const c = canvas();
  floor(c);
  const ankle = [24, 22];
  const hip = [Math.round(lerp(24, 22, t)), Math.round(lerp(12, 16, t))];
  const knee = [Math.round(lerp(24, 26, t)), Math.round(lerp(17, 17, t))];
  // The stepping leg: knee up in front, then swinging back and down to land on its toes.
  const lift = Math.sin(Math.PI * t) * 3;
  const backKnee = [Math.round(lerp(30, 16, t)), Math.round(lerp(11, 20, t) - lift)];
  const backAnkle = [Math.round(lerp(30, 11, t)), Math.round(lerp(16, 21, t) - lift)];
  const shoulder = [hip[0], hip[1] - 5];
  limb(c, shift(hip, true), shift(backKnee, true), "N");
  limb(c, shift(backKnee, true), shift(backAnkle, true), "N");
  if (t > 0.9) c.rect(...shift([backAnkle[0] - 1, backAnkle[1] + 1], true), 2, 3, "H"); // on the toes
  else airShoe(c, shift(backAnkle, true), 80, true);
  // Hands on the hips.
  const arm = (far) => {
    const elbow = [shoulder[0] - 3, shoulder[1] + 4];
    limb(c, shift(shoulder, far), shift(elbow, far), side(far, "r", "R"));
    limb(c, shift(elbow, far), shift([hip[0], hip[1] - 1], far), side(far, "r", "R"));
  };
  arm(true);
  torso(c, hip, shoulder);
  c.rect(hip[0] - 1, hip[1] - 1, 4, 3, "n");
  head(c, shoulder[0], shoulder[1] - 4, 0, -90);
  limb(c, hip, knee, "n");
  limb(c, knee, ankle, "n");
  plantedShoe(c, ankle, false);
  arm(false);
  hand(c, [hip[0] + 1, hip[1] - 2]);
  return c.rows();
}

// --- Dragon (single-leg deadlift) ----------------------------------------------------------------
// Balanced on one leg with the other knee raised and the arms overhead; the body hinges forward from
// the hip as one line, the free leg reaching back and the arms ahead, then returns tall.
function dragonPose(t) {
  const c = canvas();
  floor(c);
  const ankle = [26, 22];
  const knee = [Math.round(lerp(26, 27, t)), 17];
  const hip = [Math.round(lerp(26, 25, t)), 12];
  const torsoDeg = lerp(-90, -8, t);
  const shoulder = reach(...hip, torsoDeg, 5);
  const headAt = reach(...shoulder, torsoDeg, 4);
  const armDeg = lerp(-100, 55, t);
  const freeKnee = reach(...hip, lerp(-30, 190, t), 5);
  const freeAnkle = reach(...freeKnee, lerp(90, 185, t), 5);
  limb(c, shift(hip, true), shift(freeKnee, true), "N");
  limb(c, shift(freeKnee, true), shift(freeAnkle, true), "N");
  airShoe(c, shift(freeAnkle, true), lerp(90, 150, t), true);
  const arm = (far) => {
    limb(c, shift(shoulder, far), shift(reach(...shoulder, armDeg, 7), far), side(far, "r", "R"));
    hand(c, shift(reach(...shoulder, armDeg, 8), far), far);
  };
  arm(true);
  torso(c, hip, shoulder);
  c.rect(hip[0] - 1, hip[1] - 1, 4, 3, "n");
  head(c, ...headAt, lerp(0, 60, t), torsoDeg);
  limb(c, hip, knee, "n");
  limb(c, knee, ankle, "n");
  plantedShoe(c, ankle, false);
  arm(false);
  return c.rows();
}

// --- Shoulder push-ups, on a wall -----------------------------------------------------------------
// Facing a wall with the hands on it at hip height and the hips folded; the elbows bend to bring the
// head toward the wall, then press it away.
function wallPushUpPose(t) {
  const c = canvas();
  floor(c);
  wallSide(c, 44);
  const hands = [42, 12];
  const ankle = [22, 22];
  const hip = [Math.round(lerp(22, 24, t)), 12];
  const knee = [Math.round((hip[0] + ankle[0]) / 2), 17]; // legs straight, leaning a little toward the wall
  const shoulder = [Math.round(lerp(31, 36, t)), Math.round(lerp(9, 10, t))];
  const torsoDeg = angleOf(hip, shoulder);
  const arm = (far) => {
    const elbow = bend(shoulder, hands, 6, 6, 1);
    const col = side(far, "r", "R");
    limb(c, shift(shoulder, far), shift(elbow, far), col);
    limb(c, shift(elbow, far), shift(hands, far), col);
    hand(c, shift(hands, far), far);
  };
  const leg = (far) => {
    limb(c, shift(hip, far), shift(knee, far), side(far, "n", "N"));
    limb(c, shift(knee, far), shift(ankle, far), side(far, "n", "N"));
    plantedShoe(c, ankle, far);
  };
  leg(true); arm(true);
  torso(c, hip, shoulder);
  c.rect(hip[0] - 1, hip[1] - 1, 4, 3, "n");
  const [hx, hy] = reach(...shoulder, torsoDeg + 15, 4);
  head(c, hx, hy, 50, torsoDeg + 15);
  leg(false); arm(false);
  return c.rows();
}

// --- Turning torso ---------------------------------------------------------------------------------
// Facing the viewer with the hands behind the head; one knee lifts and the opposite elbow turns down
// across the body to meet it, then the other side.
function turningTorsoPose(t, sideUp) {
  const c = canvas();
  floor(c);
  const cx = 28;
  const dir = sideUp === 0 ? 1 : -1; // which side the knee comes up on (screen right for 0)
  const hipY = 15;
  // The standing leg.
  limb(c, [cx - dir * 2, hipY], [cx - dir * 2, 21], "n");
  c.rect(cx - dir * 2 - 1, 22, 4, 2, "h");
  // The lifting leg: the knee rises high toward the elbow, the shin hangs.
  const knee = [cx + dir * 2 + Math.round(lerp(0, 1, t) * dir), Math.round(lerp(hipY, 8, t))];
  const ankle = [knee[0], Math.round(lerp(21, 14, t))];
  limb(c, [cx + dir * 2, hipY], knee, "n");
  limb(c, knee, ankle, "n");
  c.rect(knee[0] - 1, ankle[1] + 1, 4, 2, "h");
  c.rect(cx - 2, 7, 6, 8, "r"); // torso: it turns, it doesn't lean
  c.rect(cx - 2, 14, 6, 2, "n");
  head(c, cx + 1, 4, null, -90);
  // Arms: hands behind the head, elbows out; the elbow across from the knee turns down to meet it.
  const arm = (s) => {
    const shoulder = [cx + s * 3, 8];
    const across = s === -dir;
    const elbow = across ? [Math.round(lerp(cx + s * 7, cx + dir * 1, t)), Math.round(lerp(4, 8, t))] : [cx + s * 7, 4];
    limb(c, shoulder, elbow, "r");
    limb(c, elbow, [cx + s * 3, 2], "r");
  };
  arm(-1); arm(1);
  return c.rows();
}

// --- Pulldowns --------------------------------------------------------------------------------------
// Facing the viewer holding a towel or band overhead; the elbows pull down to the sides with the
// shoulders down and back, and the band stretches a little, then rises with control.
function pulldownPose(t) {
  const c = canvas();
  floor(c);
  const cx = 28;
  // Standing straight, feet a little apart.
  [[cx - 2, -1], [cx + 2, 1]].forEach(([x, o]) => { limb(c, [x, 15], [x + o, 21], "n"); c.rect(x + o - 1, 22, 4, 2, "h"); });
  const hands = (s) => [cx + s * Math.round(lerp(7, 6, t)), Math.round(lerp(0, 7, t))];
  const left = hands(-1), right = hands(1);
  c.rect(cx - 2, 7, 6, 8, "r"); // torso, as wide as the hips
  c.rect(cx - 2, 14, 6, 2, "n");
  head(c, cx + 1, 4, null, -90);
  [-1, 1].forEach((s) => {
    const shoulder = [cx + s * 3, 8];
    const h = s < 0 ? left : right;
    const elbow = bend(shoulder, h, 5, 5, s < 0 ? -1 : 1);
    limb(c, shoulder, elbow, "r");
    limb(c, elbow, h, "r");
    hand(c, h);
  });
  c.rect(left[0] + 1, left[1] + 1, right[0] - left[0], 1, "b"); // the band, held in front all the way down
  return c.rows();
}

// --- Worm -------------------------------------------------------------------------------------------
// From standing, the hands go down to the floor, walk forward into a plank, walk back toward the feet
// and the person stands up again. Keyframes for the joints, with the hands stepping between them.
const WORM_KEYS = [
  { hip: [14, 12], knee: [14, 17], shoulder: [14, 7], hands: [16, 14], face: 0, crown: -90, armDown: true }, // standing
  { hip: [13, 13], knee: [15, 18], shoulder: [17, 16], hands: [20, 22], face: 70, crown: -20, armDown: true }, // folded, hands by the feet
  { hip: [24, 16], knee: [19, 19], shoulder: [30, 14], hands: [33, 22], face: 70, crown: -10, armDown: false }, // plank
];
function wormPose(key, stepLift = 0) {
  const c = canvas();
  floor(c);
  const ankle = [14, 22];
  const { hip, knee, shoulder, hands, face, crown } = key;
  const torsoDeg = angleOf(hip, shoulder);
  const leg = (far) => {
    limb(c, shift(hip, far), shift(knee, far), side(far, "n", "N"));
    limb(c, shift(knee, far), shift(ankle, far), side(far, "n", "N"));
    plantedShoe(c, ankle, far);
  };
  // Straight arms throughout: the hands walk, the elbows don't bend.
  const arm = (far) => {
    const h = far ? [hands[0] + 2, hands[1] - stepLift] : hands;
    limb(c, shift(shoulder, far), shift(h, far), side(far, "r", "R"));
    hand(c, shift(h, far), far);
  };
  leg(true); arm(true);
  torso(c, hip, shoulder);
  c.rect(hip[0] - 1, hip[1] - 1, 4, 3, "n");
  const [hx, hy] = reach(...shoulder, torsoDeg, 4);
  head(c, hx, hy, face, crown);
  leg(false); arm(false);
  return c.rows();
}
const lerpKey = (a, b, t) => ({
  hip: a.hip.map((v, i) => Math.round(lerp(v, b.hip[i], t))),
  knee: a.knee.map((v, i) => Math.round(lerp(v, b.knee[i], t))),
  shoulder: a.shoulder.map((v, i) => Math.round(lerp(v, b.shoulder[i], t))),
  hands: a.hands.map((v, i) => Math.round(lerp(v, b.hands[i], t))),
  face: lerp(a.face, b.face, t),
  crown: lerp(a.crown, b.crown, t),
});
function wormLoop() {
  const [standing, folded, plank] = WORM_KEYS;
  const frames = [];
  const between = (a, b, steps, walking) => sweep(steps, 0, 1).forEach((t, i) => frames.push(wormPose(lerpKey(a, b, t), walking && i % 2 === 0 ? 2 : 0)));
  frames.push(wormPose(standing), wormPose(standing));
  between(standing, folded, 4);
  between(folded, plank, 8, true);
  frames.push(wormPose(plank), wormPose(plank));
  between(plank, folded, 8, true);
  between(folded, standing, 4);
  return frames;
}

// --- Rubber-band kicks -----------------------------------------------------------------------------
// A band around the lower calves; balanced on one leg, the other straight leg kicks forward, out to
// the side and back, each time against the band. Three loops, one per direction: the forward and
// back kicks side-on, the side kick facing the viewer, so every kick is seen square on.
// The band: a wrap around each calf, and the stretch between them.
function bandBetween(c, standCalf, kickCalf) {
  c.line(standCalf[0], standCalf[1], kickCalf[0], kickCalf[1], "b", 1);
  c.rect(standCalf[0] - 1, standCalf[1] - 1, 4, 2, "b");
  c.rect(kickCalf[0] - 1, kickCalf[1] - 1, 4, 2, "b");
}
function bandKickSidePose(deg, toe, t) {
  const c = canvas();
  floor(c);
  const hip = [26, 12], shoulder = [26, 7];
  const standAnkle = [26, 22];
  limb(c, shift(hip, true), shift([26, 17], true), "N");
  limb(c, shift([26, 17], true), shift(standAnkle, true), "N");
  plantedShoe(c, standAnkle, true);
  // Hands on the hips for balance.
  const arm = (far) => {
    limb(c, shift(shoulder, far), shift([23, 11], far), side(far, "r", "R"));
    limb(c, shift([23, 11], far), shift([25, 12], far), side(far, "r", "R"));
  };
  arm(true);
  torso(c, hip, shoulder);
  c.rect(hip[0] - 1, hip[1] - 1, 4, 3, "n");
  head(c, 26, 3, 0, -90);
  arm(false);
  const kickDeg = lerp(90, deg, t);
  const ankle = reach(...hip, kickDeg, 10);
  limb(c, hip, ankle, "n");
  airShoe(c, ankle, lerp(90, toe, t), false);
  bandBetween(c, [25, 20], reach(...hip, kickDeg, 8));
  return c.rows();
}
// Facing the viewer, the kicking leg lifts straight out to the side.
function bandKickFrontPose(t) {
  const c = canvas();
  floor(c);
  const cx = 28;
  limb(c, [cx - 2, 15], [cx - 2, 21], "n"); // standing leg
  c.rect(cx - 3, 22, 4, 2, "h");
  // Arms a little out from the body for balance, hands by the hips.
  limb(c, [cx - 3, 8], [cx - 6, 13], "r"); hand(c, [cx - 7, 14]);
  limb(c, [cx + 3, 8], [cx + 6, 13], "r"); hand(c, [cx + 7, 14]);
  c.rect(cx - 2, 7, 6, 8, "r");
  c.rect(cx - 2, 14, 6, 2, "n");
  head(c, cx + 1, 4, null, -90);
  const deg = lerp(90, 40, t);
  const ankle = reach(cx + 2, 15, deg, 7);
  limb(c, [cx + 2, 15], ankle, "n");
  c.rect(ankle[0], ankle[1] + 1, 4, 2, "h");
  bandBetween(c, [cx - 2, 20], reach(cx + 2, 15, deg, 6));
  return c.rows();
}
const kickLoop = (pose) => [...hold(2, 0), ...sweep(4, 0, 1), ...hold(3, 1), ...sweep(4, 1, 0)].map(pose);

export const STANDING_LOOPS = {
  "single-leg-squat": { frameMs: 130, frames: repLoop(singleLegSquatPose) },
  lunges: { frameMs: 130, frames: repLoop(lungePose) },
  dragon: { frameMs: 130, frames: repLoop(dragonPose) },
  "shoulder-push-ups-wall": { frameMs: 130, frames: repLoop(wallPushUpPose) },
  "turning-torso": { frameMs: 130, frames: alternatingLoop(turningTorsoPose) },
  pulldowns: { frameMs: 130, frames: repLoop(pulldownPose) },
  worm: { frameMs: 130, frames: wormLoop() },
  "rubber-band-kicks-forward": { frameMs: 130, frames: kickLoop((t) => bandKickSidePose(45, -45, t)) },
  "rubber-band-kicks-side": { frameMs: 130, frames: kickLoop(bandKickFrontPose) },
  "rubber-band-kicks-back": { frameMs: 130, frames: kickLoop((t) => bandKickSidePose(140, 50, t)) },
};
