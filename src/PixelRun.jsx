import { useEffect, useRef, useState } from "react";
import slope from "./assets/pixel-run-slope.png";
import { pixelRunTrail } from "./pixelRunTrail.js";
import { isMoveDone, isRescued, isWorkoutDone, movesDone, santaSpot } from "./progress.js";
import { hasMoveArt, PixelMoveArt, PixelSprite } from "./MoveIllustration.jsx";
import { Santa } from "./Santa.jsx";
import { MidnightCountdown } from "./RescueSheet.jsx";
import { Avatar, nameOf } from "./FriendsSheet.jsx";
import { WorkoutOrder, WorkoutPlayer } from "./WorkoutSession.jsx";

// Concept 08 · Pixel Ski Run: the illustrated slope is the calendar. Santa skis down it,
// one gift per day waits on the trail, and a gift opens a near-full-window workout popup.
// Everything inside .pixel-run-world is laid out in image pixels; the world is scaled to fit.

const pad = (value) => String(value).padStart(2, "0");

const GIFT_PALETTES = [
  { box: "#d9363f", lid: "#b4262e", ribbon: "#ffd966", dark: "#4f1620" },
  { box: "#3b79d9", lid: "#2a5bb0", ribbon: "#ffe28a", dark: "#172f5e" },
  { box: "#e8a93b", lid: "#c5872a", ribbon: "#d9343f", dark: "#5c3a10" },
  { box: "#47a568", lid: "#327f4b", ribbon: "#fff0b8", dark: "#1a4228" },
];

export function PixelGift({ palette, state = "closed" }) {
  const { box, lid, ribbon, dark } = palette;
  const opened = state === "opened" || state === "done";
  return <svg viewBox="0 0 14 14" aria-hidden="true" shapeRendering="crispEdges">
    {opened ? <>
      <rect x="7" y="0" width="7" height="3" fill={dark}/><rect x="8" y="1" width="5" height="1" fill={lid}/><rect x="10" y="1" width="1" height="1" fill={ribbon}/>
      <rect x="3" y="3" width="1" height="1" fill="#ffe27a"/><rect x="0" y="4" width="1" height="1" fill="#ffe27a"/><rect x="5" y="1" width="1" height="1" fill="#fff6c8"/>
      <rect x="2" y="6" width="10" height="8" fill={dark}/><rect x="3" y="7" width="8" height="1" fill="#ffe9a0"/><rect x="3" y="8" width="8" height="5" fill={box}/><rect x="6" y="8" width="2" height="5" fill={ribbon}/>
    </> : <>
      <rect x="3" y="2" width="3" height="2" fill={ribbon}/><rect x="8" y="2" width="3" height="2" fill={ribbon}/><rect x="6" y="1" width="2" height="3" fill={ribbon}/>
      <rect x="4" y="3" width="1" height="1" fill={dark} opacity=".35"/><rect x="9" y="3" width="1" height="1" fill={dark} opacity=".35"/>
      <rect x="1" y="4" width="12" height="3" fill={dark}/><rect x="2" y="5" width="10" height="1" fill={lid}/>
      <rect x="2" y="7" width="10" height="7" fill={dark}/><rect x="3" y="8" width="8" height="5" fill={box}/>
      <rect x="6" y="5" width="2" height="8" fill={ribbon}/><rect x="3" y="10" width="8" height="1" fill={ribbon} opacity=".55"/>
    </>}
    {state === "done" && <><rect x="1" y="0" width="1" height="3" fill="#ffd54a"/><rect x="0" y="1" width="3" height="1" fill="#ffd54a"/></>}
    {state === "locked" && <rect x="1" y="3" width="12" height="2" fill="#f4fbff"/>}
  </svg>;
}

// --- animated scenery -------------------------------------------------------------------------
// Sprites are pixel grids: one character per image pixel, "." is transparent. Frames sit side by
// side in one SVG and the wrapper shows one frame at a time.

const FOX = {
  palette: { o: "#e3772f", w: "#fff1dc", d: "#4a2415", k: "#1a1a1a" },
  frames: [[
    "..............d..d",
    "..............dood",
    "wo..........oooooo",
    "wwooooooooooooook.",
    ".wwooooooooooooooo",
    "..oooooooooooooo..",
    "...ooowwwwwwwoo...",
    "...dd.d.....d.dd..",
    "...d...d...d...d..",
  ], [
    "..............d..d",
    "..............dood",
    "wo..........oooooo",
    "wwooooooooooooook.",
    ".wwooooooooooooooo",
    "..oooooooooooooo..",
    "...ooowwwwwwwoo...",
    "....dd.....dd.....",
    "....dd.....dd.....",
  ]],
};

