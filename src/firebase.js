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
