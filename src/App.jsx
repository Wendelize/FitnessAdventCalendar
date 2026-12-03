import { useEffect, useMemo, useState } from "react";
import { PixelRun, PixelRunWorkout } from "./PixelRun.jsx";
import { StatsSheet } from "./StatsSheet.jsx";
import { FriendsSheet } from "./FriendsSheet.jsx";
import { RescueSheet, rescueNote } from "./RescueSheet.jsx";
import { accountsEnabled, signInWithGoogle } from "./firebase.js";
import { useProgress } from "./useProgress.js";
import { useFriends } from "./useFriends.js";
import * as P from "./progress.js";

// Moves you hold rather than repeat: their log is the seconds held, not reps.
const HOLDS = new Set(["Side plank", "Plank"]);

// A cumulative Christmas movement calendar: one new exercise joins the workout each day of December.
// The optional fifth entry names the move's illustration in moveArt.js.
const exercises = [
  ["Dead bug", "Core", 2, "Lie on your back with knees and hands up, palms pressing lightly into your knees. Hold that press on one side while the other arm and leg slowly reach out long. Keep your lower back on the floor, come back, and switch sides.", "dead-bug"],
  ["Squats", "Leg strength", 2, "Sit your hips back and down with your chest lifted, then drive through your feet to stand.", "squats"],
  ["Side plank", "Core", 1, "Support yourself on one forearm or hand and hold your body in one long, straight line.", "side-plank"],
  ["Crab walk", "Glutes & hips", 2, "Stay in a shallow squat and step sideways while keeping steady outward pressure on a band above your knees.", "crab-walk"],
  ["Sit-ups", "Core", 2, "Lie on your back with knees bent, curl your torso up toward your knees, then lower slowly.", "sit-ups"],
  ["Plank", "Core", 1, "Hold a straight line from head to heels on your forearms or hands while bracing your core.", "plank"],
  ["Chair squats", "Leg strength", 2, "Reach your hips back toward a chair, then stand tall through your feet."],
  ["Arm circles", "Shoulders", 1, "Start with small circles and gradually make them a little bigger."],
  ["Standing knee drives", "Core & cardio", 2, "Bring one knee up at a time, staying tall and moving at your own pace."],
  ["Incline push-ups", "Upper body", 2, "Use a sturdy counter or wall and keep your body in one straight line."],
  ["Hip hinges", "Mobility", 2, "Soften your knees and send your hips back, keeping your spine long."],
  ["March in place", "Easy cardio", 2, "Stand tall, find your rhythm, and let your arms swing naturally."],
  ["Reverse lunges", "Leg strength", 2, "Step back gently, use a wall for balance, and keep the range comfortable."],
  ["Cat-cow stretch", "Back & mobility", 2, "On hands and knees, gently round and lengthen your spine with each breath."],
  ["Marching glute bridge", "Glutes & core", 2, "From a bridge, lift one foot just a little, then alternate without rocking."],
  ["Standing punches", "Cardio", 2, "Punch forward softly, alternating sides, with relaxed shoulders."],
  ["Bird-dog crunches", "Core", 2, "Reach long, then draw your elbow and knee toward each other with control."],
  ["Side leg lifts", "Hips", 2, "Hold a chair if you like and lift one leg gently out to the side."],
  ["Seated twists", "Mobility", 2, "Sit tall and turn gently from your upper back, breathing as you move."],
  ["Step-back taps", "Balance & cardio", 2, "Tap one foot behind you at a comfortable pace, then switch sides."],
  ["Wall angels", "Shoulders", 2, "Slide your arms up a wall only as far as feels easy and pain-free."],
  ["Standing hamstring stretch", "Flexibility", 2, "Place one heel forward and hinge gently until you feel a light stretch."],
  ["Skater steps", "Cardio", 2, "Step side to side with a soft bend in your knees. Keep it low impact."],
  ["Full-body stretch", "Recovery", 3, "Reach tall, take a slow breath, and let your shoulders soften as you exhale."],
].map(([name, focus, minutes, cue, art], i) => ({ day: i + 1, name, focus, minutes, cue, art, hold: HOLDS.has(name) }));

// The preview controls (fake date, unlock all, reset) exist only in `npm run dev`; Vite strips them from the build.
const SHOW_DEV_CONTROLS = import.meta.env.DEV;

