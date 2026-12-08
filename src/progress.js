// A December's progress, one record per calendar year:
//   { opened: [day, ...],
//     workouts: { [day]: { moves: { [moveDay]: { reps, seconds, sideSeconds } }, seconds, on, rescue } } }
// A workout is a day's whole routine (moves 1..day), done in exercise mode. A move ticked done
// carries the reps the person logged (null until they do; per leg or side on a one-side-at-a-time
// move, the other side taken as the same) and the time they spent on it, on a one-side move split
// into sideSeconds { right, left } as well (logs from before the split have only the total); the
// workout's seconds is its total time, pauses left out: its last finished run, or the runs it was
// split into, added up (see finishWorkout). `on` is the
// calendar day its moves were last ticked on: a workout caught up after its own day counts in the
// stats, but not in the streak. A missed day's `rescue` is the streak rescue done the day after
// (see startRescue): { on, move, reps, factor, logged: [reps, ...] }. Updates return a new object.

export const emptyProgress = () => ({ opened: [], workouts: {} });

const storageKey = (year) => `fitness-advent-progress-${year}`;

// What's in the browser, and whose it is: owner is the signed-in user's uid it mirrors, or null
// for progress made signed out (which gets merged into the account on the next sign-in).
export function loadLocal(year) {
  try {
    const stored = localStorage.getItem(storageKey(year));
    if (stored) {
      const { owner = null, opened = [], workouts = {} } = JSON.parse(stored);
      return { owner, progress: { opened, workouts } };
    }
  } catch { /* unreadable: start fresh */ }
  return { owner: null, progress: migrateLegacy(year) };
}

export function saveLocal(year, progress, owner) {
  try { localStorage.setItem(storageKey(year), JSON.stringify({ owner, ...progress })); } catch { /* storage full or blocked */ }
}

export function clearLocal() {
  try {
    Object.keys(localStorage).filter((key) => key.startsWith("fitness-advent-progress-")).forEach((key) => localStorage.removeItem(key));
  } catch { /* storage blocked */ }
}

// Before per-day workouts, "completed" listed the moves ticked anywhere. Each becomes a tick on
// that move's own day.
function migrateLegacy(year) {
  const read = (type) => {
    try { return JSON.parse(localStorage.getItem(`fitness-advent-${type}-${year}`) || "[]"); }
    catch { return []; }
  };
  const progress = { opened: read("opened"), workouts: {} };
  read("completed").forEach((day) => { progress.workouts[day] = { moves: { [day]: { reps: null } } }; });
  return progress;
}

// Progress made signed out, folded into what the account already has: opened days and ticks are
// unioned, and where both have the same day or tick, the account's wins unless the local one has
// something the account's lacks (reps, a time).
export function mergeProgress(account, local) {
  const opened = [...new Set([...account.opened, ...local.opened])].sort((a, b) => a - b);
  const workouts = { ...account.workouts };
  Object.entries(local.workouts).forEach(([day, mine]) => {
    const theirs = workouts[day];
    if (!theirs) { workouts[day] = mine; return; }
    const moves = { ...mine.moves };
    Object.entries(theirs.moves || {}).forEach(([move, tick]) => { moves[move] = { ...moves[move], ...dropEmpty(tick) }; });
    workouts[day] = { ...mine, ...dropEmpty(theirs), moves };
  });
  return { opened, workouts };
}
const dropEmpty = (object) => Object.fromEntries(Object.entries(object).filter(([, value]) => value != null));

const workoutOf = (progress, day) => progress.workouts[day] || { moves: {} };
const withWorkout = (progress, day, workout) => ({ ...progress, workouts: { ...progress.workouts, [day]: workout } });

export const isMoveDone = (progress, day, moveDay) => Boolean(workoutOf(progress, day).moves[moveDay]);
export const movesDone = (progress, day) => Object.keys(workoutOf(progress, day).moves).filter((move) => Number(move) <= day).length;
export const isWorkoutDone = (progress, day) => movesDone(progress, day) >= day;
export const moveLog = (progress, day, moveDay) => workoutOf(progress, day).moves[moveDay] || null;
export const workoutSeconds = (progress, day) => workoutOf(progress, day).seconds ?? null;
// Done on its own day. A workout from before `on` was tracked is taken as done on time.
export const isOnTime = (progress, day) => isWorkoutDone(progress, day) && (workoutOf(progress, day).on ?? day) <= day;

