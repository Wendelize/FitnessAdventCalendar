import { useCallback, useEffect, useRef, useState } from "react";
import { saveProgress, watchProgress, watchUser } from "./firebase.js";
import { clearLocal, emptyProgress, loadLocal, mergeProgress, saveLocal } from "./progress.js";

// The year's progress, kept in the browser and, while signed in, in the account. Signed out,
// it lives only in localStorage. On sign-in, progress made signed out is merged into the account;
// after that the account is the source and the browser mirrors it. Signing out clears the mirror.
export function useProgress(year) {
  const [user, setUser] = useState(undefined); // undefined until Firebase has restored the session
  const [progress, setProgressState] = useState(() => loadLocal(year).progress);
  const [syncError, setSyncError] = useState(null);
  const current = useRef({ year, progress, owner: loadLocal(year).owner });

  const show = useCallback((next) => {
    current.current.progress = next;
    setProgressState(next);
    saveLocal(current.current.year, next, current.current.owner);
  }, []);

  useEffect(() => watchUser((next) => {
    setUser(next);
    // Signed out (or the session ended elsewhere) while the browser mirrors an account: let it go.
    if (!next && current.current.owner) {
      clearLocal();
      current.current.owner = null;
      show(emptyProgress());
    }
  }), [show]);

  useEffect(() => {
    const local = loadLocal(year);
    current.current = { year, progress: local.progress, owner: local.owner };
    setProgressState(local.progress);
  }, [year]);

  const uid = user?.uid;
  useEffect(() => {
    if (!uid) return undefined;
    let first = true;
    return watchProgress(uid, year, (account, fromCache) => {
      setSyncError(null);
      if (first) {
        // Not in the offline cache: wait for the server rather than overwrite what it has.
        if (!account && fromCache) return;
        first = false;
        const local = current.current;
        // Signed-out progress joins the account's; a mirror of this account is replaced by it.
        const merged = local.owner === uid ? account || local.progress : mergeProgress(account || emptyProgress(), local.progress);
        current.current.owner = uid;
        show(merged);
        if (JSON.stringify(merged) !== JSON.stringify(account)) saveProgress(uid, year, merged).catch(setSyncError);
        return;
      }
      if (account) show(account);
    }, setSyncError);
  }, [uid, year, show]);

  const update = useCallback((change) => {
    const next = change(current.current.progress);
    if (next === current.current.progress) return;
    show(next);
    if (uid && current.current.owner === uid) saveProgress(uid, year, next).catch(setSyncError);
  }, [uid, year, show]);

  const reset = useCallback(() => {
    show(emptyProgress());
    if (uid && current.current.owner === uid) saveProgress(uid, year, emptyProgress()).catch(setSyncError);
  }, [uid, year, show]);

  return { user, progress, update, reset, syncError };
}
