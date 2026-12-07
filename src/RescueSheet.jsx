import { useEffect, useRef, useState } from "react";
import { hasMoveArt, PixelMoveArt } from "./MoveIllustration.jsx";
import { audioContext, beep, readSound } from "./sounds.js";
import { RepsInput } from "./WorkoutSession.jsx";
import {
  isOnTime, isRescueRepsDone, logRescueReps, rescueLogged, rescueOf, rescueTarget, setRescueFactor, setRescueReps, startRescue, undoRescueReps,
} from "./progress.js";

// Streak rescue: yesterday's workout was missed, and today is the one chance to keep the streak.
// A wheel picks one of the missed workout's moves; the person does it for as many reps as they can
// in one go and writes the count in; the Wheel of Evil multiplies it, and that many more reps are
// due before midnight, logged as they go. Today's own workout still has to be done as well. Every
// result is saved the moment it lands (see progress.js), so closing the sheet or reloading picks up
// where it left off, and neither wheel can be spun again.

const EVIL_WHEEL = [6, 7, 8, 9, 10, 11, 12]; // the multipliers the Wheel of Evil can land on
const SPIN_MS = 3800;
const TURNS = 4; // full turns before the wheel settles
const TICK_GAP_MS = 70; // the ratchet ticks no faster than this
const MOVE_COLORS = [
  { fill: "#d9363f", ink: "#fff6d6" }, { fill: "#3b79d9", ink: "#fff6d6" },
  { fill: "#e8a93b", ink: "#1a2440" }, { fill: "#47a568", ink: "#fff6d6" },
];
const EVIL_COLORS = [{ fill: "#2a1838", ink: "#ff6b6b" }, { fill: "#7a1420", ink: "#ffd54a" }, { fill: "#4a1f5c", ink: "#fff6d6" }];
const pad = (value) => String(value).padStart(2, "0");
const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// The moves the first wheel can land on: the missed workout's, holds left out (they have no reps).
export const rescueMoves = (exercises, day) => exercises.slice(0, day).filter((move) => !move.hold);

// Under the slope's rescue button: where today's rescue stands.
export function rescueNote(record, exercises, today) {
  if (!record || record.on !== today) return "SPIN THE WHEEL";
  const move = exercises[record.move - 1].name.toUpperCase();
  if (record.reps == null) return `MAX SET OF ${move}`;
  if (record.factor == null) return `${record.reps} ${move} · SPIN THE WHEEL OF EVIL`;
  if (isRescueRepsDone(record)) return "REPS DONE · NOW TODAY'S WORKOUT";
  return `${rescueLogged(record)}/${rescueTarget(record)} ${move}`;
}

// Which step the saved record has reached.
function stepOf(record) {
  if (!record) return "move";
  if (record.reps == null) return "max";
  if (record.factor == null) return "evil";
  return "work";
}

// --- the wheel ---------------------------------------------------------------------------------
// Slices run clockwise from the top; the pointer sits at the top. Spinning is driven by hand (not a
// CSS transition) so the ratchet can tick as each slice passes the pointer.

const C = 100, R = 96, INNER = 38, OUTER = 90; // viewBox centre, rim, and where the labels run
const point = (deg, r) => `${(C + r * Math.sin((deg * Math.PI) / 180)).toFixed(2)},${(C - r * Math.cos((deg * Math.PI) / 180)).toFixed(2)}`;
function slicePath(i, n) {
  if (n === 1) return `M${C},${C - R} A${R},${R} 0 1 1 ${C},${C + R} A${R},${R} 0 1 1 ${C},${C - R} Z`;
  const step = 360 / n;
  return `M${C},${C} L${point(i * step, R)} A${R},${R} 0 ${step > 180 ? 1 : 0} 1 ${point((i + 1) * step, R)} Z`;
}
// The colours take turns. Where the last slice would match the first, it borrows the second
// colour instead, so neighbours never share one (with three or more colours to pick from).
function colorOf(i, n, colors) {
  const c = i % colors.length;
  return colors[n > 1 && i === n - 1 && c === 0 ? 1 : c];
}

// A long label breaks into two lines at the space nearest its middle.
function wheelLines(label) {
  if (label.length <= 11 || !label.includes(" ")) return [label];
  const middle = label.length / 2;
  const at = [...label.matchAll(/ /g)].map((m) => m.index).reduce((best, i) => (Math.abs(i - middle) < Math.abs(best - middle) ? i : best));
  return [label.slice(0, at), label.slice(at + 1)];
}

