// Friends: who you can be found by, who has asked, and who said yes. Pure helpers shared by the
// Firestore layer (firebaseClient.js), the hook (useFriends.js) and the sheet (FriendsSheet.jsx).
//
//   users/{uid}                 { name, photoURL, search: [prefix...], updatedAt }   the account's Google name
//   friendRequests/{from_to}    { from, to, createdAt }                             pending until accepted or declined
//   friendships/{a_b}           { members: [a, b], since }                           a and b sorted, so one doc per pair

export const MIN_SEARCH_LENGTH = 2;
const MAX_WORDS = 6, MAX_WORD_LENGTH = 20;

// Lowercase, accents dropped, punctuation out: "Jörgen O'Neil-Smith" -> "jorgen o neil smith".
export function normalizeName(text) {
  return String(text || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ").trim().replace(/\s+/g, " ");
}

export const searchWords = (text) => normalizeName(text).split(" ").filter(Boolean).map((word) => word.slice(0, MAX_WORD_LENGTH));

// Every prefix (from MIN_SEARCH_LENGTH letters) of every word in the name. Stored on the profile so a
// single array-contains query finds "Fritjof Cavallin" by "fri" as well as by "cav".
export function searchKeys(name) {
  const keys = new Set();
  searchWords(name).slice(0, MAX_WORDS).forEach((word) => {
    for (let n = Math.min(MIN_SEARCH_LENGTH, word.length); n <= word.length; n += 1) keys.add(word.slice(0, n));
  });
  return [...keys];
}

// A typed search matches a profile when each typed word starts some word of the name.
export const matchesSearch = (keys, text) => searchWords(text).every((word) => keys.includes(word));

export const requestId = (from, to) => `${from}_${to}`;
export const pairId = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);

// The account's public face: the Google name (the email's local part if Google gave none) and photo.
export function profileOf(user) {
  const name = user.displayName?.trim() || user.email?.split("@")[0] || "Someone";
  return { name, photoURL: user.photoURL || null, search: searchKeys(name) };
}

// How another person stands to me, from my pending requests and friendships.
export function relationTo(uid, { friends, incoming, outgoing }) {
  if (friends.some((friend) => friend.uid === uid)) return "friend";
  if (incoming.some((request) => request.uid === uid)) return "asked-me";
  if (outgoing.some((request) => request.uid === uid)) return "asked";
  return "none";
}
