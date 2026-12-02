// Sign-in and synced progress, configured from VITE_FIREBASE_* (see .env.example). Without a
// config the app runs as before: progress stays in the browser and there is no sign-in. With one,
// the Firebase SDK (firebaseClient.js) loads in its own chunk after the calendar is up.

export const accountsEnabled = Boolean(import.meta.env.VITE_FIREBASE_API_KEY);

let client = null;
const loadClient = () => (client ??= import("./firebaseClient.js"));

// Subscriptions that can be cancelled before the SDK has even loaded.
function subscribe(start) {
  let stop = null, cancelled = false;
  loadClient().then((sdk) => { if (!cancelled) stop = start(sdk); });
  return () => { cancelled = true; stop?.(); };
}

export function watchUser(callback) {
  if (!accountsEnabled) { callback(null); return () => {}; }
  return subscribe((sdk) => sdk.watchUser(callback));
}

export const watchProgress = (uid, year, onProgress, onError) => subscribe((sdk) => sdk.watchProgress(uid, year, onProgress, onError));
export const saveProgress = async (uid, year, progress) => (await loadClient()).saveProgress(uid, year, progress);
export const signInWithGoogle = async () => (await loadClient()).signInWithGoogle();
export const signOutUser = async () => (await loadClient()).signOutUser();

// Friends (see friends.js for the documents).
export const watchProfile = (uid, onProfile, onError) => subscribe((sdk) => sdk.watchProfile(uid, onProfile, onError));
export const watchFriendRequests = (uid, onRequests, onError) => subscribe((sdk) => sdk.watchFriendRequests(uid, onRequests, onError));
export const watchFriends = (uid, onFriends, onError) => subscribe((sdk) => sdk.watchFriends(uid, onFriends, onError));
export const searchProfiles = async (word) => (await loadClient()).searchProfiles(word);
export const sendFriendRequest = async (from, to) => (await loadClient()).sendFriendRequest(from, to);
export const dropFriendRequest = async (from, to) => (await loadClient()).dropFriendRequest(from, to);
export const acceptFriendRequest = async (from, to) => (await loadClient()).acceptFriendRequest(from, to);
export const removeFriend = async (uid, other) => (await loadClient()).removeFriend(uid, other);