const DEER = {
  palette: { b: "#8a5a3c", d: "#5a3523", w: "#fff6ea", a: "#6b4a2e" },
  frames: [[
    ".a.a............",
    ".aaa............",
    "..dd............",
    "..ddd...........",
    "..ddbb..........",
    "...bbbbbbbbbbw..",
    "...bbbbbbbbbbbw.",
    "...bbbbbbbbbbb..",
    "....bb.....bb...",
    "....bb.....bb...",
    "....d.......d...",
    "....d.......d...",
  ], [
    "................",
    "................",
    "................",
    "....bbbbbbbbbw..",
    "...bbbbbbbbbbbw.",
    ".a.bbbbbbbbbbb..",
    ".aadd.bb.....bb.",
    "..ddd.bb.....bb.",
    "...d..d.......d.",
    "......d.......d.",
    "................",
    "................",
  ]],
};

const RABBIT = {
  palette: { w: "#b9a48c", p: "#f0a0b0", k: "#1a1a1a", t: "#fff8ee" },
  frames: [[
    "..w.w....",
    "..wpw....",
    "..www....",
    "..wwwwk..",
    "twwwwwww.",
    "twwwwwww.",
    "..ww..ww.",
  ], [
    "...w.w...",
    "...www...",
    "...wwwwk.",
    "twwwwwww.",
    "twwwwwww.",
    ".ww...ww.",
    ".........",
  ]],
};

const BIRD = {
  palette: { k: "#1c2b4b" },
  frames: [
    ["k.....k", ".k...k.", "..k.k..", "...k..."],
    [".......", ".......", "kk...kk", "..kkk.."],
    ["...k...", "..k.k..", ".k...k.", "k.....k"],
  ],
};

const gateSprite = (flag, shade) => ({
  palette: { k: "#2a2f3d", r: flag, s: shade, w: "#fff6ea" },
  frames: [[
    "krrrrr",
    "krrrrr",
    "kwwwww",
    "ksssss",
    "k.....",
    "k.....",
    "k.....",
    "k.....",
    "k.....",
    "k.....",
    "k.....",
    "k.....",
  ], [
    "krrrr.",
    "krrrrr",
    "kwwww.",
    "kssss.",
    "k.....",
    "k.....",
    "k.....",
    "k.....",
    "k.....",
    "k.....",
    "k.....",
    "k.....",
  ]],
});
const GATE_FLAGS = { red: ["#e0343f", "#9c1f2a"], blue: ["#2f7bff", "#1b4fb3"] };

const cabinSprite = (body) => ({
  palette: { k: "#1c2033", c: body, l: "#cfe8f5" },
  frames: [[
    "....k.....",
    "....k.....",
    "....k.....",
    ".kkkkkkkk.",
    "kcccccccck",
    "kcllllllck",
    "kcllllllck",
    "kcccccccck",
    "kcccccccck",
    ".kkkkkkkk.",
  ]],
});
const CABIN_COLORS = ["#c42a3a", "#3a86c8", "#7a2a3a", "#3a86c8", "#c42a3a"];

// One closed loop for the cabins: up the lower cable, across the top pylon, down the upper cable,
// and back to the start below the left edge of the picture.
function liftPath(lift) {
  const up = lift.b.slice().sort((p, q) => p[0] - q[0]);
  const down = lift.a.slice().sort((p, q) => q[0] - p[0]);
  return [...up, ...down, up[0]].map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ");
}

