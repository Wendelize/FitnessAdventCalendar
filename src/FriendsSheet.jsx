import { useEffect, useMemo, useState } from "react";
import { Account, StatsBody } from "./StatsSheet.jsx";
import { MIN_SEARCH_LENGTH, profileOf, relationTo, searchWords } from "./friends.js";
import { compareStandings, emptyProgress, isWorkoutDone, progressStats } from "./progress.js";

// Friends on the slope: find people by their Google name, ask them, answer those who asked you, and
// race those who said yes: who has done today's workout, the leaderboard by streak, and each friend's
// times and reps move by move (tap a friend). Everything here lives in the account, so it needs a sign-in.

const SEARCH_DELAY = 350;
const pad = (value) => String(value).padStart(2, "0");
export const nameOf = (profile) => (profile === null ? "Someone who left" : profile?.name || "…");

// A person's photo, or their initial. `done` pins a tick to it: today's workout is finished.
export function Avatar({ profile, done = false, className = "" }) {
  const name = nameOf(profile);
  return <span className={`friend-avatar ${done ? "is-done" : ""} ${className}`} aria-hidden="true">
    {profile?.photoURL ? <img src={profile.photoURL} alt="" referrerPolicy="no-referrer"/> : name[0].toUpperCase()}
  </span>;
}

// Under a friend's name: the latest day they finished a workout, and their streak as of today.
function progressNote(progress, stats, exercises) {
  if (progress === undefined) return "…";
  const latest = Math.max(0, ...exercises.map(({ day }) => day).filter((day) => isWorkoutDone(progress, day)));
  if (!latest) return "NO WORKOUT YET";
  return `LAST WORKOUT DAY ${pad(latest)} · STREAK ${stats.streak} ${stats.streak === 1 ? "DAY" : "DAYS"}`;
}

// One person in a list: photo (or initial), name, a line under it, and the buttons for them.
function Person({ profile, note, children }) {
  return <li className="order-row friend-row">
    <Avatar profile={profile}/>
    <div className="order-info"><h3>{nameOf(profile)}</h3>{note && <span>{note}</span>}</div>
    <div className="friend-actions">{children}</div>
  </li>;
}

// Everyone on the leaderboard, me included, each with their stats, in order, with equals sharing a
// rank. A friend whose progress hasn't arrived yet counts as having none, for now.
function standingsOf(user, progress, stats, friends, exercises, availableDays) {
  const me = { uid: user.uid, profile: { uid: user.uid, ...profileOf(user) }, progress, stats, me: true, loading: false };
  const others = friends.friends.map(({ uid, since }) => {
    const theirs = friends.progress[uid] ?? emptyProgress();
    return { uid, since, profile: friends.profiles[uid], progress: theirs, stats: progressStats(theirs, exercises, availableDays), me: false, loading: friends.progress[uid] === undefined };
  });
  const sorted = [me, ...others].sort((a, b) => compareStandings(a.stats, b.stats) || nameOf(a.profile).localeCompare(nameOf(b.profile)));
  return sorted.map((person) => ({ ...person, rank: sorted.findIndex((other) => compareStandings(other.stats, person.stats) === 0) + 1 }));
}

const SINCE_FORMAT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