// --- streak rescue ----------------------------------------------------------------------------
// A missed day can be rescued the day after: a wheel picks one of the missed workout's moves, the
// person does it for as many reps as they can in one go and logs the count (`reps`), and the Wheel
// of Evil picks a multiplier (`factor`). Before midnight they then do reps × factor more of that
// move, logged as they go in batches (`logged`), and today's own workout as well. Each result is
// saved as it lands, so the wheels can't be spun again. Only a finished rescue keeps the streak.
export const rescueOf = (progress, day) => workoutOf(progress, day).rescue || null;
export const rescueTarget = (rescue) => (rescue?.reps && rescue.factor ? rescue.reps * rescue.factor : null);
export const rescueLogged = (rescue) => (rescue?.logged || []).reduce((sum, reps) => sum + reps, 0);
export const isRescueRepsDone = (rescue) => Boolean(rescueTarget(rescue)) && rescueLogged(rescue) >= rescueTarget(rescue);
// The reps are done, and so is the workout of the day they were done on, on time.
export function isRescued(progress, day) {
  const rescue = rescueOf(progress, day);
  return isRescueRepsDone(rescue) && isOnTime(progress, rescue.on);
}
// A day keeps the streak going if its workout was done that day, or it was rescued the day after.
export const countsForStreak = (progress, day) => isOnTime(progress, day) || isRescued(progress, day);

// The day that can be rescued today: yesterday, if it was missed and the day before it was done on
// time (or it was day 1). Two misses in a row, or a miss right after a rescue, break the streak for good.
export function rescuableDay(progress, today) {
  const missed = today - 1;
  if (missed < 1 || countsForStreak(progress, missed)) return null;
  return missed === 1 || isOnTime(progress, missed - 1) ? missed : null;
}

export function startRescue(progress, day, today, moveDay) {
  return withWorkout(progress, day, { ...workoutOf(progress, day), rescue: { on: today, move: moveDay, reps: null, factor: null, logged: [] } });
}
function withRescue(progress, day, change) {
  const workout = workoutOf(progress, day);
  return workout.rescue ? withWorkout(progress, day, { ...workout, rescue: { ...workout.rescue, ...change(workout.rescue) } }) : progress;
}
export const setRescueReps = (progress, day, reps) => withRescue(progress, day, () => ({ reps }));
export const setRescueFactor = (progress, day, factor) => withRescue(progress, day, () => ({ factor }));
export const logRescueReps = (progress, day, reps) => withRescue(progress, day, (rescue) => ({ logged: [...(rescue.logged || []), reps] }));
export const undoRescueReps = (progress, day) => withRescue(progress, day, (rescue) => ({ logged: (rescue.logged || []).slice(0, -1) }));

// Where Santa is on the slope. Today's workout finished, he has skied on to tomorrow's gift (past
// day 24, to the lodge). Yesterday's missed (and not rescued), he lies head-first in the snow by
// yesterday's gift until today's is done. Otherwise he waits by today's gift.
export function santaSpot(progress, currentDay) {
  if (isWorkoutDone(progress, currentDay)) return { day: currentDay + 1, crashed: false };
  if (currentDay > 1 && !countsForStreak(progress, currentDay - 1)) return { day: currentDay - 1, crashed: true };
  return { day: currentDay, crashed: false };
}

export function markOpened(progress, day) {
  return progress.opened.includes(day) ? progress : { ...progress, opened: [...progress.opened, day] };
}

// What was logged for a move on the latest earlier day's workout: its reps (what a new tick starts
// from, and what the player shows as last time), or for a hold, the seconds it was held.
export function lastLogged(progress, day, moveDay, key = "reps") {
  for (let d = day - 1; d >= moveDay; d -= 1) {
    const value = moveLog(progress, d, moveDay)?.[key];
    if (value != null) return value;
  }
  return null;
}

