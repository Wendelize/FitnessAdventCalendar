// Renders the exercise loops in src/moveArt.js to PNG contact sheets, one per move, for checking a
// new pose without opening the app:  node tools/render-moves.mjs <outDir> [move ...]
// Each sheet shows the loop's frames left to right, wrapping, scaled up 4×, on the app's panel colour.
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const { MOVE_LOOPS, MOVE_PALETTE, FRAME_W, FRAME_H } = await import(pathToFileURL(resolve("src/moveArt.js")).href);

const [outDir = "move-previews", ...only] = process.argv.slice(2);
const SCALE = 4, GAP = 4, PER_ROW = 6, BG = [0xd9, 0xe6, 0xea];

const hex = (color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
const palette = Object.fromEntries(Object.entries(MOVE_PALETTE).map(([ch, color]) => [ch, hex(color)]));

function png(width, height, rgb) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (width * 3 + 1)] = 0;
    rgb.copy(raw, y * (width * 3 + 1) + 1, y * width * 3, (y + 1) * width * 3);
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body));
    return Buffer.concat([len, body, sum]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

function sheet(frames) {
  const cols = Math.min(PER_ROW, frames.length), rows = Math.ceil(frames.length / PER_ROW);
  const width = cols * (FRAME_W * SCALE + GAP) + GAP, height = rows * (FRAME_H * SCALE + GAP) + GAP;
  const rgb = Buffer.alloc(width * height * 3);
  for (let i = 0; i < width * height; i += 1) rgb.set(BG, i * 3);
  const put = (x, y, [r, g, b]) => { const i = (y * width + x) * 3; rgb[i] = r; rgb[i + 1] = g; rgb[i + 2] = b; };
  frames.forEach((grid, f) => {
    const ox = GAP + (f % PER_ROW) * (FRAME_W * SCALE + GAP), oy = GAP + Math.floor(f / PER_ROW) * (FRAME_H * SCALE + GAP);
    // A faint frame border so the figure's place in the frame is visible.
    for (let x = -1; x <= FRAME_W * SCALE; x += 1) { put(ox + x, oy - 1, [0xb0, 0xbe, 0xc6]); put(ox + x, oy + FRAME_H * SCALE, [0xb0, 0xbe, 0xc6]); }
    for (let y = -1; y <= FRAME_H * SCALE; y += 1) { put(ox - 1, oy + y, [0xb0, 0xbe, 0xc6]); put(ox + FRAME_W * SCALE, oy + y, [0xb0, 0xbe, 0xc6]); }
    grid.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === ".") return;
      const color = palette[ch] || [0xff, 0x00, 0xff];
      for (let dy = 0; dy < SCALE; dy += 1) for (let dx = 0; dx < SCALE; dx += 1) put(ox + x * SCALE + dx, oy + y * SCALE + dy, color);
    }));
  });
  return png(width, height, rgb);
}

mkdirSync(outDir, { recursive: true });
const names = only.length ? only : Object.keys(MOVE_LOOPS);
for (const name of names) {
  const loop = MOVE_LOOPS[name];
  if (!loop) { console.error(`no loop named ${name}`); continue; }
  writeFileSync(resolve(outDir, `${name}.png`), sheet(loop.frames));
  console.log(`${name}: ${loop.frames.length} frames`);
}