function Wheel({ slices, target, onLanded, sound, label, colors = MOVE_COLORS, big = false, evil = false }) {
  const n = slices.length, step = 360 / n;
  const [angle, setAngle] = useState(0);
  const spun = useRef(false);

  useEffect(() => {
    if (target == null || spun.current) return undefined;
    spun.current = true;
    // Full turns, then the target slice's centre under the pointer, give or take a bit.
    const to = TURNS * 360 + 360 - (target + 0.5) * step + (Math.random() - 0.5) * step * 0.7;
    if (reducedMotion()) { setAngle(to); onLanded(target); return undefined; }
    const started = performance.now();
    let frame = 0, lastSlice = 0, lastTick = 0;
    const turn = (now) => {
      const k = Math.min(1, (now - started) / SPIN_MS);
      const a = to * (1 - (1 - k) ** 3);
      const slice = Math.floor(a / step);
      if (slice !== lastSlice && now - lastTick > TICK_GAP_MS) { lastSlice = slice; lastTick = now; if (sound) beep("tick"); }
      setAngle(a);
      if (k < 1) { frame = requestAnimationFrame(turn); return; }
      if (sound) beep("go");
      onLanded(target);
    };
    frame = requestAnimationFrame(turn);
    return () => cancelAnimationFrame(frame);
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  // Names fit on up to a dozen slices; past that the slices show the move's day number instead.
  const fontSize = big ? 18 : n <= 8 ? 8 : n <= 12 ? 7 : 6;
  const room = OUTER - INNER - 2;
  return <div className={`wheel ${evil ? "is-evil" : ""} ${target != null ? "is-spinning" : ""}`} role="img" aria-label={label}>
    <i className="wheel-pointer" aria-hidden="true"/>
    <svg viewBox="0 0 200 200" style={{ transform: `rotate(${angle}deg)` }} aria-hidden="true">
      {slices.map((slice, i) => {
        const { fill, ink } = colorOf(i, n, colors);
        const lines = n <= 12 || !slice.tag ? wheelLines(slice.label) : [slice.tag];
        const mid = n === 1 ? 0 : (i + 0.5) * step;
        // Names run out from the hub. Big labels (the multipliers) stand along the rim instead, so the
        // one that lands under the pointer reads upright: an upside-down 9 would pass for a 6.
        const place = big
          ? `rotate(${mid} ${C} ${C}) translate(${C} ${C - (INNER + OUTER) / 2 - 6})`
          : `rotate(${mid} ${C} ${C}) translate(${C} ${C - INNER}) rotate(-90)`;
        return <g key={i}>
          <path d={slicePath(i, n)} fill={fill} stroke="#0b1226" strokeWidth="2"/>
          <text fill={ink} fontSize={fontSize} textAnchor={big ? "middle" : "start"} dominantBaseline="middle" transform={place}>
            {lines.map((line, j) => <tspan key={j} x="0" y={lines.length === 1 ? 0 : (j ? 1 : -1) * fontSize * 0.7}
              textLength={line.length * fontSize * 0.8 > room ? room : undefined} lengthAdjust="spacingAndGlyphs">{line}</tspan>)}
          </text>
        </g>;
      })}
      <circle cx={C} cy={C} r={R} fill="none" stroke="#0b1226" strokeWidth="3"/>
      <circle cx={C} cy={C} r="13" fill={evil ? "#7a1420" : "#15244a"} stroke="#f6ebc9" strokeWidth="3"/>
    </svg>
  </div>;
}

// --- the sheet ---------------------------------------------------------------------------------

function MoveCard({ move, kicker, children }) {
  return <section className="player-card rescue-card">
    <span className="move-number">{kicker}</span>
    <div className={`player-art ${hasMoveArt(move.art) ? "has-frames" : ""}`}><PixelMoveArt day={move.day} art={move.art}/></div>
    <h2>{move.name}</h2>
    <p className="player-meta">{move.focus.toUpperCase()}</p>
    {children}
  </section>;
}

// Time left until local midnight, ticking every second.
const msToMidnight = () => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now; };
export function useCountdownToMidnight() {
  const [left, setLeft] = useState(msToMidnight);
  useEffect(() => {
    const id = setInterval(() => setLeft(msToMidnight()), 1000);
    return () => clearInterval(id);
  }, []);
  const s = Math.floor(left / 1000);
  return { text: `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`, urgent: s < 3600 };
}

// The deadline on the slope's rescue banner. Its own component, so only it re-renders each second.
export function MidnightCountdown() {
  const { text, urgent } = useCountdownToMidnight();
  return <b className={`hud-rescue-clock ${urgent ? "is-urgent" : ""}`} role="timer" aria-label={`${text} left until midnight`}>{text}</b>;
}

export function RescueSheet({ exercises, day, today, progress, update, openToday, close, dismiss }) {
  const saved = rescueOf(progress, day);
  const record = saved?.on === today ? saved : null; // a rescue begun on another day (preview dates) starts over
  const moves = rescueMoves(exercises, day);
  const [step, setStep] = useState(() => stepOf(record));
  const [target, setTarget] = useState(null); // the slice the wheel on screen is landing on
  const [landed, setLanded] = useState(false);
  const [reps, setReps] = useState(null); // the max set, until it's logged
  const [batch, setBatch] = useState(null); // reps about to be logged toward the target
  const [sound] = useState(readSound);
  const countdown = useCountdownToMidnight();
  const move = record ? exercises[record.move - 1] : null;
  const goal = rescueTarget(record);
  const logged = rescueLogged(record);
  const todayDone = isOnTime(progress, today);

  // Back gesture / back button: the history entry App pushed for this sheet is gone, so close.
  useEffect(() => {
    const onPopState = (event) => event.state?.sheet !== "rescue" && dismiss();
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [dismiss]);

  function spin(count) {
    audioContext(); // Browsers only allow sound after a tap: open the audio here, while we have one.
    setTarget(Math.floor(Math.random() * count));
  }
  function next(to) { setStep(to); setTarget(null); setLanded(false); }
  function landMove(index) { update((p) => startRescue(p, day, today, moves[index].day)); setLanded(true); }
  function landFactor(index) { update((p) => setRescueFactor(p, day, EVIL_WHEEL[index])); setLanded(true); }
  function logMax() { update((p) => setRescueReps(p, day, reps)); next("evil"); }
  function logBatch(count) {
    if (!count) return;
    if (logged < goal && logged + count >= goal && sound) beep("go");
    update((p) => logRescueReps(p, day, count));
    setBatch(null);
  }

  const spinButton = (count, text, note) => <button type="button" className="pixel-cta rescue-spin" onClick={() => spin(count)} disabled={target != null}>
    {target != null ? "SPINNING…" : text}<small>{note}</small>
  </button>;
  const lastBatch = record?.logged?.at(-1);

  // While reps are being logged, and until the rescue counts, a mis-tapped batch can be taken back.
  const undoFooter = <footer className="pixel-run-footer">
    <button type="button" className="is-quiet" onClick={() => update((p) => undoRescueReps(p, day))} disabled={!lastBatch}>UNDO {lastBatch ? `+${lastBatch}` : ""}</button>
    <button type="button" onClick={close}>BACK TO THE SLOPE</button>
  </footer>;
  let body, footer = <footer className="pixel-run-footer">
    <span className="stats-note">SAVED AS YOU GO</span>
    <button type="button" onClick={close}>BACK TO THE SLOPE</button>
  </footer>;

  if (step === "move") {
    body = <>
      <section className="player-finish rescue-intro">
        <span className="hero-kicker">✦ DAY {pad(day)} MISSED ✦</span>
        <h2 id="rescue-title">Rescue your streak</h2>
        <p className="finish-note">Spin for one of day {day}'s moves. Then do it for as many reps as you can without stopping.</p>
      </section>
      <Wheel slices={moves.map((m) => ({ label: m.name.toUpperCase(), tag: pad(m.day) }))} target={target} onLanded={landMove} sound={sound}
        label={`A wheel of ${moves.length} moves: ${moves.map((m) => m.name).join(", ")}`}/>
      {landed && move
        ? <MoveCard move={move} kicker="THE WHEEL SAYS">
          <p className="player-cue">{move.cue}</p>
          <button type="button" className="pixel-cta player-go" onClick={() => next("max")}>NEXT: YOUR MAX SET ▶</button>
        </MoveCard>
        : spinButton(moves.length, "SPIN THE WHEEL ▶", `${moves.length} ${moves.length === 1 ? "MOVE" : "MOVES"} ON THE WHEEL`)}
    </>;
  } else if (step === "max") {
    body = <>
      <MoveCard move={move} kicker="MAX SET"><p className="player-cue">{move.cue}</p></MoveCard>
      <section className="player-timer rescue-panel">
        <span className="player-label">AS MANY AS YOU CAN</span>
        <h2 id="rescue-title" className="rescue-heading">How many in one go?</h2>
        <p className="rescue-text">Do {move.name.toLowerCase()} without stopping. When you can't do another, write in how many you got.</p>
        <RepsInput name={move.name} value={reps} onChange={setReps}/>
        <button type="button" className="pixel-cta player-go" disabled={!reps} onClick={logMax}>LOG {reps || "–"} REPS ▶</button>
      </section>
    </>;
  } else if (step === "evil") {
    body = <>
      <section className="player-finish rescue-intro is-evil">
        <span className="hero-kicker">✦ THE WHEEL OF EVIL ✦</span>
        <h2 id="rescue-title">{record.reps} {move.name.toLowerCase()}, times…</h2>
        <p className="finish-note">It knows what you didn't do yesterday. Spin it to find out how many times {record.reps} you owe it before midnight.</p>
      </section>
      <Wheel slices={EVIL_WHEEL.map((n) => ({ label: `x${n}` }))} target={target} onLanded={landFactor} sound={sound} colors={EVIL_COLORS} big evil
        label={`The Wheel of Evil, multiplying by ${EVIL_WHEEL[0]} to ${EVIL_WHEEL.at(-1)}`}/>
      {landed && goal
        ? <section className="player-timer rescue-panel">
          <span className="player-label">THE WHEEL OF EVIL DEMANDS</span>
          <div className="player-clock rescue-sum">{record.reps}x{record.factor}</div>
          <p className="rescue-text"><b>{goal} {move.name.toLowerCase()}</b> before midnight, in as many goes as you like. And today's workout too.</p>
          <button type="button" className="pixel-cta player-go" onClick={() => next("work")}>BRING IT ON ▶</button>
        </section>
        : spinButton(EVIL_WHEEL.length, "SPIN THE WHEEL OF EVIL ▶", `IT MULTIPLIES YOUR ${record.reps}`)}
    </>;
  } else if (isRescueRepsDone(record)) {
    if (!todayDone) footer = undoFooter;
    body = todayDone
      ? <section className="player-finish">
        <span className="hero-kicker">✦ STREAK RESCUED ✦</span>
        <h2 id="rescue-title">Day {pad(day)} counts!</h2>
        <dl className="player-totals">
          <div><dt>MOVE</dt><dd>{move.name}</dd></div>
          <div><dt>REPS IN ALL</dt><dd>{record.reps + logged}</dd></div>
        </dl>
        <p className="finish-note">The Wheel of Evil is satisfied and today's workout is done: Santa is back on his skis, and the streak goes on.</p>
      </section>
      : <>
        <section className="player-finish">
          <span className="hero-kicker">✦ {goal} {move.name.toUpperCase()} DONE ✦</span>
          <h2 id="rescue-title">One more thing</h2>
          <p className="finish-note">The Wheel of Evil is satisfied. Now finish today's workout before midnight, and day {day} counts.</p>
        </section>
        <section className="player-timer rescue-panel">
          <span className="player-label">TIME LEFT TODAY</span>
          <div className={`player-clock ${countdown.urgent ? "is-urgent" : ""}`} role="timer">{countdown.text}</div>
          <button type="button" className="pixel-cta player-go" onClick={openToday}>TODAY'S WORKOUT ▶<small>DAY {pad(today)}</small></button>
        </section>
      </>;
  } else {
    const left = goal - logged;
    body = <>
      <section className="player-timer rescue-panel" aria-label="Reps toward the rescue">
        <span className="player-label">{record.reps} X {record.factor} {move.name.toUpperCase()}</span>
        <h2 id="rescue-title" className="player-clock rescue-count">{logged}<small>/{goal}</small></h2>
        <em className="player-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, (logged / goal) * 100)}%` }}/></em>
        <span className="player-label">LOG REPS AS YOU GO</span>
        <RepsInput name={move.name} value={batch} onChange={setBatch}/>
        <button type="button" className="pixel-cta player-go" disabled={!batch} onClick={() => logBatch(batch)}>+ ADD {batch || "–"}</button>
        <dl className="player-totals">
          <div><dt>REPS LEFT</dt><dd>{left}</dd></div>
          <div className={countdown.urgent ? "is-urgent" : ""}><dt>UNTIL MIDNIGHT</dt><dd role="timer">{countdown.text}</dd></div>
        </dl>
        <p className="rescue-text">{todayDone ? "Today's workout is done. Just these reps left." : "Today's workout has to be done before midnight too."}</p>
      </section>
      <MoveCard move={move} kicker="THE MOVE"><p className="player-cue">{move.cue}</p></MoveCard>
    </>;
    footer = undoFooter;
  }

  return <div className="pixel-run-backdrop" onMouseDown={(event) => event.target === event.currentTarget && close()}>
    <section className="pixel-run-window" role="dialog" aria-modal="true" aria-labelledby="rescue-title">
      <header className="pixel-run-titlebar"><span>DAY {pad(day)} · STREAK RESCUE</span><button type="button" className="pixel-run-close" onClick={close} aria-label="Close streak rescue">✕</button></header>
      <div className="pixel-run-body rescue-body">{body}</div>
      {footer}
    </section>
  </div>;
}
