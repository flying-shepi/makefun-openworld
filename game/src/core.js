// core.js — shared math, deterministic randomness, and the day/night clock model.
export const TAU = Math.PI * 2;
export const HOURS_PER_SECOND = 24 / 240; // one full day-night cycle in 4 real minutes

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const dist2 = (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };
export const wrapHour = (h) => ((h % 24) + 24) % 24;

/** Small fast seeded PRNG (mulberry32) so the island is identical on every visit. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth periodic 2D value noise built from sines (used only where soft variation helps). */
export function softNoise(x, y) {
  return (
    Math.sin(x * 1.7 + Math.cos(y * 1.3) * 1.1) * 0.5 +
    Math.sin(y * 2.1 + Math.cos(x * 1.9) * 0.9) * 0.3 +
    Math.sin((x + y) * 0.9) * 0.2
  );
}

/** Period label that always agrees with the hour: Dawn 5-7, Day 7-17, Dusk 17-20, Night 20-5. */
export function periodOf(hour) {
  const h = wrapHour(hour);
  if (h >= 5 && h < 7) return 'Dawn';
  if (h >= 7 && h < 17) return 'Day';
  if (h >= 17 && h < 20) return 'Dusk';
  return 'Night';
}

export function formatHour(hour) {
  const h = wrapHour(hour);
  let hh = Math.floor(h);
  let mm = Math.floor((h - hh) * 60);
  if (mm >= 60) { mm = 0; hh = (hh + 1) % 24; }
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function formatDuration(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

// Keyframes of the light: mul tints the world (multiply), add is a soft wash, light drives lamps and windows.
const AMBIENCE = [
  { h: 0.0, mul: [92, 100, 162], add: [14, 18, 64, 0.20], light: 1.0 },
  { h: 4.3, mul: [92, 100, 162], add: [14, 18, 64, 0.20], light: 1.0 },
  { h: 5.3, mul: [230, 186, 182], add: [255, 170, 110, 0.10], light: 0.62 },
  { h: 6.6, mul: [255, 228, 208], add: [255, 190, 130, 0.06], light: 0.24 },
  { h: 8.0, mul: [255, 252, 242], add: [255, 220, 160, 0.03], light: 0.0 },
  { h: 15.3, mul: [255, 250, 236], add: [255, 210, 140, 0.04], light: 0.0 },
  { h: 17.1, mul: [255, 218, 178], add: [255, 160, 90, 0.07], light: 0.32 },
  { h: 18.7, mul: [246, 186, 146], add: [255, 132, 84, 0.075], light: 0.72 },
  { h: 19.9, mul: [136, 122, 170], add: [40, 36, 84, 0.14], light: 1.0 },
  { h: 21.2, mul: [92, 100, 162], add: [14, 18, 64, 0.20], light: 1.0 },
  { h: 24.0, mul: [92, 100, 162], add: [14, 18, 64, 0.20], light: 1.0 },
];

/** Lighting state for any hour: { period, mul:[r,g,b], add:[r,g,b,a], light } (all fresh arrays). */
export function getAmbience(hour) {
  const h = wrapHour(hour);
  let i = 0;
  while (i < AMBIENCE.length - 2 && h >= AMBIENCE[i + 1].h) i++;
  const a = AMBIENCE[i], b = AMBIENCE[i + 1];
  const t = smooth((h - a.h) / (b.h - a.h));
  return {
    period: periodOf(h),
    mul: [Math.round(lerp(a.mul[0], b.mul[0], t)), Math.round(lerp(a.mul[1], b.mul[1], t)), Math.round(lerp(a.mul[2], b.mul[2], t))],
    add: [Math.round(lerp(a.add[0], b.add[0], t)), Math.round(lerp(a.add[1], b.add[1], t)), Math.round(lerp(a.add[2], b.add[2], t)), lerp(a.add[3], b.add[3], t)],
    light: lerp(a.light, b.light, t),
  };
}

/** Rounded-rectangle path helper usable on any 2D context. */
export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
