// A December's progress, one record per calendar year:
//   { opened: [day, ...],
//     workouts: { [day]: { moves: { [moveDay]: { reps, seconds } }, seconds, on } } }
// A workout is a day's whole routine (moves 1..day), done in exercise mode. A move ticked done
// carries the reps the person logged (null until they do) and the time they spent on it; the
// workout's seconds is the total time of its last finished run, pauses left out. `on` is the
// calendar day its moves were last ticked on: a workout caught up after its own day counts in the
// stats, but not in the streak. Updates return a new object.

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

// Where Santa is on the slope. Today's workout finished, he has skied on to tomorrow's gift (past
// day 24, to the lodge). Yesterday's missed (or only caught up later), he lies head-first in the
// snow by yesterday's gift until today's is done. Otherwise he waits by today's gift.
export function santaSpot(progress, currentDay) {
  if (isWorkoutDone(progress, currentDay)) return { day: currentDay + 1, crashed: false };
  if (currentDay > 1 && !isOnTime(progress, currentDay - 1)) return { day: currentDay - 1, crashed: true };
  return { day: currentDay, crashed: false };
}

export function markOpened(progress, day) {
  return progress.opened.includes(day) ? progress : { ...progress, opened: [...progress.opened, day] };
}

// The reps to suggest for a move: what was logged for it on the latest earlier day.
function lastReps(progress, day, moveDay) {
  for (let d = day - 1; d >= moveDay; d -= 1) {
    const reps = moveLog(progress, d, moveDay)?.reps;
    if (reps != null) return reps;
  }
  return null;
}

// A move ticked done in exercise mode, on calendar day `today`. Doing it again keeps the reps
// already logged that day.
export function markMoveDone(progress, day, moveDay, today = day) {
  const workout = workoutOf(progress, day);
  if (workout.moves[moveDay]) return progress;
  return withWorkout(progress, day, { ...workout, on: today, moves: { ...workout.moves, [moveDay]: { reps: lastReps(progress, day, moveDay) } } });
}

export function setReps(progress, day, moveDay, reps) {
  const workout = workoutOf(progress, day);
  if (!workout.moves[moveDay]) return progress;
  return withWorkout(progress, day, { ...workout, moves: { ...workout.moves, [moveDay]: { ...workout.moves[moveDay], reps } } });
}

// Exercise mode reached its end: the run's total time, and the time spent on each move done.
export function finishWorkout(progress, day, seconds, moveSeconds) {
  const workout = workoutOf(progress, day);
  const moves = Object.fromEntries(Object.entries(workout.moves).map(([move, log]) =>
    [move, moveSeconds[move] ? { ...log, seconds: moveSeconds[move] } : log]));
  return withWorkout(progress, day, { ...workout, moves, seconds });
}

export function formatDuration(seconds) {
  const h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60), s = seconds % 60;
  const mm = String(m).padStart(2, "0"), ss = String(s).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

// The numbers for the stats sheet. The streak counts consecutive days done on time, back from the
// latest unlocked day (or the day before it, while today's is still to do). Workouts done counts
// every finished routine, late ones too. Per move: the reps logged (seconds held, for holds) and the
// days it was done.
export function progressStats(progress, exercises, latestDay) {
  const finished = new Set(exercises.map((move) => move.day).filter((day) => isWorkoutDone(progress, day)));
  const kept = new Set(exercises.map((move) => move.day).filter((day) => isOnTime(progress, day)));
  let streak = 0;
  for (let day = kept.has(latestDay) ? latestDay : latestDay - 1; kept.has(day); day -= 1) streak += 1;
  let best = 0, run = 0;
  exercises.forEach(({ day }) => { run = kept.has(day) ? run + 1 : 0; best = Math.max(best, run); });
  const times = exercises.map(({ day }) => ({ day, seconds: workoutSeconds(progress, day) })).filter((time) => time.seconds);
  const moves = exercises.map((move) => {
    let total = 0, days = 0;
    Object.values(progress.workouts).forEach((workout) => {
      const log = workout.moves?.[move.day];
      if (!log) return;
      days += 1;
      total += (move.hold ? log.seconds : log.reps) || 0;
    });
    return { ...move, total, days };
  }).filter((move) => move.days);
  return {
    streak, best, finished: finished.size, times, moves,
    totalSeconds: times.reduce((sum, time) => sum + time.seconds, 0),
  };
}
