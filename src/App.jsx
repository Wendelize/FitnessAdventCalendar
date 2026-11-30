import { useEffect, useMemo, useState } from "react";
import pixelSlopePattern from "./assets/pixel-slope-pattern.png";

const concepts = [
  { id: "handmade", number: "01", name: "Paper & pencil", note: "A sketched holiday journal", glyph: "✎" },
  { id: "fitness", number: "02", name: "Training studio", note: "High contrast, aqua accents", glyph: "↗" },
  { id: "playful", number: "03", name: "Gift parade", note: "Bright, bouncy, and festive", glyph: "★" },
  { id: "evergreen", number: "04", name: "Winter trail", note: "A quiet walk through pines", glyph: "♠" },
  { id: "gift-classic", number: "05", name: "Gift Parade · classic", note: "The original pastel gift grid", glyph: "🎁" },
  { id: "pixel-slope", number: "06", name: "Pixel Summit", note: "A snowy pixel-art adventure", glyph: "▧" },
  { id: "pixel-slalom", number: "07", name: "Pixel Slalom", note: "A full-screen alpine gift run", glyph: "⌁" },
];

const exercises = [
  ["March in place", "Easy cardio", 2, "Stand tall, find your rhythm, and let your arms swing naturally."],
  ["Wall sit", "Leg strength", 1, "Keep your back against the wall and your knees comfortable. Breathe steadily."],
  ["Standing side stretch", "Mobility", 2, "Reach up and over gently. Make space between your ribs as you breathe."],
  ["Glute bridges", "Glutes", 2, "Press through your heels and lift your hips without arching your back."],
  ["Bird dogs", "Core", 2, "Extend opposite arm and leg. Keep your hips level and move with control."],
  ["Calf raises", "Lower legs", 2, "Rise slowly onto your toes, pause, then lower with control."],
  ["Chair squats", "Leg strength", 2, "Reach your hips back toward a chair, then stand tall through your feet."],
  ["Arm circles", "Shoulders", 1, "Start with small circles and gradually make them a little bigger."],
  ["Standing knee drives", "Core & cardio", 2, "Bring one knee up at a time, staying tall and moving at your own pace."],
  ["Incline push-ups", "Upper body", 2, "Use a sturdy counter or wall and keep your body in one straight line."],
  ["Hip hinges", "Mobility", 2, "Soften your knees and send your hips back, keeping your spine long."],
  ["Dead bugs", "Core", 2, "Move opposite arm and leg slowly while keeping your back comfortably grounded."],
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
].map(([name, focus, minutes, cue], i) => ({ day: i + 1, name, focus, minutes, cue }));

function firstPreviewDate() {
  const now = new Date();
  if (now.getMonth() === 11) return now;
  if (now.getMonth() === 0) return new Date(now.getFullYear() - 1, 11, 24);
  return new Date(now.getFullYear(), 11, 1);
}

