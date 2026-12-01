import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut } from "firebase/auth";
import { connectFirestoreEmulator, doc, initializeFirestore, onSnapshot, persistentLocalCache, persistentMultipleTabManager, setDoc } from "firebase/firestore";

// The Firebase SDK side of firebase.js, loaded only when accounts are configured.
const env = import.meta.env;
const app = initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || `${env.VITE_FIREBASE_PROJECT_ID}.firebaseapp.com`,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
});
const auth = getAuth(app);
// The cache keeps progress readable and writable offline; writes sync when the connection returns.
const db = initializeFirestore(app, {
  ignoreUndefinedProperties: true,
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});
if (env.VITE_FIREBASE_EMULATORS === "true") {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}

export const watchUser = (callback) => onAuthStateChanged(auth, callback);

export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    // Some installed (standalone) web apps can't open popups: go through a full-page redirect.
    if (error.code === "auth/popup-blocked" || error.code === "auth/operation-not-supported-in-this-environment") await signInWithRedirect(auth, provider);
    else if (error.code !== "auth/popup-closed-by-user" && error.code !== "auth/cancelled-popup-request") throw error;
  }
}

export const signOutUser = () => signOut(auth);

// One document per user and December: users/{uid}/years/{year}.
const yearDoc = (uid, year) => doc(db, "users", uid, "years", String(year));

export function watchProgress(uid, year, onProgress, onError) {
  return onSnapshot(yearDoc(uid, year), (snapshot) => {
    const { fromCache } = snapshot.metadata;
    if (!snapshot.exists()) { onProgress(null, fromCache); return; }
    const { opened = [], workouts = {} } = snapshot.data();
    onProgress({ opened, workouts }, fromCache);
  }, onError);
}

export function saveProgress(uid, year, progress) {
  return setDoc(yearDoc(uid, year), { ...progress, updatedAt: Date.now() });
}
