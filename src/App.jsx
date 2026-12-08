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
// The fifth entry names the move's illustration in moveArt.js. The sixth, if any, says how the move
// is done in exercise mode: `sides` ("leg" or "side") is a move done one side at a time, so the player
// splits it into a right and a left half with no rest in between; `variants` lists the ways it can be
// done, each with a label and its own illustration, for a toggle in the player (the first is the default);
// `arts` lists several illustrations the player shows side by side (the fifth entry is the one for lists).
const exercises = [
  ["Dead bug", "Core", 2, "Lie on your back with knees and hands up, palms pressing lightly into your knees. Hold that press on one side while the other arm and leg slowly reach out long. Keep your lower back on the floor, come back, and switch sides.", "dead-bug"],
  ["Squats", "Leg strength", 2, "Sit your hips back and down with your chest lifted, then drive through your feet to stand.", "squats"],
  ["Side plank", "Core", 1, "Support yourself on one forearm or hand and hold your body in one long, straight line.", "side-plank", { sides: "side" }],
  ["Push-ups", "Upper body", 2, "From a high plank, lower your chest by bending your elbows, then press the floor away to return.", "push-ups"],
  ["Leg drops", "Core", 2, "Lie with legs raised, lower them together until just above the floor, then lift them back up without arching your lower back. If this is too hard, only lower one leg at a time.", "leg-drops",
    { variants: [["BOTH LEGS", "leg-drops"], ["ONE LEG · EASIER", "leg-drops-single"]] }],
  ["Plank", "Core", 1, "Hold a straight line from head to heels on your forearms or hands while bracing your core.", "plank"],
  ["Lunges", "Leg strength", 2, "Start with one knee bent in the air in front of you, use the same leg to step backwards, bend both knees to lower toward the floor, then push through the front foot to return up.", "lunges", { sides: "leg" }],
  ["Single-leg squat", "Leg strength & balance", 2, "Balance on one leg in front of a chair and slightly lift the other leg in front of you, lower your hips as far as you can with control, then press back up before touching the chair.", "single-leg-squat", { sides: "leg" }],
  ["Shoulder push-ups", "Shoulders", 2, "Stand facing a wall and place your hands around hip height on the wall, bend your elbows to bring your head toward it, then press away. If you are strong enough, do it with your hands on the floor instead.", "shoulder-push-ups-wall",
    { variants: [["ON A WALL", "shoulder-push-ups-wall"], ["ON THE FLOOR · HARDER", "shoulder-push-ups-floor"]] }],
  ["Dips", "Upper body", 2, "Put your back towards a sturdy chair, coffee table, or stair, hands on the object and heels on the ground, bend your elbows to lower your body, then press back up.", "dips"],
  ["Mountain climbers", "Core & cardio", 2, "From a high plank, drive one knee toward your chest at a time while keeping your hips as steady as possible.", "mountain-climbers"],
  ["Donkey kicks", "Glutes", 2, "Stand on hands and knees, keep one knee bent and press its heel upward, then lower.", "donkey-kicks", { sides: "leg" }],
  ["Russian twist", "Core", 2, "Sit with knees bent and heels raised from the floor, lean back slightly, and rotate your torso side to side with hands together.", "russian-twist"],
  ["Worm", "Full body", 2, "From standing, place your hands down on the floor, walk them forward into a plank, then walk them back toward your feet and stand up.", "worm"],
  ["Window wiper", "Core", 2, "Lie on your back with legs raised, slowly lower both legs to one side without touching down, then lift them back to center and repeat to the other side.", "window-wiper"],
  ["Pulldowns", "Back & shoulders", 2, "Hold a kitchen towel or resistance band overhead and pull your elbows down toward your sides with controlled shoulders, then raise with control again.", "pulldowns"],
  ["Dragon", "Balance & hamstrings", 2, "Start balanced on one leg with the other knee raised and arms overhead, then hinge forward into a controlled single-leg deadlift and return.", "dragon", { sides: "leg" }],
  ["Hot potato", "Hips & glutes", 2, "Lie on one side with your back against a wall and lift the top leg along the wall, gently pressing the heel into it for control.", "hot-potato", { sides: "side" }],
  ["Glute bridges", "Glutes", 2, "Lie on the floor with knees bent and feet on the floor, squeeze your glutes (your butt) to lift your hips, then lower slowly and repeat.", "glute-bridges"],
  ["Rubber-band kicks", "Hips & glutes", 2, "With a band around your lower calves, balance on one leg and move the other straight leg forward, sideways, and backward.", "rubber-band-kicks-forward",
    { sides: "leg", arts: ["rubber-band-kicks-forward", "rubber-band-kicks-side", "rubber-band-kicks-back"] }],
  ["Twisting back raises", "Back", 2, "Lie face down, lift your chest slightly, gently rotate toward one side at the top, then lower and alternate.", "twisting-back-raises"],
  ["Sit-ups", "Core", 2, "Lie on your back with knees bent, curl your torso up toward your knees, then lower slowly.", "sit-ups"],
  ["Crab walk", "Glutes & hips", 2, "Stay in a shallow squat and step sideways while keeping steady outward pressure on a band below your knees. Keep pressing your knees outward the whole time.", "crab-walk"],
  ["Turning torso", "Core", 2, "Stand tall, lift one knee, and rotate to bring the opposite elbow diagonally toward it before alternating sides.", "turning-torso"],
].map(([name, focus, minutes, cue, art, how = {}], i) => ({ day: i + 1, name, focus, minutes, cue, art, hold: HOLDS.has(name), ...how }));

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
  // Friends who have finished today's workout: they cheer by today's gift on the slope.
  const buddiesDone = useMemo(() => friends.friends
    .filter(({ uid }) => friends.progress[uid] && P.isWorkoutDone(friends.progress[uid], currentDay))
    .map(({ uid }) => ({ uid, profile: friends.profiles[uid] })), [friends.friends, friends.progress, friends.profiles, currentDay]);
  // Under the FRIENDS button: who is waiting for an answer, else how many friends have done today's workout.
  const friendsNote = friends.incoming.length
    ? { text: `${friends.incoming.length} ASKING ▶`, news: true }
    : friends.friends.length
      ? { text: `${buddiesDone.length}/${friends.friends.length} DONE`, news: false }
      : { text: user ? "00 BUDDIES" : "SIGN IN", news: false };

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
        rescue={rescue} openRescue={openRescue} signIn={accountsEnabled && user === null ? signIn : null} sheetOpen={sheetOpen} buddiesDone={buddiesDone}/>
    </main>
    {activeDay && <PixelRunWorkout exercises={exercises} day={activeDay} today={currentDay} unwrap={firstOpening} progress={progress} update={update}
      rescue={activeDay === rescueDay ? switchToRescue : null} close={closeSheet} dismiss={dismissSheet}/>}
    {rescueOpen && <RescueSheet exercises={exercises} day={rescueOpen} today={currentDay} progress={progress} update={update} openToday={switchToToday} close={closeSheet} dismiss={dismissSheet}/>}
    {statsOpen && <StatsSheet stats={stats} user={user} syncError={syncError} close={closeSheet} dismiss={dismissSheet}/>}
    {friendsOpen && <FriendsSheet user={user} friends={friends} progress={progress} stats={stats} exercises={exercises} availableDays={availableDays} currentDay={currentDay} close={closeSheet} dismiss={dismissSheet}/>}
  </div>;
}

export default App;