function localDateValue(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function calendarYearFor(date) { return date.getMonth() === 0 ? date.getFullYear() - 1 : date.getFullYear(); }
function dayLabel(day) { return String(day).padStart(2, "0"); }
function readDays(key) {
  try { return JSON.parse(localStorage.getItem(key) || "[]"); }
  catch { return []; }
}

function ExerciseArt({ day, concept }) {
  const pose = day % 3;
  const accent = concept === "fitness" ? "#62e8e4" : concept === "postcard" ? "#c75149" : concept === "evergreen" ? "#d6bd79" : "#df7863";
  const legs = pose === 1 ? "M100 108 L76 145 M100 108 L127 144" : pose === 2 ? "M100 108 L68 132 M100 108 L124 146" : "M100 108 L80 146 M100 108 L120 145";
  const arms = pose === 1 ? "M100 68 L68 88 M100 68 L131 86" : pose === 2 ? "M100 68 L77 48 M100 68 L128 47" : "M100 68 L71 60 M100 68 L130 58";
  return <svg className="exercise-art" viewBox="0 0 200 170" role="img" aria-label={`Movement sketch for ${exercises[day - 1].name}`}><ellipse cx="100" cy="154" rx="48" ry="6" fill="currentColor" opacity=".12"/><path d="M100 70 L100 108" stroke="currentColor" strokeWidth="8" strokeLinecap="round"/><path d={arms} stroke="currentColor" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round"/><path d={legs} stroke="currentColor" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round"/><circle cx="100" cy="48" r="13" fill={accent}/><path d="M51 57l4 5 4-5-4-5-4 5zM142 111l3 4 4-4-4-4-3 4z" fill={accent}/></svg>;
}

function App() {
  const [concept, setConcept] = useState(() => {
    const saved = localStorage.getItem("fitness-advent-concept");
    return saved === "postcard" ? "gift-classic" : saved || "fitness";
  });
  const [previewDate, setPreviewDate] = useState(firstPreviewDate);
  const [unlockAll, setUnlockAll] = useState(false);
  const [activeDay, setActiveDay] = useState(null);
  const initialYear = calendarYearFor(firstPreviewDate());
  const [openedDays, setOpenedDays] = useState(() => readDays(`fitness-advent-opened-${initialYear}`));
  const [completedMoves, setCompletedMoves] = useState(() => readDays(`fitness-advent-completed-${initialYear}`));
  const year = calendarYearFor(previewDate);
  const availableDays = useMemo(() => {
    if (unlockAll || previewDate.getFullYear() > year) return 24;
    if (previewDate.getFullYear() === year && previewDate.getMonth() === 11) return Math.min(24, previewDate.getDate());
    return 0;
  }, [previewDate, unlockAll, year]);
  const currentDay = previewDate.getMonth() === 11 ? Math.min(24, previewDate.getDate()) : 1;
  const currentWorkout = exercises.slice(0, currentDay);
  const totalMinutes = currentWorkout.reduce((sum, move) => sum + move.minutes, 0);
  const completedCount = currentWorkout.filter((move) => completedMoves.includes(move.day)).length;
  const completionPercent = Math.round((completedCount / Math.max(1, currentDay)) * 100);

  useEffect(() => { localStorage.setItem("fitness-advent-concept", concept); }, [concept]);
  useEffect(() => {
    setOpenedDays(readDays(`fitness-advent-opened-${year}`));
    setCompletedMoves(readDays(`fitness-advent-completed-${year}`));
  }, [year]);
  useEffect(() => {
    if (!activeDay) return undefined;
    const onKeyDown = (event) => event.key === "Escape" && setActiveDay(null);
    window.addEventListener("keydown", onKeyDown);
    document.body.classList.add("sheet-open");
    return () => { window.removeEventListener("keydown", onKeyDown); document.body.classList.remove("sheet-open"); };
  }, [activeDay]);

  function storeDays(type, days) { localStorage.setItem(`fitness-advent-${type}-${year}`, JSON.stringify(days)); }
  function openDay(day) {
    if (day > availableDays) return;
    setOpenedDays((previous) => {
      const next = previous.includes(day) ? previous : [...previous, day];
      storeDays("opened", next);
      return next;
    });
    setActiveDay(day);
  }
  function toggleMoveDone(day) {
    setCompletedMoves((previous) => {
      const next = previous.includes(day) ? previous.filter((item) => item !== day) : [...previous, day];
      storeDays("completed", next);
      return next;
    });
  }
  function resetProgress() {
    if (!window.confirm(`Reset opened days and completed moves for December ${year}?`)) return;
    localStorage.removeItem(`fitness-advent-opened-${year}`);
    localStorage.removeItem(`fitness-advent-completed-${year}`);
    setOpenedDays([]); setCompletedMoves([]); setActiveDay(null);
  }
  function changePreviewDate(value) {
    if (!value) return;
    setPreviewDate(new Date(`${value}T12:00:00`));
    setActiveDay(null);
  }
  const activeConcept = concepts.find((item) => item.id === concept) || concepts[1];

  return <main className="studio" data-concept={concept}>
    <header className="studio-header"><div className="studio-brand"><span className="brand-spark">✳</span><span>FITNESS ADVENT<br/><b>CONCEPT STUDIO</b></span></div><div className="preview-size"><span className="online-dot"/> PHONE PREVIEW <b>390 × 844</b></div></header>
    <section className="dev-panel" aria-label="Design concepts and preview tools">
      <div className="dev-panel-heading"><div><span className="dev-label">DESIGN DIRECTIONS</span><span className="dev-copy">Seven different compositions · choose one to preview</span></div><span className="dev-version">DEVELOPMENT VIEW</span></div>
      <div className="concept-picker" role="group" aria-label="Choose a design concept">{concepts.map((item) => <button key={item.id} className={`concept-chip ${concept === item.id ? "selected" : ""}`} aria-pressed={concept === item.id} onClick={() => setConcept(item.id)} type="button"><span className={`chip-glyph glyph-${item.id}`}>{item.glyph}</span><span className="chip-copy"><b>{item.number} / {item.name}</b><small>{item.note}</small></span><span className="chip-arrow">↗</span></button>)}</div>
      <div className="dev-controls"><span className="tools-tag">TEST CONTROLS</span><label className="date-control">PREVIEW DATE<input value={localDateValue(previewDate)} onChange={(event) => changePreviewDate(event.target.value)} type="date"/></label><label className="unlock-control"><input type="checkbox" checked={unlockAll} onChange={(event) => setUnlockAll(event.target.checked)}/><span className="toggle-track"/>Unlock all 24 days</label><button className="reset-control" type="button" onClick={resetProgress}>Reset saved progress <span>↺</span></button></div>
    </section>

    <div className="preview-stage"><div className="stage-note"><span>LIVE APP PREVIEW</span><b>{activeConcept.name}</b><i>scroll the phone to explore</i></div>
      <section className={`phone-frame theme-${concept}`} aria-label="Fitness Advent Calendar mobile app preview">
        <div className="phone-screen">{concept === "pixel-slalom" ? <PixelSlalom availableDays={availableDays} openedDays={openedDays} completed={completedMoves} currentDay={currentDay} openDay={openDay}/> : <><div className="status-bar"><span>9:41</span><span className="status-icons"><i>▰▰▰</i> ◉ ▰</span></div>
          <header className="app-topline"><a className="app-logo" href="#app-top" aria-label="Home"><span>✳</span><span>move<br/>daily</span></a><span className="topline-season">DECEMBER {year}</span><button type="button" className="profile-button" aria-label="Your profile">M</button></header>
          <div className="phone-scroll" id="app-top">
            {concept === "handmade" && <HandmadeHome currentDay={currentDay} totalMinutes={totalMinutes} openToday={() => openDay(currentDay)}/>}
            {concept === "fitness" && <FitnessHome currentDay={currentDay} totalMinutes={totalMinutes} done={completedCount} percent={completionPercent} openToday={() => openDay(currentDay)}/>}
            {concept === "playful" && <PlayfulHome currentDay={currentDay} totalMinutes={totalMinutes} openToday={() => openDay(currentDay)}/>}
            {concept === "evergreen" && <EvergreenHome currentDay={currentDay} availableDays={availableDays} openDay={openDay}/>}
            {concept === "gift-classic" && <ClassicGiftHome currentDay={currentDay} totalMinutes={totalMinutes} openToday={() => openDay(currentDay)}/>}
            {concept === "pixel-slope" && <PixelSlopeHome currentDay={currentDay} totalMinutes={totalMinutes} openToday={() => openDay(currentDay)}/>}
            {concept === "handmade" && <HandmadeCalendar availableDays={availableDays} openedDays={openedDays} completed={completedMoves} currentDay={currentDay} openDay={openDay}/>}
            {concept === "fitness" && <FitnessCalendar availableDays={availableDays} openedDays={openedDays} completed={completedMoves} currentDay={currentDay} openDay={openDay}/>}
            {concept === "playful" && <PlayfulCalendar availableDays={availableDays} openedDays={openedDays} completed={completedMoves} currentDay={currentDay} openDay={openDay}/>}
            {concept === "evergreen" && <EvergreenTrail availableDays={availableDays} openedDays={openedDays} completed={completedMoves} currentDay={currentDay} openDay={openDay}/>}
            {concept === "gift-classic" && <ClassicGiftCalendar availableDays={availableDays} openedDays={openedDays} completed={completedMoves} currentDay={currentDay} openDay={openDay}/>}
            {concept === "pixel-slope" && <PixelSlope availableDays={availableDays} openedDays={openedDays} completed={completedMoves} currentDay={currentDay} openDay={openDay}/>}
            <section className="phone-stack-callout"><span className="stack-callout-mark">✳</span><p>Every day adds one move.<br/><b>Your workout grows with you.</b></p><span className="stack-count">{availableDays}<small>/24</small></span></section>
          </div>
          <nav className="phone-nav" aria-label="Main navigation"><button className="nav-active" type="button"><span>⌂</span>HOME</button><button type="button" onClick={() => openDay(currentDay)}><span>▤</span>MY STACK</button><button type="button" onClick={() => document.querySelector(".phone-scroll")?.scrollTo({ top: 0, behavior: "smooth" })}><span>◷</span>PROGRESS</button></nav><div className="home-indicator"/></>}
        </div>
      </section><aside className="stage-caption"><span className="caption-line"/>A small daily promise. A stronger December.<span className="caption-line"/></aside>
    </div>
    {activeDay && <WorkoutSheet day={activeDay} concept={concept} completed={completedMoves} toggleMoveDone={toggleMoveDone} close={() => setActiveDay(null)}/>}
  </main>;
}

function ExerciseSummary({ eyebrow, title, subtitle }) { return <div className="section-heading"><span>{eyebrow}</span><h2>{title}</h2>{subtitle && <small>{subtitle}</small>}</div>; }

function HandmadeHome({ currentDay, totalMinutes, openToday }) { return <section className="home-hero hand-hero"><div className="hand-overline">✳ A MOVEMENT JOURNAL ✳</div><h1>Dear December,</h1><p>let’s move a little<br/><em>more every day.</em></p><div className="hand-figure"><ExerciseArt day={currentDay} concept="handmade"/><span>✷</span><i>day {dayLabel(currentDay)}</i></div><button className="hand-link" onClick={openToday}>Today’s page is ready <b>↗</b></button><div className="hand-meta">{currentDay} LITTLE MOVES · {totalMinutes} MIN TODAY</div></section>; }

function FitnessHome({ currentDay, totalMinutes, done, percent, openToday }) { return <section className="home-hero fitness-hero"><div className="fitness-eyebrow"><span/> YOUR DECEMBER TRAINING PLAN</div><h1>DAY {dayLabel(currentDay)}<br/><em>BUILD YOUR STACK</em></h1><p>Today’s workout adds move {dayLabel(currentDay)} to all the ones before it.</p><div className="fitness-summary"><div><b>{currentDay}</b><span>EXERCISES</span></div><div><b>{totalMinutes}<small>m</small></b><span>EST. TIME</span></div><div className="fitness-ring" style={{ "--progress": `${percent}%` }}><span>{done}<small>/{currentDay}</small></span></div></div><button className="fitness-primary" onClick={openToday}>OPEN TODAY’S STACK <span>↗</span></button></section>; }

function PlayfulHome({ currentDay, totalMinutes, openToday }) { return <section className="home-hero playful-hero"><div className="playful-topline"><span>✷</span> THE NORTH POLE TRAINING CLUB <span>✷</span></div><h1>Santa challenges<br/><em>you!</em></h1><p>24 days. 24 moves. Keep Santa moving.</p><div className="playful-ticket"><div><b>DAY {dayLabel(currentDay)} · {currentDay} MOVES</b><span>{totalMinutes} minutes in your stack</span></div><button onClick={openToday} aria-label="Open today's workout">GO <span>↗</span></button></div></section>; }

function ClassicSnowPal() { return <svg className="classic-snow-pal" viewBox="0 0 120 130" aria-hidden="true"><circle cx="61" cy="93" r="30" fill="#fffdf5" stroke="#416751" strokeWidth="2"/><circle cx="61" cy="48" r="23" fill="#fffdf5" stroke="#416751" strokeWidth="2"/><path d="M40 43q21-24 43 0v9q-22-12-43 0z" fill="#ef745d"/><path d="M42 49q19-8 39 0" fill="none" stroke="#fffdf5" strokeWidth="5"/><circle cx="81" cy="32" r="5" fill="#fffdf5"/><circle cx="54" cy="49" r="2" fill="#264d42"/><circle cx="68" cy="49" r="2" fill="#264d42"/><path d="m61 55 12 4-12 5" fill="#e9a94f"/><path d="M55 65q7 5 14 0" fill="none" stroke="#315244" strokeWidth="2" strokeLinecap="round"/><path d="M40 72q21 10 42 0l-2 11q-20 9-39-1z" fill="#e95d5d"/><path d="M59 81v11m0 14v9m0-31 13 1" stroke="#315244" strokeWidth="4" strokeLinecap="round"/><path d="m39 84-17-12m60 12 16-13" stroke="#916b50" strokeWidth="3" strokeLinecap="round"/><path d="M46 121h11m18 0h11" stroke="#315244" strokeWidth="3" strokeLinecap="round"/></svg>; }

function ClassicGiftHome({ currentDay, totalMinutes, openToday }) { return <section className="home-hero classic-gift-hero"><div className="classic-gift-kicker">✷　DECEMBER CLUB　✷</div><h1>Unwrap a<br/><em>little stronger you!</em></h1><p>One cheerful move for every day of December.</p><div className="classic-pal-wrap"><ClassicSnowPal/><span>DAY {dayLabel(currentDay)}</span></div><div className="classic-gift-ticket"><div><b>{currentDay} LITTLE MOVES</b><small>{totalMinutes} minutes in today's stack</small></div><button onClick={openToday} aria-label="Open today's workout">LET'S GO <span>↗</span></button></div></section>; }

function EvergreenHome({ currentDay, availableDays, openDay }) { return <section className="home-hero evergreen-hero"><div className="evergreen-stars">✦　·　✳　·　✦</div><span className="evergreen-label">A WINTER WALK, DAY BY DAY</span><h1>The trail<br/>keeps <em>growing.</em></h1><p>One new movement waits around each bend.</p><div className="forest-illustration" aria-hidden="true"><span>♠</span><i>♠</i><b>♠</b><small>✦　✦　✦</small></div><button onClick={() => openDay(currentDay)} className="evergreen-cta">STEP INTO DAY {dayLabel(currentDay)} <span>↗</span></button><span className="evergreen-trail-count">{availableDays} TRAIL MARKERS REVEALED</span></section>; }

function DayButton({ day, availableDays, openedDays, completed, currentDay, openDay, variant = "", style }) {
  const available = day <= availableDays, opened = openedDays.includes(day), done = completed.includes(day);
  return <button style={style} type="button" disabled={!available} onClick={() => openDay(day)} className={`day-button ${variant} ${!available ? "locked" : ""} ${opened ? "opened" : ""} ${done ? "done" : ""} ${day === currentDay ? "is-current" : ""}`} aria-label={`Day ${day}${done ? ", completed" : opened ? ", opened" : available ? ", open workout" : ", locked"}`}><span className="day-num">{dayLabel(day)}</span><span className="day-mark">{done ? "✓" : opened ? "·" : !available ? "⌑" : variant.includes("slalom-card") || variant.includes("classic-gift") ? "✦" : variant === "stamp-day" ? "✳" : "↗"}</span>{day === currentDay && <span className="current-mark">TODAY</span>}</button>;
}

function HandmadeCalendar(props) { return <section className="calendar-module handmade-calendar"><ExerciseSummary eyebrow="YOUR DECEMBER PAGES" title="Open a little note" subtitle="tap a day to see the growing stack"/><div className="handwritten-days">{Array.from({ length: 24 }, (_, i) => <DayButton key={i + 1} day={i + 1} {...props} variant="hand-day"/>)}</div><div className="hand-scribble">little by little, strong by strong <span>↗</span></div></section>; }
function FitnessCalendar(props) { return <section className="calendar-module fitness-calendar"><ExerciseSummary eyebrow="DECEMBER TRAINING PLAN" title="Your workout log" subtitle="each session adds a new move"/><div className="fitness-day-grid">{Array.from({ length: 24 }, (_, i) => <DayButton key={i + 1} day={i + 1} {...props} variant="fitness-day"/>)}</div></section>; }
function PlayfulCalendar(props) { return <SlalomCourse {...props}/>; }
function ClassicGiftCalendar(props) { return <section className="classic-gift-calendar"><ExerciseSummary eyebrow="PICK A PRESENT" title="A gift for your future self" subtitle="every box adds a move"/><div className="classic-gift-grid">{Array.from({ length: 24 }, (_, i) => <DayButton key={i + 1} day={i + 1} {...props} variant={`classic-gift-day classic-color-${i % 6}`}/>)}</div><p className="classic-gift-footnote">★ tap to unwrap ★</p></section>; }

function PixelSlopeHome({ currentDay, totalMinutes, openToday }) {
  return <section className="pixel-home"><div className="pixel-kicker">✦ WINTER TRAINING QUEST ✦</div><h1>Conquer the<br/><span>December slope</span></h1><p>One new move for every day on the mountain.</p><div className="pixel-ticket"><span>DAY {dayLabel(currentDay)} · {currentDay} MOVES</span><b>{totalMinutes} MINUTES</b><button type="button" onClick={openToday}>TODAY'S WORKOUT　▶</button></div></section>;
}

function PixelSkier() {
  return <svg className="pixel-skier" viewBox="0 0 32 40" role="img" aria-label="Your skier on the slope"><g shapeRendering="crispEdges"><rect x="13" y="2" width="8" height="3" fill="#172b50"/><rect x="11" y="5" width="12" height="8" fill="#f2bd84"/><rect x="10" y="5" width="3" height="8" fill="#172b50"/><rect x="21" y="5" width="3" height="8" fill="#172b50"/><rect x="13" y="14" width="10" height="11" fill="#c93645"/><rect x="8" y="16" width="5" height="3" fill="#f2bd84"/><rect x="23" y="14" width="5" height="3" fill="#f2bd84"/><rect x="13" y="25" width="4" height="8" fill="#173d78"/><rect x="20" y="25" width="4" height="7" fill="#173d78"/><rect x="5" y="33" width="13" height="2" fill="#8b3b32"/><rect x="17" y="32" width="13" height="2" fill="#8b3b32"/><rect x="9" y="14" width="2" height="16" fill="#24334f"/><rect x="27" y="12" width="2" height="17" fill="#24334f"/></g></svg>;
}

function PixelSlope(props) {
  const { availableDays, openedDays, completed, currentDay, openDay } = props;
  const tileX = [238, 292, 220, 108];
  const tileY = [44, 108, 174, 244];
  const points = Array.from({ length: 24 }, (_, i) => ({
    x: tileX[i % tileX.length],
    y: 20 + Math.floor(i / tileX.length) * 286 + tileY[i % tileY.length],
  }));
  const skier = points[Math.min(23, Math.max(0, currentDay - 1))];
  return <section className="pixel-slope-section" aria-label="Scrollable pixel-art winter slope">
    <div className="pixel-slope-heading"><span>THE NORTH STAR SLOPE</span><b>SCROLL DOWN TO SKI <i>▼</i></b></div>
    <div className="pixel-world">
      <div className="pixel-landscape" style={{ backgroundImage: `url(${pixelSlopePattern})` }} aria-hidden="true" />
      <div className="pixel-peak-sign">SUMMIT <b>START</b></div>
      {points.map((point, i) => <DayButton key={i + 1} day={i + 1} {...props} variant={`pixel-present pixel-gift-${i % 4}`} style={{ left: `${point.x / 390 * 100}%`, top: `${point.y}px` }}/>) }
      <div className="pixel-skier-marker" style={{ left: `${skier.x / 390 * 100}%`, top: `${skier.y - 36}px` }}><PixelSkier/><span>DAY {dayLabel(currentDay)}</span></div>
      <div className="pixel-finish">✦ BASE CAMP · DAY 24 ✦</div>
    </div>
    <p className="pixel-footnote">One skier. Twenty-four little gifts. One stronger you.</p>
  </section>;
}

function PixelCabin({ className = "" }) {
  return <span className={`pixel-cabin ${className}`} aria-hidden="true"><i/><b/><em/></span>;
}

function PixelLift({ className = "" }) {
  return <span className={`pixel-lift ${className}`} aria-hidden="true"><i/><b/><em/><strong/></span>;
}

function PixelAnimal({ kind, className = "" }) {
  return <span className={`pixel-animal ${kind} ${className}`} aria-hidden="true"><i/><b/></span>;
}

function PixelCampfire({ className = "" }) {
  return <span className={`pixel-campfire ${className}`} aria-hidden="true"><i/><b/></span>;
}

function PixelSlalom({ availableDays, openedDays, completed, currentDay, openDay }) {
  const laneX = [72, 232, 84, 244, 78, 230, 90, 242, 74, 226, 92, 238, 76, 246, 88, 232, 72, 242, 92, 228, 80, 244, 86, 230];
  const checkpoints = laneX.map((x, index) => ({ x, y: 125 + index * 88 }));
  const segments = checkpoints.slice(0, -1).map((point, index) => {
    const next = checkpoints[index + 1];
    const dx = next.x - point.x;
    return { left: point.x, top: point.y + 20, width: Math.hypot(dx, 88), rotate: Math.atan2(88, dx) * 180 / Math.PI };
  });
  const skier = checkpoints[Math.min(23, Math.max(0, currentDay - 1))];
  return <section className="pixel-slalom-screen" aria-label="Flat pixel-art slalom gift slope">
    <div className="pixel-slalom-world">
      <div className="slalom-skyline" aria-hidden="true"><span/><i/><b/><em/></div>
      <div className="slalom-title" aria-hidden="true"><span>WINTER QUEST</span><b>24 GIFT RUN</b></div>
      {segments.map((segment, index) => <span className="flat-run-segment" key={index} aria-hidden="true" style={{ left: `${segment.left}px`, top: `${segment.top}px`, width: `${segment.width}px`, transform: `rotate(${segment.rotate}deg)` }}/>) }
      <PixelLift className="lift-one"/><PixelLift className="lift-two"/>
      <PixelCabin className="cabin-one"/><PixelCabin className="cabin-two"/><PixelCabin className="cabin-three"/>
      <PixelCampfire className="fire-one"/><PixelCampfire className="fire-two"/>
      <PixelAnimal kind="fox" className="animal-fox"/><PixelAnimal kind="deer" className="animal-deer"/><PixelAnimal kind="hare" className="animal-hare"/><PixelAnimal kind="bear" className="animal-bear"/>
      {Array.from({ length: 34 }, (_, index) => <span className={`pixel-pine pine-${index % 6}`} key={`pine-${index}`} aria-hidden="true" style={{ left: `${index % 2 ? 12 + (index * 31) % 74 : 270 + (index * 27) % 70}px`, top: `${74 + index * 62}px` }}/>) }
      {checkpoints.map((point, index) => <DayButton key={index + 1} day={index + 1} availableDays={availableDays} openedDays={openedDays} completed={completed} currentDay={currentDay} openDay={openDay} variant={`pixel-slalom-gift slalom-gift-${index % 6}`} style={{ left: `${point.x - 19}px`, top: `${point.y}px` }}/>) }
      <div className="pixel-slalom-skier" style={{ left: `${skier.x}px`, top: `${skier.y - 47}px` }} aria-hidden="true"><PixelSkier/><span>YOU</span></div>
      <div className="slalom-base" aria-hidden="true"><span>BASE CAMP</span><b>DAY 24</b></div>
    </div>
  </section>;
}

function SlalomSanta() {
  return <svg className="santa-skier-art" viewBox="0 0 100 100" role="img" aria-label="Santa skiing down the course"><path d="M12 83l76 10M17 91l75 8" fill="none" stroke="#197d91" strokeWidth="4" strokeLinecap="round"/><path d="M41 57 34 74m20-17 5 20" fill="none" stroke="#086477" strokeWidth="9" strokeLinecap="round"/><path d="M29 72q5-3 11 1l-1 7-11-1zm21 2 11-2 3 7-12 3z" fill="#76503f"/><path d="M35 36q11-8 24 1l-3 23q-13 6-22-3z" fill="#ef705e"/><path d="m37 42-15 9m35-13 14 9" fill="none" stroke="#ef705e" strokeWidth="7" strokeLinecap="round"/><path d="m23 51-9 27m57-30 11 27" fill="none" stroke="#607e84" strokeWidth="2" strokeLinecap="round"/><circle cx="50" cy="25" r="12" fill="#f2bd99"/><path d="M38 27q12 6 24 0v9q-12 14-24 0z" fill="#fffdf5"/><path d="M37 18q1-12 14-11 9 0 13 12l-27 4z" fill="#e6544c"/><path d="M38 21l27-2" stroke="#fffdf5" strokeWidth="4" strokeLinecap="round"/><circle cx="63" cy="9" r="4" fill="#fffdf5"/><path d="M41 25h18" stroke="#1599a7" strokeWidth="4" strokeLinecap="round"/><circle cx="46" cy="25" r="1" fill="#fffdf5"/><circle cx="54" cy="25" r="1" fill="#fffdf5"/><path d="m36 43 8 4 12-2" fill="none" stroke="#f7cb65" strokeWidth="3" strokeLinecap="round"/></svg>;
}

function SlalomCourse({ availableDays, openedDays, completed, currentDay, openDay }) {
  const trackX = [170, 95, 46, 95, 170, 245, 294, 245];
  const points = Array.from({ length: 24 }, (_, i) => ({ x: trackX[i % trackX.length], y: 24 + i * 29.5 }));
  const route = points.map(({ x, y }, i) => `${i ? "L" : "M"}${x} ${y}`).join(" ");
  const progressIndex = Math.max(0, Math.min(23, currentDay - 1));
  const santaFrom = points[progressIndex];
  const santaTo = points[Math.min(23, progressIndex + 1)];
  const santa = progressIndex === 23 ? santaFrom : { x: (santaFrom.x + santaTo.x) / 2, y: (santaFrom.y + santaTo.y) / 2 };
  return <section className="slalom-section" aria-label="December slalom course">
    <div className="slalom-heading"><span>THE NORTH POLE SLOPES</span><b>START AT THE SUMMIT <i>↓</i></b></div>
    <div className="slalom-map">
      <svg className="mountain-art" viewBox="0 0 340 750" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="ski-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9cd9ee"/><stop offset="1" stopColor="#d7eff2"/></linearGradient><linearGradient id="ski-snow" x1=".2" y1="0" x2=".8" y2="1"><stop offset="0" stopColor="#f9ffff"/><stop offset=".48" stopColor="#e5f4fb"/><stop offset="1" stopColor="#c5e1f0"/></linearGradient></defs>
        <path d="M0 0h340v750H0z" fill="url(#ski-sky)"/>
        <path d="m0 255 37-77 31 36 50-118 42 89 47-111 39 94 32-43 62 119v506H0z" fill="#7896bd"/>
        <path d="m21 227 47-13 50-118 42 89 47-111 39 94 32-43 38 73-43-24-31 34-36-64-39 17-44-35-32 64-34-10-28 43z" fill="#bdccdd"/>
        <path d="M170 0C124 2 44 12 0 72V750H340V72C296 12 216 2 170 0Z" fill="url(#ski-snow)"/>
        <path d="M0 210 30 157l18 25 29-78 27 89-21 18-21-9-24 34-18-7L0 251zm340-9-26-52-19 27-25-74-29 92 20 17 20-9 24 31 16-9 19 37z" fill="#b7d8e9" opacity=".8"/>
        <path d="M214 12l108 122m-96-115 84 96" fill="none" stroke="#fff" strokeWidth="7" opacity=".55"/><path d="M224 16l108 138M214 0l126 161" fill="none" stroke="#536e85" strokeWidth="1.5" opacity=".75"/>
        <g transform="translate(248 51) rotate(34)"><path d="M6 0v10m18 0v11" stroke="#536e85" strokeWidth="1.4"/><rect x="0" y="9" width="13" height="12" rx="3" fill="#ed795f"/><path d="M0 14h13" stroke="#fff5da" strokeWidth="2"/><rect x="19" y="20" width="13" height="12" rx="3" fill="#4ba8bb"/><path d="M19 25h13" stroke="#fff5da" strokeWidth="2"/></g>
        <path d="M0 172c42-34 74-41 111-29 28 8 40-7 58-26 26 18 43 32 69 21 42-18 68-4 102 26v102c-42-22-67-18-103 6-33 22-53 2-79-14-26 20-40 37-76 25-32-11-55-1-82 21Z" fill="#fff" opacity=".57"/>
        <path d="M0 352c35-30 61-27 91-10 28 17 49 14 75-7 27 20 49 31 78 16 39-20 66-13 96 10v72c-42-21-66-14-101 8-35 22-49 10-76-3-32 19-50 24-83 8-33-15-54-6-80 17Z" fill="#cfe8f4" opacity=".7"/>
        <path d="M0 584c39-28 63-31 97-13 30 16 49 11 72-9 27 20 49 30 79 15 38-20 62-14 92 8v105c-43-22-68-15-105 9-30 20-47 10-73-4-31 19-51 26-84 10-32-15-54-8-78 14Z" fill="#d8edf4" opacity=".8"/>
        <g fill="none" stroke="#ef735e" strokeWidth="1.5"><path d="M10 94v18m0-18 10 3-10 4M330 211v18m0-18-10 3 10 4M10 343v18m0-18 10 3-10 4M330 479v18m0-18-10 3 10 4M10 596v18m0-18 10 3-10 4"/></g>
        <path d={route} fill="none" stroke="#fff" strokeWidth="35" strokeLinecap="round" strokeLinejoin="round" opacity=".95"/>
        <path d={route} fill="none" stroke="#64bfd7" strokeWidth="2.5" strokeDasharray="4 8" strokeLinecap="round" opacity=".95"/>
        <path d="M11 186q24-17 43 0m247 110q22-18 34 0M14 478q21-16 39 0m254 77q16-14 28 0M17 691q21-18 39 0" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity=".8"/>
        <g transform="translate(8 679)"><path d="M0 18 28 0l27 18v34H0z" fill="#b76552" stroke="#fff8e9" strokeWidth="2"/><path d="m-4 19 32-23 32 23" fill="#76566a" stroke="#fff8e9" strokeWidth="3"/><rect x="8" y="29" width="10" height="23" fill="#f2c879"/><rect x="34" y="28" width="13" height="10" rx="2" fill="#bce5ef"/><path d="M0 43h55" stroke="#fff" strokeWidth="3"/></g>
      </svg>
      <span className="slope-tree tree-a" aria-hidden="true"/><span className="slope-tree tree-b" aria-hidden="true"/><span className="slope-tree tree-c" aria-hidden="true"/><span className="slope-tree tree-d" aria-hidden="true"/><span className="slope-snow snow-a" aria-hidden="true">✳</span><span className="slope-snow snow-b" aria-hidden="true">✦</span><span className="slope-snow snow-c" aria-hidden="true">✳</span><span className="slope-fox" aria-hidden="true">🦊</span>
      <div className="peak-flag" aria-hidden="true"><span>START</span><i>⚑</i></div>
      {points.map((point, i) => <DayButton key={i + 1} day={i + 1} availableDays={availableDays} openedDays={openedDays} completed={completed} currentDay={currentDay} openDay={openDay} variant={`slalom-card gift-color-${i % 6}`} style={{ left: `${point.x / 340 * 100}%`, top: `${point.y}px` }}/>) }
      <div className={`santa-marker ${santaTo.x < santaFrom.x ? "ski-left" : "ski-right"}`} style={{ left: `${santa.x / 340 * 100}%`, top: `${santa.y}px` }}><SlalomSanta/><span>SANTA · DAY {dayLabel(currentDay)}</span></div>
      <div className="finish-banner"><span>✦</span> FINISH LINE <small>DAY 24</small><span>✦</span></div>
    </div>
    <p className="slalom-footnote"><span>✦</span> One new exercise joins the challenge each day <span>✦</span></p>
  </section>;
}

function EvergreenTrail({ availableDays, ...props }) { return <section className="calendar-module evergreen-calendar"><ExerciseSummary eyebrow="FOLLOW THE FOOTPRINTS" title="The December trail" subtitle="one new stop every day"/><div className="trail-list">{Array.from({ length: 24 }, (_, i) => <div className={`trail-stop ${i + 1 <= availableDays ? "trail-open" : ""} ${i + 1 === props.currentDay ? "trail-today" : ""}`} key={i + 1}><span className="trail-connector"/><span className="trail-tree" aria-hidden="true">♠</span><DayButton day={i + 1} availableDays={availableDays} {...props} variant="trail-day"/><span className="trail-note">{i + 1 <= availableDays ? exercises[i].name : "A move is waiting"}</span></div>)}</div></section>; }
function WorkoutSheet({ day, concept, completed, toggleMoveDone, close }) {
  const isPixelSlope = concept === "pixel-slope" || concept === "pixel-slalom";
  const routine = isPixelSlope ? [exercises[day - 1]] : exercises.slice(0, day);
  const doneCount = routine.filter((move) => completed.includes(move.day)).length;
  const minutes = routine.reduce((sum, move) => sum + move.minutes, 0);
  const eyebrow = isPixelSlope ? "TODAY'S MOUNTAIN WORKOUT" : "CUMULATIVE WORKOUT";
  const description = isPixelSlope ? `Unwrap day ${day} and complete this focused move before the next descent.` : day === 1 ? "Start with today's first move. A new one joins tomorrow." : `Today keeps moves 1–${day - 1} and adds move ${day}.`;
  const footer = isPixelSlope ? "ONE GIFT. ONE MOVE. KEEP DESCENDING." : day === 1 ? "YOUR FIRST MOVE STARTS THE ROUTINE" : `DAY ${dayLabel(day)} BUILDS ON ${day - 1} EARLIER MOVES`;
  return <div className="sheet-backdrop" onMouseDown={(event) => event.target === event.currentTarget && close()}><section className={`workout-sheet sheet-${concept}`} role="dialog" aria-modal="true" aria-labelledby="sheet-title"><button className="sheet-close" type="button" onClick={close} aria-label="Close workout">×</button><div className="sheet-grabber"/><div className="sheet-header"><div className="sheet-day-label">DAY {dayLabel(day)} <span>·</span> {eyebrow}</div><h2 id="sheet-title">{isPixelSlope ? `Day ${day} workout` : `Your day ${day} stack`}</h2><p>{description}</p><div className="sheet-summary"><span><b>{routine.length}</b> {routine.length === 1 ? "exercise" : "exercises"}</span><span><b>{minutes}</b> min total</span><span><b>{doneCount}/{routine.length}</b> done</span></div><div className="sheet-progress"><i style={{ width: `${Math.round((doneCount / routine.length) * 100)}%` }}/></div></div><div className="routine-list">{routine.map((move) => <article className={`routine-card ${completed.includes(move.day) ? "routine-done" : ""}`} key={move.day}><div className="routine-visual"><ExerciseArt day={move.day} concept={concept}/></div><div className="routine-info"><span className="routine-number">MOVE {dayLabel(move.day)} · {move.minutes} MIN</span><h3>{move.name}</h3><span className="routine-focus">{move.focus}</span><p>{move.cue}</p></div><button className="routine-check" type="button" onClick={() => toggleMoveDone(move.day)} aria-label={`${completed.includes(move.day) ? "Unmark" : "Mark"} ${move.name} ${completed.includes(move.day) ? "not done" : "done"}`}>{completed.includes(move.day) ? "✓" : "○"}</button></article>)}</div><div className="sheet-footer"><span>{footer}</span><button onClick={close} type="button">BACK TO CALENDAR</button></div></section></div>;
}

export default App;
