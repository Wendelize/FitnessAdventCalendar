// Exercises firestore.rules for the friend system against the local emulators:
//
//   npx firebase emulators:start --only auth,firestore     (in another terminal)
//   node tools/check-friend-rules.mjs
//
// Three people sign up, publish their profiles as the app does, and then try every allowed and
// forbidden move: searching, asking, forging, accepting for someone else, reading what isn't theirs.
// Each line is PASS or FAIL; the exit code is the number of failures.

import { deleteApp, initializeApp } from "firebase/app";
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, updateProfile } from "firebase/auth";
import { collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore, limit, query, setDoc, where, writeBatch } from "firebase/firestore";
import { pairId, profileOf, requestId } from "../src/friends.js";

const PROJECT = "fitness-advent-calendar";
const AUTH_HOST = "127.0.0.1:9099", FIRESTORE_HOST = "127.0.0.1", FIRESTORE_PORT = 8080;
const run = Date.now().toString(36); // fresh accounts each run, so the emulator needn't be cleared

let failures = 0;
async function expect(label, allowed, action) {
  let outcome = "allowed", detail = "";
  try { await action(); } catch (error) {
    outcome = error.code === "permission-denied" ? "denied" : "errored";
    detail = outcome === "errored" ? ` (${error.code || error.message})` : "";
  }
  const wanted = allowed ? "allowed" : "denied";
  const ok = outcome === wanted;
  if (!ok) failures += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}: ${outcome}${detail}${ok ? "" : `, expected ${wanted}`}`);
}
const allows = (label, action) => expect(label, true, action);
const denies = (label, action) => expect(label, false, action);

// One Firebase app per person, each with its own signed-in session.
async function person(tag, displayName) {
  const app = initializeApp({ apiKey: "emulator", projectId: PROJECT }, `${tag}-${run}`);
  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://${AUTH_HOST}`, { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, FIRESTORE_HOST, FIRESTORE_PORT);
  const { user } = await createUserWithEmailAndPassword(auth, `${tag}-${run}@example.com`, "password-123");
  await updateProfile(user, { displayName });
  return { app, db, uid: user.uid, name: displayName, profile: () => ({ ...profileOf({ ...user, displayName }), updatedAt: Date.now() }) };
}

const anna = await person("anna", "Anna Andersson");
const bertil = await person("bertil", "Bertil Berg");
const cecilia = await person("cecilia", "Cecilia Cavallin");
const nobody = (() => {
  const app = initializeApp({ apiKey: "emulator", projectId: PROJECT }, `nobody-${run}`);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, FIRESTORE_HOST, FIRESTORE_PORT);
  return { app, db };
})();

const profileDoc = (who, uid) => doc(who.db, "users", uid);
const requestDoc = (who, from, to) => doc(who.db, "friendRequests", requestId(from, to));
const friendshipDoc = (who, a, b) => doc(who.db, "friendships", pairId(a, b));
const request = (who, to) => setDoc(requestDoc(who, who.uid, to), { from: who.uid, to, createdAt: Date.now() });
const accept = (who, from) => {
  const batch = writeBatch(who.db);
  batch.set(friendshipDoc(who, from, who.uid), { members: [from, who.uid].sort(), since: Date.now() });
  batch.delete(requestDoc(who, from, who.uid));
  return batch.commit();
};
const found = async (who, word, max = 20) => (await getDocs(query(collection(who.db, "users"), where("search", "array-contains", word), limit(max)))).docs.map((d) => d.id);
const must = (condition, message) => { if (!condition) throw new Error(message); };

console.log("Profiles");
for (const who of [anna, bertil, cecilia]) await allows(`${who.name} publishes a profile`, () => setDoc(profileDoc(who, who.uid), who.profile(), { merge: true }));
await allows("Anna reads Bertil's profile", () => getDoc(profileDoc(anna, bertil.uid)));
await denies("Signed out, nobody reads a profile", () => getDoc(profileDoc(nobody, bertil.uid)));
await denies("Anna rewrites Bertil's profile", () => setDoc(profileDoc(anna, bertil.uid), { ...anna.profile(), name: "Not Bertil" }));
await denies("Anna adds an unknown field to her profile", () => setDoc(profileDoc(anna, anna.uid), { ...anna.profile(), streak: 99 }));
await denies("Anna publishes an empty name", () => setDoc(profileDoc(anna, anna.uid), { ...anna.profile(), name: "" }));
await allows("Anna finds Bertil by 'be'", async () => must((await found(anna, "be")).includes(bertil.uid), "Bertil not in results"));
await allows("Anna finds Cecilia by her last name 'cav'", async () => must((await found(anna, "cav")).includes(cecilia.uid), "Cecilia not in results"));
await denies("Anna searches with a limit above 20", () => found(anna, "be", 50));
await denies("Anna lists every profile without a limit", () => getDocs(collection(anna.db, "users")));
await denies("Signed out, nobody searches", () => found(nobody, "be"));