function Scenery({ lift, stars, windows, chimney, gates }) {
  const path = liftPath(lift);
  return <>
    {gates.map((gate, i) => <PixelSprite key={`g${i}`} sprite={gateSprite(...GATE_FLAGS[gate.color])} className="px-gate" style={{ left: gate.x, top: gate.y - 12, animationDelay: `${-(i * 0.23) % 1.1}s` }}/>)}
    {stars.map(([x, y], i) => <i className="px-star" key={`s${i}`} style={{ left: x, top: y, animationDelay: `${(i * 0.7) % 2.6}s`, animationDuration: `${2.2 + (i % 3) * 0.6}s` }}/>)}
    {[0, 1, 2].map((i) => <PixelSprite key={`b${i}`} sprite={BIRD} className="px-bird" style={{ top: 112 + i * 8, animationDelay: `${-i * 9 - 3}s` }}/>)}
    {CABIN_COLORS.map((color, i) => <PixelSprite key={`c${i}`} sprite={cabinSprite(color)} className="px-cabin" style={{ offsetPath: `path("${path}")`, animationDelay: `${-i * 13.6}s` }}/>)}
    <PixelSprite sprite={DEER} className="px-deer" style={{ left: 30, top: 380 }}/>
    <PixelSprite sprite={FOX} className="px-fox" style={{ left: 14, top: 736 }}/>
    <PixelSprite sprite={RABBIT} className="px-rabbit" style={{ left: 346, top: 806 }}/>
    {[0, 1, 2].map((i) => <i className="px-smoke" key={`m${i}`} style={{ left: chimney[0] - 1, top: chimney[1] - 4, animationDelay: `${i * 1.3}s` }}/>)}
    {windows.map(([x, y, w, h], i) => <i className="px-window" key={`w${i}`} style={{ left: x, top: y, width: w, height: h, animationDuration: `${1.6 + (i % 5) * 0.45}s`, animationDelay: `${-(i * 0.37) % 2}s` }}/>)}
  </>;
}

function Snowfall() {
  return <div className="px-snowfall" aria-hidden="true">
    {Array.from({ length: 22 }, (_, i) => <i key={i} style={{ left: `${(i * 37 + 11) % 100}%`, animationDuration: `${8 + (i * 7) % 9}s`, animationDelay: `${-(i * 1.9) % 12}s`, width: i % 4 === 0 ? 3 : 2, height: i % 4 === 0 ? 3 : 2, opacity: 0.55 + (i % 3) * 0.15 }}/>)}
  </div>;
}

// Friends who have finished today's workout wait in a row beside its gift, on the side the trail
// leaves it by (Santa pulls up on the other, and skis past them when he goes). Up to four show;
// the rest are a count. Tapping the row opens the friends sheet.
const BUDDIES_SHOWN = 4, BUDDY_STEP = 20, BUDDY_GAP = 20, EDGE = 6;
function BuddiesDone({ gift, buddies, open }) {
  if (!buddies.length) return null;
  const shown = buddies.slice(0, BUDDIES_SHOWN), more = buddies.length - shown.length;
  const width = (shown.length + (more ? 1 : 0)) * BUDDY_STEP - 2;
  let side = gift.dir === "left" ? -1 : 1;
  const edge = gift.x + side * (BUDDY_GAP + width);
  if (edge < EDGE || edge > pixelRunTrail.width - EDGE) side = -side;
  const names = shown.map((buddy) => nameOf(buddy.profile)).join(", ") + (more ? ` and ${more} more` : "");
  return <button type="button" className="px-buddies" style={{ left: side < 0 ? gift.x - BUDDY_GAP - width : gift.x + BUDDY_GAP, top: gift.y - 22 }} onClick={open} title={names}
    aria-label={`${buddies.length} ${buddies.length === 1 ? "friend has" : "friends have"} done today's workout: ${names}. Open friends`}>
    {shown.map((buddy) => <Avatar key={buddy.uid} profile={buddy.profile} done/>)}
    {more > 0 && <span className="friend-avatar px-buddies-more" aria-hidden="true">+{more}</span>}
  </button>;
}

