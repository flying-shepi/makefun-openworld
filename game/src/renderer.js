// renderer.js — paints the living island: pre-rendered terrain wash, layered sprites, passing light and weather.
import { clamp, lerp, smooth, TAU, roundRect, mulberry32 } from './core.js';
import {
  W, H, seaY, beachW, LAKE, ISLET, POOL, lakeValue, isletValue, poolValue, polyDist,
  NPCS, CRYSTALS, HOUSES, STALLS, FIELDS, WELL, WINDMILL, OBSERVATORY, LIGHTHOUSE, TORII, SHRINE, LANTERNS,
  PIER, HARBOR_PIER, TREES, ROCKS, PATHS,
} from './world.js';

const FONT_SERIF = '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif';
const FONT_SANS = '"Segoe UI", "Trebuchet MS", system-ui, sans-serif';

const LABELS = [
  { text: 'EMBERWICK VILLAGE', x: 690, y: 874 },
  { text: 'LARKSPUR MARKET', x: 1250, y: 654 },
  { text: 'GALECREST MILL', x: 1120, y: 226 },
  { text: 'CELESTIA OBSERVATORY', x: 2380, y: 354 },
  { text: 'WHISPERING SHRINE', x: 2545, y: 1000 },
  { text: 'DAWNSPIRE LIGHTHOUSE', x: 2915, y: 1646 },
  { text: 'Mirror Mere', x: 1370, y: 1622, italic: true, soft: true },
];

const PLAZAS = [
  { x: 700, y: 690, rx: 106, ry: 80, kind: 'green' },
  { x: 1250, y: 825, rx: 196, ry: 136, kind: 'cobble' },
  { x: 2380, y: 532, rx: 170, ry: 122, kind: 'cobble' },
  { x: 2545, y: 1205, rx: 104, ry: 80, kind: 'court' },
];

