import { useEffect, useState } from "react";
import { Account } from "./StatsSheet.jsx";
import { MIN_SEARCH_LENGTH, relationTo, searchWords } from "./friends.js";
import { isWorkoutDone, progressStats } from "./progress.js";

// Friends on the slope: find people by their Google name, ask them, answer those who asked you, and
// see how far down the slope those who said yes have come. Everything here lives in the account,
// so it needs a sign-in.

const SEARCH_DELAY = 350;
const pad = (value) => String(value).padStart(2, "0");

// Under a friend's name: the latest day they finished a workout, and their streak as of today.
function progressNote(progress, exercises, availableDays) {
  if (progress === undefined) return "…";
  const latest = progress ? Math.max(0, ...exercises.map(({ day }) => day).filter((day) => isWorkoutDone(progress, day))) : 0;
  if (!latest) return "NO WORKOUT YET";
  const { streak } = progressStats(progress, exercises, availableDays);
  return `LAST WORKOUT DAY ${pad(latest)} · STREAK ${streak} ${streak === 1 ? "DAY" : "DAYS"}`;
}

// One person in a list: photo (or initial), name, a line under it, and the buttons for them.
function Person({ profile, note, children }) {
  const name = profile === null ? "Someone who left" : profile?.name || "…";
  return <li className="order-row friend-row">
    <span className="friend-avatar" aria-hidden="true">
      {profile?.photoURL ? <img src={profile.photoURL} alt="" referrerPolicy="no-referrer"/> : name[0].toUpperCase()}
    </span>
    <div className="order-info"><h3>{name}</h3>{note && <span>{note}</span>}</div>
    <div className="friend-actions">{children}</div>
  </li>;
}

export function FriendsSheet({ user, friends, exercises, availableDays, close, dismiss }) {
  const [text, setText] = useState("");
  const [results, setResults] = useState(null); // null: nothing searched yet
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [busy, setBusy] = useState(null); // the uid an action is running for
  const { ready, profiles, progress, incoming, outgoing, error, search } = friends;

  // Back gesture / back button: the history entry App pushed for this sheet is gone, so close.
  useEffect(() => {
    const onPopState = (event) => event.state?.sheet !== "friends" && dismiss();
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [dismiss]);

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

  const byName = (a, b) => (profiles[a.uid]?.name || "").localeCompare(profiles[b.uid]?.name || "");
  const newestFirst = (a, b) => b.createdAt - a.createdAt;
  const friendList = [...friends.friends].sort(byName);
  const requestCount = incoming.length + outgoing.length;
  const problem = error || searchError;

  function resultActions(person) {
    const disabled = busy === person.uid;
    switch (relationTo(person.uid, friends)) {
      case "friend": return <span className="friend-state">FRIENDS ✓</span>;
      case "asked": return <><span className="friend-state">ASKED</span><button type="button" className="pixel-button" disabled={disabled} onClick={() => act(person.uid, friends.withdraw)}>WITHDRAW</button></>;
      case "asked-me": return <button type="button" className="pixel-button is-go" disabled={disabled} onClick={() => act(person.uid, friends.accept)}>ACCEPT</button>;
      default: return <button type="button" className="pixel-button is-go" disabled={disabled} onClick={() => act(person.uid, friends.request)}>ADD FRIEND</button>;
    }
  }

  return <div className="pixel-run-backdrop" onMouseDown={(event) => event.target === event.currentTarget && close()}>
    <section className="pixel-run-window" role="dialog" aria-modal="true" aria-labelledby="friends-title">
      <header className="pixel-run-titlebar"><span id="friends-title">FRIENDS ON THE SLOPE</span><button type="button" className="pixel-run-close" onClick={close} aria-label="Close friends">✕</button></header>
      <div className="pixel-run-body stats-body">
        {!user
          ? <Account user={user} syncError={null} prompt="Sign in to find friends by their Google name, and let them find you."/>
          : <>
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

            <h2 className="stats-heading"><span>YOUR FRIENDS</span><b>{ready ? `${friendList.length} ON THE SLOPE` : "LOADING…"}</b></h2>
            {friendList.length
              ? <ol className="order-list stats-list">{friendList.map(({ uid }) => <Person key={uid} profile={profiles[uid]} note={progressNote(progress[uid], exercises, availableDays)}>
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