export function PixelRun({ exercises, availableDays, progress, currentDay, openDay, streak, openStats, openFriends, friendsNote, rescue, openRescue, signIn, sheetOpen, buddiesDone = [] }) {
  const { width, height, gifts, gates, lift, stars, windows, chimney } = pixelRunTrail;
  const scrollRef = useRef(null);
  const stageRef = useRef(null);
  const todayGift = gifts[Math.min(23, Math.max(0, currentDay - 1))];
  const santa = santaSpot(progress, currentDay);
  const todayMoves = exercises.slice(0, currentDay);
  const minutes = todayMoves.reduce((sum, move) => sum + move.minutes, 0);
  const doneToday = movesDone(progress, currentDay);
  // A rescued day's gift looks done (its workout wasn't, but the day counts); its tag says so.
  const giftState = (day) => (isWorkoutDone(progress, day) ? "done" : isRescued(progress, day) ? "rescued" : progress.opened.includes(day) ? "opened" : day <= availableDays ? "closed" : "locked");

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    const fit = () => stage.style.setProperty("--s", String(stage.clientWidth / width));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [width]);

  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const scale = scroller.clientWidth / width;
    scroller.scrollTo({ top: Math.max(0, todayGift.y * scale - scroller.clientHeight * 0.45), behavior: "smooth" });
  }, [todayGift.y, width]);

  return <div className="pixel-run-screen">
    <div className="pixel-run-scroll" ref={scrollRef}>
      <div className="pixel-run-stage" ref={stageRef} style={{ aspectRatio: `${width} / ${height}` }}>
        <div className="pixel-run-world" style={{ width, height, backgroundImage: `url(${slope})` }} aria-label="The December ski run: one gift for every day">
          <Scenery lift={lift} stars={stars} windows={windows} chimney={chimney} gates={gates}/>
          <div className="pixel-run-sign" style={{ left: 230, top: 106 }} aria-hidden="true">SUMMIT<b>DAY 01</b></div>
          {gifts.map((gift, index) => {
            const { day } = gift;
            const available = day <= availableDays, state = giftState(day);
            const label = `Day ${day}, ${{ done: "completed", rescued: "streak rescued", opened: "opened", closed: "open workout", locked: "locked" }[state]}`;
            return <button key={day} type="button" disabled={!available} onClick={() => openDay(day)} aria-label={label}
              className={`pixel-run-gift ${state} ${day === currentDay ? "is-current" : ""}`} style={{ left: gift.x, top: gift.y }}>
              <PixelGift palette={GIFT_PALETTES[index % GIFT_PALETTES.length]} state={state === "rescued" ? "done" : state}/>
              <span className={`gift-num ${day === currentDay ? "today" : ""}`}>{pad(day)}{day === currentDay ? " · TODAY" : state === "rescued" ? " · RESCUED" : ""}</span>
            </button>;
          })}
          <Santa day={santa.day} crashed={santa.crashed} paused={sheetOpen}/>
          {openFriends && <BuddiesDone gift={todayGift} buddies={buddiesDone} open={openFriends}/>}
          <div className="pixel-run-sign" style={{ left: 111, top: 1224 }} aria-hidden="true">BASE LODGE<b>DAY 24</b></div>
        </div>
      </div>
    </div>
    <Snowfall/>
    <header className="pixel-run-hud">
      <div className="hud-panel">
        <b className="hud-day">DAY {pad(currentDay)}</b>
        <span className="hud-kicker">✦ WINTER QUEST ✦</span>
        <span className="hud-stats">{currentDay} {currentDay === 1 ? "MOVE" : "MOVES"} · {minutes} MIN · {doneToday}/{currentDay} DONE</span>
        <span className="hud-bar" aria-hidden="true">{gifts.map(({ day }) => <i key={day} className={`${{ done: "done", rescued: "done", opened: "open" }[giftState(day)] || ""} ${day === currentDay ? "today" : ""}`}/>)}</span>
        {rescue && <button type="button" className={`hud-signin hud-rescue ${rescue.active ? "is-active" : ""}`} onClick={openRescue}>
          <span>{rescue.active ? "RESCUE IN PROGRESS ▶" : "RESCUE YOUR STREAK ▶"}</span><MidnightCountdown/><small>DAY {pad(rescue.day)} MISSED · {rescue.note}</small>
        </button>}
        {signIn && <button type="button" className="hud-signin" onClick={signIn}>SIGN IN WITH GOOGLE ▶<small>KEEP YOUR STREAK ON ANY DEVICE</small></button>}
      </div>
      <div className="hud-buttons">
        <button type="button" className="hud-button" onClick={() => openDay(currentDay)}>TODAY'S<br/>GIFT ▶</button>
        <button type="button" className="hud-button hud-stats-button" onClick={openStats} aria-label={`Your stats: ${streak} day streak`}>STATS<small>STREAK {pad(streak)}</small></button>
        {openFriends && <button type="button" className={`hud-button hud-stats-button ${friendsNote.news ? "has-news" : ""}`} onClick={openFriends} aria-label={`Friends: ${friendsNote.text.toLowerCase()}`}>FRIENDS<small>{friendsNote.text}</small></button>}
      </div>
    </header>
  </div>;
}

// The day's sheet has three steps: the day's new move ("gift"), choosing the order ("order"), and
// exercise mode, one move at a time ("run"). The chosen order lives here, so it survives going back.
// Each step is a browser history entry (App pushes the first), so the phone's back gesture steps back.
// Moves can be set aside in the order step, to split the workout into parts done at different times
// of the day: `order` is what the next run does, `aside` the rest. A day opened with part of its
// workout done starts with the moves still to do, the done ones aside (they can be added back).
const PHASE_TITLES = { gift: "GIFT UNWRAPPED", order: "WORKOUT ORDER", run: "EXERCISE MODE" };