function glow(ctx, x, y, r, rgb, a) {
  if (a <= 0.004 || r <= 0) return;
  // stepped halo: flat translucent discs instead of a gradient, keeping the art crisp and PNG-friendly
  for (const [f, k] of [[1, 0.24], [0.68, 0.3], [0.38, 0.34]]) {
    ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${Math.min(1, a * k)})`;
    ctx.beginPath();
    ctx.arc(x, y, r * f, 0, TAU);
    ctx.fill();
  }
}

function ell(ctx, x, y, rx, ry, fill, stroke, lw) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
}

// ============================================================================ TERRAIN

export function paintBaseWash() {
  const bw = W >> 1, bh = H >> 1;
  const cv = document.createElement('canvas');
  cv.width = bw; cv.height = bh;
  const bx = cv.getContext('2d');
  const img = bx.createImageData(bw, bh);
  const d = img.data;
  for (let py = 0; py < bh; py++) {
    const Y = py * 2 + 1;
    for (let px = 0; px < bw; px++) {
      const X = px * 2 + 1;
      let r, g, b;
      const coast = seaY(X);
      if (Y > coast) {
        // ------------- the Sunlit Sea
        const t = smooth(clamp((Y - coast) / 330, 0, 1));
        r = lerp(116, 20, t); g = lerp(212, 96, t); b = lerp(198, 134, t);
        const wave = Math.sin(Y * 0.034 + Math.sin(X * 0.011) * 2.2 + X * 0.005) * 0.65 + Math.sin(Y * 0.075 - X * 0.018) * 0.35;
        const k = wave * (5 - 2.2 * t);
        r += k * 0.5; g += k; b += k * 0.9;
        const dShore = Y - coast;
        if (dShore < 12) { const f = 1 - dShore / 12; r = lerp(r, 240, f * 0.8); g = lerp(g, 247, f * 0.7); b = lerp(b, 236, f * 0.6); }
      } else {
        // ------------- the land
        const world = Math.sin(X * 0.0011 + Y * 0.0007 + 1.2) * 0.5 + 0.5;
        const soft = Math.sin(X * 0.0041 + Math.cos(Y * 0.0033) * 1.2) * 0.5 + Math.sin(Y * 0.0052 - X * 0.0021) * 0.5;
        const north = smooth(clamp((900 - Y) / 900, 0, 1));
        r = lerp(110, 147, world) + soft * 5 - north * 6;
        g = lerp(154, 186, world) + soft * 5;
        b = lerp(82, 96, world) + soft * 3 + north * 5;

        // observatory hill
        const dobs = Math.hypot(X - 2380, Y - 520);
        if (dobs < 270) { const k = smooth(1 - dobs / 270) * 0.46; r = lerp(r, 172, k); g = lerp(g, 198, k); b = lerp(b, 116, k); }
        // windmill hill
        const dwm = Math.hypot(X - 1120, Y - 435);
        if (dwm < 240) { const k = smooth(1 - dwm / 240) * 0.5; r = lerp(r, 198, k); g = lerp(g, 200, k); b = lerp(b, 112, k); }

        // lake water
        const lv = lakeValue(X, Y);
        const iv = isletValue(X, Y);
        if (lv < 1 && iv > 1) {
          const dep = smooth(clamp((1 - Math.sqrt(lv)) * 3.4, 0, 1));
          r = lerp(126, 34, dep); g = lerp(214, 132, dep); b = lerp(198, 152, dep);
          const wave = Math.sin(Y * 0.05 + Math.sin(X * 0.02) * 2 + X * 0.011);
          const k = wave * (4 - 2 * dep);
          r += k * 0.5; g += k; b += k;
          const edge = 1 - Math.sqrt(lv);
          if (edge < 0.035) { const f = 1 - edge / 0.035; r = lerp(r, 236, f * 0.7); g = lerp(g, 246, f * 0.6); b = lerp(b, 236, f * 0.5); }
        } else if (iv < 1) {
          // the islet: sand rim, green heart
          r = 240; g = 219; b = 170;
          if (iv < 0.62) { const k = smooth((0.62 - iv) / 0.3); r = lerp(r, 122, k); g = lerp(g, 172, k); b = lerp(b, 92, k); }
        }

        // rocky headland under Dawnspire
        if (X > 2680 && X < 3060 && Y > 1680) {
          const dcoast = coast - Y;
          const rk = smooth(clamp(1 - dcoast / 250, 0, 1)) * smooth(clamp((X - 2680) / 100, 0, 1)) * smooth(clamp((3060 - X) / 110, 0, 1));
          if (rk > 0.01) {
            const rn = Math.sin(X * 0.021 + Y * 0.017) * 0.5 + 0.5;
            r = lerp(r, 156 + rn * 20, rk * 0.88); g = lerp(g, 147 + rn * 18, rk * 0.88); b = lerp(b, 132 + rn * 14, rk * 0.88);
          }
        }

        // golden beach
        const dcoast = coast - Y;
        const bwv = beachW(X) + 8 * Math.sin(X * 0.013 + 1.1) + 22 * Math.max(0, 1 - Math.abs(X - 380) / 560);
        if (dcoast < bwv) {
          const k = smooth(clamp((bwv - dcoast) / (bwv * 0.5), 0, 1));
          const wet = smooth(clamp(1 - dcoast / 26, 0, 1));
          const dune = Math.sin(dcoast * 0.11 + X * 0.006) * 4;
          let sr = 242, sg = 221, sb = 172;
          sr = lerp(sr, 196, wet * 0.82); sg = lerp(sg, 170, wet * 0.82); sb = lerp(sb, 130, wet * 0.82);
          r = lerp(r, sr + dune, k); g = lerp(g, sg + dune, k); b = lerp(b, sb + dune * 0.8, k);
        }

        // the shrine's still pool
        const pv = poolValue(X, Y);
        if (pv < 1) {
          const dep = smooth(clamp((1 - Math.sqrt(pv)) * 3.2, 0, 1));
          r = lerp(104, 28, dep); g = lerp(190, 112, dep); b = lerp(176, 134, dep);
        } else if (pv < 1.4) {
          const k = smooth(1 - (pv - 1) / 0.4);
          r = lerp(r, 164, k); g = lerp(g, 156, k); b = lerp(b, 138, k);
        }
      }
      const o = (py * bw + px) * 4;
      // band the wash to 32 steps per channel: a storybook gouache look that compresses cleanly
      d[o] = r & 0xE0; d[o + 1] = g & 0xE0; d[o + 2] = b & 0xE0; d[o + 3] = 255;
    }
  }
  bx.putImageData(img, 0, 0);
  return cv;
}

function strokePolyline(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
}

function drawStonePath(ctx, p, rng) {
  ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
  strokePolyline(ctx, p.pts); ctx.strokeStyle = '#a6987f'; ctx.lineWidth = p.w + 8; ctx.stroke();
  strokePolyline(ctx, p.pts); ctx.strokeStyle = '#c8baa3'; ctx.lineWidth = p.w; ctx.stroke();
  // flagstones: two alternating dashed ribbons over the roadbed
  const lw = Math.max(9, p.w * 0.36);
  strokePolyline(ctx, p.pts); ctx.strokeStyle = '#ded3c0'; ctx.lineWidth = lw; ctx.setLineDash([14, 9]); ctx.stroke();
  ctx.setLineDash([]); ctx.lineDashOffset = 0;
}

function drawDirtPath(ctx, p) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  strokePolyline(ctx, p.pts); ctx.strokeStyle = '#bfa574'; ctx.lineWidth = p.w + 8; ctx.stroke();
  strokePolyline(ctx, p.pts); ctx.strokeStyle = '#d7be8c'; ctx.lineWidth = p.w; ctx.stroke();
}

function drawField(ctx, f, rng) {
  const wheat = f.hue === 'wheat';
  roundRect(ctx, f.x, f.y, f.w, f.h, 16);
  ctx.fillStyle = wheat ? '#e7cd86' : '#c3a6cf';
  ctx.fill();
  ctx.strokeStyle = wheat ? 'rgba(150,110,40,.45)' : 'rgba(110,80,130,.5)';
  ctx.lineWidth = 3; ctx.stroke();
  ctx.save();
  roundRect(ctx, f.x + 4, f.y + 4, f.w - 8, f.h - 8, 12); ctx.clip();
  ctx.fillStyle = wheat ? 'rgba(250,232,168,.45)' : 'rgba(236,214,244,.5)';
  for (let x = f.x + 10; x < f.x + f.w - 4; x += 16) ctx.fillRect(x, f.y, 5, f.h);
  ctx.fillStyle = wheat ? 'rgba(160,118,44,.22)' : 'rgba(96,68,120,.34)';
  for (let x = f.x + 19; x < f.x + f.w - 4; x += 16) ctx.fillRect(x, f.y, 1.6, f.h);
  if (wheat) {
    ctx.fillStyle = 'rgba(206,158,66,.16)';
    for (let y = f.y + 18; y < f.y + f.h - 6; y += 46) ctx.fillRect(f.x, y, f.w, 16);
  }
  if (!wheat) {
    ctx.fillStyle = '#7c5a9a';
    for (let i = 0; i < 70; i++) {
      ctx.beginPath(); ctx.arc(f.x + 8 + rng() * (f.w - 16), f.y + 8 + rng() * (f.h - 16), 2.4, 0, TAU); ctx.fill();
    }
  } else {
    ctx.fillStyle = 'rgba(255,246,208,.8)';
    for (let i = 0; i < 22; i++) { const x = f.x + 8 + rng() * (f.w - 16); ctx.fillRect(x, f.y + 10 + rng() * (f.h - 20), 2.4, 5); }
    ctx.fillStyle = 'rgba(190,138,50,.55)';
    for (let i = 0; i < 16; i++) { const x = f.x + 10 + rng() * (f.w - 20); ctx.fillRect(x, f.y + 8 + rng() * (f.h - 16), 3, 3.4); }
  }
  ctx.restore();
}

export function buildTerrainCanvas(skip = {}) {
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const base = paintBaseWash();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(base, 0, 0, W, H);
  const rng = mulberry32(77123);

  // fields
  if (!skip.fields) for (const f of FIELDS) drawField(ctx, f, rng);

  // plazas
  if (!skip.plazas) for (const p of PLAZAS) {
    if (p.kind === 'green') {
      ell(ctx, p.x, p.y, p.rx, p.ry, 'rgba(142,190,98,.62)');
      ell(ctx, p.x, p.y, p.rx - 8, p.ry - 8, null, 'rgba(112,162,78,.45)', 4);
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx - 4, p.ry - 4, 0, 0, TAU);
      ctx.strokeStyle = '#f3d9a4'; ctx.lineWidth = 5; ctx.setLineDash([10, 12]); ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ell(ctx, p.x + 4, p.y + 6, p.rx + 5, p.ry + 5, 'rgba(60,50,40,.18)');
      ell(ctx, p.x, p.y, p.rx, p.ry, p.kind === 'court' ? '#d8ccb6' : '#d9c9ad', '#a8946f', 4);
      ctx.save();
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx - 3, p.ry - 3, 0, 0, TAU); ctx.clip();
      const cols = p.kind === 'court' ? ['#e2d7c2', '#cfc2ac', '#dbcfb9'] : ['#e4d5bc', '#cdbda1', '#d9c9ad', '#c5b496'];
      const n = p.kind === 'court' ? 20 : 26;
      for (let i = 0; i < n; i++) {
        const a = rng() * TAU, rr = Math.sqrt(rng());
        const cx = p.x + Math.cos(a) * rr * p.rx, cy = p.y + Math.sin(a) * rr * p.ry;
        ctx.fillStyle = cols[(rng() * cols.length) | 0];
        ctx.beginPath();
        ctx.ellipse(cx, cy, 13 + rng() * 9, 9 + rng() * 6, rng() * 2, 0, TAU);
        ctx.fill();
      }
      if (p.kind === 'court') {
        ctx.strokeStyle = 'rgba(150,130,100,.35)'; ctx.lineWidth = 2.5;
        for (let k = 1; k <= 2; k++) { ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx * k / 2.6, p.ry * k / 2.6, 0, 0, TAU); ctx.stroke(); }
      }
      ctx.restore();
    }
  }

  // roads: dirt first, stone over them
  if (!skip.roads) {
    for (const p of PATHS) if (p.kind === 'dirt') drawDirtPath(ctx, p);
    for (const p of PATHS) if (p.kind === 'stone') drawStonePath(ctx, p, rng);
  }

  // wooden piers
  if (!skip.piers) for (const [p, big] of [[PIER, false], [HARBOR_PIER, true]]) {
    const x0 = p.x - p.w / 2, y0 = p.y1, hh = p.y2 - p.y1;
    ctx.fillStyle = 'rgba(20,40,44,.25)';
    ctx.fillRect(x0 + 6, y0 + 8, p.w, hh);
    ctx.fillStyle = '#b08052';
    ctx.fillRect(x0, y0, p.w, hh);
    ctx.strokeStyle = 'rgba(96,62,34,.65)'; ctx.lineWidth = 2;
    for (let y = y0 + 6; y < y0 + hh; y += 13) { ctx.beginPath(); ctx.moveTo(x0 + 2, y); ctx.lineTo(x0 + p.w - 2, y); ctx.stroke(); }
    ctx.strokeRect(x0, y0, p.w, hh);
    ctx.fillStyle = '#e0b884'; ctx.fillRect(x0 + 3, y0, 4, hh);
    ctx.fillStyle = 'rgba(70,44,24,.35)'; ctx.fillRect(x0 + p.w - 6, y0, 4, hh);
    for (let y = y0 + 6; y <= y0 + hh; y += 24) {
      for (const px of [x0 - 3, x0 + p.w - 3]) {
        ctx.fillStyle = '#6f4a2c'; ctx.beginPath(); ctx.arc(px, y, 5, 0, TAU); ctx.fill();
        ctx.fillStyle = '#a8784a'; ctx.beginPath(); ctx.arc(px - 1, y - 1.5, 2.6, 0, TAU); ctx.fill();
      }
    }
    if (big) {
      roundRect(ctx, p.x - 36, p.y2 - 26, 72, 36, 8);
      ctx.fillStyle = '#b08052'; ctx.fill(); ctx.strokeStyle = 'rgba(96,62,34,.65)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(96,62,34,.45)';
      for (let x = p.x - 30; x < p.x + 34; x += 12) ctx.fillRect(x, p.y2 - 24, 2, 32);
    }
  }

  // shoreline foam and wet-sand lines
  if (!skip.foam) {
  const coastPts = [];
  for (let x = -20; x <= W + 20; x += 18) coastPts.push([x, seaY(x)]);
  strokePolyline(ctx, coastPts); ctx.strokeStyle = 'rgba(190,158,112,.5)'; ctx.lineWidth = 14; ctx.lineJoin = 'round'; ctx.stroke();
  strokePolyline(ctx, coastPts); ctx.strokeStyle = 'rgba(246,251,244,.62)'; ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.stroke();
  const foam2 = [];
  for (let x = -20; x <= W + 20; x += 22) foam2.push([x, seaY(x) + 20 + 6 * Math.sin(x * 0.02)]);
  strokePolyline(ctx, foam2); ctx.strokeStyle = 'rgba(240,250,244,.3)'; ctx.lineWidth = 4; ctx.setLineDash([26, 20]); ctx.stroke(); ctx.setLineDash([]);

  // lake foam, islet foam, pool rim
  ell(ctx, LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, null, 'rgba(246,251,246,.55)', 5);
  ell(ctx, LAKE.x, LAKE.y, LAKE.rx - 12, LAKE.ry - 10, null, 'rgba(240,250,244,.25)', 3);
  ell(ctx, ISLET.x, ISLET.y, ISLET.rx + 7, ISLET.ry + 7, null, 'rgba(246,251,246,.5)', 4);
  ell(ctx, POOL.x, POOL.y, POOL.rx + 7, POOL.ry + 7, null, '#9d9482', 7);
  ell(ctx, POOL.x, POOL.y, POOL.rx + 2, POOL.ry + 2, null, 'rgba(60,50,40,.35)', 2.5);
  }

  // sand speckles, shells and pebbles
  if (!skip.specks) for (let i = 0; i < 150; i++) {
    const x = rng() * W; const coast = seaY(x); const bw = beachW(x);
    const y = coast - 18 - rng() * (bw - 24);
    if (y > coast - 84) {
      ctx.fillStyle = rng() < 0.3 ? 'rgba(255,248,228,.6)' : 'rgba(160,126,80,.3)';
      ctx.beginPath(); ctx.ellipse(x, y, 1.2 + rng() * 1.8, 1 + rng() * 1.2, rng() * 3, 0, TAU); ctx.fill();
    }
  }
  // grass tufts across the meadows
  let tufts = 0;
  if (!skip.tufts) for (let i = 0; i < 1100 && tufts < 170; i++) {
    const x = 40 + rng() * (W - 80), y = 40 + rng() * (H - 140);
    if (y > seaY(x) - beachW(x) - 6) continue;
    if (lakeValue(x, y) < 1.1 || poolValue(x, y) < 1.6) continue;
    let onPath = false;
    for (const p of PATHS) if (polyDist(x, y, p.pts) < p.w / 2 + 3) { onPath = true; break; }
    if (onPath) continue;
    let inField = false;
    for (const f of FIELDS) if (x > f.x - 4 && x < f.x + f.w + 4 && y > f.y - 4 && y < f.y + f.h + 4) { inField = true; break; }
    if (inField) continue;
    if (Math.abs(x - 2915) < 70 && y > 1710 && y < 1930) continue;
    ctx.strokeStyle = 'rgba(58,104,54,.42)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x - 3, y - 6);
    ctx.moveTo(x + 1, y); ctx.lineTo(x + 1, y - 8);
    ctx.moveTo(x + 2, y); ctx.lineTo(x + 5, y - 6);
    ctx.stroke();
    tufts++;
  }

  // wildflower drifts
  const flowerPatches = [
    { x: 400, y: 310, r: 120, n: 50 }, { x: 960, y: 635, r: 90, n: 18 }, { x: 700, y: 930, r: 70, n: 12 },
    { x: 2545, y: 1215, r: 135, n: 22 }, { x: 860, y: 470, r: 70, n: 11 }, { x: 1700, y: 760, r: 110, n: 15 },
    { x: 3120, y: 1560, r: 100, n: 12 }, { x: 620, y: 1300, r: 100, n: 14 },
  ];
  const petals = ['#fff4d6', '#f7b7aa', '#f8d36e', '#d9c4ef', '#f29c7c', '#ffffff'];
  if (!skip.flowers) for (const fp of flowerPatches) {
    for (let i = 0; i < fp.n; i++) {
      const a = rng() * TAU, rr = Math.sqrt(rng()) * fp.r;
      const x = fp.x + Math.cos(a) * rr, y = fp.y + Math.sin(a) * rr;
      if (y > seaY(x) - beachW(x)) continue;
      if (lakeValue(x, y) < 1.06 || poolValue(x, y) < 1.2) continue;
      ctx.fillStyle = petals[(rng() * petals.length) | 0];
      ctx.beginPath(); ctx.arc(x, y, 2.4 + rng() * 2.2, 0, TAU); ctx.fill();
    }
  }

  // lily pads on the pool and lake margins
  const pads = [
    [2640, 1258, 9], [2664, 1274, 11], [2628, 1280, 7], [2672, 1254, 6],
    [1180, 1600, 10], [1200, 1616, 8], [1552, 1608, 9], [1130, 1650, 8],
  ];
  if (!skip.pads) for (const [x, y, r] of pads) {
    ctx.fillStyle = '#5f9e58';
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.62, 0.4, 0.5, TAU - 0.3); ctx.lineTo(x, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(160,208,120,.5)';
    ctx.beginPath(); ctx.ellipse(x - r * 0.25, y - r * 0.18, r * 0.45, r * 0.25, 0.4, 0, TAU); ctx.fill();
    if (rng() < 0.5) { ctx.fillStyle = '#f6b6c4'; ctx.beginPath(); ctx.arc(x + 2, y - 2, 2.6, 0, TAU); ctx.fill(); }
  }
  // reeds at the lake shore
  const reedAngles = [1.98, 2.2, 2.44, 3.5, 3.72, 0.5, 0.72, 1.2];
  if (!skip.reeds) for (const ang of reedAngles) {
    const bx = LAKE.x + Math.cos(ang) * LAKE.rx * 0.985, by = LAKE.y + Math.sin(ang) * LAKE.ry * 0.985;
    for (let k = 0; k < 7; k++) {
      const x = bx + (rng() - 0.5) * 34, y = by + (rng() - 0.5) * 20;
      const hgt = 16 + rng() * 14, bend = (rng() - 0.5) * 10;
      ctx.strokeStyle = k % 3 === 0 ? '#9c8a4a' : '#6d8f46'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + bend * 0.4, y - hgt * 0.6, x + bend, y - hgt); ctx.stroke();
      if (k % 2 === 0) { ctx.fillStyle = '#8a6a3a'; ctx.beginPath(); ctx.ellipse(x + bend, y - hgt, 2.4, 6, bend * 0.04, 0, TAU); ctx.fill(); }
    }
  }
  return cv;
}

// ============================================================================ SPRITE PAINTERS

function drawHouse(ctx, h, time, light, lights) {
  const { x: cx, y: cy, w, h: hh } = h;
  ell(ctx, cx + 8, cy + hh / 2 + 8, w * 0.56, 20, 'rgba(16,30,26,.26)');
  // stone footing + wall
  roundRect(ctx, cx - w / 2 + 4, cy + hh / 2 - 14, w - 8, 14, 4);
  ctx.fillStyle = '#b6a58f'; ctx.fill();
  roundRect(ctx, cx - w / 2, cy - hh / 2 + 12, w, hh - 16, 8);
  ctx.fillStyle = h.wall; ctx.fill();
  ctx.strokeStyle = 'rgba(96,68,42,.55)'; ctx.lineWidth = 2.2; ctx.stroke();
  // door
  const dx = cx - 13, dy = cy + hh / 2 - 38;
  roundRect(ctx, dx, dy, 26, 36, 10); ctx.fillStyle = '#7c4e2c'; ctx.fill();
  ctx.strokeStyle = 'rgba(50,28,12,.6)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#e9b45c'; ctx.beginPath(); ctx.arc(dx + 20, dy + 20, 2.2, 0, TAU); ctx.fill();
  // windows
  const wy = cy - 4;
  for (const wx of [cx - w * 0.3, cx + w * 0.3]) {
    roundRect(ctx, wx - 12, wy - 12, 24, 24, 5);
    ctx.fillStyle = light > 0.3 ? '#ffe3a0' : '#a9d0d9'; ctx.fill();
    ctx.strokeStyle = '#6d4b2c'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(109,75,44,.75)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(wx, wy - 12); ctx.lineTo(wx, wy + 12); ctx.moveTo(wx - 12, wy); ctx.lineTo(wx + 12, wy); ctx.stroke();
    if (light > 0.3) {
      lights.push({ x: wx, y: wy + 2, r: 64 + 26 * light, color: [255, 196, 108], a: 0.62 * light + 0.12 });
    }
    // flower box
    roundRect(ctx, wx - 14, wy + 13, 28, 7, 3); ctx.fillStyle = '#5c8a4c'; ctx.fill();
    ctx.fillStyle = '#f7c2ba'; ctx.beginPath(); ctx.arc(wx - 8, wy + 13, 2.4, 0, TAU); ctx.arc(wx, wy + 12, 2.6, 0, TAU); ctx.arc(wx + 8, wy + 13, 2.4, 0, TAU); ctx.fill();
  }
  // roof
  const rx0 = cx - w / 2 - 10, ry0 = cy - hh / 2 - 12, rw = w + 20, rh = hh * 0.62;
  roundRect(ctx, rx0 + 4, ry0 + 8, rw, rh, 14); ctx.fillStyle = 'rgba(30,18,10,.25)'; ctx.fill();
  roundRect(ctx, rx0, ry0, rw, rh, 14); ctx.fillStyle = h.roof; ctx.fill();
  ctx.save();
  roundRect(ctx, rx0, ry0, rw, rh, 14); ctx.clip();
  ctx.fillStyle = h.roof2; ctx.fillRect(rx0, ry0, rw * 0.1, rh);
  ctx.fillStyle = 'rgba(60,20,14,.14)'; ctx.fillRect(rx0 + rw * 0.64, ry0, rw * 0.36, rh);
  ctx.strokeStyle = h.roof2; ctx.lineWidth = 3;
  for (let yy = ry0 + 24; yy < ry0 + rh - 3; yy += 20) { ctx.beginPath(); ctx.moveTo(rx0 + 6, yy); ctx.lineTo(rx0 + rw - 6, yy); ctx.stroke(); }
  ctx.restore();
  roundRect(ctx, rx0, ry0, rw, rh, 14); ctx.strokeStyle = 'rgba(70,34,20,.55)'; ctx.lineWidth = 2.5; ctx.stroke();
  // ridge cap
  roundRect(ctx, rx0 + 14, ry0 + 3, rw - 28, 8, 4); ctx.fillStyle = h.roof2; ctx.fill();
  // dormer
  const dormY = ry0 + rh - 26;
  roundRect(ctx, cx - 11, dormY, 22, 19, 7); ctx.fillStyle = light > 0.3 ? '#ffe3a0' : '#a9d0d9'; ctx.fill();
  ctx.strokeStyle = '#6d4b2c'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - 14, dormY); ctx.lineTo(cx, dormY - 9); ctx.lineTo(cx + 14, dormY); ctx.closePath();
  ctx.fillStyle = h.roof2; ctx.fill();
  // chimney + lazy smoke
  const chx = cx + w * 0.27, chy = ry0 + 12;
  roundRect(ctx, chx - 8, chy, 16, 24, 3); ctx.fillStyle = '#b08468'; ctx.fill();
  ctx.strokeStyle = 'rgba(70,44,28,.5)'; ctx.lineWidth = 2; ctx.stroke();
  roundRect(ctx, chx - 10, chy - 4, 20, 7, 3); ctx.fillStyle = '#8f6850'; ctx.fill();
  if (h.smoke) {
    for (let k = 0; k < 2; k++) {
      const ph = (time * 0.35 + h.x * 0.01 + k * 0.5) % 1;
      ctx.fillStyle = `rgba(250,244,232,${0.34 * (1 - ph)})`;
      ctx.beginPath(); ctx.arc(chx + Math.sin(ph * 5 + k) * 7, chy - 8 - ph * 36, 5 + ph * 8, 0, TAU); ctx.fill();
    }
  }
}

function drawStall(ctx, s, time, light, lights) {
  const { x, y } = s;
  ell(ctx, x + 4, y + 26, 44, 12, 'rgba(16,30,26,.26)');
  // counter
  roundRect(ctx, x - 36, y - 4, 72, 26, 4); ctx.fillStyle = '#b98455'; ctx.fill();
  ctx.strokeStyle = 'rgba(84,52,26,.6)'; ctx.lineWidth = 2; ctx.stroke();
  // produce
  const cols = { apple: ['#d94f3d', '#b83a30', '#e9775a'], lemon: ['#f6d35c', '#e9b93b', '#fff0a0'], pumpkin: ['#e88a3a', '#c96a26', '#f6b25e'], berry: ['#8a4fa0', '#6a3a80', '#b07ac4'] }[s.produce];
  for (let k = 0; k < 2; k++) {
    const gx = x - 18 + k * 36;
    roundRect(ctx, gx - 9, y - 9, 18, 12, 3); ctx.fillStyle = '#8a623e'; ctx.fill();
    for (let j = 0; j < 2; j++) {
      ctx.fillStyle = cols[(j + k) % 3];
      ctx.beginPath(); ctx.arc(gx - 4 + j * 8, y - 11 - (j % 2), 5, 0, TAU); ctx.fill();
    }
  }
  // side posts
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(x - 40, y - 40, 5, 58); ctx.fillRect(x + 35, y - 40, 5, 58);
  // striped canopy
  roundRect(ctx, x - 44, y - 46, 88, 40, 10); ctx.fillStyle = s.c2; ctx.fill();
  ctx.save();
  roundRect(ctx, x - 44, y - 46, 88, 40, 10); ctx.clip();
  ctx.fillStyle = s.c1;
  for (let k = 0; k < 4; k++) ctx.fillRect(x - 44 + k * 22, y - 46, 11, 40);
  ctx.restore();
  // scalloped valance
  ctx.fillStyle = s.c1;
  for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc(x - 35 + k * 17.5, y - 6, 8.8, 0, Math.PI); ctx.fill(); }
  roundRect(ctx, x - 44, y - 46, 88, 40, 10); ctx.strokeStyle = 'rgba(60,36,20,.55)'; ctx.lineWidth = 2.2; ctx.stroke();
  // hanging lantern
  glow(ctx, x, y - 1, 26, [255, 214, 130], 0.25 + light * 0.4);
  ctx.fillStyle = '#ffe9b0'; ctx.beginPath(); ctx.arc(x, y - 1, 4.2, 0, TAU); ctx.fill();
  lights.push({ x, y: y - 1, r: 56 + 16 * light, color: [255, 190, 110], a: 0.16 + 0.45 * light });
}

function drawTree(ctx, t, time, light) {
  const sway = Math.sin(time * 1.05 + t.phase) * 1.9 * t.sway;
  const r = t.r;
  ell(ctx, t.x + 7, t.y + 11, r * 0.92, r * 0.34, 'rgba(22,40,26,.26)');
  ctx.fillStyle = '#7a5636';
  roundRect(ctx, t.x - 5.5, t.y - 8, 11, 19, 4); ctx.fill();
  const cx = t.x + sway, cy = t.y - r * 0.42;
  if (t.kind === 'pine') {
    const layers = [[r * 1.02, 0, '#2f6a52'], [r * 0.66, -r * 0.52, '#46896a']];
    for (const [w, off, col] of layers) {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(cx, cy + off - r * 0.72); ctx.lineTo(cx + w, cy + off + r * 0.26); ctx.quadraticCurveTo(cx, cy + off + r * 0.46, cx - w, cy + off + r * 0.26); ctx.closePath(); ctx.fill();
    }
  } else if (t.kind === 'blossom') {
    ell(ctx, cx, cy, r * 0.98, r * 0.84, '#d08594');
    ell(ctx, cx - r * 0.14, cy - r * 0.14, r * 0.82, r * 0.7, '#eeaaad');
    ctx.fillStyle = '#fff1ec';
    for (let k = 0; k < 3; k++) {
      const a = k * 1.7 + t.phase, rr = r * (0.3 + 0.5 * ((k * 37) % 10) / 10);
      ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8, 3.2, 0, TAU); ctx.fill();
    }
  } else if (t.kind === 'willow') {
    ell(ctx, cx, cy, r * 1.02, r * 0.86, '#5b9050');
    ell(ctx, cx - r * 0.14, cy - r * 0.16, r * 0.84, r * 0.68, '#8ab865');
    ctx.strokeStyle = '#6b9a50'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      const a = -2.4 + k * 1.05;
      const sx0 = cx + Math.cos(a) * r * 0.72, sy0 = cy + Math.sin(a) * r * 0.44;
      ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.quadraticCurveTo(sx0 + 5, sy0 + 14, sx0 + 2 + Math.sin(time * 1.3 + k) * 3, sy0 + 28); ctx.stroke();
    }
  } else {
    ell(ctx, cx, cy, r, r * 0.86, '#40793f');
    ell(ctx, cx - r * 0.12, cy - r * 0.14, r * 0.82, r * 0.7, '#5d9c50');
  }
}

function drawRock(ctx, rk) {
  const { x, y, r } = rk;
  ell(ctx, x + 5, y + r * 0.55, r * 1.05, r * 0.42, 'rgba(18,30,28,.28)');
  ctx.beginPath();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    const rr = r * (0.86 + 0.16 * Math.sin(k * 2.3 + x * 0.13 + y * 0.07));
    const px = x + Math.cos(a) * rr, py = y - r * 0.28 + Math.sin(a) * rr * 0.8;
    if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#a69c8b'; ctx.fill();
  ctx.strokeStyle = 'rgba(64,56,46,.55)'; ctx.lineWidth = 2.2; ctx.stroke();
  ell(ctx, x - r * 0.24, y - r * 0.52, r * 0.5, r * 0.3, 'rgba(214,205,188,.75)');
  ell(ctx, x + r * 0.22, y + r * 0.02, r * 0.44, r * 0.24, 'rgba(108,100,88,.5)');
  if (r > 14) { ell(ctx, x - r * 0.1, y - r * 0.2, r * 0.3, r * 0.12, 'rgba(118,150,92,.55)'); }
}

function drawWell(ctx, time) {
  const { x, y } = WELL;
  ell(ctx, x + 4, y + 14, 30, 11, 'rgba(16,30,26,.28)');
  ell(ctx, x, y + 4, 25, 17, '#9b9487');
  ell(ctx, x, y, 25, 17, '#c3bbac', 'rgba(70,60,50,.55)', 2.5);
  ell(ctx, x, y - 1, 15, 10, '#2c7f92', 'rgba(40,50,50,.6)', 2);
  ell(ctx, x - 5, y - 4, 6, 3, 'rgba(190,236,236,.55)');
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(x - 21, y - 32, 5, 34); ctx.fillRect(x + 16, y - 32, 5, 34);
  ctx.fillStyle = '#c65a3c';
  ctx.beginPath(); ctx.moveTo(x - 30, y - 30); ctx.lineTo(x, y - 46); ctx.lineTo(x + 30, y - 30); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(80,30,16,.5)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = '#5a4a3a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - 34); ctx.lineTo(x, y - 14); ctx.stroke();
  ctx.fillStyle = '#8a623e'; ctx.fillRect(x - 5, y - 15, 10, 8);
}

function drawLantern(ctx, l, time, light, lights) {
  const { x, y } = l;
  ell(ctx, x + 3, y + 4, 13, 5, 'rgba(16,30,26,.3)');
  ctx.fillStyle = '#8f8a80'; roundRect(ctx, x - 8, y - 6, 16, 10, 3); ctx.fill();
  ctx.fillStyle = '#a39d92'; ctx.fillRect(x - 4.5, y - 22, 9, 18);
  ctx.fillStyle = '#c8c1b4';
  roundRect(ctx, x - 10, y - 36, 20, 16, 4); ctx.fill();
  ctx.fillStyle = '#ffe6a8'; roundRect(ctx, x - 5.5, y - 32, 11, 9, 2.5); ctx.fill();
  ctx.fillStyle = '#6f6a61';
  ctx.beginPath(); ctx.moveTo(x - 14, y - 35); ctx.lineTo(x, y - 43); ctx.lineTo(x + 14, y - 35); ctx.closePath(); ctx.fill();
  glow(ctx, x, y - 28, 26 + 22 * light, [255, 205, 120], 0.22 + 0.5 * light);
  lights.push({ x, y: y - 28, r: 50 + 44 * light, color: [255, 196, 112], a: 0.18 + 0.62 * light });
}

function drawTorii(ctx, time) {
  const { x, y, half } = TORII;
  ell(ctx, x + 6, y + 5, half + 24, 10, 'rgba(16,30,26,.28)');
  for (const px of [x - half, x + half]) {
    ctx.fillStyle = '#b8b0a2'; roundRect(ctx, px - 10, y - 8, 20, 12, 3); ctx.fill();
    ctx.fillStyle = '#cf4a36'; roundRect(ctx, px - 6, y - 56, 12, 52, 4); ctx.fill();
    ctx.fillStyle = 'rgba(90,20,12,.32)'; ctx.fillRect(px + 1, y - 54, 5, 47);
    ctx.fillStyle = 'rgba(255,200,160,.35)'; ctx.fillRect(px - 5, y - 54, 3, 46);
  }
  // lower tie beam
  roundRect(ctx, x - half - 12, y - 46, half * 2 + 24, 9, 4); ctx.fillStyle = '#d4553d'; ctx.fill();
  ctx.strokeStyle = 'rgba(80,24,14,.5)'; ctx.lineWidth = 2; ctx.stroke();
  // curved top lintel
  ctx.beginPath();
  ctx.moveTo(x - half - 22, y - 60);
  ctx.quadraticCurveTo(x, y - 72, x + half + 22, y - 60);
  ctx.lineTo(x + half + 20, y - 51);
  ctx.quadraticCurveTo(x, y - 62, x - half - 20, y - 51);
  ctx.closePath();
  ctx.fillStyle = '#c23f2f'; ctx.fill();
  ctx.strokeStyle = 'rgba(70,20,12,.6)'; ctx.lineWidth = 2.4; ctx.stroke();
  roundRect(ctx, x - half - 22, y - 63, half * 2 + 44, 5, 2.5); ctx.fillStyle = '#3c3230'; ctx.fill();
  // tablet
  roundRect(ctx, x - 9, y - 53, 18, 16, 3); ctx.fillStyle = '#f1d690'; ctx.fill();
  ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#8a3a22'; ctx.fillRect(x - 1.5, y - 50, 3, 10);
}

function drawShrine(ctx, time, light, lights) {
  const { x, y, w, h } = SHRINE;
  ell(ctx, x + 4, y + h / 2 + 4, w * 0.62, 12, 'rgba(16,30,26,.28)');
  ctx.fillStyle = '#b8b0a2'; roundRect(ctx, x - w / 2 - 4, y + h / 2 - 10, w + 8, 14, 3); ctx.fill();
  ctx.fillStyle = '#f3e6cc'; roundRect(ctx, x - w / 2 + 6, y - h / 2 + 2, w - 12, h - 8, 3); ctx.fill();
  ctx.fillStyle = '#cf4a36';
  for (const px of [x - w / 2 + 8, x - 5, x + w / 2 - 13]) ctx.fillRect(px, y - h / 2 + 2, 5, h - 8);
  roundRect(ctx, x - 9, y - 8, 18, 24, 3); ctx.fillStyle = light > 0.3 ? '#ffe3a0' : '#8a5a3a'; ctx.fill();
  // curved roof
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 16, y - h / 2 + 6);
  ctx.quadraticCurveTo(x - w / 2 + 4, y - h / 2 - 4, x - w / 2 + 12, y - h / 2 - 20);
  ctx.lineTo(x + w / 2 - 12, y - h / 2 - 20);
  ctx.quadraticCurveTo(x + w / 2 - 4, y - h / 2 - 4, x + w / 2 + 16, y - h / 2 + 6);
  ctx.closePath();
  ctx.fillStyle = '#3d5666'; ctx.fill();
  ctx.strokeStyle = 'rgba(20,30,40,.6)'; ctx.lineWidth = 2.4; ctx.stroke();
  roundRect(ctx, x - w / 2 + 8, y - h / 2 - 25, w - 16, 7, 3.5); ctx.fillStyle = '#2c3f4c'; ctx.fill();
  ctx.fillStyle = '#e9b45c'; ctx.beginPath(); ctx.arc(x, y - h / 2 - 29, 4, 0, TAU); ctx.fill();
  // bell rope
  ctx.strokeStyle = '#d9653f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y - h / 2 + 8); ctx.lineTo(x, y - h / 2 + 26); ctx.stroke();
  ctx.fillStyle = '#f1d690'; ctx.beginPath(); ctx.arc(x, y - h / 2 + 28, 4.5, 0, TAU); ctx.fill();
  lights.push({ x, y: y - 4, r: 46 + 24 * light, color: [255, 196, 120], a: 0.14 + 0.4 * light });
}

function drawWindmill(ctx, time) {
  const { x, y, hubX, hubY, sail, r } = WINDMILL;
  ell(ctx, x + 10, y + 20, r + 18, 18, 'rgba(16,30,26,.3)');
  // tower body
  ctx.beginPath();
  ctx.moveTo(x - 38, y + 12); ctx.lineTo(x - 27, y - 46); ctx.lineTo(x + 27, y - 46); ctx.lineTo(x + 38, y + 12);
  ctx.quadraticCurveTo(x, y + 26, x - 38, y + 12); ctx.closePath();
  ctx.fillStyle = '#f2e8d2'; ctx.fill();
  ctx.strokeStyle = 'rgba(90,66,44,.55)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - 38, y + 12); ctx.lineTo(x - 27, y - 46); ctx.lineTo(x + 27, y - 46); ctx.lineTo(x + 38, y + 12);
  ctx.quadraticCurveTo(x, y + 26, x - 38, y + 12); ctx.closePath(); ctx.clip();
  ctx.fillStyle = '#cf5a3e'; ctx.fillRect(x - 42, y - 26, 84, 10);
  ctx.restore();
  // base stones and door
  ell(ctx, x, y + 12, 38, 13, '#b9ad98');
  ell(ctx, x, y + 12, 38, 13, null, 'rgba(82,66,48,.5)', 2);
  roundRect(ctx, x - 11, y + 2, 22, 22, 9); ctx.fillStyle = '#7c4e2c'; ctx.fill();
  ctx.strokeStyle = 'rgba(50,28,12,.55)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#7fa9b5'; roundRect(ctx, x - 7, y - 34, 14, 16, 5); ctx.fill();
  ctx.strokeStyle = '#6d4b2c'; ctx.lineWidth = 2.4; ctx.stroke();
  // sails
  ctx.save();
  ctx.translate(hubX, hubY);
  const rot = time * 0.55;
  for (let k = 0; k < 4; k++) {
    ctx.save();
    ctx.rotate(rot + k * Math.PI / 2);
    // spar
    ctx.strokeStyle = '#7a5534'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sail, 0); ctx.stroke();
    // lattice sail
    const x0 = sail * 0.3, x1 = sail;
    ctx.fillStyle = '#f7eed9';
    ctx.beginPath(); ctx.moveTo(x0, 4); ctx.lineTo(x1, 4); ctx.lineTo(x1, 30); ctx.lineTo(x0, 24); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#8a623e'; ctx.lineWidth = 2.8; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.lineWidth = 2.4;
    for (let s = x0 + 16; s < x1; s += 26) { ctx.beginPath(); ctx.moveTo(s, 5); ctx.lineTo(s, 25 + (s - x0) * 0.05); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(x0 + 1, 13); ctx.lineTo(x1, 16); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  // cap
  ell(ctx, hubX, hubY - 2, 27, 25, '#b65a3f');
  ell(ctx, hubX - 8, hubY - 11, 14, 10, 'rgba(255,190,140,.4)');
  ell(ctx, hubX, hubY - 2, 27, 25, null, 'rgba(74,30,18,.55)', 2.4);
  ell(ctx, hubX, hubY, 8, 8, '#e9b45c');
  ell(ctx, hubX, hubY, 8, 8, null, 'rgba(80,50,16,.6)', 2);
  ell(ctx, hubX - 2.5, hubY - 2.5, 2.6, 2.6, 'rgba(255,246,214,.85)');
}

function drawObservatory(ctx, time, light, lights) {
  const { x, y } = OBSERVATORY;
  ell(ctx, x + 12, y + 44, 92, 28, 'rgba(16,30,26,.3)');
  // drum
  ctx.beginPath();
  ctx.moveTo(x - 68, y + 14); ctx.lineTo(x - 62, y - 24); ctx.quadraticCurveTo(x, y - 46, x + 62, y - 24); ctx.lineTo(x + 68, y + 14);
  ctx.quadraticCurveTo(x, y + 42, x - 68, y + 14); ctx.closePath();
  ctx.fillStyle = '#d9cdb9'; ctx.fill();
  ctx.strokeStyle = 'rgba(84,70,56,.55)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = 'rgba(70,54,44,.13)';
  ctx.beginPath(); ctx.moveTo(x + 20, y - 34); ctx.quadraticCurveTo(x + 46, y - 30, x + 62, y - 22); ctx.lineTo(x + 68, y + 14); ctx.quadraticCurveTo(x + 44, y + 26, x, y + 28); ctx.lineTo(x, y - 38); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(110,92,72,.4)'; ctx.lineWidth = 3;
  for (const px of [x - 44, x - 16, x + 16, x + 44]) { ctx.beginPath(); ctx.moveTo(px, y - 20 + Math.abs(px - x) * 0.08); ctx.lineTo(px + px * 0.04, y + 16 - Math.abs(px - x) * 0.18); ctx.stroke(); }
  // door and star emblem
  roundRect(ctx, x - 13, y + 2, 26, 32, 12); ctx.fillStyle = '#6e4a2c'; ctx.fill();
  ctx.strokeStyle = 'rgba(40,24,10,.6)'; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.fillStyle = '#e9b45c';
  ctx.beginPath();
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, rr = k % 2 ? 3 : 7.5; const px = x + Math.cos(a) * rr, py = y - 16 + Math.sin(a) * rr; if (!k) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
  ctx.closePath(); ctx.fill();
  // dome
  ell(ctx, x + 6, y - 10, 70, 56, 'rgba(16,20,40,.28)');
  const g = ctx.createRadialGradient(x - 24, y - 52, 6, x, y - 26, 76);
  g.addColorStop(0, '#7f97cc'); g.addColorStop(0.5, '#4f66a2'); g.addColorStop(1, '#2c3a6e');
  ell(ctx, x, y - 28, 68, 58, g);
  ell(ctx, x, y - 28, 68, 58, null, 'rgba(26,30,60,.6)', 2.6);
  // meridian bands
  ctx.save();
  ctx.beginPath(); ctx.ellipse(x, y - 28, 68, 58, 0, 0, TAU); ctx.clip();
  ctx.strokeStyle = 'rgba(190,210,255,.28)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(x, y - 28, 26, 58, 0, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(x, y - 28, 66, 22, 0, 0, TAU); ctx.stroke();
  ctx.restore();
  // slit
  ctx.save();
  ctx.translate(x, y - 28); ctx.rotate(-0.62);
  roundRect(ctx, -68, -7, 74, 14, 7); ctx.fillStyle = '#1d2448'; ctx.fill();
  ctx.restore();
  // brass telescope
  ctx.save();
  ctx.translate(x + 10, y - 34); ctx.rotate(-0.62);
  roundRect(ctx, 0, -7, 104, 14, 7); ctx.fillStyle = '#a9792f'; ctx.fill();
  ctx.strokeStyle = 'rgba(60,38,10,.6)'; ctx.lineWidth = 2; ctx.stroke();
  roundRect(ctx, 22, -5.5, 70, 4, 2); ctx.fillStyle = 'rgba(255,226,150,.55)'; ctx.fill();
  roundRect(ctx, 98, -10, 12, 20, 4); ctx.fillStyle = '#e9b45c'; ctx.fill();
  ctx.strokeStyle = 'rgba(60,38,10,.6)'; ctx.stroke();
  ctx.restore();
  ell(ctx, x + 10, y - 34, 11, 11, '#e9b45c', 'rgba(60,38,10,.6)', 2);
  // orrery stand by the door
  ell(ctx, x - 92, y + 28, 16, 6, 'rgba(16,30,26,.28)');
  ctx.strokeStyle = '#a9792f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - 92, y + 28); ctx.lineTo(x - 92, y + 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(x - 92, y - 4, 13, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(x - 92, y - 4, 20, 8, 0.2, 0, TAU); ctx.stroke();
  ell(ctx, x - 92, y - 4, 5, 5, '#ffd98a');
  // starry dome sparkle
  const tw = 0.5 + 0.5 * Math.sin(time * 2.2);
  ctx.fillStyle = `rgba(255,228,160,${0.45 + 0.4 * light + tw * 0.15})`;
  for (const [sx, sy, sr] of [[-38, -44, 2.4], [24, -62, 2], [40, -22, 1.8], [-14, -18, 1.6], [-52, -16, 1.6], [4, -74, 1.8]]) {
    ctx.beginPath(); ctx.arc(x + sx, y + sy, sr, 0, TAU); ctx.fill();
  }
  lights.push({ x, y: y - 28, r: 120 + 40 * light, color: [255, 222, 150], a: 0.2 + 0.45 * light });
}

function drawLighthouse(ctx, time, light, lights) {
  const { x, y, lampX, lampY } = LIGHTHOUSE;
  ell(ctx, x + 12, y + 18, 76, 26, 'rgba(16,30,26,.3)');
  // plinth of rocks
  ell(ctx, x, y + 8, 62, 24, '#8f8779');
  ell(ctx, x - 2, y + 2, 56, 20, '#a39a8a');
  ell(ctx, x, y + 2, 44, 15, '#c3b9a5');
  // tower body
  ctx.beginPath();
  ctx.moveTo(x - 38, y + 4); ctx.lineTo(x - 24, y - 108); ctx.lineTo(x + 24, y - 108); ctx.lineTo(x + 38, y + 4);
  ctx.quadraticCurveTo(x, y + 20, x - 38, y + 4); ctx.closePath();
  ctx.fillStyle = '#f6ecd8'; ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - 38, y + 4); ctx.lineTo(x - 24, y - 108); ctx.lineTo(x + 24, y - 108); ctx.lineTo(x + 38, y + 4);
  ctx.quadraticCurveTo(x, y + 20, x - 38, y + 4); ctx.closePath(); ctx.clip();
  ctx.fillStyle = '#d2583c';
  for (const [yy, hh] of [[-96, 18], [-58, 20], [-20, 20]]) {
    ctx.beginPath();
    ctx.moveTo(x - 44, yy + 7); ctx.lineTo(x + 44, yy - 7); ctx.lineTo(x + 44, yy - 7 + hh); ctx.lineTo(x - 44, yy + 7 + hh); ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(70,40,70,.16)'; ctx.fillRect(x + 8, y - 120, 40, 150);
  ctx.fillStyle = 'rgba(255,252,240,.4)'; ctx.fillRect(x - 44, y - 120, 14, 150);
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(x - 38, y + 4); ctx.lineTo(x - 24, y - 108); ctx.lineTo(x + 24, y - 108); ctx.lineTo(x + 38, y + 4);
  ctx.quadraticCurveTo(x, y + 20, x - 38, y + 4); ctx.closePath();
  ctx.strokeStyle = 'rgba(60,44,40,.6)'; ctx.lineWidth = 2.6; ctx.stroke();
  // base door
  roundRect(ctx, x - 12, y - 12, 24, 26, 10); ctx.fillStyle = '#6e4a2c'; ctx.fill();
  ctx.strokeStyle = 'rgba(40,24,10,.6)'; ctx.lineWidth = 2; ctx.stroke();
  // gallery
  roundRect(ctx, x - 34, y - 118, 68, 11, 4); ctx.fillStyle = '#4c4038'; ctx.fill();
  ctx.strokeStyle = 'rgba(20,14,10,.6)'; ctx.lineWidth = 2; ctx.stroke();
  for (let k = -26; k <= 26; k += 13) { ctx.fillStyle = '#6b5a4c'; ctx.fillRect(x + k - 1.5, y - 130, 3, 13); }
  ctx.fillStyle = '#7d6a58'; ctx.fillRect(x - 32, y - 131, 64, 3.5);
  // lantern room
  roundRect(ctx, x - 18, y - 150, 36, 33, 6); ctx.fillStyle = light > 0.2 ? '#ffe7a6' : '#cfe6e2'; ctx.fill();
  ctx.strokeStyle = '#4c4038'; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.strokeStyle = 'rgba(60,48,40,.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x - 6, y - 150); ctx.lineTo(x - 6, y - 117); ctx.moveTo(x + 6, y - 150); ctx.lineTo(x + 6, y - 117); ctx.stroke();
  // roof
  ctx.beginPath(); ctx.moveTo(x - 26, y - 150); ctx.lineTo(x, y - 174); ctx.lineTo(x + 26, y - 150); ctx.closePath();
  ctx.fillStyle = '#c9483a'; ctx.fill();
  ctx.strokeStyle = 'rgba(70,22,14,.6)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.strokeStyle = '#4c4038'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y - 174); ctx.lineTo(x, y - 186); ctx.stroke();
  ell(ctx, x, y - 188, 5, 5, '#e9b45c', 'rgba(70,44,14,.6)', 2);
  // lit panes
  if (light > 0.15) {
    glow(ctx, lampX, lampY, 40 + 46 * light, [255, 224, 150], 0.34 * light + 0.1);
  }
  lights.push({ x: lampX, y: lampY, r: 96 + 84 * light, color: [255, 216, 140], a: 0.2 + 0.4 * light });
}

function drawCrystal(ctx, c, idx, time, collected, active, near, light, lights) {
  if (collected) return;
  const bob = Math.sin(time * 2 + idx * 1.3) * 3.4;
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.6 + idx);
  ell(ctx, c.x, c.y + 13, 15, 6, 'rgba(12,24,28,.32)');
  if (!active) {
    glow(ctx, c.x, c.y + bob, 34, [150, 180, 200], 0.10 + pulse * 0.04);
    drawGem(ctx, c.x, c.y + bob, '#8fa6b4', '#5d7888', '#c7d8e0', 0.8);
    ctx.fillStyle = `rgba(220,236,244,${0.25 + pulse * 0.2})`;
    ctx.beginPath(); ctx.arc(c.x + 12, c.y - 20 + bob * 0.5 + Math.sin(time * 1.4) * 3, 1.8, 0, TAU); ctx.fill();
    return;
  }
  glow(ctx, c.x, c.y + bob, 40 + pulse * 5 + (near ? 9 : 0), [255, 222, 150], 0.4 + pulse * 0.08);
  lights.push({ x: c.x, y: c.y + bob, r: 58 + 26 * light + (near ? 14 : 0), color: idx % 3 === 0 ? [255, 220, 140] : [150, 240, 224], a: 0.22 + 0.5 * light + pulse * 0.08 });
  drawGem(ctx, c.x, c.y + bob, '#fff8d8', '#f0a83c', '#ffe6a0', 1);
  // inner facet
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - 11 + bob); ctx.lineTo(c.x + 6, c.y - 1 + bob); ctx.lineTo(c.x, c.y + 8 + bob); ctx.lineTo(c.x - 6, c.y - 1 + bob); ctx.closePath();
  ctx.fillStyle = 'rgba(86, 214, 200, 0.85)'; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.8)';
  ctx.beginPath(); ctx.moveTo(c.x - 7, c.y - 9 + bob); ctx.lineTo(c.x - 1, c.y - 17 + bob); ctx.lineTo(c.x - 3, c.y - 5 + bob); ctx.closePath(); ctx.fill();
  // orbiting sparkles
  for (let k = 0; k < 1; k++) {
    const a = time * 1.5 + k * 2.1 + idx;
    const sx = c.x + Math.cos(a) * (24 + k * 3), sy = c.y + bob + Math.sin(a) * 13 - 4;
    const tw = 0.55 + 0.45 * Math.sin(time * 4 + k * 2);
    star(ctx, sx, sy, 4.5 + tw * 2, `rgba(255, 246, 214, ${0.55 + 0.4 * tw})`);
  }
}

function drawGem(ctx, x, y, lightCol, darkCol, edge, scale) {
  const g = ctx.createLinearGradient(x - 12 * scale, y - 22 * scale, x + 12 * scale, y + 16 * scale);
  g.addColorStop(0, lightCol); g.addColorStop(0.55, edge); g.addColorStop(1, darkCol);
  ctx.beginPath();
  ctx.moveTo(x, y - 22 * scale); ctx.lineTo(x + 13 * scale, y - 2 * scale); ctx.lineTo(x, y + 16 * scale); ctx.lineTo(x - 13 * scale, y - 2 * scale); ctx.closePath();
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(255, 250, 232, .85)'; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.strokeStyle = 'rgba(120, 80, 30, .32)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(x - 13 * scale, y - 2 * scale); ctx.lineTo(x + 13 * scale, y - 2 * scale); ctx.moveTo(x, y - 22 * scale); ctx.lineTo(x, y + 16 * scale); ctx.stroke();
}

function star(ctx, x, y, r, col) {
  ctx.fillStyle = col;
  ctx.beginPath();
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4, rr = k % 2 ? r * 0.36 : r;
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (!k) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
}

// ------------------------------------------------------------------ people

function drawNpc(ctx, n, idx, time, light, lights, nearName) {
  const bob = Math.sin(time * 1.7 + idx * 1.4) * 1.6;
  const { x, y } = n;
  ell(ctx, x + 2, y + 11, 15, 6, 'rgba(14,28,26,.34)');
  // feet
  ctx.fillStyle = '#4a3526';
  ctx.beginPath(); ctx.ellipse(x - 5, y + 9, 4.5, 3, 0, 0, TAU); ctx.ellipse(x + 5, y + 9, 4.5, 3, 0, 0, TAU); ctx.fill();
  // robe / body
  const g = ctx.createLinearGradient(x - 12, y - 22, x + 12, y + 10);
  g.addColorStop(0, shade(n.outfit, 1.22)); g.addColorStop(1, shade(n.outfit, 0.82));
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 11);
  ctx.quadraticCurveTo(x - 15, y - 18 + bob, x, y - 22 + bob);
  ctx.quadraticCurveTo(x + 15, y - 18 + bob, x + 12, y + 11);
  ctx.quadraticCurveTo(x, y + 15, x - 12, y + 11);
  ctx.closePath();
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(30,26,22,.45)'; ctx.lineWidth = 1.6; ctx.stroke();
  // sash / trim
  ctx.fillStyle = n.accent;
  ctx.beginPath(); ctx.moveTo(x - 10, y - 2 + bob); ctx.quadraticCurveTo(x, y + 2 + bob, x + 10, y - 2 + bob); ctx.lineTo(x + 10, y + 2 + bob); ctx.quadraticCurveTo(x, y + 6 + bob, x - 10, y + 2 + bob); ctx.closePath(); ctx.fill();
  // arms
  ell(ctx, x - 13, y - 6 + bob, 4.5, 7, shade(n.outfit, 0.9));
  ell(ctx, x + 13, y - 6 + bob, 4.5, 7, shade(n.outfit, 0.9));
  ell(ctx, x - 13, y - 1 + bob, 3.2, 3.2, n.skin);
  ell(ctx, x + 13, y - 1 + bob, 3.2, 3.2, n.skin);
  // head
  const hy = y - 25 + bob;
  ell(ctx, x, hy, 11, 11.5, n.skin);
  ell(ctx, x, hy, 11, 11.5, null, 'rgba(60,36,22,.4)', 1.4);
  // eyes & cheeks
  ctx.fillStyle = '#2a2320';
  ctx.beginPath(); ctx.arc(x - 4, hy + 1.5, 1.5, 0, TAU); ctx.arc(x + 4, hy + 1.5, 1.5, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(226,120,100,.45)';
  ctx.beginPath(); ctx.arc(x - 6.5, hy + 4.5, 2, 0, TAU); ctx.arc(x + 6.5, hy + 4.5, 2, 0, TAU); ctx.fill();
  // hair & headwear per keeper
  if (n.id === 'elowen') {
    ell(ctx, x, hy - 7, 11.5, 7, n.hair);
    ell(ctx, x, hy - 14, 6.5, 5.5, n.hair);
    ell(ctx, x - 10, hy - 1, 3.4, 8, n.hair);
    ell(ctx, x + 10, hy - 1, 3.4, 8, n.hair);
    ctx.fillStyle = '#8a6a2a'; ctx.beginPath(); ctx.arc(x + 8, hy - 15, 2.2, 0, TAU); ctx.fill();
    // staff with lantern
    ctx.strokeStyle = '#8a623e'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + 17, y + 10); ctx.lineTo(x + 19, y - 36); ctx.stroke();
    glow(ctx, x + 19, y - 40, 22 + 18 * light, [255, 208, 122], 0.28 + 0.45 * light);
    ell(ctx, x + 19, y - 40, 5, 6.5, '#ffe3a0', 'rgba(80,50,16,.6)', 1.6);
    lights.push({ x: x + 19, y: y - 40, r: 52 + 36 * light, color: [255, 196, 112], a: 0.18 + 0.5 * light });
  } else if (n.id === 'mira') {
    // headscarf + braid
    ctx.fillStyle = n.accent;
    ctx.beginPath(); ctx.arc(x, hy - 3, 12.5, Math.PI * 1.02, Math.PI * 1.98); ctx.quadraticCurveTo(x, hy - 12, x - 12.5, hy - 2); ctx.closePath(); ctx.fill();
    ell(ctx, x, hy - 9.5, 11, 5.5, n.hair);
    ell(ctx, x + 10, hy + 5, 3.6, 7, n.hair);
    ctx.fillStyle = n.accent; ctx.beginPath(); ctx.arc(x + 10, hy + 11, 2.2, 0, TAU); ctx.fill();
    // apron & basket
    ell(ctx, x, y - 2 + bob, 7, 11, '#f8eed8');
    ell(ctx, x - 17, y + 2, 8, 6, '#b98455', 'rgba(84,52,26,.6)', 1.6);
    ctx.fillStyle = '#d94f3d'; ctx.beginPath(); ctx.arc(x - 20, y - 2, 2.6, 0, TAU); ctx.arc(x - 15, y - 3, 2.6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f6d35c'; ctx.beginPath(); ctx.arc(x - 17, y - 5, 2.4, 0, TAU); ctx.fill();
  } else if (n.id === 'orin') {
    // wide astronomer hat
    ell(ctx, x, hy - 8, 19, 6, '#232c5c');
    ell(ctx, x, hy - 13, 10.5, 8.5, '#2f3a76');
    ctx.fillStyle = n.accent; ctx.fillRect(x - 10, hy - 11, 20, 3);
    ell(ctx, x, hy + 2, 11, 6.5, n.hair);
    // starry robe
    ctx.fillStyle = 'rgba(255,224,150,.85)';
    for (const [sx, sy, sr] of [[-5, 4, 1.8], [4, 7, 1.5], [7, -3, 1.6], [-7, 0, 1.4]]) { ctx.beginPath(); ctx.arc(x + sx, y + sy + bob, sr, 0, TAU); ctx.fill(); }
    // spyglass
    ctx.save(); ctx.translate(x + 12, y - 2 + bob); ctx.rotate(-0.5);
    roundRect(ctx, 0, -3, 22, 6, 3); ctx.fillStyle = '#c99544'; ctx.fill();
    ctx.strokeStyle = 'rgba(60,38,10,.6)'; ctx.lineWidth = 1.4; ctx.stroke();
    roundRect(ctx, 19, -4.5, 6, 9, 2); ctx.fillStyle = '#e9b45c'; ctx.fill();
    ctx.restore();
  } else if (n.id === 'hana') {
    // black hair with red ribbon
    ell(ctx, x, hy - 6, 12, 8.5, n.hair);
    ell(ctx, x - 10.5, hy + 3, 3.6, 9, n.hair);
    ell(ctx, x + 10.5, hy + 3, 3.6, 9, n.hair);
    ctx.fillStyle = n.accent; ctx.beginPath(); ctx.arc(x + 9, hy - 11, 3, 0, TAU); ctx.arc(x + 13, hy - 9, 2.4, 0, TAU); ctx.fill();
    // white top & coral hakama
    ctx.fillStyle = n.accent;
    ctx.beginPath(); ctx.moveTo(x - 12, y + 11); ctx.quadraticCurveTo(x - 13, y - 6 + bob, x, y - 8 + bob); ctx.quadraticCurveTo(x + 13, y - 6 + bob, x + 12, y + 11); ctx.quadraticCurveTo(x, y + 15, x - 12, y + 11); ctx.closePath(); ctx.fill();
    ell(ctx, x, y - 11 + bob, 9.5, 8, '#f8f1e4');
    ctx.fillStyle = n.accent; ctx.fillRect(x - 3, y - 16 + bob, 6, 4);
    // fan
    ctx.fillStyle = '#f8eed8';
    ctx.beginPath(); ctx.moveTo(x - 15, y - 8 + bob); ctx.arc(x - 15, y - 8 + bob, 11, Math.PI * 1.05, Math.PI * 1.75); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = n.accent; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x - 15, y - 8 + bob, 11, Math.PI * 1.05, Math.PI * 1.75); ctx.stroke();
  } else {
    // tavian: captain's cap + beard + brass lantern
    ell(ctx, x, hy - 9, 13, 6, '#1f3352');
    ell(ctx, x, hy - 14, 9.5, 5.5, '#274064');
    ctx.fillStyle = n.accent; ctx.fillRect(x - 9, hy - 11, 18, 3); ctx.beginPath(); ctx.arc(x, hy - 13, 2.2, 0, TAU); ctx.fill();
    ell(ctx, x, hy + 8, 9, 6, n.hair);
    ctx.fillStyle = 'rgba(232,226,214,.5)'; // coat lapels
    ctx.beginPath(); ctx.moveTo(x - 5, y - 14 + bob); ctx.lineTo(x, y - 2 + bob); ctx.lineTo(x + 5, y - 14 + bob); ctx.closePath(); ctx.fill();
    ctx.fillStyle = n.accent;
    ctx.beginPath(); ctx.arc(x - 2, y - 8 + bob, 1.5, 0, TAU); ctx.arc(x - 2, y - 2 + bob, 1.5, 0, TAU); ctx.fill();
    // lantern in hand
    ctx.strokeStyle = '#3a2c20'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(x + 13, y - 8 + bob); ctx.lineTo(x + 17, y - 4 + bob); ctx.stroke();
    glow(ctx, x + 18, y + 2, 26 + 24 * light, [255, 206, 122], 0.3 + 0.5 * light);
    ell(ctx, x + 18, y + 2, 5, 6.5, '#ffe3a0', 'rgba(80,50,16,.65)', 1.6);
    lights.push({ x: x + 18, y: y + 2, r: 58 + 46 * light, color: [255, 196, 112], a: 0.2 + 0.55 * light });
  }
}

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * k), 0, 255), g = clamp(Math.round(((n >> 8) & 255) * k), 0, 255), b = clamp(Math.round((n & 255) * k), 0, 255);
  return `rgb(${r},${g},${b})`;
}

function drawPlayer(ctx, p, time, light, lights) {
  const { x, y } = p;
  const moving = Math.hypot(p.vx, p.vy) > 16;
  const step = p.step;
  const bob = moving ? Math.abs(Math.sin(step * 0.55)) * 2.2 : Math.sin(time * 2.1) * 0.9;
  const lookX = Math.cos(p.dir) * 2.6, lookY = Math.sin(p.dir) * 2.2;
  const facingUp = Math.sin(p.dir) < -0.55;
  ell(ctx, x + 2, y + 12, 14, 6, 'rgba(12,26,24,.4)');
  // feet
  const fo = moving ? Math.sin(step * 0.55) * 4 : 0;
  ctx.fillStyle = '#5a3d28';
  ctx.beginPath(); ctx.ellipse(x - 5, y + 9 + fo, 4.4, 3, 0, 0, TAU); ctx.ellipse(x + 5, y + 9 - fo, 4.4, 3, 0, 0, TAU); ctx.fill();
  // fluttering scarf
  ctx.fillStyle = '#e0a23f';
  const sw = Math.sin(time * 6 + step * 0.3) * 3;
  ctx.beginPath(); ctx.moveTo(x - lookX * 1.6, y - 11 + bob); ctx.quadraticCurveTo(x - lookX * 4 - 6 + sw, y - 9 + bob, x - lookX * 5.4 + sw, y - 2 + bob); ctx.quadraticCurveTo(x - lookX * 3, y - 5 + bob, x - lookX * 1.6, y - 6 + bob); ctx.closePath(); ctx.fill();
  // cloak body
  const g = ctx.createLinearGradient(x - 13, y - 20, x + 13, y + 8);
  g.addColorStop(0, '#3a9a92'); g.addColorStop(1, '#1d6b6e');
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 10);
  ctx.quadraticCurveTo(x - 15, y - 18 + bob, x, y - 22 + bob);
  ctx.quadraticCurveTo(x + 15, y - 18 + bob, x + 12, y + 10);
  ctx.quadraticCurveTo(x, y + 14, x - 12, y + 10);
  ctx.closePath(); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(16,44,44,.6)'; ctx.lineWidth = 1.6; ctx.stroke();
  // tunic front + sash
  ell(ctx, x + lookX * 0.4, y - 3 + bob, 7, 10.5, '#f4e6c8');
  ctx.fillStyle = '#c65a3c';
  roundRect(ctx, x - 8, y - 1 + bob, 16, 4.5, 2); ctx.fill();
  // satchel
  ell(ctx, x - 10 - lookX * 0.4, y + 2 + bob, 5, 6, '#8a5a36');
  ctx.strokeStyle = '#6a4226'; ctx.lineWidth = 1.5; ctx.stroke();
  // arms
  ell(ctx, x - 13, y - 5 + bob, 4.2, 6.5, '#2f8c8a');
  ell(ctx, x + 13, y - 5 + bob, 4.2, 6.5, '#2f8c8a');
  // lantern on a short pole (always readable, glows at night)
  const lx = x + 15 + lookX * 0.3, ly = y - 3 + bob;
  ctx.strokeStyle = '#6a4a2c'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + 12, y - 4 + bob); ctx.lineTo(lx + 2, ly - 8); ctx.stroke();
  glow(ctx, lx + 2, ly, 18 + 26 * light, [255, 208, 126], 0.3 + 0.5 * light);
  ell(ctx, lx + 2, ly, 4.2, 5.4, '#ffe9b4', 'rgba(80,50,16,.65)', 1.4);
  lights.push({ x: lx + 2, y: ly, r: 62 + 46 * light, color: [255, 200, 120], a: 0.16 + 0.5 * light });
  // head
  const hy = y - 25 + bob;
  ell(ctx, x + lookX * 0.5, hy + lookY * 0.4, 10.5, 11, '#f6cfa8');
  ctx.strokeStyle = 'rgba(74,44,24,.45)'; ctx.lineWidth = 1.3; ctx.stroke();
  // hair / hood
  ctx.fillStyle = '#a8542f';
  ctx.beginPath(); ctx.arc(x + lookX * 0.4, hy - 1 + lookY * 0.3, 11, Math.PI * 1.02, Math.PI * 1.98); ctx.quadraticCurveTo(x + lookX, hy - 6 + lookY, x - 11 + lookX * 0.4, hy - 1 + lookY * 0.3); ctx.closePath(); ctx.fill();
  ell(ctx, x - 9 + lookX * 0.4, hy + 3, 3.2, 5.5, '#a8542f');
  // teal hood collar / cap
  ctx.fillStyle = '#2f8c8a';
  ctx.beginPath(); ctx.moveTo(x - 10 + lookX * 0.4, hy - 7); ctx.quadraticCurveTo(x, hy - 12, x + 10 + lookX * 0.4, hy - 7); ctx.quadraticCurveTo(x, hy - 8.5, x - 10 + lookX * 0.4, hy - 7); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e9b45c'; ctx.beginPath(); ctx.arc(x + lookX * 0.4, hy - 10, 2.2, 0, TAU); ctx.fill();
  // face
  if (!facingUp) {
    ctx.fillStyle = '#2a2320';
    ctx.beginPath(); ctx.arc(x - 3.6 + lookX, hy + 2.2 + lookY, 1.55, 0, TAU); ctx.arc(x + 3.6 + lookX, hy + 2.2 + lookY, 1.55, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(226,120,100,.5)';
    ctx.beginPath(); ctx.arc(x - 6.4 + lookX, hy + 5 + lookY, 2, 0, TAU); ctx.arc(x + 6.4 + lookX, hy + 5 + lookY, 2, 0, TAU); ctx.fill();
  }
}

function drawBoat(ctx, v, time, light, moving, lights) {
  const bob = Math.sin(time * 1.9) * 1.2;
  ell(ctx, v.x + 3, v.y + 10, 30, 12, 'rgba(12,30,36,.34)');
  ctx.save();
  ctx.translate(v.x, v.y + bob);
  ctx.rotate(v.angle);
  // wake
  if (moving) {
    ctx.strokeStyle = 'rgba(240,250,246,.55)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-26, -9); ctx.quadraticCurveTo(-40, -14, -52, -10); ctx.moveTo(-26, 9); ctx.quadraticCurveTo(-40, 14, -52, 10); ctx.stroke();
  }
  // hull
  ctx.beginPath();
  ctx.moveTo(30, 0); ctx.quadraticCurveTo(14, -10, -8, -11); ctx.lineTo(-24, -9); ctx.quadraticCurveTo(-29, 0, -24, 9); ctx.lineTo(-8, 11); ctx.quadraticCurveTo(14, 10, 30, 0); ctx.closePath();
  ctx.fillStyle = '#9a643a'; ctx.fill();
  ctx.strokeStyle = '#57371f'; ctx.lineWidth = 2.4; ctx.stroke();
  // deck
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.quadraticCurveTo(8, -6.5, -8, -7); ctx.lineTo(-19, -6); ctx.quadraticCurveTo(-22, 0, -19, 6); ctx.lineTo(-8, 7); ctx.quadraticCurveTo(8, 6.5, 20, 0); ctx.closePath();
  ctx.fillStyle = '#dcbd8e'; ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,34,.4)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-16, -4); ctx.lineTo(10, 0); ctx.moveTo(-16, 4); ctx.lineTo(10, 0); ctx.stroke();
  ctx.strokeStyle = '#d9653f'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(26, 0); ctx.quadraticCurveTo(12, -9, -8, -10); ctx.stroke();
  // mast & billowing sail
  ell(ctx, 0, 0, 3.2, 3.2, '#6a4a2c');
  ctx.beginPath();
  ctx.moveTo(-2, -2); ctx.quadraticCurveTo(6, -26, 24, -14); ctx.quadraticCurveTo(14, -4, -2, 6); ctx.closePath();
  ctx.fillStyle = '#f8eed8'; ctx.fill();
  ctx.strokeStyle = 'rgba(110,84,50,.65)'; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(2, -6); ctx.quadraticCurveTo(9, -17, 19, -14); ctx.strokeStyle = '#d9653f'; ctx.lineWidth = 3.4; ctx.stroke();
  // stern lantern
  glow(ctx, -21, 0, 16 + 18 * light, [255, 208, 126], 0.3 + 0.5 * light);
  ell(ctx, -21, 0, 3.6, 4.6, '#ffe9b4', 'rgba(80,50,16,.6)', 1.4);
  ctx.restore();
  lights.push({ x: v.x - Math.cos(v.angle) * 21, y: v.y + bob - Math.sin(v.angle) * 21, r: 58 + 40 * light, color: [255, 200, 120], a: 0.16 + 0.45 * light });
}

function drawCrate(ctx, c) {
  const s = c.size;
  ell(ctx, c.x + 3, c.y + s * 0.55, s * 0.62, s * 0.26, 'rgba(14,26,24,.3)');
  roundRect(ctx, c.x - s / 2, c.y - s / 2, s, s, 3); ctx.fillStyle = '#b98455'; ctx.fill();
  ctx.strokeStyle = 'rgba(84,52,26,.65)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(84,52,26,.55)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(c.x - s / 2 + 2, c.y - s / 2 + 2); ctx.lineTo(c.x + s / 2 - 2, c.y + s / 2 - 2); ctx.moveTo(c.x + s / 2 - 2, c.y - s / 2 + 2); ctx.lineTo(c.x - s / 2 + 2, c.y + s / 2 - 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255,236,196,.3)'; ctx.fillRect(c.x - s / 2 + 2, c.y - s / 2 + 2, s - 4, 3);
}

function drawSign(ctx, s) {
  ell(ctx, s.x + 3, s.y + 4, 12, 4.5, 'rgba(14,26,24,.3)');
  ctx.fillStyle = '#7a5534'; ctx.fillRect(s.x - 2.5, s.y - 30, 5, 34);
  roundRect(ctx, s.x - 17, s.y - 34, 36, 11, 3); ctx.fillStyle = '#e2cfa4'; ctx.fill();
  ctx.strokeStyle = 'rgba(90,64,36,.65)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = 'rgba(90,64,36,.55)'; ctx.fillRect(s.x - 12, s.y - 30, 20, 2.5);
}

// ============================================================================ RENDERER

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = 1; this.cssW = 1280; this.cssH = 720;
    this.terrain = null;
    this.sprites = [];
    this.flyList = [];
    this.time = 0;
    this.resize();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.cssW = window.innerWidth;
    this.cssH = window.innerHeight;
    this.canvas.width = Math.max(640, Math.round(this.cssW * dpr));
    this.canvas.height = Math.max(360, Math.round(this.cssH * dpr));
  }

  init() {
    this.terrain = buildTerrainCanvas();
    const add = (type, o, y) => this.sprites.push({ type, o, y });
    for (const h of HOUSES) add('house', h, h.y + h.h / 2);
    for (const s of STALLS) add('stall', s, s.y + 26);
    add('torii', TORII, TORII.y + 2);
    add('shrine', SHRINE, SHRINE.y + 22);
    add('well', WELL, WELL.y + 16);
    for (const l of LANTERNS) add('lantern', l, l.y + 2);
    add('windmill', WINDMILL, WINDMILL.y + 40);
    add('observatory', OBSERVATORY, OBSERVATORY.y + 34);
    add('lighthouse', LIGHTHOUSE, LIGHTHOUSE.y + 32);
    for (const rk of ROCKS) add('rock', rk, rk.y + rk.r * 0.6);
    for (const t of TREES) add('tree', t, t.y + 10);
    for (const n of NPCS) add('npc', n, n.y + 12);
    CRYSTALS.forEach((c, i) => add('crystal', { c, i }, c.y + 12));
    add('crate', { x: 3113, y: 1770, size: 24 }, 1784);
    add('crate', { x: 3138, y: 1794, size: 18 }, 1805);
    add('sign', { x: 1072, y: 792 }, 794);
    add('sign', { x: 1428, y: 748 }, 750);
    add('sign', { x: 2470, y: 716 }, 718);
    add('sign', { x: 552, y: 878 }, 880);
    this.sprites.sort((a, b) => a.y - b.y);

    // drifting extras with fixed home positions
    const rng = mulberry32(5150);
    this.flyList = [];
    for (let i = 0; i < 18; i++) {
      const x = 100 + rng() * (W - 200);
      const y = 80 + rng() * 130;
      this.flyList.push({ x, y });
    }
    this.petals = [];
    for (let i = 0; i < 14; i++) {
      const a = rng() * TAU, r = 30 + rng() * 190;
      this.petals.push({ x: 2545 + Math.cos(a) * r, y: 1180 + Math.sin(a) * r * 0.8, off: rng() * 200, sp: 12 + rng() * 16, ph: rng() * TAU });
    }
    this.glints = [];
    for (let i = 0; i < 14; i++) {
      const x = 60 + rng() * (W - 120);
      this.glints.push({ x, y: seaY(x) + 26 + rng() * 190, ph: rng() * TAU, w: 8 + rng() * 12 });
    }
    for (let i = 0; i < 6; i++) {
      const a = rng() * TAU, rr = Math.sqrt(rng()) * 0.72;
      this.glints.push({ x: LAKE.x + Math.cos(a) * rr * LAKE.rx, y: LAKE.y + Math.sin(a) * rr * LAKE.ry, ph: rng() * TAU, w: 7 + rng() * 8, lake: true });
    }
    this.butterflies = [];
    for (let i = 0; i < 7; i++) {
      const base = i < 6 ? { x: 400, y: 310 } : { x: 955, y: 640 };
      this.butterflies.push({ x: base.x + (rng() - 0.5) * 140, y: base.y + (rng() - 0.5) * 100, ph: rng() * TAU, col: ['#fff3d0', '#f7c26b', '#f2a0a8'][i % 3] });
    }
  }

  render(game, time) {
    const ctx = this.ctx;
    const { dpr, cssW, cssH } = this;
    const amb = game.ambience;
    const light = amb.light;
    const zoom = game.camera.zoom;
    const scale = Math.max(cssW / 1280, cssH / 720);
    const viewW = cssW / (scale * zoom), viewH = cssH / (scale * zoom);
    let cx = game.camera.x, cy = game.camera.y;
    cx = viewW >= W ? W / 2 : clamp(cx, viewW / 2, W - viewW / 2);
    cy = viewH >= H ? H / 2 : clamp(cy, viewH / 2, H - viewH / 2);
    const left = cx - viewW / 2, top = cy - viewH / 2;
    const z = scale * zoom * dpr;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0c4050';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(z, 0, 0, z, -left * z, -top * z);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    if (this.terrain) ctx.drawImage(this.terrain, 0, 0, W, H);

    const lights = [];
    const dyn = [];
    if (game.screen === 'play') {
      if (game.mounted) dyn.push({ kind: 'boat', y: game.vehicle.y + 12 });
      else {
        dyn.push({ kind: 'player', y: game.player.y + 12 });
        dyn.push({ kind: 'boat', y: game.vehicle.y + 12 });
      }
    }
    dyn.sort((a, b) => a.y - b.y);
    let di = 0;
    const drawDyn = (d) => {
      if (d.kind === 'player') drawPlayer(ctx, game.player, time, light, lights);
      else drawBoat(ctx, game.vehicle, time, light, game.boatMoving || game.mounted, lights);
    };
    for (const s of this.sprites) {
      while (di < dyn.length && dyn[di].y < s.y) drawDyn(dyn[di++]);
      switch (s.type) {
        case 'house': drawHouse(ctx, s.o, time, light, lights); break;
        case 'stall': drawStall(ctx, s.o, time, light, lights); break;
        case 'tree': drawTree(ctx, s.o, time, light); break;
        case 'rock': drawRock(ctx, s.o); break;
        case 'well': drawWell(ctx, time); break;
        case 'lantern': drawLantern(ctx, s.o, time, light, lights); break;
        case 'torii': drawTorii(ctx, time); break;
        case 'shrine': drawShrine(ctx, time, light, lights); break;
        case 'windmill': drawWindmill(ctx, time); break;
        case 'observatory': drawObservatory(ctx, time, light, lights); break;
        case 'lighthouse': drawLighthouse(ctx, time, light, lights); break;
        case 'crystal': {
          const { c, i } = s.o;
          const near = game.screen === 'play' && !game.mounted && Math.hypot(game.player.x - c.x, game.player.y - c.y) < 130;
          drawCrystal(ctx, c, i, time, game.collected.has(c.id), game.crystalsActive, near, light, lights);
          break;
        }
        case 'npc': drawNpc(ctx, s.o, NPCS.indexOf(s.o), time, light, lights); break;
        case 'crate': drawCrate(ctx, s.o); break;
        case 'sign': drawSign(ctx, s.o); break;
        default: break;
      }
    }
    while (di < dyn.length) drawDyn(dyn[di++]);

    // drifting elements that sit in the world (drawn before the tint so they belong to it)
    this.drawWorldExtras(ctx, game, time);

    // ambient tint: multiply, then a soft wash
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgb(${amb.mul[0]},${amb.mul[1]},${amb.mul[2]})`;
    ctx.fillRect(left - 4, top - 4, viewW + 8, viewH + 8);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = `rgba(${amb.add[0]},${amb.add[1]},${amb.add[2]},${amb.add[3]})`;
    ctx.fillRect(left - 4, top - 4, viewW + 8, viewH + 8);

    // additive light pass
    ctx.globalCompositeOperation = 'lighter';
    this.drawBeam(ctx, time, light, game.beamLevel || 0.65);
    for (const L of lights) {
      glow(ctx, L.x, L.y, L.r, L.color, L.a);
    }
    if (light > 0.2) {
      for (const f of this.flyList) {
        const fx = f.x + Math.sin(time * 0.6 + f.y * 0.05) * 34;
        const fy = f.y + Math.cos(time * 0.5 + f.x * 0.03) * 22 + Math.sin(time * 0.9 + f.x) * 8;
        const tw = 0.5 + 0.5 * Math.sin(time * 2.2 + f.x * 0.11);
        glow(ctx, fx, fy, 12, [214, 250, 150], (0.35 + 0.45 * tw) * light);
      }
    }
    // sea and lake glints
    for (const gl of this.glints) {
      const tw = 0.5 + 0.5 * Math.sin(time * 1.6 + gl.ph);
      ctx.fillStyle = `rgba(238, 250, 242, ${(gl.lake ? 0.28 : 0.22) * (0.35 + 0.65 * tw)})`;
      ctx.beginPath(); ctx.ellipse(gl.x + Math.sin(time * 0.4 + gl.ph) * 6, gl.y, gl.w * (0.6 + 0.4 * tw), 2.2, 0, 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';

    // name plates and the six landmark banners stay bright at any hour
    this.drawLabels(ctx, game, time, light);

    // falling petals (normal blend, after light so they read in moonlight too)
    for (const p of this.petals) {
      const yy = p.y + ((time * p.sp + p.off) % 190) - 95;
      const xx = p.x + Math.sin(time * 0.8 + p.ph) * 22;
      ctx.fillStyle = `rgba(250, 190, 192, ${0.62 + 0.25 * Math.sin(time * 2 + p.ph)})`;
      ctx.beginPath(); ctx.ellipse(xx, yy, 4.2, 2.3, time * 0.9 + p.ph, 0, TAU); ctx.fill();
    }
    if (light < 0.45) {
      for (const b of this.butterflies) {
        const bx = b.x + Math.sin(time * 0.7 + b.ph) * 46, by = b.y + Math.cos(time * 0.55 + b.ph * 1.7) * 30;
        const flap = Math.abs(Math.sin(time * 9 + b.ph));
        ctx.fillStyle = b.col;
        ctx.globalAlpha = 0.55 + 0.4 * (1 - light / 0.45);
        ctx.beginPath(); ctx.ellipse(bx - 3 * flap, by, 3.6 * (0.4 + flap * 0.7), 2.6, -0.4, 0, TAU); ctx.ellipse(bx + 3 * flap, by, 3.6 * (0.4 + flap * 0.7), 2.6, 0.4, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }

  drawWorldExtras(ctx, game, time) {
    // a few soft wave crests sliding along the shore
    ctx.strokeStyle = 'rgba(244, 251, 246, 0.34)';
    ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const bx = ((i * 331 + time * (16 + (i % 3) * 5)) % (W + 200)) - 100;
      const by = seaY(bx) + 34 + (i % 4) * 22 + Math.sin(time * 1.2 + i) * 6;
      const len = 26 + (i % 3) * 12;
      ctx.beginPath(); ctx.moveTo(bx - len, by); ctx.quadraticCurveTo(bx, by - 6, bx + len, by); ctx.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const a = time * 0.08 + i * 1.05;
      const bx = LAKE.x + Math.cos(a) * LAKE.rx * (0.55 + (i % 3) * 0.11), by = LAKE.y + Math.sin(a) * LAKE.ry * (0.55 + (i % 3) * 0.11);
      ctx.strokeStyle = 'rgba(240, 250, 244, 0.3)';
      ctx.beginPath(); ctx.ellipse(bx, by, 18 + (i % 2) * 8, 4.5, 0, 0.2, Math.PI - 0.2); ctx.stroke();
    }
  }

  drawBeam(ctx, time, light, beamLevel) {
    const lx = LIGHTHOUSE.lampX, ly = LIGHTHOUSE.lampY;
    const strength = (0.1 + 0.5 * light) * beamLevel;
    if (strength < 0.02) return;
    const base = time * 0.5;
    for (const off of [0, Math.PI]) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(base + off);
      const g = ctx.createLinearGradient(0, 0, 760, 0);
      g.addColorStop(0, `rgba(255, 236, 184, ${Math.min(0.5, 0.34 * strength + 0.02)})`);
      g.addColorStop(0.28, `rgba(255, 222, 152, ${Math.min(0.3, 0.14 * strength + 0.01)})`);
      g.addColorStop(1, 'rgba(255, 214, 150, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -8); ctx.lineTo(760, -74); ctx.lineTo(760, 74); ctx.lineTo(0, 8); ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    glow(ctx, lx, ly, 110 + 110 * light, [255, 224, 156], 0.1 + 0.22 * light * beamLevel + 0.1 * beamLevel);
  }

  drawLabels(ctx, game, time, light) {
    if (game.screen !== 'play') return;
    // landmark names painted into the world
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const L of LABELS) {
      const soft = !!L.soft;
      ctx.font = `${L.italic ? 'italic ' : ''}700 ${L.italic ? 24 : 17}px ${FONT_SERIF}`;
      if ('letterSpacing' in ctx) ctx.letterSpacing = L.italic ? '1px' : '1.6px';
      ctx.fillStyle = soft ? 'rgba(8, 40, 48, 0.45)' : 'rgba(8, 30, 34, 0.85)';
      ctx.fillText(L.text, L.x, L.y + 2.5);
      ctx.fillStyle = soft ? 'rgba(240, 250, 244, 0.82)' : '#fff3d8';
      ctx.fillText(L.text, L.x, L.y);
      if (!soft) {
        ctx.fillStyle = 'rgba(255, 217, 138, 0.9)';
        ctx.beginPath(); ctx.arc(L.x, L.y + 17, 2.2, 0, TAU); ctx.fill();
      }
    }
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

    // NPC name plates when the wanderer is close, plus quest markers
    if (game.screen === 'play') {
      const px = game.mounted ? game.vehicle.x : game.player.x;
      const py = game.mounted ? game.vehicle.y : game.player.y;
      for (let i = 0; i < NPCS.length; i++) {
        const n = NPCS[i];
        const d = Math.hypot(px - n.x, py - n.y);
        const marker = game.npcMarker(n.id);
        if (d < 130) {
          const label = n.name;
          ctx.font = `700 14px ${FONT_SERIF}`;
          if ('letterSpacing' in ctx) ctx.letterSpacing = '0.6px';
          const wy = n.y - 100 + Math.sin(time * 2 + i) * 1.5;
          const tw = ctx.measureText(label).width + 20;
          roundRect(ctx, n.x - tw / 2, wy - 12, tw, 24, 12);
          ctx.fillStyle = '#0c2a31'; ctx.fill();
          ctx.strokeStyle = 'rgba(255, 217, 138, 0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.fillStyle = '#fff1d2'; ctx.fillText(label, n.x, wy + 1);
          if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
        }
        if (marker) {
          const my = n.y - (d < 130 ? 136 : 108) + Math.sin(time * 3 + i) * 4;
          ctx.fillStyle = 'rgba(10, 30, 34, 0.45)';
          ctx.beginPath(); ctx.arc(n.x + 1, my + 2, 14, 0, TAU); ctx.fill();
          ctx.fillStyle = marker === '!' ? '#ffd47a' : '#9fe6d8';
          ctx.beginPath(); ctx.arc(n.x, my, 13, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(60, 36, 10, 0.65)'; ctx.lineWidth = 2; ctx.stroke();
          ctx.fillStyle = '#3a2408';
          ctx.font = `700 19px ${FONT_SERIF}`;
          ctx.fillText(marker, n.x, my + 1.5);
        }
      }
      // boat name
      const bd = Math.hypot(px - game.vehicle.x, py - game.vehicle.y);
      if (!game.mounted && bd < 210) {
        ctx.font = `italic 700 15px ${FONT_SERIF}`;
        if ('letterSpacing' in ctx) ctx.letterSpacing = '0.5px';
        ctx.strokeStyle = 'rgba(6, 30, 38, 0.75)'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
        ctx.lineWidth = 4;
        ctx.strokeText('The Petrel', game.vehicle.x, game.vehicle.y - 42);
        ctx.fillStyle = '#f4ecd8';
        ctx.fillText('The Petrel', game.vehicle.x, game.vehicle.y - 42);
        if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      }
    }
  }

  /** Circular portrait drawn into the dialogue card. */
  drawPortrait(canvas, npc) {
    const ctx = canvas.getContext('2d');
    const S = canvas.width, c = S / 2;
    ctx.clearRect(0, 0, S, S);
    const bg = ctx.createLinearGradient(0, 0, S, S);
    const themes = {
      elowen: ['#bfe0d2', '#6aa58f'], mira: ['#ffe1c2', '#e79a6a'], orin: ['#323a70', '#6c7fc0'],
      hana: ['#fbe3dd', '#e3a09a'], tavian: ['#bcd9e6', '#5a8fae'],
    }[npc.id] || ['#cfe4dc', '#7fb2a8'];
    bg.addColorStop(0, themes[0]); bg.addColorStop(1, themes[1]);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, S, S);
    ctx.save();
    ctx.translate(c, c);
    const k = S / 208;
    ctx.scale(k, k);
    // shoulders
    ctx.beginPath();
    ctx.moveTo(-78, 112); ctx.quadraticCurveTo(-70, 52, 0, 48); ctx.quadraticCurveTo(70, 52, 78, 112); ctx.closePath();
    ctx.fillStyle = npc.outfit; ctx.fill();
    ctx.strokeStyle = 'rgba(30,26,22,.4)'; ctx.lineWidth = 2.5; ctx.stroke();
    const sg = ctx.createLinearGradient(0, 52, 0, 112); sg.addColorStop(0, 'rgba(255,255,255,.18)'); sg.addColorStop(1, 'rgba(0,0,0,.18)');
    ctx.fillStyle = sg; ctx.fill();
    // neck
    ctx.fillStyle = shade(npc.skin, 0.9); ctx.fillRect(-13, 30, 26, 26);
    // head
    ell(ctx, 0, 2, 42, 45, npc.skin);
    ell(ctx, 0, 2, 42, 45, null, 'rgba(70,40,24,.45)', 2.5);
    // cheeks & eyes
    ctx.fillStyle = 'rgba(226,120,100,.4)';
    ctx.beginPath(); ctx.arc(-24, 14, 8, 0, TAU); ctx.arc(24, 14, 8, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2a2320';
    ctx.beginPath(); ctx.arc(-15, 4, 4.6, 0, TAU); ctx.arc(15, 4, 4.6, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.beginPath(); ctx.arc(-16.5, 2.6, 1.6, 0, TAU); ctx.arc(13.5, 2.6, 1.6, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(70,40,28,.65)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(-15, -2, 10, Math.PI * 1.18, Math.PI * 1.82); ctx.stroke();
    ctx.beginPath(); ctx.arc(15, -2, 10, Math.PI * 1.18, Math.PI * 1.82); ctx.stroke();
    // nose & smile
    ctx.strokeStyle = 'rgba(120,70,44,.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(-2, 14); ctx.lineTo(2, 15); ctx.stroke();
    ctx.strokeStyle = '#7a3a2a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 20, 11, Math.PI * 0.18, Math.PI * 0.82); ctx.stroke();

    if (npc.id === 'elowen') {
      ctx.fillStyle = npc.hair;
      ctx.beginPath(); ctx.arc(0, -6, 46, Math.PI * 1.0, Math.PI * 2.0); ctx.quadraticCurveTo(0, -24, -46, -6); ctx.closePath(); ctx.fill();
      ell(ctx, 0, -48, 20, 16, npc.hair);
      ell(ctx, -38, 12, 10, 26, npc.hair); ell(ctx, 38, 12, 10, 26, npc.hair);
      ctx.fillStyle = '#e9b45c'; ctx.beginPath(); ctx.arc(22, -50, 6, 0, TAU); ctx.fill();
      // shawl trim
      ctx.strokeStyle = npc.accent; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-56, 78); ctx.quadraticCurveTo(0, 108, 56, 78); ctx.stroke();
    } else if (npc.id === 'mira') {
      ctx.fillStyle = npc.hair;
      ctx.beginPath(); ctx.arc(0, -8, 44, Math.PI * 1.02, Math.PI * 1.98); ctx.quadraticCurveTo(0, -20, -44, -8); ctx.closePath(); ctx.fill();
      ell(ctx, 36, 22, 12, 24, npc.hair);
      ctx.fillStyle = npc.accent;
      ctx.beginPath(); ctx.arc(0, -12, 47, Math.PI * 1.04, Math.PI * 1.96); ctx.quadraticCurveTo(0, -34, -47, -12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f8eed8'; ctx.beginPath(); ctx.arc(0, -44, 9, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-32, 70); ctx.quadraticCurveTo(0, 62, 32, 70); ctx.lineTo(38, 112); ctx.lineTo(-38, 112); ctx.closePath(); ctx.fillStyle = '#f8eed8'; ctx.fill();
    } else if (npc.id === 'orin') {
      ctx.fillStyle = npc.hair;
      ctx.beginPath(); ctx.arc(0, -6, 43, Math.PI * 1.02, Math.PI * 1.98); ctx.quadraticCurveTo(0, -18, -43, -6); ctx.closePath(); ctx.fill();
      ell(ctx, -44, 4, 22, 9, '#232c5c'); ell(ctx, 44, 4, 22, 9, '#232c5c');
      ell(ctx, 0, -8, 46, 10, '#2b3470');
      ell(ctx, 0, -30, 34, 26, '#34407f');
      ctx.fillStyle = npc.accent; ctx.fillRect(-34, -18, 68, 9);
      ctx.beginPath(); ctx.arc(0, -26, 6, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,224,150,.9)';
      ctx.beginPath(); ctx.arc(-28, 84, 4, 0, TAU); ctx.arc(20, 96, 3, 0, TAU); ctx.arc(40, 74, 3.4, 0, TAU); ctx.fill();
    } else if (npc.id === 'hana') {
      ctx.fillStyle = npc.hair;
      ctx.beginPath(); ctx.arc(0, -8, 45, Math.PI * 1.0, Math.PI * 2.0); ctx.quadraticCurveTo(0, -22, -45, -8); ctx.closePath(); ctx.fill();
      ell(ctx, -40, 20, 11, 32, npc.hair); ell(ctx, 40, 20, 11, 32, npc.hair);
      ctx.fillStyle = npc.accent;
      ctx.beginPath(); ctx.arc(32, -40, 10, 0, TAU); ctx.arc(44, -32, 8, 0, TAU); ctx.fill();
      ctx.fillStyle = '#f8f1e4'; ctx.beginPath(); ctx.moveTo(-34, 62); ctx.quadraticCurveTo(0, 80, 34, 62); ctx.lineTo(22, 78); ctx.quadraticCurveTo(0, 90, -22, 78); ctx.closePath(); ctx.fill();
      ctx.fillStyle = npc.accent; ctx.fillRect(-10, 72, 20, 14);
    } else {
      // tavian
      ell(ctx, 0, 30, 36, 30, npc.hair);
      ctx.fillStyle = 'rgba(244,240,230,.75)';
      ctx.beginPath(); ctx.arc(0, 32, 26, 0, Math.PI); ctx.quadraticCurveTo(0, 24, -26, 32); ctx.closePath(); ctx.fill();
      ell(ctx, 0, -10, 48, 10, '#1f3352');
      ell(ctx, 0, -22, 34, 20, '#274064');
      ctx.fillStyle = npc.accent; ctx.fillRect(-32, -18, 64, 9); ctx.beginPath(); ctx.arc(0, -26, 6, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(240,234,222,.85)';
      ctx.beginPath(); ctx.moveTo(-22, 62); ctx.lineTo(0, 100); ctx.lineTo(22, 62); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // soft vignette
    const vg = ctx.createRadialGradient(c, c, c * 0.62, c, c, c * 1.02);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(20,14,8,.32)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, S, S);
  }

  /** The little sunrise-lighthouse illustration on the victory card. */
  drawVictoryArt(canvas) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#3d3a7c'); sky.addColorStop(0.34, '#b25a74'); sky.addColorStop(0.62, '#f39a5e'); sky.addColorStop(0.82, '#ffd68c'); sky.addColorStop(1, '#ffeab4');
    roundRect(ctx, 0, 0, w, h, 18); ctx.fillStyle = sky; ctx.fill();
    ctx.save();
    roundRect(ctx, 0, 0, w, h, 18); ctx.clip();
    // sun
    glow(ctx, w * 0.5, h * 0.86, 170, [255, 236, 170], 0.9);
    ell(ctx, w * 0.5, h * 0.88, 64, 64, '#fff2c4');
    // stars
    ctx.fillStyle = 'rgba(255,246,214,.85)';
    for (const [sx, sy, sr] of [[50, 30, 2.2], [120, 58, 1.6], [205, 26, 2], [415, 34, 2.2], [488, 62, 1.6], [530, 28, 1.8], [310, 22, 1.4], [76, 76, 1.4]]) { ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill(); }
    // sea
    const sea = ctx.createLinearGradient(0, h * 0.72, 0, h);
    sea.addColorStop(0, '#e8a46a'); sea.addColorStop(0.4, '#5b8fa6'); sea.addColorStop(1, '#25506c');
    ctx.fillStyle = sea; ctx.fillRect(0, h * 0.76, w, h * 0.24);
    ctx.strokeStyle = 'rgba(255, 230, 180, .6)'; ctx.lineWidth = 2.4;
    for (let k = 0; k < 5; k++) { const y = h * 0.8 + k * 8; ctx.beginPath(); ctx.moveTo(w * 0.2 + k * 24, y); ctx.quadraticCurveTo(w * 0.5, y + 4, w * 0.84 - k * 20, y); ctx.stroke(); }
    // headland
    ctx.fillStyle = '#3d3a52';
    ctx.beginPath(); ctx.moveTo(w * 0.56, h); ctx.quadraticCurveTo(w * 0.64, h * 0.78, w * 0.7, h * 0.74); ctx.quadraticCurveTo(w * 0.82, h * 0.74, w * 0.9, h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4d4a66';
    ctx.beginPath(); ctx.moveTo(w * 0.68, h); ctx.quadraticCurveTo(w * 0.72, h * 0.82, w * 0.76, h * 0.78); ctx.lineTo(w * 0.86, h * 0.84); ctx.lineTo(w * 0.9, h); ctx.closePath(); ctx.fill();
    // lighthouse
    const lx = w * 0.72, base = h * 0.8;
    ctx.fillStyle = '#f7eedb';
    ctx.beginPath(); ctx.moveTo(lx - 17, base); ctx.lineTo(lx - 10, base - 92); ctx.lineTo(lx + 10, base - 92); ctx.lineTo(lx + 17, base); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d2583c';
    for (let k = 0; k < 3; k++) { const y0 = base - 82 + k * 28; ctx.beginPath(); ctx.moveTo(lx - 15.5 + k * 1.6, y0); ctx.lineTo(lx + 15.5 - k * 1.6, y0); ctx.lineTo(lx + 14.5 - k * 1.6, y0 + 12); ctx.lineTo(lx - 14.5 + k * 1.6, y0 + 12); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = '#3c3448'; ctx.fillRect(lx - 16, base - 100, 32, 8);
    ctx.fillStyle = '#ffe9a6'; ctx.fillRect(lx - 9, base - 118, 18, 18);
    ctx.fillStyle = '#c9483a'; ctx.beginPath(); ctx.moveTo(lx - 14, base - 118); ctx.lineTo(lx, base - 134); ctx.lineTo(lx + 14, base - 118); ctx.closePath(); ctx.fill();
    // beams
    ctx.globalCompositeOperation = 'lighter';
    for (const dir of [-1, 1]) {
      ctx.save(); ctx.translate(lx, base - 109); ctx.rotate(dir * 0.24 + (dir < 0 ? Math.PI : 0));
      const g = ctx.createLinearGradient(0, 0, 380, 0);
      g.addColorStop(0, 'rgba(255,240,190,.75)'); g.addColorStop(1, 'rgba(255,220,150,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(380, -52); ctx.lineTo(380, 52); ctx.lineTo(0, 5); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    glow(ctx, lx, base - 109, 62, [255, 236, 180], 0.85);
    ctx.globalCompositeOperation = 'source-over';
    // gulls
    ctx.strokeStyle = 'rgba(50, 36, 60, .8)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    for (const [gx, gy] of [[w * 0.3, h * 0.36], [w * 0.38, h * 0.28], [w * 0.6, h * 0.32]]) {
      ctx.beginPath(); ctx.moveTo(gx - 11, gy); ctx.quadraticCurveTo(gx - 4, gy - 7, gx, gy); ctx.quadraticCurveTo(gx + 4, gy - 7, gx + 11, gy); ctx.stroke();
    }
    ctx.restore();
    roundRect(ctx, 1, 1, w - 2, h - 2, 18); ctx.strokeStyle = 'rgba(90, 50, 24, .55)'; ctx.lineWidth = 2.5; ctx.stroke();
  }
}
