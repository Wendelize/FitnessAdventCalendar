import { MOVE_ART, MOVE_LOOPS, MOVE_PALETTE, FRAME_W, FRAME_H } from "./moveArt.js";

// A character grid (one char per pixel, "." transparent) as SVG rects, merging runs of a colour.
export function gridRects(rows, palette, offsetX = 0, keyPrefix = "") {
  const rects = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      let run = 1;
      while (x + run < row.length && row[x + run] === ch) run += 1;
      if (ch !== ".") rects.push(<rect key={`${keyPrefix}${y}-${x}`} x={offsetX + x} y={y} width={run} height="1" fill={palette[ch]}/>);
      x += run;
    }
  });
  return rects;
}

// A sprite from character grids: its frames side by side in one SVG, the wrapper showing one at a
// time (CSS steps through them, see .px-sprite). `scale` is screen pixels per sprite pixel.
export function PixelSprite({ sprite, className = "", style, scale = 1 }) {
  const { frames, palette } = sprite;
  const h = frames[0].length, w = frames[0][0].length;
  const rects = frames.flatMap((rows, f) => gridRects(rows, palette, f * w, `${f}-`));
  return <span className={`px-sprite ${className}`} style={{ width: w * scale, height: h * scale, ...style }} aria-hidden="true">
    <svg viewBox={`0 0 ${w * frames.length} ${h}`} width={w * frames.length * scale} height={h * scale} shapeRendering="crispEdges" style={{ "--frames": frames.length }}>{rects}</svg>
  </span>;
}

function MoveFrame({ frame }) {
  return <svg viewBox={`0 0 ${FRAME_W} ${FRAME_H}`} aria-hidden="true" shapeRendering="crispEdges">{gridRects(frame.rows, MOVE_PALETTE)}</svg>;
}

// A move's animated loop: every frame side by side in one SVG, stepped through by CSS (px-frames).
// Mirrored, the figure faces the other way: the same move on the other side.
function MoveLoop({ loop, mirror }) {
  const { frames, frameMs } = loop;
  const rects = frames.flatMap((rows, f) => gridRects(rows, MOVE_PALETTE, f * FRAME_W, `${f}-`));
  return <span className={`move-loop ${mirror ? "is-mirrored" : ""}`} aria-hidden="true">
    <svg viewBox={`0 0 ${FRAME_W * frames.length} ${FRAME_H}`} shapeRendering="crispEdges"
      style={{ width: `${frames.length * 100}%`, "--frames": frames.length, "--fdur": `${(frames.length * frameMs) / 1000}s` }}>{rects}</svg>
  </span>;
}

export function hasMoveArt(art) { return Boolean(MOVE_LOOPS[art] || MOVE_ART[art]); }

// The move's picture: its animated loop, else its first frame, else a generic figure in one of three poses.
export function PixelMoveArt({ day, art, mirror = false }) {
  if (MOVE_LOOPS[art]) return <MoveLoop loop={MOVE_LOOPS[art]} mirror={mirror}/>;
  const frames = MOVE_ART[art];
  if (frames) return <MoveFrame frame={frames[0]}/>;
  const pose = day % 3;
  const limbs = pose === 1
    ? [[1, 4, 3, 1], [8, 4, 3, 1], [3, 9, 1, 3], [8, 9, 1, 3]]
    : pose === 2
      ? [[2, 1, 1, 4], [9, 1, 1, 4], [4, 9, 1, 3], [7, 9, 1, 3]]
      : [[1, 6, 3, 1], [8, 5, 3, 1], [4, 9, 1, 3], [7, 9, 3, 1]];
  return <svg viewBox="0 0 12 12" aria-hidden="true" shapeRendering="crispEdges">
    <rect x="2" y="11" width="8" height="1" fill="#15244a" opacity=".18"/>
    <rect x="5" y="0" width="2" height="2" fill="#f3be9b"/>
    <rect x="4" y="2" width="4" height="5" fill="#d9333e"/>
    <rect x="4" y="7" width="4" height="2" fill="#1c2b4b"/>
    {limbs.map(([x, y, w, h], i) => <rect key={i} x={x} y={y} width={w} height={h} fill={i < 2 ? "#d9333e" : "#1c2b4b"}/>)}
  </svg>;
}
