import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut } from "firebase/auth";
import { collection, connectFirestoreEmulator, deleteDoc, doc, getDocs, initializeFirestore, limit, onSnapshot, persistentLocalCache, persistentMultipleTabManager, query, setDoc, where, writeBatch } from "firebase/firestore";
import { pairId, profileOf, requestId } from "./friends.js";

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

// Each time a session starts, the account's name and photo are published to users/{uid}, so
// friends can find it by name (see friends.js).
export const watchUser = (callback) => onAuthStateChanged(auth, (user) => {
  if (user) setDoc(doc(db, "users", user.uid), { ...profileOf(user), updatedAt: Date.now() }, { merge: true }).catch(() => {});
  callback(user);
});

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

// Friends. Profiles are read by uid as needed; requests and friendships are watched live, so an
// accepted request shows up on both phones.
const PROFILE_SEARCH_LIMIT = 20;

export const watchProfile = (uid, onProfile, onError) => onSnapshot(doc(db, "users", uid), (snapshot) => {
  const { name, photoURL = null } = snapshot.data() || {};
  onProfile(snapshot.exists() ? { uid, name, photoURL } : null);
}, onError);

// The people whose name has a word starting with `word`: the longest typed word, the caller filters on the rest.
export async function searchProfiles(word) {
  const snapshot = await getDocs(query(collection(db, "users"), where("search", "array-contains", word), limit(PROFILE_SEARCH_LIMIT)));
  return snapshot.docs.map((found) => {
    const { name, photoURL = null, search = [] } = found.data();
    return { uid: found.id, name, photoURL, search };
  });
}

const requestsOf = (snapshot, other) => snapshot.docs.map((found) => ({ uid: found.data()[other], createdAt: found.data().createdAt || 0 }));

export function watchFriendRequests(uid, onRequests, onError) {
  const requests = collection(db, "friendRequests");
  const stopIncoming = onSnapshot(query(requests, where("to", "==", uid)), (snapshot) => onRequests("incoming", requestsOf(snapshot, "from")), onError);
  const stopOutgoing = onSnapshot(query(requests, where("from", "==", uid)), (snapshot) => onRequests("outgoing", requestsOf(snapshot, "to")), onError);
  return () => { stopIncoming(); stopOutgoing(); };
}

export const watchFriends = (uid, onFriends, onError) => onSnapshot(query(collection(db, "friendships"), where("members", "array-contains", uid)), (snapshot) => {
  onFriends(snapshot.docs.map((found) => {
    const { members = [], since = 0 } = found.data();
    return { uid: members.find((member) => member !== uid), since };
  }).filter((friend) => friend.uid));
}, onError);

export const sendFriendRequest = (from, to) => setDoc(doc(db, "friendRequests", requestId(from, to)), { from, to, createdAt: Date.now() });
// Declining and withdrawing are the same thing: the request goes away.
export const dropFriendRequest = (from, to) => deleteDoc(doc(db, "friendRequests", requestId(from, to)));

// Accepting turns the request into a friendship in one go; the rules insist on both halves.
export function acceptFriendRequest(from, to) {
  const batch = writeBatch(db);
  batch.set(doc(db, "friendships", pairId(from, to)), { members: [from, to].sort(), since: Date.now() });
  batch.delete(doc(db, "friendRequests", requestId(from, to)));
  return batch.commit();
}

export const removeFriend = (uid, other) => deleteDoc(doc(db, "friendships", pairId(uid, other)));
