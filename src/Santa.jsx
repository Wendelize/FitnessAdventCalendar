import { useEffect, useRef, useState } from "react";
import { pixelRunTrail } from "./pixelRunTrail.js";
import { PixelSprite } from "./MoveIllustration.jsx";
import { readSound, skiSound } from "./sounds.js";

// Santa is the one skiing the run. He waits just short of the day's gift, and when the day's
// workout is finished he skis the trail down to the next one and waits there. A day missed
// leaves him head-first in the snow by its gift, legs kicking, until a workout gets done again.
// Which gift he is at is decided in progress.js (santaSpot); this is how he looks and moves.

const PALETTE = {
  r: "#d9333e", w: "#fff8e6", s: "#f3be9b", k: "#1c1c2a", g: "#ffd54a", e: "#47a568", p: "#3b4254",
  n: "#eef6fd", N: "#7fa8d2",
};

// Facing right; CSS flips him to face left.
const STAND = [
  "..ww..........",
  "..wwrr........",
  "....rrrrr.....",
  "....wwwwww....",
  "....ssssks....",
  "....wwwwww....",
  ".....wwww.....",
  "...rrrwwrrr...",
  "..rrrrrrrrrr..",
  ".pwrrrrrrrrwp.",
  ".p.kkkkgkkk.p.",
  ".p.rrrrrrrr.p.",
  ".p.wwwwwwww.p.",
  ".p..rr..rr..p.",
  ".p..kk..kk..p.",
  ".eeeeeeeeeee..",
];
// The front arm up, its pole left planted.
const WAVE = STAND.map((row, y) => ({
  5: "....wwwwww.w..",
  6: ".....wwww..r..",
  7: "...rrrwwrrrr..",
  9: ".pwrrrrrrrr.p.",
}[y] || row));
// Knees bent, a touch lower.
const CROUCH = ["..............", ...STAND.slice(0, 13), STAND[14], STAND[15]];

// Head-first in a drift, skis stuck in the snow either side. The legs lean left, straight, right.
const crashed = (lean) => [
  "......kk..kk......",
  "......kk..kk......",
  "......rr..rr......",
  "......rr..rr......",
  ".e....rr..rr....e.",
  "..e...rrrrrr...e..",
  "...e..wwwwww..e...",
  "....e.rrrrrr.e....",
  "...NnnnnnnnnnnN...",
  "..NnnnnnnnnnnnnN..",
  ".NnnnnnnnnnnnnnnN.",
  "NnnnnnnnnnnnnnnnnN",
  "NNNNNNNNNNNNNNNNNN",
].map((row, y) => (y > 3 ? row : shift(row, y < 2 ? lean * 2 : lean)));
function shift(row, by) {
  const blank = ".".repeat(Math.abs(by));
  return by > 0 ? (blank + row).slice(0, row.length) : (row + blank).slice(-row.length);
}

const SPRITES = {
  idle: { palette: PALETTE, frames: [STAND, WAVE] },
  ski: { palette: PALETTE, frames: [STAND, CROUCH] },
  crashed: { palette: PALETTE, frames: [crashed(-1), crashed(0), crashed(1), crashed(0)] },
};

// --- the trail as a line to ski along -----------------------------------------------------------
// Positions along it are distances from the summit, so skiing from one gift to the next is a run
// of distances through every bend between them.
const { path, gifts } = pixelRunTrail;
const marks = [0];
for (let i = 1; i < path.length; i += 1) marks.push(marks[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
const TRAIL_LENGTH = marks[marks.length - 1];

function trailPoint(distance) {
  const s = Math.max(0, Math.min(TRAIL_LENGTH, distance));
  let i = 1;
  while (i < marks.length - 1 && marks[i] < s) i += 1;
  const [ax, ay] = path[i - 1], [bx, by] = path[i];
  const t = (s - marks[i - 1]) / (marks[i] - marks[i - 1] || 1);
  return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, dir: bx < ax ? "left" : "right" };
}

// The distance along the trail of the point nearest (x, y).
function trailDistance(x, y) {
  let best = { d: Infinity, s: 0 };
  for (let i = 1; i < path.length; i += 1) {
    const [ax, ay] = path[i - 1], [bx, by] = path[i];
    const len2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / len2));
    const d = Math.hypot(ax + (bx - ax) * t - x, ay + (by - ay) * t - y);
    if (d < best.d) best = { d, s: marks[i - 1] + Math.sqrt(len2) * t };
  }
  return best.s;
}

const GIFT_DISTANCE = gifts.map((gift) => trailDistance(gift.x, gift.y));
// Gifts are 114 apart along the trail. Santa pulls up just short of a gift, on its uphill side,
// where its tag (which hangs below it) never covers him; a crash lands in the same spot.
const SHORT_OF_THE_GIFT = 36;
const SPEED = 0.07; // trail pixels per millisecond
const spotDistance = (day) => (day > gifts.length ? TRAIL_LENGTH : GIFT_DISTANCE[day - 1] - SHORT_OF_THE_GIFT);
const easeInOut = (k) => (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2);
const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// `paused` holds the skiing while a sheet covers the slope, so a finished workout's run plays once
// the slope is back in view. A move back up the slope (progress reset, a date change) just jumps.
export function Santa({ day, crashed, paused }) {
  const target = spotDistance(day);
  const [pose, setPose] = useState(() => ({ s: target, mode: crashed ? "crashed" : "idle" }));
  const poseNow = useRef(pose);
  poseNow.current = pose;

  useEffect(() => {
    if (paused) return undefined;
    const from = poseNow.current.s;
    if (crashed || target <= from || reducedMotion()) {
      setPose({ s: target, mode: crashed ? "crashed" : "idle" });
      return undefined;
    }
    const duration = Math.min(6000, Math.max(1200, (target - from) / SPEED));
    const stopSound = readSound() ? skiSound(duration) : () => {};
    const started = performance.now();
    let frame = 0;
    const step = (now) => {
      const k = Math.min(1, (now - started) / duration);
      setPose({ s: from + (target - from) * easeInOut(k), mode: k < 1 ? "ski" : "idle" });
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(frame); stopSound(); };
  }, [target, crashed, paused]);

  const { x, y, dir } = trailPoint(pose.s);
  return <PixelSprite sprite={SPRITES[pose.mode]} scale={2} className={`px-santa is-${pose.mode} face-${dir}`} style={{ left: x, top: y }}/>;
}