// `today` is the calendar day it's opened on; `rescue`, set when this is yesterday's missed day,
// swaps the sheet for its streak rescue.
export function PixelRunWorkout({ exercises, day, today = day, unwrap, progress, update, rescue, close, dismiss }) {
  const routine = exercises.slice(0, day);
  const [phase, setPhase] = useState("gift");
  const [{ order, aside }, setPlan] = useState(() => {
    const days = routine.map((move) => move.day);
    if (!movesDone(progress, day) || isWorkoutDone(progress, day)) return { order: days, aside: [] };
    return { order: days.filter((d) => !isMoveDone(progress, day, d)), aside: days.filter((d) => isMoveDone(progress, day, d)) };
  });
  const setOrder = (next) => setPlan((plan) => ({ ...plan, order: next }));
  const setAside = (moveDay) => setPlan((plan) => ({ order: plan.order.filter((d) => d !== moveDay), aside: [...plan.aside, moveDay] }));
  const bringBack = (moveDay) => setPlan((plan) => ({ order: [...plan.order, moveDay], aside: plan.aside.filter((d) => d !== moveDay) }));
  const [unwrapped, setUnwrapped] = useState(!unwrap); // the gift unwraps only the first time its day is opened
  // Exercise mode asks before leaving; the player sets this while a workout is under way.
  const confirmLeave = useRef(null);
  const closing = useRef(false); // already confirmed, so the popstate that follows mustn't ask again
  const phaseNow = useRef(phase);
  phaseNow.current = phase;
  const orderedMoves = order.map((d) => exercises[d - 1]);
  const asideMoves = aside.map((d) => exercises[d - 1]);

  function goForward(next) {
    setUnwrapped(true);
    window.history.pushState({ sheet: day, phase: next, depth: (window.history.state?.depth || 0) + 1 }, "");
    setPhase(next);
  }
  function requestClose() {
    if (confirmLeave.current && !confirmLeave.current()) return;
    closing.current = true;
    close();
  }

  useEffect(() => {
    const onPopState = (event) => {
      const state = event.state?.sheet === day ? event.state : null;
      if (phaseNow.current === "run" && state?.phase !== "run" && !closing.current && confirmLeave.current && !confirmLeave.current()) {
        // Stay in the workout: put back the entry the back gesture just left.
        window.history.pushState({ sheet: day, phase: "run", depth: (state?.depth || 0) + 1 }, "");
        return;
      }
      if (!state) { dismiss(); return; }
      setPhase(state.phase);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [day, dismiss]);

  return <div className="pixel-run-backdrop" onMouseDown={(event) => event.target === event.currentTarget && phase !== "run" && close()}>
    <section className="pixel-run-window" role="dialog" aria-modal="true" aria-labelledby="pixel-run-title">
      <header className="pixel-run-titlebar"><span>DAY {pad(day)} · {PHASE_TITLES[phase]}</span><button type="button" className="pixel-run-close" onClick={requestClose} aria-label="Close workout">✕</button></header>
      {phase === "gift" && <DayGift exercises={exercises} day={day} progress={progress} unwrap={!unwrapped} rescue={rescue} start={() => goForward("order")}/>}
      {phase === "order" && <WorkoutOrder moves={orderedMoves} aside={asideMoves} day={day} today={today} progress={progress}
        setOrder={setOrder} setAside={setAside} bringBack={bringBack} start={() => goForward("run")}/>}
      {phase === "run" && <WorkoutPlayer moves={orderedMoves} aside={asideMoves} day={day} today={today} progress={progress} update={update}
        confirmLeave={confirmLeave} close={close}/>}
    </section>
  </div>;
}

// The closed gift in two layers, so the lid (with its bow) can fly off the box.
function UnwrapGift({ palette }) {
  const { box, lid, ribbon, dark } = palette;
  return <span className="unwrap-gift">
    <svg className="unwrap-box" viewBox="0 0 14 14" aria-hidden="true" shapeRendering="crispEdges">
      <rect x="2" y="7" width="10" height="7" fill={dark}/><rect x="3" y="8" width="8" height="5" fill={box}/>
      <rect x="6" y="7" width="2" height="6" fill={ribbon}/><rect x="3" y="10" width="8" height="1" fill={ribbon} opacity=".55"/>
    </svg>
    <svg className="unwrap-lid" viewBox="0 0 14 14" aria-hidden="true" shapeRendering="crispEdges">
      <rect x="3" y="2" width="3" height="2" fill={ribbon}/><rect x="8" y="2" width="3" height="2" fill={ribbon}/><rect x="6" y="1" width="2" height="3" fill={ribbon}/>
      <rect x="4" y="3" width="1" height="1" fill={dark} opacity=".35"/><rect x="9" y="3" width="1" height="1" fill={dark} opacity=".35"/>
      <rect x="1" y="4" width="12" height="3" fill={dark}/><rect x="2" y="5" width="10" height="1" fill={lid}/><rect x="6" y="5" width="2" height="2" fill={ribbon}/>
    </svg>
  </span>;
}

// Where the sparks fly when the lid comes off: ten directions, snapped to a 4px grid.
const SPARKS = Array.from({ length: 10 }, (_, i) => {
  const angle = (i / 10) * Math.PI * 2 + 0.3, r = i % 2 ? 72 : 104;
  return [Math.round((Math.cos(angle) * r) / 4) * 4, Math.round((Math.sin(angle) * r * 0.8) / 4) * 4];
});
const UNWRAP_MS = 1800; // when the last step (the name, in styles.css) has landed
const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// The day's gift: it shakes, the lid flies off, and the new move pops out as its animation.
// It unwraps only the first time its day is opened (tap to skip); after that, and coming back from the
// order step, it's already open.
function DayGift({ exercises, day, progress, unwrap, rescue, start }) {
  const routine = exercises.slice(0, day);
  const fresh = exercises[day - 1];
  const doneCount = movesDone(progress, day);
  const [unwrapping, setUnwrapping] = useState(() => unwrap && !reducedMotion());
  useEffect(() => {
    if (!unwrapping) return undefined;
    const id = setTimeout(() => setUnwrapping(false), UNWRAP_MS);
    return () => clearTimeout(id);
  }, [unwrapping]);
  return <>
      <div className="pixel-run-body">
        <section className={`gift-stage ${unwrapping ? "is-unwrapping" : ""}`}>
          <span className="hero-kicker">{day === 1 ? "YOUR FIRST MOVE" : "NEW MOVE UNLOCKED"}</span>
          <div className="gift-reveal">
            <div className={`player-art reveal-art ${hasMoveArt(fresh.art) ? "has-frames" : ""}`} role="img" aria-label={`How to do ${fresh.name}: ${fresh.cue}`}>
              <PixelMoveArt day={fresh.day} art={fresh.art}/>
            </div>
            {unwrapping && <button type="button" className="unwrap" onClick={() => setUnwrapping(false)} aria-label="Skip the unwrapping">
              <i className="unwrap-flash"/>
              {SPARKS.map(([dx, dy], i) => <i key={i} className="unwrap-spark" style={{ "--dx": `${dx}px`, "--dy": `${dy}px` }}/>)}
              <UnwrapGift palette={GIFT_PALETTES[(day - 1) % GIFT_PALETTES.length]}/>
            </button>}
          </div>
          <h2 id="pixel-run-title">{fresh.name}</h2>
          <p className="hero-meta">{fresh.focus.toUpperCase()}</p>
        </section>
        {doneCount > 0 && doneCount < routine.length
          ? <button type="button" className="pixel-cta start-workout" onClick={start}>▶ REST OF THE WORKOUT<small>{routine.length - doneCount} {routine.length - doneCount === 1 ? "MOVE" : "MOVES"} LEFT · {doneCount} DONE EARLIER</small></button>
          : <button type="button" className="pixel-cta start-workout" onClick={start}>▶ WORKOUT<small>{routine.length} {routine.length === 1 ? "MOVE" : "MOVES"} · ONE AT A TIME</small></button>}
        {rescue && <section className="gift-missed">
          <p>Day {day} was missed. Its workout, done now, counts in your stats but not in your streak. Only a rescue keeps the streak: spin for a move, do your max set, let the Wheel of Evil multiply it, and do that many before midnight, plus today's workout.</p>
          <button type="button" className="pixel-button is-stop" onClick={rescue}>RESCUE YOUR STREAK INSTEAD ▶</button>
        </section>}
      </div>
      <footer className="pixel-run-footer">
        <div className="footer-progress"><span>{doneCount}/{routine.length} DONE</span><em><i style={{ width: `${Math.round((doneCount / routine.length) * 100)}%` }}/></em></div>
      </footer>
  </>;
}