// A move ticked done in exercise mode, on calendar day `today`. Doing it again keeps the reps
// already logged that day.
export function markMoveDone(progress, day, moveDay, today = day) {
  const workout = workoutOf(progress, day);
  if (workout.moves[moveDay]) return progress;
  return withWorkout(progress, day, { ...workout, on: today, moves: { ...workout.moves, [moveDay]: { reps: lastLogged(progress, day, moveDay) } } });
}

export function setReps(progress, day, moveDay, reps) {
  const workout = workoutOf(progress, day);
  if (!workout.moves[moveDay]) return progress;
  return withWorkout(progress, day, { ...workout, moves: { ...workout.moves, [moveDay]: { ...workout.moves[moveDay], reps } } });
}

// Exercise mode reached its end: the run's total time, and the time spent on each move done (and
// on each side of a one-side move: { right, left } by move in sideSeconds). A workout can be split
// into parts (moves set aside for later in the day): with `add`, the run is another part of a
// workout not yet done, and its time adds to the parts before; without, it replaces them (a redo).
export function finishWorkout(progress, day, seconds, moveSeconds, sideSeconds = {}, { add = false } = {}) {
  const workout = workoutOf(progress, day);
  const moves = Object.fromEntries(Object.entries(workout.moves).map(([move, log]) =>
    [move, moveSeconds[move] ? { ...log, seconds: moveSeconds[move], ...(sideSeconds[move] && { sideSeconds: sideSeconds[move] }) } : log]));
  return withWorkout(progress, day, { ...workout, moves, seconds: add ? (workout.seconds || 0) + seconds : seconds });
}

// The leaderboard's order between two people's stats: the longer streak first, then more workouts
// finished, then more time put in. Zero means they stand equal (and share a rank).
export const compareStandings = (a, b) => b.streak - a.streak || b.finished - a.finished || b.totalSeconds - a.totalSeconds;

export function formatDuration(seconds) {
  const h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60), s = seconds % 60;
  const mm = String(m).padStart(2, "0"), ss = String(s).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

// The numbers for the stats sheet. The streak counts consecutive days done on time or rescued, back
// from the latest unlocked day (or the day before it, while today's is still to do). Workouts done
// counts every finished routine, late ones too. Per move: the personal best, the most reps logged
// in one workout (per leg or side on a one-side move; a rescue's max set counts too) or for a hold
// the longest hold (one side of a one-side hold: the longer side where they were timed apart, else
// half the total), the day it was set, and the days the move was done.
export function progressStats(progress, exercises, latestDay) {
  const days = exercises.map((move) => move.day);
  const finished = new Set(days.filter((day) => isWorkoutDone(progress, day)));
  const kept = new Set(days.filter((day) => countsForStreak(progress, day)));
  let streak = 0;
  for (let day = kept.has(latestDay) ? latestDay : latestDay - 1; kept.has(day); day -= 1) streak += 1;
  let best = 0, run = 0;
  days.forEach((day) => { run = kept.has(day) ? run + 1 : 0; best = Math.max(best, run); });
  const times = days.map((day) => ({ day, seconds: workoutSeconds(progress, day) })).filter((time) => time.seconds);
  const moves = exercises.map((move) => {
    let best = 0, bestDay = null, count = 0;
    const consider = (value, day) => { if (value > best) { best = value; bestDay = day; } };
    Object.entries(progress.workouts).forEach(([day, workout]) => {
      const log = workout.moves?.[move.day];
      if (log) {
        count += 1;
        const held = log.sideSeconds ? Math.max(log.sideSeconds.right || 0, log.sideSeconds.left || 0) : move.sides ? Math.round((log.seconds || 0) / 2) : log.seconds;
        consider((move.hold ? held : log.reps) || 0, Number(day));
      }
      const rescue = workout.rescue;
      if (rescue?.move === move.day && rescue.reps) {
        count += 1;
        if (!move.hold) consider(rescue.reps, rescue.on);
      }
    });
    return { ...move, best, bestDay, days: count };
  }).filter((move) => move.days);
  return {
    streak, best, finished: finished.size, rescued: days.filter((day) => isRescued(progress, day)).length, times, moves,
    totalSeconds: times.reduce((sum, time) => sum + time.seconds, 0),
  };
}
