import { useEffect, useRef, useState } from "react";
import slope from "./assets/pixel-run-slope.png";
import { pixelRunTrail } from "./pixelRunTrail.js";
import { MOVE_ART, MOVE_LOOPS, MOVE_PALETTE, FRAME_W, FRAME_H } from "./moveArt.js";

// Concept 08 · Pixel Ski Run: the illustrated slope is the calendar. One skier descends it,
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

export function PixelSkier() {
  return <svg viewBox="0 0 12 14" aria-hidden="true" shapeRendering="crispEdges">
    <rect x="7" y="0" width="2" height="1" fill="#fff8e6"/><rect x="3" y="1" width="5" height="2" fill="#1c2b4b"/>
    <rect x="4" y="3" width="4" height="2" fill="#f3be9b"/>
    <rect x="3" y="5" width="6" height="4" fill="#d9333e"/><rect x="1" y="6" width="2" height="1" fill="#d9333e"/><rect x="9" y="6" width="2" height="1" fill="#d9333e"/>
    <rect x="3" y="9" width="2" height="3" fill="#1c2b4b"/><rect x="6" y="9" width="2" height="3" fill="#1c2b4b"/>
    <rect x="1" y="7" width="1" height="5" fill="#3b4254"/><rect x="10" y="7" width="1" height="5" fill="#3b4254"/>
    <rect x="0" y="12" width="8" height="1" fill="#3f82d8"/><rect x="3" y="13" width="8" height="1" fill="#3f82d8"/>
  </svg>;
}

// A character grid (one char per pixel, "." transparent) as SVG rects, merging runs of a colour.
function gridRects(rows, palette, offsetX = 0, keyPrefix = "") {
  const rects = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      let run = 1;
      while (x + run < row.length && row[x + run] === ch) run += 1;
      if (ch !== ".") rects.push(<rect key={`${keyPrefix}${y}-${x}`} x={offsetX + x} y={y} width={run} height="1" fill={palette[ch]}/>);
      x += run;
    }
  });
  return rects;
}

function MoveFrame({ frame }) {
  return <svg viewBox={`0 0 ${FRAME_W} ${FRAME_H}`} aria-hidden="true" shapeRendering="crispEdges">{gridRects(frame.rows, MOVE_PALETTE)}</svg>;
}

// How to do a move: its frames in a row, from the start position to the end position.
function MoveFrames({ art, name }) {
  const frames = MOVE_ART[art];
  if (!frames) return null;
  return <ol className="move-frames" aria-label={`How to do ${name}, step by step`}>
    {frames.map((frame, i) => <li key={frame.label}><MoveFrame frame={frame}/><span>{i + 1} {frame.label}</span></li>)}
  </ol>;
}

// A move's animated loop: every frame side by side in one SVG, stepped through by CSS (px-frames).
function MoveLoop({ loop }) {
  const { frames, frameMs } = loop;
  const rects = frames.flatMap((rows, f) => gridRects(rows, MOVE_PALETTE, f * FRAME_W, `${f}-`));
  return <span className="move-loop" aria-hidden="true">
    <svg viewBox={`0 0 ${FRAME_W * frames.length} ${FRAME_H}`} shapeRendering="crispEdges"
      style={{ width: `${frames.length * 100}%`, "--frames": frames.length, "--fdur": `${(frames.length * frameMs) / 1000}s` }}>{rects}</svg>
  </span>;
}

