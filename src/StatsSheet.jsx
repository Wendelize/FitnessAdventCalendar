import { useEffect, useState } from "react";
import { accountsEnabled, signInWithGoogle, signOutUser } from "./firebase.js";
import { formatDuration } from "./progress.js";

// Your December so far: streak, workout times and the reps logged per move, plus the account that
// keeps them. Signed out, the numbers live in this browser only.

const pad = (value) => String(value).padStart(2, "0");

// The account block: a sign-in prompt (the stats sheet's by default), or who is signed in. The
// friends sheet shows it too, with its own reason to sign in.
export function Account({ user, syncError, prompt = "Sign in to keep your streak, reps and times safe, and pick them up on any device." }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  if (!accountsEnabled) return null;
  async function run(action) {
    setBusy(true); setError(null);
    try { await action(); } catch (e) { setError(e.message || String(e)); } finally { setBusy(false); }
  }
  if (user === undefined) return <section className="stats-account"><p>CHECKING YOUR ACCOUNT…</p></section>;
  if (!user) {
    return <section className="stats-account">
      <p>{prompt}</p>
      <button type="button" className="pixel-cta" onClick={() => run(signInWithGoogle)} disabled={busy}>SIGN IN WITH GOOGLE<small>PROGRESS FROM THIS DEVICE COMES ALONG</small></button>
      {error && <p className="stats-error" role="alert">Couldn't sign in: {error}</p>}
    </section>;
  }
  return <section className="stats-account is-signed-in">
    {user.photoURL && <img src={user.photoURL} alt="" referrerPolicy="no-referrer"/>}
    <div>
      <span className="stats-label">SIGNED IN · SYNCED</span>
      <b>{user.displayName || user.email}</b>
    </div>
    <button type="button" className="pixel-button" onClick={() => run(signOutUser)} disabled={busy}>SIGN OUT</button>
    {(error || syncError) && <p className="stats-error" role="alert">{error || `Not synced yet: ${syncError.message || syncError}`}</p>}
  </section>;
}

// The numbers themselves: totals, each timed workout and the reps per move. The stats sheet shows
// yours; the friends sheet shows a friend's, with `mine` alongside so the two can be compared line
// by line. `name` is whose they are when not yours, for the empty states.
export function StatsBody({ stats, mine = null, name = null }) {
  const { streak, best, finished, totalSeconds, times, moves } = stats;
  const myTime = (day) => mine?.times.find((time) => time.day === day)?.seconds;
  const myMove = (moveDay) => mine?.moves.find((move) => move.day === moveDay);
  const theirs = name ? `${name} has` : "You have";
  return <>
    <dl className="player-totals stats-totals">
      <div><dt>STREAK</dt><dd>{streak} {streak === 1 ? "DAY" : "DAYS"}</dd></div>
      <div><dt>BEST STREAK</dt><dd>{best} {best === 1 ? "DAY" : "DAYS"}</dd></div>
      <div><dt>WORKOUTS DONE</dt><dd>{finished}/24</dd></div>
      <div><dt>TIME WORKING OUT</dt><dd>{formatDuration(totalSeconds)}</dd></div>
    </dl>

    <h2 className="stats-heading"><span>WORKOUT TIMES</span><b>{times.length} TIMED</b></h2>
    {times.length
      ? <ol className="order-list stats-list">{times.map(({ day, seconds }) => <li key={day} className="order-row">
        <b className="order-pos">{pad(day)}</b>
        <div className="order-info"><h3>Day {day}</h3><span>{day} {day === 1 ? "MOVE" : "MOVES"}{myTime(day) && <i className="stats-mine">YOU {formatDuration(myTime(day))}</i>}</span></div>
        <b className="stats-value">{formatDuration(seconds)}</b>
      </li>)}</ol>
      : <p className="stats-empty">{name ? `${theirs} not timed a workout yet.` : "Finish a workout in exercise mode and its time shows up here."}</p>}

    <h2 className="stats-heading"><span>PERSONAL BESTS</span><b>PER MOVE</b></h2>
    {moves.length
      ? <ol className="order-list stats-list">{moves.map((move) => {
        const best = (value) => (move.hold ? formatDuration(value) : value);
        const unit = `${move.hold ? "HELD" : "REPS"}${move.sides ? ` PER ${move.sides.toUpperCase()}` : ""}`;
        return <li key={move.day} className="order-row">
          <b className="order-pos">{pad(move.day)}</b>
          <div className="order-info"><h3>{move.name}</h3><span>{move.best ? `DAY ${pad(move.bestDay)} · ` : ""}DONE ON {move.days} {move.days === 1 ? "DAY" : "DAYS"}{myMove(move.day)?.best > 0 && <i className="stats-mine">YOU {best(myMove(move.day).best)}</i>}</span></div>
          <b className="stats-value">{move.best ? best(move.best) : "–"}<small>{unit}</small></b>
        </li>;
      })}</ol>
      : <p className="stats-empty">{name ? `${theirs} not ticked off a move yet.` : "Moves you tick off, and the reps you log for them, set your bests here."}</p>}
  </>;
}

export function StatsSheet({ stats, user, syncError, close, dismiss }) {
  // Back gesture / back button: the history entry App pushed for this sheet is gone, so close.
  useEffect(() => {
    const onPopState = (event) => event.state?.sheet !== "stats" && dismiss();
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [dismiss]);

  return <div className="pixel-run-backdrop" onMouseDown={(event) => event.target === event.currentTarget && close()}>
    <section className="pixel-run-window" role="dialog" aria-modal="true" aria-labelledby="stats-title">
      <header className="pixel-run-titlebar"><span id="stats-title">YOUR WINTER QUEST</span><button type="button" className="pixel-run-close" onClick={close} aria-label="Close stats">✕</button></header>
      <div className="pixel-run-body stats-body">
        <Account user={user} syncError={syncError}/>
        <StatsBody stats={stats}/>
      </div>
      <footer className="pixel-run-footer">
        <span className="stats-note">{user ? "SAVED TO YOUR ACCOUNT" : "SAVED IN THIS BROWSER"}</span>
        <button type="button" onClick={close}>BACK TO THE SLOPE</button>
      </footer>
    </section>
  </div>;
}
