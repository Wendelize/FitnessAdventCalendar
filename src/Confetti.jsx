import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

// A burst of pixel confetti over the whole screen, fired from both lower corners: it flies up,
// flutters down and is gone after a few seconds. Nothing at all with reduced motion.

const COLORS = ["#47a568", "#d9333e", "#fff8e6", "#ff9a2e", "#3d8fe0"]; // green, red, white, orange, blue
const GRAVITY = 1400; // px/s²
const MAX_FALL = 170; // px/s: paper floats down
const LONGEST_MS = 8000;

export function Confetti({ count = 180 }) {
  const ref = useRef(null);
  const [over, setOver] = useState(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    if (over) return undefined;
    const canvas = ref.current, ctx = canvas.getContext("2d");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let w = 0, h = 0;
    const fit = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit();
    window.addEventListener("resize", fit);

    // Up to near the top of the screen, and out across it to somewhere between the corner and the
    // far side (air drag stops a piece after about 1.1 × its starting speed in px), on any width.
    const reach = Math.sqrt(2 * GRAVITY * h * 0.8);
    const pieces = Array.from({ length: count }, (_, i) => {
      const left = i % 2 === 0;
      const across = w * (0.1 + Math.random() * 0.8) / 1.1;
      const size = 5 + Math.floor(Math.random() * 5);
      return {
        x: left ? -10 : w + 10, y: h * 0.9,
        vx: left ? across : -across, vy: -reach * (0.55 + Math.random() * 0.45),
        w: size, h: Math.round(size * (0.5 + Math.random() * 0.7)),
        color: COLORS[i % COLORS.length],
        delay: Math.random() * 0.25,
        flip: Math.random() * Math.PI * 2, flipSpeed: 6 + Math.random() * 8,
        sway: Math.random() * Math.PI * 2,
      };
    });

    const started = performance.now();
    let last = started, frame = 0;
    const step = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000), age = (now - started) / 1000;
      last = now;
      ctx.clearRect(0, 0, w, h);
      let alive = 0;
      for (const p of pieces) {
        if (age < p.delay || p.y > h + 20) { if (age < p.delay) alive += 1; continue; }
        alive += 1;
        p.vx *= 0.985 ** (dt * 60);
        p.vy = Math.min(p.vy + GRAVITY * dt, MAX_FALL);
        p.x += (p.vx + (p.vy > 0 ? Math.sin(age * 3 + p.sway) * 40 : 0)) * dt;
        p.y += p.vy * dt;
        p.flip += p.flipSpeed * dt;
        const tall = Math.max(1, Math.round(p.h * Math.abs(Math.cos(p.flip)))); // tumbling: seen edge-on now and then
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y - tall / 2), p.w, tall);
      }
      if (alive && now - started < LONGEST_MS) frame = requestAnimationFrame(step);
      else setOver(true);
    };
    frame = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", fit); };
  }, [over, count]);

  if (over) return null;
  return createPortal(<canvas ref={ref} className="confetti" aria-hidden="true"/>, document.body);
}