function firstPreviewDate() {
  const now = new Date();
  if (!SHOW_DEV_CONTROLS || now.getMonth() === 11) return now;
  if (now.getMonth() === 0) return new Date(now.getFullYear() - 1, 11, 24);
  return new Date(now.getFullYear(), 11, 1);
}

function localDateValue(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function calendarYearFor(date) { return date.getMonth() === 0 ? date.getFullYear() - 1 : date.getFullYear(); }

function App() {
  const [previewDate, setPreviewDate] = useState(firstPreviewDate);
  const [unlockAll, setUnlockAll] = useState(false);
  const [activeDay, setActiveDay] = useState(null);
  const [firstOpening, setFirstOpening] = useState(false); // the active day had never been opened: unwrap its gift
  const [statsOpen, setStatsOpen] = useState(false);
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [rescueOpen, setRescueOpen] = useState(null); // the day whose streak rescue sheet is open
  const [devOpen, setDevOpen] = useState(() => localStorage.getItem("fitness-advent-dev") !== "closed");
  const year = calendarYearFor(previewDate);
  const { user, progress, update, reset, syncError } = useProgress(year);
  const friends = useFriends(user?.uid, year);
  const availableDays = useMemo(() => {
    if (unlockAll || previewDate.getFullYear() > year) return 24;
    if (previewDate.getFullYear() === year && previewDate.getMonth() === 11) return Math.min(24, previewDate.getDate());
    return 0;
  }, [previewDate, unlockAll, year]);
  const currentDay = previewDate.getMonth() === 11 ? Math.min(24, previewDate.getDate()) : 1;

  const sheetOpen = Boolean(activeDay || statsOpen || friendsOpen || rescueOpen);
  const stats = useMemo(() => P.progressStats(progress, exercises, availableDays), [progress, availableDays]);
  // Yesterday missed: today offers a streak rescue for it (see RescueSheet), on the slope and inside its gift.
  const rescueDay = P.rescuableDay(progress, currentDay);
  const rescueRecord = rescueDay ? P.rescueOf(progress, rescueDay) : null;
  const rescue = rescueDay ? { day: rescueDay, active: rescueRecord?.on === currentDay, note: rescueNote(rescueRecord, exercises, currentDay) } : null;
  // Under the FRIENDS button: who is waiting for an answer, else how many friends.
  const friendsNote = friends.incoming.length
    ? { text: `${friends.incoming.length} ASKING ▶`, news: true }
    : { text: user ? `${String(friends.friends.length).padStart(2, "0")} ${friends.friends.length === 1 ? "BUDDY" : "BUDDIES"}` : "SIGN IN", news: false };

  useEffect(() => { localStorage.setItem("fitness-advent-dev", devOpen ? "open" : "closed"); }, [devOpen]);
  // The day is read from the clock when the app opens. An installed app brought back from the
  // background after midnight reads it again, so the new day appears without a relaunch.
  useEffect(() => {
    if (SHOW_DEV_CONTROLS) return undefined;
    const refreshDate = () => {
      if (document.visibilityState !== "visible") return;
      setPreviewDate((current) => (localDateValue(current) === localDateValue(new Date()) ? current : new Date()));
    };
    document.addEventListener("visibilitychange", refreshDate);
    return () => document.removeEventListener("visibilitychange", refreshDate);
  }, []);
  // A reload with a sheet open starts on the slope, but the browser keeps the sheet's history entry.
  // Clear it, or the next sheet's back step would land on it and stay open.
  useEffect(() => { if (window.history.state?.sheet) window.history.replaceState(null, ""); }, []);
  useEffect(() => {
    if (!sheetOpen) return undefined;
    const onKeyDown = (event) => event.key === "Escape" && (window.history.state?.sheet ? window.history.back() : dismissSheet());
    window.addEventListener("keydown", onKeyDown);
    document.body.classList.add("sheet-open");
    return () => { window.removeEventListener("keydown", onKeyDown); document.body.classList.remove("sheet-open"); };
  }, [sheetOpen]);

  function openDay(day) {
    if (day > availableDays) return;
    setFirstOpening(!progress.opened.includes(day));
    update((current) => P.markOpened(current, day));
    window.history.pushState({ sheet: day, phase: "gift", depth: 1 }, "");
    setActiveDay(day);
  }
  function openStats() {
    window.history.pushState({ sheet: "stats", depth: 1 }, "");
    setStatsOpen(true);
  }
  function openFriends() {
    window.history.pushState({ sheet: "friends", depth: 1 }, "");
    setFriendsOpen(true);
  }
  // The sheet keeps the day it opened for: once the rescue succeeds the day no longer needs one,
  // but the sheet stays to say so.
  function openRescue() {
    window.history.pushState({ sheet: "rescue", depth: 1 }, "");
    setRescueOpen(rescueDay);
  }
  // From the missed day's gift (one history entry deep) straight to its rescue, in the same entry.
  function switchToRescue() {
    window.history.replaceState({ sheet: "rescue", depth: 1 }, "");
    setActiveDay(null);
    setRescueOpen(rescueDay);
  }
  // The open sheet, and each step inside it, is a browser history entry, so the phone's back gesture,
  // the browser's back button and Escape all step back through it. `depth` counts the sheet's entries:
  // closing goes back past all of them, and the sheet hears the popstate and dismisses itself.
  function closeSheet() {
    if (!sheetOpen) return;
    const depth = window.history.state?.sheet ? window.history.state.depth : 0;
    if (depth) window.history.go(-depth);
    else dismissSheet();
  }
  // From a rescue whose reps are done straight to today's gift, in the same history entry.
  function switchToToday() {
    window.history.replaceState({ sheet: currentDay, phase: "gift", depth: 1 }, "");
    setRescueOpen(null);
    setFirstOpening(!progress.opened.includes(currentDay));
    update((current) => P.markOpened(current, currentDay));
    setActiveDay(currentDay);
  }
  function dismissSheet() { setActiveDay(null); setStatsOpen(false); setFriendsOpen(false); setRescueOpen(null); }
  // Signing in straight from the slope, before anything is done: the account starts empty, or
  // brings back what was done on another device.
  function signIn() {
    signInWithGoogle().catch((error) => window.alert(`Couldn't sign in: ${error.message || error}`));
  }
  function resetProgress() {
    if (!window.confirm(`Reset all progress for December ${year}${user ? ", in your account too" : ""}?`)) return;
    reset();
    closeSheet();
  }
  function changePreviewDate(value) {
    if (!value) return;
    setPreviewDate(new Date(`${value}T12:00:00`));
    closeSheet();
  }

  return <div className="app-shell">
    {SHOW_DEV_CONTROLS && (devOpen
      ? <section className="dev-strip" aria-label="Preview controls">
        <span className="dev-tag">TEST</span>
        <label>PREVIEW DATE<input value={localDateValue(previewDate)} onChange={(event) => changePreviewDate(event.target.value)} type="date"/></label>
        <label className="dev-toggle"><input type="checkbox" checked={unlockAll} onChange={(event) => setUnlockAll(event.target.checked)}/><span className="dev-track"/>UNLOCK ALL 24 DAYS</label>
        <button type="button" onClick={resetProgress}>RESET PROGRESS</button>
        <button type="button" className="dev-hide" onClick={() => setDevOpen(false)}>HIDE ✕</button>
      </section>
      : <button type="button" className="dev-show" onClick={() => setDevOpen(true)} aria-label="Show preview controls">TEST</button>)}
    <main className="app-frame" aria-label="Fitness Advent Calendar">
      <PixelRun exercises={exercises} availableDays={availableDays} progress={progress} currentDay={currentDay} openDay={openDay}
        streak={stats.streak} openStats={openStats} openFriends={accountsEnabled ? openFriends : null} friendsNote={friendsNote}
        rescue={rescue} openRescue={openRescue} signIn={accountsEnabled && user === null ? signIn : null} sheetOpen={sheetOpen}/>
    </main>
    {activeDay && <PixelRunWorkout exercises={exercises} day={activeDay} today={currentDay} unwrap={firstOpening} progress={progress} update={update}
      rescue={activeDay === rescueDay ? switchToRescue : null} close={closeSheet} dismiss={dismissSheet}/>}
    {rescueOpen && <RescueSheet exercises={exercises} day={rescueOpen} today={currentDay} progress={progress} update={update} openToday={switchToToday} close={closeSheet} dismiss={dismissSheet}/>}
    {statsOpen && <StatsSheet stats={stats} user={user} syncError={syncError} close={closeSheet} dismiss={dismissSheet}/>}
    {friendsOpen && <FriendsSheet user={user} friends={friends} exercises={exercises} availableDays={availableDays} close={closeSheet} dismiss={dismissSheet}/>}
  </div>;
}

export default App;