console.log("\nRequests");
await allows("Anna asks Bertil", () => request(anna, bertil.uid));
await denies("Anna asks Bertil again (would overwrite the request)", () => request(anna, bertil.uid));
await denies("Bertil asks Anna back while her request stands", () => request(bertil, anna.uid));
await denies("Anna asks herself", () => request(anna, anna.uid));
await denies("Anna asks someone who never signed in", () => request(anna, "no-such-user"));
await denies("Cecilia forges a request from Anna to herself", () => setDoc(requestDoc(cecilia, anna.uid, cecilia.uid), { from: anna.uid, to: cecilia.uid, createdAt: Date.now() }));
await denies("Anna files her request under a different id", () => setDoc(requestDoc(anna, anna.uid, "x"), { from: anna.uid, to: cecilia.uid, createdAt: Date.now() }));
await denies("Anna adds a field to her request", () => setDoc(requestDoc(anna, anna.uid, cecilia.uid), { from: anna.uid, to: cecilia.uid, createdAt: Date.now(), note: "hi" }));
await allows("Bertil reads the request to him", () => getDoc(requestDoc(bertil, anna.uid, bertil.uid)));
await allows("Anna reads the request she sent", () => getDoc(requestDoc(anna, anna.uid, bertil.uid)));
await denies("Cecilia reads a request between the others", () => getDoc(requestDoc(cecilia, anna.uid, bertil.uid)));
await allows("Bertil lists requests to him", async () => must((await getDocs(query(collection(bertil.db, "friendRequests"), where("to", "==", bertil.uid)))).size === 1, "expected one"));
await allows("Anna lists requests from her", async () => must((await getDocs(query(collection(anna.db, "friendRequests"), where("from", "==", anna.uid)))).size === 1, "expected one"));
await denies("Cecilia lists requests to Bertil", () => getDocs(query(collection(cecilia.db, "friendRequests"), where("to", "==", bertil.uid))));
await denies("Cecilia deletes the request to Bertil", () => deleteDoc(requestDoc(cecilia, anna.uid, bertil.uid)));

console.log("\nAccepting");
await denies("Cecilia accepts on Bertil's behalf", () => {
  const batch = writeBatch(cecilia.db);
  batch.set(friendshipDoc(cecilia, anna.uid, bertil.uid), { members: [anna.uid, bertil.uid].sort(), since: Date.now() });
  batch.delete(requestDoc(cecilia, anna.uid, bertil.uid));
  return batch.commit();
});
await denies("Anna accepts her own request", () => accept(anna, bertil.uid));
await denies("Bertil creates the friendship but leaves the request standing", () => setDoc(friendshipDoc(bertil, anna.uid, bertil.uid), { members: [anna.uid, bertil.uid].sort(), since: Date.now() }));
await denies("Bertil befriends Cecilia, who never asked", () => accept(bertil, cecilia.uid));
await denies("Bertil accepts under a wrong pair id", () => {
  const batch = writeBatch(bertil.db);
  batch.set(doc(bertil.db, "friendships", "wrong-id"), { members: [anna.uid, bertil.uid].sort(), since: Date.now() });
  batch.delete(requestDoc(bertil, anna.uid, bertil.uid));
  return batch.commit();
});
await allows("Bertil accepts Anna", () => accept(bertil, anna.uid));
await allows("The request is gone", async () => must((await getDocs(query(collection(anna.db, "friendRequests"), where("from", "==", anna.uid)))).empty, "request still there"));
await allows("Anna lists her friendships and finds Bertil", async () => {
  const friendships = await getDocs(query(collection(anna.db, "friendships"), where("members", "array-contains", anna.uid)));
  must(friendships.size === 1 && friendships.docs[0].data().members.includes(bertil.uid), "expected Bertil");
});
await denies("Cecilia lists Anna's friendships", () => getDocs(query(collection(cecilia.db, "friendships"), where("members", "array-contains", anna.uid))));
await denies("Cecilia reads the friendship", () => getDoc(friendshipDoc(cecilia, anna.uid, bertil.uid)));
await denies("Anna asks Bertil although they are friends", () => request(anna, bertil.uid));
console.log("\nFriends see each other's progress");
const annasYear = (who) => doc(who.db, "users", anna.uid, "years", "2026");
await allows("Anna saves her December", () => setDoc(annasYear(anna), { opened: [1], workouts: {}, updatedAt: Date.now() }));
await allows("Bertil, her friend, reads it", async () => must((await getDoc(annasYear(bertil))).exists(), "no progress"));
await denies("Bertil changes it", () => setDoc(annasYear(bertil), { opened: [1, 2], workouts: {}, updatedAt: Date.now() }));
await denies("Bertil lists her Decembers", () => getDocs(collection(bertil.db, "users", anna.uid, "years")));
await denies("Cecilia, no friend, reads it", () => getDoc(annasYear(cecilia)));
await denies("Cecilia ends the others' friendship", () => deleteDoc(friendshipDoc(cecilia, anna.uid, bertil.uid)));
await allows("Anna ends the friendship", () => deleteDoc(friendshipDoc(anna, anna.uid, bertil.uid)));

console.log("\nDeclining and withdrawing");
await allows("Bertil asks Anna now", () => request(bertil, anna.uid));
await allows("Anna declines", () => deleteDoc(requestDoc(anna, bertil.uid, anna.uid)));
await allows("Bertil asks again", () => request(bertil, anna.uid));
await allows("Bertil withdraws", () => deleteDoc(requestDoc(bertil, bertil.uid, anna.uid)));

console.log("\nProgress is private again");
await denies("Bertil, no longer a friend, reads Anna's December", () => getDoc(annasYear(bertil)));

console.log(failures ? `\n${failures} FAILED` : "\nALL PASSED");
await Promise.all([anna, bertil, cecilia, nobody].map((who) => deleteApp(who.app)));
process.exit(failures);