export function FriendsSheet({ user, friends, progress, stats, exercises, availableDays, currentDay, close, dismiss }) {
  const [text, setText] = useState("");
  const [results, setResults] = useState(null); // null: nothing searched yet
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [busy, setBusy] = useState(null); // the uid an action is running for
  const [viewing, setViewing] = useState(null); // the uid whose stats fill the sheet, one history step in
  const { ready, profiles, incoming, outgoing, error, search } = friends;

  // Back gesture / back button: back out of a friend's stats, or, with the history entry App
  // pushed for this sheet gone, close.
  useEffect(() => {
    const onPopState = (event) => (event.state?.sheet === "friends" ? setViewing(event.state.view || null) : dismiss());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [dismiss]);
  function view(uid) {
    window.history.pushState({ sheet: "friends", view: uid, depth: 2 }, "");
    setViewing(uid);
  }

  // Search as you type, once a word is long enough to mean something.
  const longestWord = Math.max(0, ...searchWords(text).map((word) => word.length));
  useEffect(() => {
    if (!user || longestWord < MIN_SEARCH_LENGTH) { setResults(null); setSearching(false); return undefined; }
    setSearching(true);
    let stale = false;
    const timer = setTimeout(() => search(text).then(
      (found) => { if (!stale) { setResults(found); setSearchError(null); setSearching(false); } },
      (failure) => { if (!stale) { setResults([]); setSearchError(failure); setSearching(false); } },
    ), SEARCH_DELAY);
    return () => { stale = true; clearTimeout(timer); };
  }, [text, longestWord, search, user]);

  async function act(uid, action) {
    setBusy(uid);
    try { await action(uid); } catch { /* shown through friends.error */ } finally { setBusy(null); }
  }
  function unfriend(uid) {
    if (window.confirm(`Remove ${profiles[uid]?.name || "this person"} from your friends?`)) act(uid, friends.unfriend);
  }

  const circle = friends.friends, theirProgress = friends.progress;
  const standings = useMemo(() => (user ? standingsOf(user, progress, stats, { friends: circle, progress: theirProgress, profiles }, exercises, availableDays) : []),
    [user, progress, stats, circle, theirProgress, profiles, exercises, availableDays]);
  const byUid = Object.fromEntries(standings.map((person) => [person.uid, person]));
  const doneToday = standings.filter((person) => isWorkoutDone(person.progress, currentDay));
  const byName = (a, b) => nameOf(profiles[a.uid]).localeCompare(nameOf(profiles[b.uid]));
  const newestFirst = (a, b) => b.createdAt - a.createdAt;
  const friendList = [...friends.friends].sort(byName);
  const requestCount = incoming.length + outgoing.length;
  const problem = error || searchError;
  const viewed = viewing ? byUid[viewing] : null;

  function resultActions(person) {
    const disabled = busy === person.uid;
    switch (relationTo(person.uid, friends)) {
      case "friend": return <span className="friend-state">FRIENDS ✓</span>;
      case "asked": return <><span className="friend-state">ASKED</span><button type="button" className="pixel-button" disabled={disabled} onClick={() => act(person.uid, friends.withdraw)}>WITHDRAW</button></>;
      case "asked-me": return <button type="button" className="pixel-button is-go" disabled={disabled} onClick={() => act(person.uid, friends.accept)}>ACCEPT</button>;
      default: return <button type="button" className="pixel-button is-go" disabled={disabled} onClick={() => act(person.uid, friends.request)}>ADD FRIEND</button>;
    }
  }

  // A friend's stats, one step into the sheet: their quest, with your numbers alongside.
  if (viewed) {
    const name = viewed.me ? "You" : nameOf(viewed.profile);
    return <div className="pixel-run-backdrop" onMouseDown={(event) => event.target === event.currentTarget && close()}>
      <section className="pixel-run-window" role="dialog" aria-modal="true" aria-labelledby="friends-title">
        <header className="pixel-run-titlebar"><span id="friends-title">{viewed.me ? "YOUR" : "BUDDY"} WINTER QUEST</span><button type="button" className="pixel-run-close" onClick={close} aria-label="Close friends">✕</button></header>
        <div className="pixel-run-body stats-body">
          <section className="stats-account is-signed-in friend-head">
            <Avatar profile={viewed.profile} done={isWorkoutDone(viewed.progress, currentDay)}/>
            <div>
              <span className="stats-label">RANK {viewed.rank} OF {standings.length}{viewed.since ? ` · FRIENDS SINCE ${SINCE_FORMAT.format(viewed.since).toUpperCase()}` : ""}</span>
              <b>{name}</b>
            </div>
            <span className={`friend-today ${isWorkoutDone(viewed.progress, currentDay) ? "is-done" : ""}`}>{isWorkoutDone(viewed.progress, currentDay) ? `DAY ${pad(currentDay)} DONE ✓` : `DAY ${pad(currentDay)} TO DO`}</span>
          </section>
          {viewed.loading
            ? <p className="stats-empty">Fetching their December…</p>
            : <StatsBody stats={viewed.stats} mine={viewed.me ? null : stats} name={viewed.me ? null : nameOf(viewed.profile).split(" ")[0]}/>}
        </div>
        <footer className="pixel-run-footer">
          <span className="stats-note">{viewed.me ? "YOUR NUMBERS" : "LIVE FROM THEIR ACCOUNT"}</span>
          <button type="button" onClick={() => window.history.back()}>BACK TO FRIENDS</button>
        </footer>
      </section>
    </div>;
  }

  return <div className="pixel-run-backdrop" onMouseDown={(event) => event.target === event.currentTarget && close()}>
    <section className="pixel-run-window" role="dialog" aria-modal="true" aria-labelledby="friends-title">
      <header className="pixel-run-titlebar"><span id="friends-title">FRIENDS ON THE SLOPE</span><button type="button" className="pixel-run-close" onClick={close} aria-label="Close friends">✕</button></header>
      <div className="pixel-run-body stats-body">
        {!user
          ? <Account user={user} syncError={null} prompt="Sign in to find friends by their Google name, and let them find you."/>
          : <>
            {requestCount > 0 && <>
              <h2 className="stats-heading"><span>REQUESTS</span><b>{requestCount} OPEN</b></h2>
              <ol className="order-list stats-list">
                {[...incoming].sort(newestFirst).map(({ uid }) => <Person key={`in-${uid}`} profile={profiles[uid]} note="WANTS TO BE YOUR FRIEND">
                  <button type="button" className="pixel-button is-go" disabled={busy === uid} onClick={() => act(uid, friends.accept)}>ACCEPT</button>
                  <button type="button" className="pixel-button" disabled={busy === uid} onClick={() => act(uid, friends.decline)}>DECLINE</button>
                </Person>)}
                {[...outgoing].sort(newestFirst).map(({ uid }) => <Person key={`out-${uid}`} profile={profiles[uid]} note="WAITING FOR THEIR ANSWER">
                  <button type="button" className="pixel-button" disabled={busy === uid} onClick={() => act(uid, friends.withdraw)}>WITHDRAW</button>
                </Person>)}
              </ol>
            </>}

            {friendList.length > 0 && <>
              <h2 className="stats-heading"><span>TODAY · DAY {pad(currentDay)}</span><b>{doneToday.length}/{standings.length} DONE</b></h2>
              <ul className="friend-today-row" aria-label={`Who has done day ${currentDay}'s workout`}>
                {standings.map((person) => {
                  const done = isWorkoutDone(person.progress, currentDay);
                  const name = person.me ? "You" : nameOf(person.profile);
                  return <li key={person.uid} className={done ? "is-done" : ""}>
                    <button type="button" className="friend-open" onClick={() => view(person.uid)} aria-label={`${name}: day ${currentDay} ${done ? "done" : "not done yet"}. Show stats`}>
                      <Avatar profile={person.profile} done={done} className="is-big"/>
                      <small>{person.me ? "YOU" : name.split(" ")[0].toUpperCase()}</small>
                    </button>
                  </li>;
                })}
              </ul>

              <h2 className="stats-heading"><span>LEADERBOARD</span><b>BY STREAK</b></h2>
              <ol className="order-list stats-list rank-list">{standings.map((person) => {
                const { streak, finished, best } = person.stats;
                return <li key={person.uid} className={`order-row rank-row ${person.me ? "is-me" : ""} is-rank-${Math.min(person.rank, 4)}`}>
                  <button type="button" className="friend-open" onClick={() => view(person.uid)} aria-label={`${person.me ? "You" : nameOf(person.profile)}, rank ${person.rank}, ${streak} day streak. Show stats`}>
                    <b className="order-pos">{person.rank}</b>
                    <Avatar profile={person.profile} done={isWorkoutDone(person.progress, currentDay)}/>
                    <div className="order-info"><h3>{person.me ? "You" : nameOf(person.profile)}</h3><span>{person.loading ? "…" : `${finished} ${finished === 1 ? "WORKOUT" : "WORKOUTS"} · BEST ${best}`}</span></div>
                    <b className="stats-value">{streak}<small>{streak === 1 ? "DAY STREAK" : "DAYS STREAK"}</small></b>
                  </button>
                </li>;
              })}</ol>
            </>}

            <h2 className="stats-heading"><span>FIND A FRIEND</span><b>BY GOOGLE NAME</b></h2>
            <form className="friend-search" role="search" onSubmit={(event) => event.preventDefault()}>
              <input type="search" value={text} onChange={(event) => setText(event.target.value)} placeholder="Type a name…" aria-label="Search people by name" autoComplete="off" enterKeyHint="search"/>
            </form>
            {results === null
              ? <p className="stats-empty">{text.trim() && longestWord < MIN_SEARCH_LENGTH ? `Type at least ${MIN_SEARCH_LENGTH} letters of a name.` : "Friends show up here once they have signed in to the calendar themselves."}</p>
              : results.length
                ? <ol className="order-list stats-list" aria-busy={searching}>{results.map((person) => <Person key={person.uid} profile={person}>{resultActions(person)}</Person>)}</ol>
                : <p className="stats-empty">{searching ? "Looking…" : `Nobody called "${text.trim()}" has signed in yet.`}</p>}
            {problem && <p className="friend-error" role="alert">Something went wrong: {problem.message || String(problem)}</p>}

            <h2 className="stats-heading"><span>YOUR FRIENDS</span><b>{ready ? `${friendList.length} ON THE SLOPE` : "LOADING…"}</b></h2>
            {friendList.length
              ? <ol className="order-list stats-list">{friendList.map(({ uid }) => <Person key={uid} profile={profiles[uid]} note={progressNote(friends.progress[uid], byUid[uid]?.stats, exercises)}>
                <button type="button" className="pixel-button" onClick={() => view(uid)}>STATS</button>
                <button type="button" className="pixel-button is-stop" disabled={busy === uid} onClick={() => unfriend(uid)}>REMOVE</button>
              </Person>)}</ol>
              : ready && <p className="stats-empty">No friends yet. Search for someone above and ask them; they become friends once they accept.</p>}
          </>}
      </div>
      <footer className="pixel-run-footer">
        <span className="stats-note">{user ? "FRIENDS ARE SAVED TO YOUR ACCOUNT" : "SIGN IN TO USE FRIENDS"}</span>
        <button type="button" onClick={close}>BACK TO THE SLOPE</button>
      </footer>
    </section>
  </div>;
}