function PixelMoveArt({ day, art }) {
  if (MOVE_LOOPS[art]) return <MoveLoop loop={MOVE_LOOPS[art]}/>;
  const frames = MOVE_ART[art];
  if (frames) return <MoveFrame frame={frames[0]}/>;
  const pose = day % 3;
  const limbs = pose === 1
    ? [[1, 4, 3, 1], [8, 4, 3, 1], [3, 9, 1, 3], [8, 9, 1, 3]]
    : pose === 2
      ? [[2, 1, 1, 4], [9, 1, 1, 4], [4, 9, 1, 3], [7, 9, 1, 3]]
      : [[1, 6, 3, 1], [8, 5, 3, 1], [4, 9, 1, 3], [7, 9, 3, 1]];
  return <svg viewBox="0 0 12 12" aria-hidden="true" shapeRendering="crispEdges">
    <rect x="2" y="11" width="8" height="1" fill="#15244a" opacity=".18"/>
    <rect x="5" y="0" width="2" height="2" fill="#f3be9b"/>
    <rect x="4" y="2" width="4" height="5" fill="#d9333e"/>
    <rect x="4" y="7" width="4" height="2" fill="#1c2b4b"/>
    {limbs.map(([x, y, w, h], i) => <rect key={i} x={x} y={y} width={w} height={h} fill={i < 2 ? "#d9333e" : "#1c2b4b"}/>)}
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

function PixelSprite({ sprite, className = "", style }) {
  const { frames, palette } = sprite;
  const h = frames[0].length, w = frames[0][0].length;
  const rects = frames.flatMap((rows, f) => gridRects(rows, palette, f * w, `${f}-`));
  return <span className={`px-sprite ${className}`} style={{ width: w, height: h, ...style }} aria-hidden="true">
    <svg viewBox={`0 0 ${w * frames.length} ${h}`} width={w * frames.length} height={h} shapeRendering="crispEdges" style={{ "--frames": frames.length }}>{rects}</svg>
  </span>;
}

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

export function PixelRun({ exercises, availableDays, openedDays, completed, currentDay, openDay }) {
  const { width, height, gifts, skier, gates, lift, stars, windows, chimney } = pixelRunTrail;
  const scrollRef = useRef(null);
  const stageRef = useRef(null);
  const rider = skier[Math.min(23, Math.max(0, currentDay - 1))];
  const todayMoves = exercises.slice(0, currentDay);
  const minutes = todayMoves.reduce((sum, move) => sum + move.minutes, 0);
  const doneToday = todayMoves.filter((move) => completed.includes(move.day)).length;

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
    scroller.scrollTo({ top: Math.max(0, rider.y * scale - scroller.clientHeight * 0.42), behavior: "smooth" });
  }, [rider.y, width]);

  return <div className="pixel-run-screen">
    <div className="pixel-run-scroll" ref={scrollRef}>
      <div className="pixel-run-stage" ref={stageRef} style={{ aspectRatio: `${width} / ${height}` }}>
        <div className="pixel-run-world" style={{ width, height, backgroundImage: `url(${slope})` }} aria-label="The December ski run: one gift for every day">
          <Scenery lift={lift} stars={stars} windows={windows} chimney={chimney} gates={gates}/>
          <div className="pixel-run-sign" style={{ left: 230, top: 106 }} aria-hidden="true">SUMMIT<b>DAY 01</b></div>
          {gifts.map((gift, index) => {
            const { day } = gift;
            const available = day <= availableDays, opened = openedDays.includes(day), done = completed.includes(day);
            const state = done ? "done" : opened ? "opened" : available ? "closed" : "locked";
            const label = `Day ${day}${done ? ", completed" : opened ? ", opened" : available ? ", open workout" : ", locked"}`;
            return <button key={day} type="button" disabled={!available} onClick={() => openDay(day)} aria-label={label}
              className={`pixel-run-gift ${state} ${day === currentDay ? "is-current" : ""}`} style={{ left: gift.x, top: gift.y }}>
              <PixelGift palette={GIFT_PALETTES[index % GIFT_PALETTES.length]} state={state}/>
              <span className={`gift-num ${day === currentDay ? "today" : ""}`}>{pad(day)}{day === currentDay && " · TODAY"}</span>
            </button>;
          })}
          <div className={`pixel-run-rider face-${rider.dir}`} style={{ left: rider.x, top: rider.y }} aria-hidden="true"><PixelSkier/></div>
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
        <span className="hud-bar" aria-hidden="true">{gifts.map(({ day }) => <i key={day} className={`${completed.includes(day) ? "done" : openedDays.includes(day) ? "open" : ""} ${day === currentDay ? "today" : ""}`}/>)}</span>
      </div>
      <button type="button" className="hud-button" onClick={() => openDay(currentDay)}>TODAY'S<br/>GIFT ▶</button>
    </header>
  </div>;
}

