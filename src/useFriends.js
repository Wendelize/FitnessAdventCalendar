import { useCallback, useEffect, useRef, useState } from "react";
import { acceptFriendRequest, dropFriendRequest, removeFriend, searchProfiles, sendFriendRequest, watchFriendRequests, watchFriends, watchProfile, watchProgress } from "./firebase.js";
import { matchesSearch, searchWords } from "./friends.js";

const NOBODY = { friends: [], incoming: [], outgoing: [] };

// One live subscription per wanted key: start the new ones, stop those no longer wanted.
function syncWatchers(watchers, wanted, start) {
  watchers.forEach((stop, key) => { if (!wanted.has(key)) { stop(); watchers.delete(key); } });
  wanted.forEach((key) => { if (!watchers.has(key)) watchers.set(key, start(key)); });
}
const stopAll = (watchers) => { watchers.forEach((stop) => stop()); watchers.clear(); };

// Who I'm friends with, who has asked me and whom I've asked, kept live from the account, with
// each person's name and photo looked up as they appear, and each friend's progress for the year.
// Signed out there is nothing: friends live in the account only.
export function useFriends(uid, year) {
  const [circle, setCircle] = useState(NOBODY);
  const [ready, setReady] = useState(false);
  const [profiles, setProfiles] = useState({}); // uid -> { uid, name, photoURL } | null (gone)
  const [progress, setProgress] = useState({}); // friend uid -> the year's progress | null (none yet)
  const [error, setError] = useState(null);
  const profileWatchers = useRef(new Map());
  const progressWatchers = useRef(new Map());

  useEffect(() => {
    setCircle(NOBODY); setReady(false); setError(null);
    if (!uid) return undefined;
    const stopFriends = watchFriends(uid, (friends) => { setReady(true); setCircle((current) => ({ ...current, friends })); }, setError);
    const stopRequests = watchFriendRequests(uid, (kind, requests) => setCircle((current) => ({ ...current, [kind]: requests })), setError);
    return () => { stopFriends(); stopRequests(); };
  }, [uid]);

  // Watch the profile of everyone in the circle, and let go of those who leave it.
  const people = [...circle.friends, ...circle.incoming, ...circle.outgoing].map((person) => person.uid);
  const peopleKey = [...new Set(people)].sort().join(" ");
  useEffect(() => {
    syncWatchers(profileWatchers.current, new Set(peopleKey ? peopleKey.split(" ") : []), (other) =>
      watchProfile(other, (profile) => setProfiles((current) => ({ ...current, [other]: profile })), setError));
  }, [peopleKey]);

  // Watch each friend's progress for the year. A friendship that ends while its listener is up
  // answers permission-denied: that is expected, not a problem to show.
  const friendsKey = circle.friends.map((friend) => friend.uid).sort().join(" ");
  useEffect(() => { setProgress({}); }, [year]);
  useEffect(() => {
    syncWatchers(progressWatchers.current, new Set(friendsKey ? friendsKey.split(" ").map((other) => `${year}:${other}`) : []), (key) => {
      const other = key.slice(key.indexOf(":") + 1);
      return watchProgress(other, year, (theirs) => setProgress((current) => ({ ...current, [other]: theirs })),
        (failure) => { if (failure.code !== "permission-denied") setError(failure); });
    });
  }, [friendsKey, year]);
  useEffect(() => () => { stopAll(profileWatchers.current); stopAll(progressWatchers.current); }, []);

  // People whose name matches what was typed, me left out. The query fetches by the longest word;
  // the other words narrow it down here.
  const search = useCallback(async (text) => {
    const words = searchWords(text);
    if (!uid || !words.length) return [];
    const longest = words.reduce((best, word) => (word.length > best.length ? word : best));
    const found = await searchProfiles(longest);
    return found.filter((person) => person.uid !== uid && matchesSearch(person.search, text))
      .map(({ search: _keys, ...person }) => person).sort((a, b) => a.name.localeCompare(b.name));
  }, [uid]);

  const act = useCallback((action) => action().then(() => setError(null), (failure) => { setError(failure); throw failure; }), []);
  const request = useCallback((other) => act(() => sendFriendRequest(uid, other)), [uid, act]);
  const withdraw = useCallback((other) => act(() => dropFriendRequest(uid, other)), [uid, act]);
  const decline = useCallback((other) => act(() => dropFriendRequest(other, uid)), [uid, act]);
  const accept = useCallback((other) => act(() => acceptFriendRequest(other, uid)), [uid, act]);
  const unfriend = useCallback((other) => act(() => removeFriend(uid, other)), [uid, act]);

  return { ...circle, ready, profiles, progress, error, search, request, withdraw, decline, accept, unfriend };
}
