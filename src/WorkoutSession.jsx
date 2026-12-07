import { useEffect, useRef, useState } from "react";
import { Confetti } from "./Confetti.jsx";
import { hasMoveArt, PixelMoveArt } from "./MoveIllustration.jsx";
import { finishWorkout, isMoveDone, isWorkoutDone, lastLogged, markMoveDone, moveLog, movesDone, setReps, workoutSeconds } from "./progress.js";
import { audioContext, beep, fanfare, placeSound, readSound, shuffleSound, sortSound, writeSound } from "./sounds.js";

// Doing the day's workout: first pick the order of the moves, then exercise mode shows one move at
// a time, after a short countdown to get into position. Each move's time is tracked (there is no
// target to beat), with a short rest between moves.

const REST_MS = 20000;
const COUNTDOWN_MS = 10000;
const SWITCH_MS = 10000; // time to change sides on a one-side-at-a-time move
const pad = (value) => String(value).padStart(2, "0");
const clock = (seconds) => `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
const elapsed = (ms) => clock(Math.floor(ms / 1000));

// --- choosing the order ------------------------------------------------------------------------

function shuffled(days) {
  if (days.length < 2) return days;
  for (;;) {
    const next = days.slice();
    for (let i = next.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [next[i], next[j]] = [next[j], next[i]];
    }
    if (next.some((d, i) => d !== days[i])) return next;
  }
}

// Drag a row by its grip to a new place. Pointer events, so it works with a finger as well as a mouse.
// The row follows the pointer, the rows it passes slide aside to make room, and the list scrolls
// when the pointer nears its top or bottom edge. Positions come from offsetTop, which ignores transforms.
function useDragOrder(days, onDrop, scrollRef, listRef) {
  const rows = useRef({});
  const drag = useRef(null);
  const [dragging, setDragging] = useState(null); // the day being dragged

  function frame() {
    const d = drag.current;
    if (!d) return;
    const scroller = scrollRef.current;
    const box = scroller.getBoundingClientRect();
    if (d.y < box.top + 48) scroller.scrollTop -= 8;
    else if (d.y > box.bottom - 48) scroller.scrollTop += 8;

    const row = rows.current[d.day];
    const top = d.y - d.grabY - listRef.current.getBoundingClientRect().top; // the row's top, in list coordinates
    row.style.transform = `translateY(${top - row.offsetTop}px)`;
    const center = top + row.offsetHeight / 2;
    d.target = days.filter((day) => day !== d.day && rows.current[day].offsetTop + rows.current[day].offsetHeight / 2 < center).length;
    days.forEach((day, i) => {
      if (day === d.day) return;
      const shift = d.from < d.target && i > d.from && i <= d.target ? -row.offsetHeight
        : d.target < d.from && i >= d.target && i < d.from ? row.offsetHeight : 0;
      rows.current[day].style.transform = shift ? `translateY(${shift}px)` : "";
    });
    d.raf = requestAnimationFrame(frame);
  }

  function start(event, day) {
    if (event.button !== 0) return;
    event.preventDefault();
    if (readSound()) audioContext(); // open the audio on the press, so the drop can be heard
    const row = rows.current[day];
    const from = days.indexOf(day);
    drag.current = { day, from, target: from, y: event.clientY, grabY: event.clientY - row.getBoundingClientRect().top };
    setDragging(day);
    const onMove = (e) => { drag.current.y = e.clientY; };
    const onUp = () => {
      const d = drag.current;
      cancelAnimationFrame(d.raf);
      days.forEach((x) => { rows.current[x].style.transform = ""; });
      drag.current = null;
      setDragging(null);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      if (d.target === d.from) return;
      const next = days.filter((x) => x !== d.day);
      next.splice(d.target, 0, d.day);
      onDrop(next, d.day);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    drag.current.raf = requestAnimationFrame(frame);
  }

  return { rows, dragging, start };
}

// `aside` are the day's moves left out of this run: set aside for later (to split the workout into
// parts done at different times of the day), or done in an earlier part.
export function WorkoutOrder({ moves, aside = [], day, today = day, progress, setOrder, setAside, bringBack, start }) {
  const [moved, setMoved] = useState(null);
  const grips = useRef({});
  const scrollRef = useRef(null);
  const listRef = useRef(null);
  const days = moves.map((move) => move.day);
  const inCalendarOrder = days.every((d, i) => i === 0 || days[i - 1] < d);
  // Every change of order has its sound (if sound is on): a scramble, a run up the scale, a plip-plop.
  const play = (sound) => { if (readSound()) sound(); };
  const { rows, dragging, start: startDrag } = useDragOrder(days, (next, movedDay) => { setOrder(next); setMoved({ day: movedDay }); play(placeSound); }, scrollRef, listRef);

  // Keyboard reordering: arrow keys on a focused grip move its row, and focus stays with it.
  useEffect(() => { if (moved?.byKey) grips.current[moved.day]?.focus(); }, [moved]);
  function onGripKey(event, moveDay) {
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const from = days.indexOf(moveDay), to = from + step;
    if (to < 0 || to >= days.length) return;
    const next = days.slice();
    [next[from], next[to]] = [next[to], next[from]];
    setOrder(next);
    setMoved({ day: moveDay, byKey: true });
    play(placeSound);
  }

  function go() {
    audioContext(); // Browsers only allow sound after a tap: open the audio here, while we have one.
    start();
  }

  const later = aside.filter((m) => !isMoveDone(progress, day, m.day));
  const doneBefore = aside.filter((m) => isMoveDone(progress, day, m.day));
  const laterName = day === today ? "Later today" : "Later";
  // A row set aside: tap to put it back at the end of the order.
  const asideRow = (m, again) => <li key={m.day} className={`order-row is-aside ${again ? "is-done" : ""}`}>
    <b className="order-pos" aria-hidden="true">{again ? "✓" : "··"}</b>
    <div className="order-info">
      <h3>{m.name}</h3>
      <span>{m.focus.toUpperCase()}{m.day === day && <i>NEW</i>}</span>
    </div>
    <button type="button" className="pixel-button order-move" onClick={() => { bringBack(m.day); setMoved({ day: m.day }); play(placeSound); }}
      aria-label={`${again ? "Do" : "Add"} ${m.name} ${again ? "again in" : "back to"} this workout`}>{again ? "▲ AGAIN" : "▲ NOW"}</button>
  </li>;

  return <>
    <div className="pixel-run-body" ref={scrollRef}>
      <section className="order-intro">
        <h2 id="pixel-run-title">Your order</h2>
        <p>You'll do the moves top to bottom, one at a time. Drag them by the grip to reorder, or shuffle them. Short on time? Move some to later, and do them in a second go.</p>
        <div className="order-tools">
          <button type="button" className="pixel-button" onClick={() => { setOrder(shuffled(days)); setMoved(null); play(shuffleSound); }} disabled={days.length < 2}>SHUFFLE</button>
          <button type="button" className="pixel-button" onClick={() => { setOrder(days.slice().sort((a, b) => a - b)); setMoved(null); play(sortSound); }} disabled={inCalendarOrder}>CALENDAR ORDER</button>
        </div>
      </section>
      <ol className={`order-list ${dragging ? "is-sorting" : ""}`} ref={listRef} aria-label="Workout order">
        {moves.map((move, i) => <li key={move.day} ref={(el) => { rows.current[move.day] = el; }}
          className={`order-row ${moved?.day === move.day ? "just-moved" : ""} ${move.day === day ? "is-new" : ""} ${dragging === move.day ? "is-dragging" : ""}`}>
          <span className="order-grip" tabIndex={0} role="button" ref={(el) => { grips.current[move.day] = el; }}
            aria-label={`${move.name}, place ${i + 1} of ${moves.length}. Drag, or use the up and down arrow keys, to move it`}
            onPointerDown={(event) => startDrag(event, move.day)} onKeyDown={(event) => onGripKey(event, move.day)}/>
          <b className="order-pos">{pad(i + 1)}</b>
          <div className="order-info">
            <h3>{move.name}</h3>
            <span>{move.focus.toUpperCase()}{move.day === day && <i>NEW</i>}</span>
            <button type="button" className="pixel-button order-move" onClick={() => { setAside(move.day); setMoved(null); play(placeSound); }}
              aria-label={`Move ${move.name} to ${laterName.toLowerCase()}`}>▼ LATER</button>
          </div>
          <div className={`move-art ${hasMoveArt(move.art) ? "has-frames" : ""}`}><PixelMoveArt day={move.day} art={move.art}/></div>
        </li>)}
      </ol>
      {!moves.length && <p className="order-empty">Nothing to do in this go. Bring a move back with ▲ to start.</p>}
      {later.length > 0 && <section className="order-aside" aria-label={laterName}>
        <h2 className="stats-heading"><span>{laterName.toUpperCase()}</span><b>{later.length} {later.length === 1 ? "MOVE" : "MOVES"}</b></h2>
        {day === today && <p className="order-aside-note">Open today's gift again to do these. The workout keeps your streak if it's all done before midnight.</p>}
        <ol className="order-list stats-list">{later.map((m) => asideRow(m, false))}</ol>
      </section>}
      {doneBefore.length > 0 && <section className="order-aside" aria-label="Done earlier">
        <h2 className="stats-heading"><span>DONE EARLIER</span><b>{doneBefore.length} {doneBefore.length === 1 ? "MOVE" : "MOVES"}</b></h2>
        <ol className="order-list stats-list">{doneBefore.map((m) => asideRow(m, true))}</ol>
      </section>}
    </div>
    <button type="button" className="pixel-run-footer order-start" onClick={go} disabled={!moves.length}>
      <b>START ▶</b>
      <small>{moves.length} {moves.length === 1 ? "MOVE" : "MOVES"}{later.length
        ? ` NOW · ${later.length} LATER · ${REST_MS / 1000}S REST BETWEEN`
        : ` · ${COUNTDOWN_MS / 1000}S TO GET READY · ${REST_MS / 1000}S REST BETWEEN`}</small>
    </button>
  </>;
}

// --- exercise mode -----------------------------------------------------------------------------

// Keep the screen on while working out (the phone is usually on the floor, out of reach).
function useWakeLock(active) {
  useEffect(() => {
    if (!active || !navigator.wakeLock) return undefined;
    let lock = null, ended = false;
    const request = () => navigator.wakeLock.request("screen")
      .then((l) => { if (ended) l.release(); else lock = l; })
      .catch(() => {});
    const onVisible = () => document.visibilityState === "visible" && request();
    request();
    document.addEventListener("visibilitychange", onVisible);
    return () => { ended = true; document.removeEventListener("visibilitychange", onVisible); lock?.release().catch(() => {}); };
  }, [active]);
}

// `today` is the calendar day this is happening on: a day's routine done after its own day is
// caught up (it counts in the stats), but doesn't keep the streak.
// `aside` are the day's moves left out of this run (see WorkoutOrder). A workout can be done in
// parts: unless it was all done before this run, the run's time adds to the earlier parts'.
export function WorkoutPlayer({ moves, aside = [], day, today = day, progress, update, confirmLeave, close }) {
  const late = day < today;
  const [redo] = useState(() => isWorkoutDone(progress, day)); // done before this run: its time replaces the old one
  const [index, setIndex] = useState(0);
  // The workout opens on a countdown to the first move: a rest, but one that doesn't count as workout time.
  const [starting, setStarting] = useState(true);
  const [resting, setResting] = useState(true);
  // ms on the current move (on a one-side move: the side being done), ms in all, ms of rest left and
  // how long this rest was (for its bar), and ms the first side took, once switched.
  const [time, setTime] = useState({ move: 0, total: 0, rest: COUNTDOWN_MS, restLength: COUNTDOWN_MS, firstSide: 0 });
  const [moveTimes, setMoveTimes] = useState({}); // day -> ms spent on it
  const [sideTimes, setSideTimes] = useState({}); // day -> { right, left } ms, on a one-side move
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState(false);
  const [sound, setSound] = useState(readSound);
  // A one-side-at-a-time move is done right side first, then left: 0 on the first side, 1 during the
  // short countdown to change over (no rest, the clock restarts for the second side), 2 on the second.
  const [sideStage, setSideStage] = useState(0);
  // For a move with variants (an easier or harder way), the one picked, by day; the first by default.
  const [variants, setVariants] = useState({});
  useWakeLock(!finished);

  const move = moves[index];
  const next = moves[index + 1];
  const variant = variants[move.day] || 0;
  const art = move.variants ? move.variants[variant][1] : move.art;
  const arts = move.arts || [art]; // a move in several parts shows them all
  const secondSide = sideStage > 0, switching = sideStage === 1;
  const sideName = move.sides ? `${secondSide ? "LEFT" : "RIGHT"} ${move.sides.toUpperCase()}` : null;
  // A rest (not the opening countdown) always follows finishing the move before it: its reps can be logged now.
  const justDone = resting && !starting ? moves[index - 1] : null;
  const restSeconds = Math.max(0, Math.ceil(time.rest / 1000));
  const isDone = (moveDay) => isMoveDone(progress, day, moveDay);
  const doneCount = moves.filter((m) => isDone(m.day)).length;
  // What a move came to last time it was done, in an earlier day's workout: its reps (per leg or side,
  // on a one-side move), or for a hold, how long. A one-side hold gives both sides, or with `side`
  // ("right" or "left") just that one; a log from before sides were timed apart has only the total.
  const lastTime = (m, side) => {
    const perSide = m.hold && m.sides ? lastLogged(progress, day, m.day, "sideSeconds") : null;
    if (perSide) {
      return side ? `${clock(perSide[side])} HELD, ${side.toUpperCase()} ${m.sides.toUpperCase()}`
        : `L ${clock(perSide.left)} + R ${clock(perSide.right)}`;
    }
    const value = lastLogged(progress, day, m.day, m.hold ? "seconds" : "reps");
    if (value == null) return null;
    if (m.hold) return `${clock(value)} HELD${m.sides ? `, BOTH ${m.sides.toUpperCase()}S` : ""}`;
    return `${value} ${value === 1 ? "REP" : "REPS"}${m.sides ? ` PER ${m.sides.toUpperCase()}` : ""}`;
  };
  const currentLast = lastTime(move, move.sides ? (secondSide ? "left" : "right") : undefined);
  const repsUnit = (m) => (m.sides ? `REPS PER ${m.sides.toUpperCase()}` : "REPS");

  // The clocks run on real elapsed time, so a throttled background tab or a locked phone keeps counting.
  // A rest or the side-switch countdown counts down; a move counts up.
  useEffect(() => {
    if (paused || finished) return undefined;
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now(), dt = now - last;
      last = now;
      setTime((t) => (resting || switching
        ? { ...t, total: starting ? t.total : t.total + dt, rest: t.rest - dt }
        : { ...t, total: t.total + dt, move: t.move + dt }));
    }, 200);
    return () => clearInterval(id);
  }, [paused, finished, resting, starting, switching]);

  // Leave the current move, keeping its time (both sides of a one-side move, apart and together), and
  // go to another one (picking up its earlier time, if any: on a one-side move, its first side's).
  // Leaving a one-side move before the switch keeps the other side's time from an earlier visit.
  function goTo(target, { rest = false } = {}) {
    const kept = { ...moveTimes, [move.day]: time.move + time.firstSide };
    let sides = sideTimes;
    if (move.sides) {
      const both = secondSide ? { right: time.firstSide, left: time.move } : { right: time.move, left: sideTimes[move.day]?.left || 0 };
      sides = { ...sideTimes, [move.day]: both };
      kept[move.day] = both.right + both.left;
      setSideTimes(sides);
    }
    setMoveTimes(kept);
    if (target >= moves.length) { finish(kept, sides); return; }
    const to = Math.max(0, target), toMove = moves[to];
    setIndex(to);
    setStarting(false);
    setResting(rest);
    setSideStage(0);
    setTime((t) => ({ ...t, move: (toMove.sides ? sides[toMove.day]?.right : kept[toMove.day]) || 0, rest: REST_MS, restLength: REST_MS, firstSide: 0 }));
  }
  // The end of the workout: its time, and each move's (each side's too), go into the day's log (if any move got done).
  function finish(kept, sides) {
    const seconds = (ms) => Math.round(ms / 1000);
    const moveSeconds = Object.fromEntries(Object.entries(kept).map(([d, ms]) => [d, seconds(ms)]));
    const sideSeconds = Object.fromEntries(Object.entries(sides).map(([d, { right, left }]) => [d, { right: seconds(right), left: seconds(left) }]));
    Object.entries(sideSeconds).forEach(([d, { right, left }]) => { moveSeconds[d] = right + left; }); // so the sides add up to the total
    update((p) => (movesDone(p, day) ? finishWorkout(p, day, Math.max(1, Math.round(time.total / 1000)), moveSeconds, sideSeconds, { add: !redo }) : p));
    setFinished(true);
  }
  // The big button: on a one-side move it first starts the change of sides (the first side's time is
  // set aside and the clock restarts for the second), then finishes.
  function completeMove() {
    if (move.sides && !secondSide) {
      setSideStage(1);
      setTime((t) => ({ ...t, firstSide: t.move, move: 0, rest: SWITCH_MS, restLength: SWITCH_MS }));
      return;
    }
    update((p) => markMoveDone(p, day, move.day, today));
    goTo(index + 1, { rest: true });
  }
  function endRest() {
    setStarting(false);
    setResting(false);
    if (switching) setSideStage(2);
    setTime((t) => ({ ...t, rest: 0 }));
  }

  // Rest (the opening countdown, or the side switch) is over: the move starts by itself.
  useEffect(() => {
    if (!(resting || switching) || finished || time.rest > 0) return;
    if (sound) beep("go");
    endRest();
  }); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (sound && (resting || switching) && !paused && restSeconds > 0 && restSeconds <= 3) beep("count");
  }, [restSeconds]); // eslint-disable-line react-hooks/exhaustive-deps

  // A workout with something done in it ends on a fanfare (and confetti, below).
  const celebrate = finished && doneCount > 0;
  useEffect(() => { if (celebrate && sound) fanfare(); }, [celebrate]); // eslint-disable-line react-hooks/exhaustive-deps

  // Leaving mid-workout (back gesture, Escape, or the close button) asks first.
  const leaveOk = () => finished || time.total < 5000 || window.confirm("End this workout? Moves you finished stay ticked off.");
  useEffect(() => {
    confirmLeave.current = leaveOk;
    return () => { confirmLeave.current = null; };
  });
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === " " && !finished && !event.target.closest("button, input")) {
        event.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  });

  function toggleSound() {
    const on = !sound;
    setSound(on);
    writeSound(on);
    if (on) audioContext();
  }

  if (finished) {
    // Moves of the day still to do: set aside for later, or skipped in this run.
    const left = [...moves, ...aside].filter((m) => !isDone(m.day));
    const allDone = !left.length;
    return <>
      {celebrate && <Confetti/>}
      <div className="pixel-run-body player-body">
        <section className="player-finish">
          <span className="hero-kicker">✦ DAY {pad(day)} {!allDone ? `· ${left.length} LEFT` : late ? "CAUGHT UP" : "COMPLETE"} ✦</span>
          <h2 id="pixel-run-title">{allDone ? "Workout done!" : doneCount ? "Part done!" : "Workout ended"}</h2>
          <dl className="player-totals">
            {/* The last part of a split workout shows the parts' time added up (as saved). */}
            <div><dt>{allDone || !doneCount ? "TOTAL TIME" : "THIS PART"}</dt><dd>{allDone && !redo && workoutSeconds(progress, day) ? clock(workoutSeconds(progress, day)) : elapsed(time.total)}</dd></div>
            <div><dt>MOVES DONE</dt><dd>{doneCount}/{moves.length}</dd></div>
          </dl>
          {!allDone && <p className="finish-note">Still to do{day === today ? " today" : ""}: {left.map((m) => m.name).join(", ")}. Open day {day}'s gift again when you're ready{day === today ? ", before midnight to keep your streak" : ""}.</p>}
          {allDone && late && doneCount > 0 && <p className="finish-note">Caught up after its day: it counts in your stats, but only a streak rescue keeps the streak.</p>}
          {doneCount > 0 && <p className="finish-note">How many reps did you do? Log them below, they add up in your stats.
            {moves.some((m) => m.sides && !m.hold && isDone(m.day)) && " On a move done one leg or side at a time, count one side: the other is taken to have had as many."}</p>}
        </section>
        <ol className="order-list finish-list">
          {moves.map((m, i) => {
            const done = isDone(m.day), last = lastTime(m), sides = sideTimes[m.day];
            // A one-side hold shows each side's time, left + right; anything else its time in all.
            const took = m.hold && sides ? ` · L ${elapsed(sides.left)} + R ${elapsed(sides.right)}`
              : moveTimes[m.day] >= 1000 ? ` · ${elapsed(moveTimes[m.day])}` : "";
            return <li key={m.day} className={`order-row ${done ? "is-done" : "is-skipped"}`}>
              <b className="order-pos">{pad(i + 1)}</b>
              <div className="order-info"><h3>{m.name}</h3><span>{done ? (m.hold ? "HELD" : "DONE") : "SKIPPED"}{took}</span>
                {last && <small className="finish-last">LAST TIME · {last}</small>}
                {done && !m.hold && <RepsInput name={m.name} unit={repsUnit(m)} value={moveLog(progress, day, m.day)?.reps ?? null} onChange={(reps) => update((p) => setReps(p, day, m.day, reps))}/>}
              </div>
              <b className="finish-mark" aria-hidden="true">{done ? "✓" : "–"}</b>
            </li>;
          })}
        </ol>
      </div>
      <footer className="pixel-run-footer">
        <button type="button" onClick={close}>BACK TO THE SLOPE</button>
      </footer>
    </>;
  }

  // The big button in the timer panel moves the workout on; pause sits in the footer.
  const pauseButton = <button type="button" className="player-pause" aria-pressed={paused} onClick={() => setPaused((p) => !p)}>{paused ? "▶ RESUME" : "❚❚ PAUSE"}</button>;

  return <>
    <div className={`pixel-run-body player-body ${paused ? "is-paused" : ""} ${resting ? "is-resting" : ""}`}>
      <ol className="player-steps" aria-label={`Move ${index + 1} of ${moves.length}`}>
        {moves.map((m, i) => <li key={m.day} className={`${isDone(m.day) ? "done" : ""} ${i === index ? "current" : ""}`} title={m.name}/>)}
      </ol>
      <div className="player-layout">
        <section className="player-card">
          <div className="player-top">
            <span className="move-number">{starting ? "FIRST UP · " : resting ? "UP NEXT · " : ""}MOVE {index + 1} / {moves.length}{move.day === day && <i>NEW</i>}</span>
            <button type="button" className="player-sound" aria-pressed={sound} onClick={toggleSound}>{sound ? "♪ SOUND ON" : "♪ SOUND OFF"}</button>
          </div>
          <div className={`player-art ${hasMoveArt(art) ? "has-frames" : ""} ${arts.length > 1 ? "has-many" : ""}`}>
            {arts.map((a) => <PixelMoveArt key={a} day={move.day} art={a} mirror={secondSide} paused={paused}/>)}
          </div>
          {move.variants && <div className="player-variants" role="group" aria-label={`How to do ${move.name}`}>
            {move.variants.map(([label], i) => <button key={label} type="button" className="pixel-button" aria-pressed={i === variant}
              onClick={() => setVariants((v) => ({ ...v, [move.day]: i }))}>{label}</button>)}
          </div>}
          <h2 id="pixel-run-title">{move.name}{sideName && !resting && <i className="player-side">{sideName}</i>}</h2>
          <p className="player-meta">{move.focus.toUpperCase()}{currentLast && <> · <b>LAST TIME {currentLast}</b></>}</p>
          <p className="player-cue">{move.cue}</p>
        </section>
        {resting
          ? <section className="player-timer" aria-label={starting ? "Get ready" : "Rest"}>
            <span className="player-label">{paused ? "PAUSED" : starting ? "GET READY" : "REST"}</span>
            <div className="player-clock" role="timer" aria-label={starting ? `${restSeconds} seconds until the first move` : `${restSeconds} seconds of rest left`}>{clock(restSeconds)}</div>
            <em className="player-bar" aria-hidden="true"><i style={{ width: `${Math.max(0, (time.rest / time.restLength) * 100)}%` }}/></em>
            {justDone && isDone(justDone.day) && !justDone.hold && <div className="player-reps">
              <span className="player-label">{repsUnit(justDone)} OF {justDone.name.toUpperCase()}</span>
              <RepsInput name={justDone.name} unit={repsUnit(justDone)} value={moveLog(progress, day, justDone.day)?.reps ?? null} onChange={(reps) => update((p) => setReps(p, day, justDone.day, reps))}/>
            </div>}
            <div className={`player-rest-actions ${starting ? "is-starting" : ""}`}>
              {!starting && <button type="button" className="pixel-button" onClick={() => setTime((t) => ({ ...t, rest: t.rest + REST_MS, restLength: t.restLength + REST_MS }))}>+{REST_MS / 1000} SEC</button>}
              <button type="button" className="pixel-cta player-go" onClick={endRest}>{starting ? "START NOW ▶" : "SKIP REST ▶"}</button>
            </div>
            <dl className="player-totals">
              <div><dt>TOTAL TIME</dt><dd>{elapsed(time.total)}</dd></div>
              <div><dt>MOVES DONE</dt><dd>{doneCount}/{moves.length}</dd></div>
            </dl>
          </section>
          : switching
            ? <section className="player-timer" aria-label="Change sides">
              <span className="player-label">{paused ? "PAUSED" : `SWITCH TO YOUR ${sideName}`}</span>
              <div className="player-clock" role="timer" aria-label={`${restSeconds} seconds to change sides`}>{clock(restSeconds)}</div>
              <em className="player-bar" aria-hidden="true"><i style={{ width: `${Math.max(0, (time.rest / time.restLength) * 100)}%` }}/></em>
              <button type="button" className="pixel-cta player-go" onClick={endRest}>READY ▶</button>
              <dl className="player-totals">
                <div><dt>{move.sides === "leg" ? "RIGHT LEG" : "RIGHT SIDE"}</dt><dd>{elapsed(time.firstSide)}</dd></div>
                <div><dt>TOTAL TIME</dt><dd>{elapsed(time.total)}</dd></div>
              </dl>
            </section>
            : <section className="player-timer" aria-label="Timers">
            <span className="player-label">{paused ? "PAUSED" : secondSide ? `THIS ${move.sides.toUpperCase()}` : "THIS MOVE"}</span>
            <div className="player-clock" role="timer" aria-label={`${Math.floor(time.move / 1000)} seconds on ${move.name}${sideName ? `, ${sideName.toLowerCase()}` : ""}`}>{elapsed(time.move)}</div>
            <button type="button" className="pixel-cta player-go" onClick={completeMove}>
              {move.sides && !secondSide ? `SWITCH ${move.sides.toUpperCase()} ▶` : "✓ DONE"}
            </button>
            <dl className="player-totals">
              <div><dt>TOTAL TIME</dt><dd>{elapsed(time.total)}</dd></div>
              <div><dt>MOVES DONE</dt><dd>{doneCount}/{moves.length}</dd></div>
            </dl>
            <p className="player-next">{next ? <>UP NEXT · <b>{next.name}</b></> : "LAST MOVE · FINISH STRONG"}</p>
          </section>}
      </div>
    </div>
    {resting
      ? <footer className="pixel-run-footer player-footer">
        <button type="button" className="is-quiet" onClick={() => goTo(index - 1)} disabled={starting}>◀ PREV</button>
        {pauseButton}
      </footer>
      : <footer className="pixel-run-footer player-footer">
        <button type="button" className="is-quiet" onClick={() => goTo(index - 1)} disabled={index === 0}>◀ PREV</button>
        <button type="button" className="is-quiet" onClick={() => goTo(index + 1)}>SKIP ▶▶</button>
        {pauseButton}
      </footer>}
  </>;
}

// How many reps of a move were done: type a number, or step it with − and +. Empty means not logged.
// `unit` says what's counted ("REPS PER LEG" on a move done one leg at a time).
export function RepsInput({ name, value, onChange, unit = "REPS" }) {
  const step = (by) => onChange(Math.max(0, (value ?? 0) + by));
  const counted = unit.toLowerCase();
  return <div className="reps-input">
    <button type="button" className="pixel-button" onClick={() => step(-1)} disabled={!value} aria-label={`One rep less of ${name}`}>−</button>
    <input type="number" inputMode="numeric" min="0" max="9999" value={value ?? ""} placeholder="–" aria-label={`${counted[0].toUpperCase()}${counted.slice(1)} of ${name}`}
      onChange={(event) => onChange(event.target.value === "" ? null : Math.min(9999, Math.max(0, Math.floor(Number(event.target.value)) || 0)))}/>
    <button type="button" className="pixel-button" onClick={() => step(1)} aria-label={`One rep more of ${name}`}>+</button>
    <span>{unit}</span>
  </div>;
}