// The "?" next to a move's name opens its description in a small bubble. Clicking anywhere else
// or pressing Escape closes the bubble (Escape is caught here so it doesn't close the whole sheet).
function useMoveHelp() {
  const [openHelp, setOpenHelp] = useState(null);
  useEffect(() => {
    if (openHelp === null) return undefined;
    const onPointerDown = (event) => !event.target.closest(".move-help, .move-help-bubble") && setOpenHelp(null);
    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setOpenHelp(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown, true);
    return () => { document.removeEventListener("pointerdown", onPointerDown); window.removeEventListener("keydown", onKeyDown, true); };
  }, [openHelp]);
  // The bubble's arrow points at the "?" button, wherever the move name puts it.
  const toggleHelp = (day, button) => setOpenHelp((current) => (current?.day === day ? null : { day, arrowX: button.offsetLeft + button.offsetWidth / 2 - 6 }));
  return [openHelp, toggleHelp];
}

export function PixelRunWorkout({ exercises, day, completed, toggleMoveDone, close }) {
  const [openHelp, toggleHelp] = useMoveHelp();
  const routine = exercises.slice(0, day);
  const fresh = exercises[day - 1];
  const minutes = routine.reduce((sum, move) => sum + move.minutes, 0);
  const doneCount = routine.filter((move) => completed.includes(move.day)).length;
  return <div className="pixel-run-backdrop" onMouseDown={(event) => event.target === event.currentTarget && close()}>
    <section className="pixel-run-window" role="dialog" aria-modal="true" aria-labelledby="pixel-run-title">
      <header className="pixel-run-titlebar"><span>DAY {pad(day)} · GIFT UNWRAPPED</span><button type="button" className="pixel-run-close" onClick={close} aria-label="Close workout">✕</button></header>
      <div className="pixel-run-body">
        <section className="pixel-run-hero">
          <div className="hero-gift"><PixelGift palette={GIFT_PALETTES[(day - 1) % GIFT_PALETTES.length]} state="opened"/></div>
          <div>
            <span className="hero-kicker">{day === 1 ? "YOUR FIRST MOVE" : "NEW MOVE UNLOCKED"}</span>
            <h2 id="pixel-run-title">{fresh.name}</h2>
            <p className="hero-meta">{fresh.focus.toUpperCase()} · {fresh.minutes} MIN</p>
            <p className="hero-cue">{fresh.cue}</p>
          </div>
          <MoveFrames art={fresh.art} name={fresh.name}/>
        </section>
        <section className="pixel-run-list" aria-label={`Day ${day} workout`}>
          <div className="list-heading"><span>DAY {pad(day)} WORKOUT</span><b>{routine.length} {routine.length === 1 ? "MOVE" : "MOVES"} · {minutes} MIN</b></div>
          {routine.map((move) => {
            const done = completed.includes(move.day);
            return <article className={`pixel-run-move ${done ? "is-done" : ""} ${move.day === day ? "is-new" : ""}`} key={move.day}>
              <div className={`move-art ${MOVE_ART[move.art] ? "has-frames" : ""}`}><PixelMoveArt day={move.day} art={move.art}/></div>
              <div className="move-info">
                <span className="move-number">MOVE {pad(move.day)} · {move.minutes} MIN{move.day === day && <i>NEW</i>}</span>
                <h3>{move.name}<button type="button" className="move-help" aria-expanded={openHelp?.day === move.day} aria-controls={`move-help-${move.day}`}
                  onClick={(event) => toggleHelp(move.day, event.currentTarget)} aria-label={`How to do ${move.name}`}>?</button></h3>
                {openHelp?.day === move.day && <div className="move-help-bubble" id={`move-help-${move.day}`} role="note" style={{ "--arrow-x": `${openHelp.arrowX}px` }}>
                  <p>{move.cue}</p>
                  <MoveFrames art={move.art} name={move.name}/>
                </div>}
              </div>
              <button type="button" className="move-check" aria-pressed={done} onClick={() => toggleMoveDone(move.day)} aria-label={`${done ? "Unmark" : "Mark"} ${move.name} ${done ? "not done" : "done"}`}>{done ? "✓" : ""}</button>
            </article>;
          })}
        </section>
      </div>
      <footer className="pixel-run-footer">
        <div className="footer-progress"><span>{doneCount}/{routine.length} DONE</span><em><i style={{ width: `${Math.round((doneCount / routine.length) * 100)}%` }}/></em></div>
        <button type="button" onClick={close}>BACK TO THE SLOPE</button>
      </footer>
    </section>
  </div>;
}
