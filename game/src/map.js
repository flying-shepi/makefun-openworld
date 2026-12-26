// map.js — the island atlas: overview canvas, round minimap, and the full "Chart of Aurelia" overlay.
import { clamp, TAU, roundRect, mulberry32 } from './core.js';
import {
  W, H, seaY, LAKE, ISLET, POOL, CRYSTALS, LANDMARKS, NPCS, PATHS, FIELDS, TREES,
} from './world.js';

const SERIF = '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif';
const SANS = '"Segoe UI", "Trebuchet MS", system-ui, sans-serif';
const OW = 900, OH = 650, OS = 0.25;

const CHART = { x0: 150, y0: 128, w: 900, h: 650 };
const mapX = (wx) => CHART.x0 + wx * OS;
const mapY = (wy) => CHART.y0 + wy * OS;

function ell(ctx, x, y, rx, ry, fill, stroke, lw) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
}

// Landmark icon spots on the chart (nudged a few pixels for legibility)
const LM_POS = {
  emberwick: { x: 330, y: 282 }, larkspur: { x: 452, y: 330 }, galecrest: { x: 430, y: 232 },
  celestia: { x: 748, y: 252 }, shrine: { x: 766, y: 452 }, lighthouse: { x: 886, y: 590 }, harbor: { x: 924, y: 648 },
};
const LM_LABEL = {
  emberwick: { dx: 0, dy: -26, align: 'center', text: 'Emberwick Village' },
  larkspur: { dx: 6, dy: -26, align: 'center', text: 'Larkspur Market' },
  galecrest: { dx: 22, dy: -4, align: 'left', text: 'Galecrest Mill' },
  celestia: { dx: 0, dy: 30, align: 'center', text: 'Celestia Observatory' },
  shrine: { dx: 0, dy: 28, align: 'center', text: 'Whispering Shrine' },
  lighthouse: { dx: 0, dy: 32, align: 'center', text: 'Dawnspire Lighthouse' },
  harbor: { dx: 18, dy: 26, align: 'center', text: 'Dawnspire Harbor' },
};

function drawIcon(ctx, type, x, y, s, col) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2.1; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  switch (type) {
    case 'house':
      ctx.moveTo(-7, 0); ctx.lineTo(0, -8); ctx.lineTo(7, 0); ctx.stroke();
      ctx.strokeRect(-5, 0, 10, 7);
      ctx.fillRect(-1.4, 2.6, 2.8, 4.4);
      break;
    case 'stall':
      ctx.moveTo(-8, -2); ctx.quadraticCurveTo(0, -11, 8, -2); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(-6, 7); ctx.moveTo(6, -2); ctx.lineTo(6, 7); ctx.moveTo(-7, 3); ctx.lineTo(7, 3); ctx.stroke();
      break;
    case 'mill':
      ctx.moveTo(0, 0); ctx.lineTo(-7, -7); ctx.moveTo(0, 0); ctx.lineTo(7, -7); ctx.moveTo(0, 0); ctx.lineTo(-7, 7); ctx.moveTo(0, 0); ctx.lineTo(7, 7); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 2.4, 0, TAU); ctx.fill();
      break;
    case 'dome':
      ctx.arc(0, 2, 7.5, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-9, 2); ctx.lineTo(9, 2); ctx.moveTo(-5, 6); ctx.lineTo(5, 6); ctx.stroke();
      break;
    case 'torii':
      ctx.moveTo(-8, -5); ctx.quadraticCurveTo(0, -8, 8, -5); ctx.moveTo(-6, -1.5); ctx.lineTo(6, -1.5); ctx.moveTo(-5, -5); ctx.lineTo(-5, 8); ctx.moveTo(5, -5); ctx.lineTo(5, 8); ctx.stroke();
      break;
    case 'lighthouse':
      ctx.moveTo(-4, 8); ctx.lineTo(-2.5, -5); ctx.lineTo(2.5, -5); ctx.lineTo(4, 8); ctx.closePath(); ctx.stroke();
      ctx.moveTo(-3.5, -7); ctx.lineTo(3.5, -7); ctx.moveTo(-7, -10); ctx.lineTo(-4, -8); ctx.moveTo(7, -10); ctx.lineTo(4, -8); ctx.stroke();
      ctx.fillRect(-1.8, -4, 3.6, 4);
      break;
    case 'anchor':
      ctx.arc(0, -6, 2.4, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, 7); ctx.moveTo(-4, -1); ctx.lineTo(4, -1); ctx.moveTo(-7, 2); ctx.quadraticCurveTo(-5, 7, 0, 7); ctx.quadraticCurveTo(5, 7, 7, 2); ctx.stroke();
      break;
    case 'wave':
      ctx.moveTo(-8, 0); ctx.quadraticCurveTo(-4, -5, 0, 0); ctx.quadraticCurveTo(4, 5, 8, 0);
      ctx.moveTo(-8, 5); ctx.quadraticCurveTo(-4, 0, 0, 5); ctx.quadraticCurveTo(4, 10, 8, 5); ctx.stroke();
      break;
    default: break;
  }
  ctx.restore();
}

function buildOverview() {
  const cv = document.createElement('canvas');
  cv.width = OW; cv.height = OH;
  const ctx = cv.getContext('2d');
  const rng = mulberry32(4242);
  // sea
  const sg = ctx.createLinearGradient(0, OH * 0.55, 0, OH);
  sg.addColorStop(0, '#7fc0ba'); sg.addColorStop(1, '#4a99a3');
  ctx.fillStyle = sg; ctx.fillRect(0, 0, OW, OH);
  ctx.strokeStyle = 'rgba(244, 251, 246, .28)'; ctx.lineWidth = 1.4;
  for (let k = 0; k < 7; k++) {
    const y = 540 + k * 15;
    ctx.beginPath();
    for (let x = 20 + (k % 2) * 22; x < OW - 20; x += 36) { ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 9, y - 4, x + 18, y); }
    ctx.stroke();
  }
  // land mass
  const land = new Path2D();
  land.moveTo(-4, -4);
  for (let x = 0; x <= W; x += 12) land.lineTo(x * OS, seaY(x) * OS);
  land.lineTo(OW + 4, seaY(W) * OS); land.lineTo(OW + 4, -4); land.closePath();
  ctx.fillStyle = '#e3d5ae'; ctx.fill(land);
  // soft forest/meadow washes on land
  ctx.save(); ctx.clip(land);
  ctx.fillStyle = 'rgba(160, 176, 120, .30)';
  for (const [x, y, rx, ry] of [[530, 95, 220, 60], [690, 92, 150, 55], [170, 130, 90, 70], [350, 190, 130, 80], [640, 260, 170, 60], [520, 330, 150, 60], [745, 400, 110, 60], [690, 470, 120, 50], [150, 510, 120, 60]]) {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
  }
  // golden sand rim
  ctx.strokeStyle = '#f5e7c3'; ctx.lineWidth = 11; ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let x = 0; x <= W; x += 24) { const px = x * OS, py = seaY(x) * OS - 9; if (!x) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
  ctx.stroke();
  ctx.restore();
  // warm washes
  const hillGlow = (x, y, r, col, a) => {
    const g = ctx.createRadialGradient(x * OS, y * OS, 0, x * OS, y * OS, r * OS);
    g.addColorStop(0, col.replace('A', String(a))); g.addColorStop(1, col.replace('A', '0'));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x * OS, y * OS, r * OS, 0, TAU); ctx.fill();
  };
  hillGlow(2380, 500, 230, 'rgba(204,196,150,A)', 0.55);
  hillGlow(1120, 435, 210, 'rgba(232,204,134,A)', 0.6);
  hillGlow(700, 680, 210, 'rgba(190,206,140,A)', 0.5);
  // fields
  for (const f of FIELDS) {
    ctx.fillStyle = '#e2c377'; ctx.strokeStyle = 'rgba(140,104,44,.6)'; ctx.lineWidth = 1.4;
    roundRect(ctx, f.x * OS, f.y * OS, f.w * OS, f.h * OS, 3); ctx.fill(); ctx.stroke();
  }
  // plazas
  for (const [x, y, rx, ry, col] of [[700, 690, 106, 80, '#c9d49a'], [1250, 825, 196, 136, '#dbcbb0'], [2380, 532, 170, 122, '#d6c9b2'], [2545, 1205, 104, 80, '#dccfb8']]) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x * OS, y * OS, rx * OS, ry * OS, 0, 0, TAU); ctx.fill();
  }
  // lake, islet, pool
  ctx.fillStyle = '#5fb5be';
  ctx.beginPath(); ctx.ellipse(LAKE.x * OS, LAKE.y * OS, LAKE.rx * OS, LAKE.ry * OS, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#e9dcbb'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#6fc2c8'; ctx.beginPath(); ctx.ellipse(LAKE.x * OS + 3, LAKE.y * OS - 2, LAKE.rx * OS - 12, LAKE.ry * OS - 9, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e4d6b0'; ctx.beginPath(); ctx.ellipse(ISLET.x * OS, ISLET.y * OS, ISLET.rx * OS + 2, ISLET.ry * OS + 2, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#b9c98f'; ctx.beginPath(); ctx.ellipse(ISLET.x * OS, ISLET.y * OS, ISLET.rx * OS - 4, ISLET.ry * OS - 4, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#5fb5be'; ctx.beginPath(); ctx.ellipse(POOL.x * OS, POOL.y * OS, POOL.rx * OS + 1.5, POOL.ry * OS + 1.5, 0, 0, TAU); ctx.fill();
  // roads
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const p of PATHS) {
    if (p.kind !== 'dirt') continue;
    ctx.beginPath(); p.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * OS, y * OS) : ctx.moveTo(x * OS, y * OS)));
    ctx.strokeStyle = 'rgba(120, 88, 50, .35)'; ctx.lineWidth = Math.max(2.6, p.w * OS * 0.62); ctx.stroke();
    ctx.strokeStyle = '#b08a57'; ctx.lineWidth = Math.max(1.6, p.w * OS * 0.4); ctx.stroke();
  }
  for (const p of PATHS) {
    if (p.kind !== 'stone') continue;
    ctx.beginPath(); p.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * OS, y * OS) : ctx.moveTo(x * OS, y * OS)));
    ctx.strokeStyle = 'rgba(100, 80, 56, .45)'; ctx.lineWidth = Math.max(3.4, p.w * OS * 0.66); ctx.stroke();
    ctx.strokeStyle = '#c9b89a'; ctx.lineWidth = Math.max(2.2, p.w * OS * 0.46); ctx.stroke();
  }
  // trees
  for (const t of TREES) {
    ctx.fillStyle = t.kind === 'blossom' ? 'rgba(214, 150, 158, .8)' : t.kind === 'pine' ? 'rgba(92, 128, 92, .78)' : 'rgba(122, 148, 96, .78)';
    ctx.beginPath(); ctx.arc(t.x * OS + (rng() - 0.5) * 3, t.y * OS + (rng() - 0.5) * 3, 2.6 + rng() * 1.9, 0, TAU); ctx.fill();
  }
  // coastline in brown ink
  ctx.strokeStyle = '#8a6640'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 14) { const px = x * OS, py = seaY(x) * OS; if (!x) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(138, 102, 64, .5)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, seaY(0) * OS); ctx.lineTo(OW, seaY(W) * OS); ctx.lineTo(OW, 0); ctx.stroke();
  return cv;
}

function drawDiamond(ctx, x, y, r, fill, stroke, lw) {
  ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.82, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.82, y); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.6; ctx.stroke(); }
}

function soften(src, w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  x.drawImage(src, 0, 0, w, h);
  return c;
}

/** Halving chain: each step averages 2x2, so tiny atlas copies stay smooth instead of noisy. */
function softenChain(src, steps) {
  let cur = src;
  for (const [w, h] of steps) cur = soften(cur, w, h);
  return cur;
}

function drawArrow(ctx, x, y, ang, s) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(ang);
  ctx.beginPath(); ctx.moveTo(11 * s, 0); ctx.lineTo(-7 * s, -7.5 * s); ctx.lineTo(-3 * s, 0); ctx.lineTo(-7 * s, 7.5 * s); ctx.closePath();
  ctx.fillStyle = '#f7ecd4'; ctx.fill();
  ctx.strokeStyle = 'rgba(40, 24, 12, .75)'; ctx.lineWidth = 3.4 * s; ctx.stroke();
  ctx.fillStyle = '#e2563a'; ctx.fill();
  ctx.strokeStyle = '#7a2416'; ctx.lineWidth = 1.4 * s; ctx.stroke();
  ctx.restore();
}

export class MapView {
  constructor() {
    this.overview = buildOverview();
    this.overviewSoft = softenChain(this.overview, [[OW / 2, OH / 2], [OW / 3, OH / 3]]);
    this.overviewTiny = softenChain(this.overview, [[OW / 2, OH / 2], [OW / 4, OH / 4], [OW / 6, OH / 6]]);
    this.chartBase = null;
  }

  // ------------------------------------------------------------ minimap
  drawMinimap(canvas, game, time) {
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const S = Math.max(96, Math.round((canvas.clientWidth || 168) * dpr));
    if (canvas.width !== S) { canvas.width = S; canvas.height = S; }
    const c = 178, R = 178, k = S / 356;
    const px = game.mounted ? game.vehicle.x : game.player.x;
    const py = game.mounted ? game.vehicle.y : game.player.y;
    const half = 620;
    const cx = clamp(px, half, W - half), cy = clamp(py, half, H - half);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, S, S);
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.save();
    ctx.beginPath(); ctx.arc(c, c, R, 0, TAU); ctx.clip();
    ctx.fillStyle = '#6fb6ba'; ctx.fillRect(0, 0, 356, 356);
    const s = 356 / (half * 2);
    const src = this.overview;
    const ms = OS;
    const sx = (cx - half) * ms, sy = (cy - half) * ms, sw = half * 2 * ms, sh = sw;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(src, sx, sy, sw, sh, 0, 0, 356, 356);
    // soft flat rim (no gradient: keeps the map crisp and light)
    ctx.strokeStyle = 'rgba(8, 30, 34, .30)'; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.arc(c, c, R - 6, 0, TAU); ctx.stroke();
    const toMap = (wx, wy) => [c + (wx - cx) * s, c + (wy - cy) * s];
    // crystal markers
    for (let i = 0; i < CRYSTALS.length; i++) {
      const cr = CRYSTALS[i];
      if (game.collected.has(cr.id)) continue;
      const [mx, my] = toMap(cr.x, cr.y);
      if (Math.hypot(mx - c, my - c) > R - 14) continue;
      if (game.crystalsActive) {
        const tw = 0.6 + 0.4 * Math.sin(time * 3 + i);
        ctx.fillStyle = `rgba(255, 214, 110, ${0.25 * tw})`;
        ctx.beginPath(); ctx.arc(mx, my, 11, 0, TAU); ctx.fill();
        drawDiamond(ctx, mx, my, 6.4, '#ffe08e', '#6a3e14', 2);
        ctx.fillStyle = '#fff8e2'; ctx.beginPath(); ctx.arc(mx - 1.5, my - 1.5, 1.6, 0, TAU); ctx.fill();
      } else {
        drawDiamond(ctx, mx, my, 5.4, '#b9c9d2', '#4a606c', 1.8);
      }
    }
    // keepers
    for (const n of NPCS) {
      const [mx, my] = toMap(n.x, n.y);
      if (Math.hypot(mx - c, my - c) > R - 12) continue;
      ctx.fillStyle = '#fff3d8'; ctx.beginPath(); ctx.arc(mx, my, 5, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#6a4222'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#d9653f'; ctx.beginPath(); ctx.arc(mx, my, 2.2, 0, TAU); ctx.fill();
    }
    // quest target
    const qt = game.questTarget;
    if (qt) {
      const [mx, my] = toMap(qt.x, qt.y);
      let dx = mx - c, dy = my - c;
      const dd = Math.hypot(dx, dy);
      const lim = R - 22;
      if (dd > lim) { dx = dx / dd * lim; dy = dy / dd * lim; }
      const qx = c + dx, qy = c + dy;
      const pr = 0.5 + 0.5 * Math.sin(time * 4);
      ctx.strokeStyle = `rgba(255, 214, 120, ${0.55 + 0.4 * pr})`; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(qx, qy, 12 + pr * 4, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#ffd47a'; ctx.beginPath(); ctx.arc(qx, qy, 5.2, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(70,40,10,.8)'; ctx.lineWidth = 1.8; ctx.stroke();
    }
    // boat
    if (!game.mounted) {
      const [bx, by] = toMap(game.vehicle.x, game.vehicle.y);
      ctx.fillStyle = '#f8eed8'; ctx.strokeStyle = '#5f3d22'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(bx, by - 8); ctx.lineTo(bx + 6, by + 4); ctx.lineTo(bx - 6, by + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // player arrow at the true position
    const [ax, ay] = toMap(px, py);
    drawArrow(ctx, ax, ay, game.mounted ? game.vehicle.angle : game.player.dir, 1.2);
    ctx.restore();
  }

  // ------------------------------------------------------------ full chart
  buildChartBase(cw = 1600, ch = 900) {
    const cv = document.createElement('canvas');
    cv.width = cw; cv.height = ch;
    const ctx = cv.getContext('2d');
    ctx.setTransform(cw / 1600, 0, 0, ch / 900, 0, 0);
    // sheet
    ctx.fillStyle = '#0a1f26';
    ctx.fillRect(0, 0, 1600, 900);
    roundRect(ctx, 56, 34, 1488, 832, 26); ctx.fillStyle = '#f3e4c6'; ctx.fill();
    ctx.strokeStyle = '#dcc7a0'; ctx.lineWidth = 12; ctx.stroke();
    roundRect(ctx, 56, 34, 1488, 832, 26); ctx.strokeStyle = '#7d5330'; ctx.lineWidth = 4.5; ctx.stroke();
    roundRect(ctx, 68, 46, 1464, 808, 18); ctx.strokeStyle = 'rgba(150, 108, 60, .65)'; ctx.lineWidth = 1.6; ctx.stroke();
    // corner ornaments
    for (const [cx, cy, sx, sy] of [[84, 62, 1, 1], [1516, 62, -1, 1], [84, 838, 1, -1], [1516, 838, -1, -1]]) {
      ctx.strokeStyle = 'rgba(130, 88, 46, .75)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx + sx * 16, cy + sy * 16, 15, 0, TAU); ctx.stroke();
      drawDiamond(ctx, cx + sx * 16, cy + sy * 16, 6, '#a9763d', 'rgba(80,50,22,.7)', 1.2);
      ctx.beginPath(); ctx.moveTo(cx + sx * 16, cy + sy * 1); ctx.lineTo(cx + sx * 16, cy + sy * 33); ctx.moveTo(cx + sx * 1, cy + sy * 16); ctx.lineTo(cx + sx * 33, cy + sy * 16); ctx.lineWidth = 1.2; ctx.stroke();
    }
    // title
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `italic 700 46px ${SERIF}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1px';
    ctx.fillStyle = '#5a3418'; ctx.fillText('Chart of Aurelia', 602, 79);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
    ctx.font = `600 14px ${SANS}`;
    ctx.fillStyle = '#8b6a3d'; ctx.fillText('THE ISLE OF TIDES  ·  TWELVE SUNSTONES, FIVE KEEPERS, ONE BEACON', 602, 108);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.font = `italic 600 14px ${SERIF}`; ctx.fillStyle = 'rgba(139, 106, 61, .9)';
    ctx.textAlign = 'right'; ctx.fillText('Aurelia · Tides of Dawn', 1508, 60);

    // ---------------- map plot
    ctx.save();
    roundRect(ctx, CHART.x0, CHART.y0, CHART.w, CHART.h, 14); ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.overviewTiny, CHART.x0, CHART.y0, CHART.w, CHART.h);
    ctx.fillStyle = 'rgba(246, 234, 208, .20)'; ctx.fillRect(CHART.x0, CHART.y0, CHART.w, CHART.h);
    // rhumb lines from the compass
    const rx = 240, ry = 722;
    ctx.strokeStyle = 'rgba(90, 62, 34, .13)'; ctx.lineWidth = 1.2;
    for (let k = 0; k < 8; k++) {
      const a = k * TAU / 8 + 0.2;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + Math.cos(a) * 1200, ry + Math.sin(a) * 1200); ctx.stroke();
    }
    // crisp roads over the wash
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const p of PATHS) {
      if (p.kind !== 'dirt') continue;
      ctx.beginPath(); p.pts.forEach(([x, y], i) => (i ? ctx.lineTo(mapX(x), mapY(y)) : ctx.moveTo(mapX(x), mapY(y))));
      ctx.strokeStyle = 'rgba(244, 232, 204, .8)'; ctx.lineWidth = Math.max(4, p.w * OS * 0.62); ctx.stroke();
      ctx.strokeStyle = '#9c7444'; ctx.lineWidth = Math.max(2.2, p.w * OS * 0.42); ctx.stroke();
    }
    for (const p of PATHS) {
      if (p.kind !== 'stone') continue;
      ctx.beginPath(); p.pts.forEach(([x, y], i) => (i ? ctx.lineTo(mapX(x), mapY(y)) : ctx.moveTo(mapX(x), mapY(y))));
      ctx.strokeStyle = 'rgba(80, 60, 40, .55)'; ctx.lineWidth = Math.max(5.4, p.w * OS * 0.68); ctx.stroke();
      ctx.strokeStyle = '#d8c7a6'; ctx.lineWidth = Math.max(3.4, p.w * OS * 0.44); ctx.stroke();
      ctx.setLineDash([5, 5]); ctx.strokeStyle = 'rgba(90, 70, 46, .55)'; ctx.lineWidth = 1.4; ctx.stroke(); ctx.setLineDash([]);
    }
    // region names
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `italic 600 16px ${SERIF}`;
    ctx.fillStyle = 'rgba(96, 74, 46, .82)';
    ctx.fillText('the Sunlit Sea', 640, 742);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
    ctx.fillStyle = 'rgba(46, 92, 100, .9)'; ctx.font = `italic 700 18px ${SERIF}`;
    ctx.fillText('Mirror Mere', 488, 600);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.font = `italic 600 14px ${SERIF}`; ctx.fillStyle = 'rgba(96, 74, 46, .78)';
    ctx.fillText('Dawnspire Bay', 968, 712);
    ctx.fillText('Northreach Pines', 610, 158);
    ctx.fillText('Wildflower Meadow', 330, 172);
    ctx.fillText('Eastwood', 925, 470);
    ctx.fillText('The Open Meadow', 590, 392);
    ctx.fillText('Sands of Aurelia', 330, 640);

    // decorative ship + waves in the sea
    drawShip(ctx, 560, 716);
    ctx.strokeStyle = 'rgba(250, 246, 232, .5)'; ctx.lineWidth = 2;
    for (const [x, y] of [[520, 745], [612, 752], [690, 700], [770, 722], [910, 712]]) {
      ctx.beginPath(); ctx.moveTo(x - 14, y); ctx.quadraticCurveTo(x - 7, y - 5, x, y); ctx.quadraticCurveTo(x + 7, y + 5, x + 14, y); ctx.stroke();
    }
    // compass rose
    drawCompass(ctx, rx, ry, 34);
    ctx.restore();
    // map frame
    roundRect(ctx, CHART.x0, CHART.y0, CHART.w, CHART.h, 14); ctx.strokeStyle = '#7d5330'; ctx.lineWidth = 3.5; ctx.stroke();
    roundRect(ctx, CHART.x0 + 6, CHART.y0 + 6, CHART.w - 12, CHART.h - 12, 10); ctx.strokeStyle = 'rgba(245, 232, 205, .55)'; ctx.lineWidth = 1.5; ctx.stroke();

    // landmark icons + labels
    for (const lm of LANDMARKS) {
      const pos = LM_POS[lm.id];
      if (!pos) continue;
      ell(ctx, pos.x + 2, pos.y + 3, 15, 15, 'rgba(60, 40, 20, .25)');
      ell(ctx, pos.x, pos.y, 14, 14, '#fbf1d9', '#7d5330', 2.6);
      drawIcon(ctx, lm.icon, pos.x, pos.y, 1.05, '#6b3f1f');
      const lab = LM_LABEL[lm.id];
      ctx.font = `700 ${lm.id === 'harbor' ? 13 : 15}px ${SERIF}`;
      ctx.textAlign = lab.align;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#f3e4c6'; ctx.lineWidth = 3.2;
      ctx.strokeText(lab.text, pos.x + lab.dx, pos.y + lab.dy);
      ctx.fillStyle = '#4a2c14';
      ctx.fillText(lab.text, pos.x + lab.dx, pos.y + lab.dy);
    }

    // ---------------- right panel
    roundRect(ctx, 1084, 128, 382, 690, 16);
    ctx.fillStyle = '#efdfc0'; ctx.fill();
    ctx.strokeStyle = 'rgba(140, 100, 56, .7)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = `700 22px ${SERIF}`; ctx.fillStyle = '#5a3418';
    ctx.fillText('Legend', 1108, 158);
    ctx.strokeStyle = 'rgba(140, 100, 56, .5)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(1108, 175); ctx.lineTo(1442, 175); ctx.stroke();
    const legend = [
      ['landmark', 'Great landmark'], ['keeper', 'Keeper of Aurelia'], ['crystal', 'Sunstone waiting'],
      ['gathered', 'Sunstone gathered'], ['quest', 'Current quest'], ['you', 'Your path'],
      ['boat', 'The Petrel'], ['anchor', 'Harbor & pier'],
    ];
    legend.forEach(([kind, text], i) => {
      const y = 197 + i * 25;
      drawLegendGlyph(ctx, kind, 1122, y);
      ctx.font = `500 13.5px ${SANS}`; ctx.fillStyle = '#3f3324';
      ctx.fillText(text, 1142, y + 1);
    });
    ctx.strokeStyle = 'rgba(140, 100, 56, .5)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(1108, 399); ctx.lineTo(1442, 399); ctx.stroke();
    ctx.font = `700 20px ${SERIF}`; ctx.fillStyle = '#5a3418';
    ctx.fillText('The Twelve Sunstones', 1108, 422);
    ctx.textAlign = 'right'; ctx.font = `700 12px ${SANS}`; ctx.fillStyle = '#a05a24';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1px';
    ctx.fillText('GATHERED', 1392, 423);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.textAlign = 'left';
    CRYSTALS.forEach((cr, i) => {
      const y = 448 + i * 23.5;
      ctx.font = `700 11.5px ${SANS}`; ctx.fillStyle = '#8b6a3d';
      ctx.fillText(String(i + 1).padStart(2, '0'), 1108, y + 1);
      ctx.font = `600 13px ${SANS}`; ctx.fillStyle = '#3a2d1e';
      ctx.fillText(cr.name, 1150, y + 1);
      const nw = ctx.measureText(cr.name).width;
      ctx.font = `400 11px ${SANS}`; ctx.fillStyle = '#8a7558';
      ctx.fillText('· ' + cr.region, 1150 + nw + 6, y + 1.5);
    });
    // footer under the map
    ctx.font = `italic 600 14px ${SERIF}`; ctx.fillStyle = 'rgba(96, 74, 46, .88)'; ctx.textAlign = 'center';
    ctx.fillText('Ten sunstones rest upon the isle; one sleeps beyond Mirror Mere, for the Petrel alone.', 600, 806);
    ctx.textAlign = 'left'; ctx.font = `600 11px ${SANS}`; ctx.fillStyle = '#8b6a3d';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
    ctx.fillText('SCALE OF LEAGUES', 150, 832);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.strokeStyle = '#7d5330'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(310, 833); ctx.lineTo(470, 833); ctx.stroke();
    for (let k = 0; k <= 4; k++) { ctx.beginPath(); ctx.moveTo(310 + k * 40, 826); ctx.lineTo(310 + k * 40, 840); ctx.stroke(); }
    ctx.font = `600 10px ${SANS}`; ctx.fillStyle = '#7d5330';
    ctx.fillText('0', 306, 848); ctx.fillText('4', 466, 848);
    ctx.textAlign = 'right'; ctx.font = `italic 600 12px ${SERIF}`; ctx.fillStyle = 'rgba(110, 82, 48, .8)';
    ctx.fillText('Surveyed by the lantern-keepers of Aurelia · One league to the finger-width', 1466, 834);
    // tidy right side of map top edge with a little star
    ctx.fillStyle = 'rgba(150, 108, 60, .7)';
    ctx.beginPath(); ctx.arc(CHART.x0 + CHART.w - 16, CHART.y0 + 16, 3, 0, TAU); ctx.fill();
    return cv;
  }

  drawChart(canvas, game, time) {
    const cssW = canvas.clientWidth || 1200, cssH = canvas.clientHeight || 675;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const tw = Math.max(640, Math.round(cssW * dpr)), th = Math.max(360, Math.round(cssH * dpr));
    if (!this.chartBase || canvas.width !== tw || canvas.height !== th) {
      canvas.width = tw; canvas.height = th;
      this.chartBase = this.buildChartBase(tw, th);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, tw, th);
    ctx.drawImage(this.chartBase, 0, 0);
    ctx.setTransform(tw / 1600, 0, 0, th / 900, 0, 0);
    const px = game.mounted ? game.vehicle.x : game.player.x;
    const py = game.mounted ? game.vehicle.y : game.player.y;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';

    // keepers
    for (const n of NPCS) {
      ctx.fillStyle = '#fff3d8'; ctx.beginPath(); ctx.arc(mapX(n.x), mapY(n.y), 4.6, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#6a4222'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = '#d9653f'; ctx.beginPath(); ctx.arc(mapX(n.x), mapY(n.y), 2, 0, TAU); ctx.fill();
    }
    // crystals on the map
    for (let i = 0; i < CRYSTALS.length; i++) {
      const cr = CRYSTALS[i];
      const x = mapX(cr.x), y = mapY(cr.y);
      const got = game.collected.has(cr.id);
      if (!got) {
        const tw = 0.6 + 0.4 * Math.sin(time * 3 + i);
        ctx.fillStyle = `rgba(255, 206, 100, ${0.26 * tw})`;
        ctx.beginPath(); ctx.arc(x, y, 15, 0, TAU); ctx.fill();
        drawDiamond(ctx, x, y, 8.2, '#ffd97e', '#6a3e14', 2);
        drawDiamond(ctx, x, y, 3.6, '#fffbe8', null, 0);
      } else {
        drawDiamond(ctx, x, y, 7.4, '#e6d8bb', '#8a6a45', 1.8);
        ctx.strokeStyle = '#5f8a4a'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x - 3.2, y); ctx.lineTo(x - 0.8, y + 2.8); ctx.lineTo(x + 3.6, y - 2.6); ctx.stroke();
      }
      // numeral
      ctx.font = `700 10.5px ${SANS}`;
      const num = String(i + 1);
      ctx.strokeStyle = 'rgba(248, 238, 216, .95)'; ctx.lineWidth = 3.4;
      ctx.strokeText(num, x + 9, y - 9);
      ctx.fillStyle = got ? '#7a6244' : '#4a2a10';
      ctx.fillText(num, x + 9, y - 9);
    }
    // quest target
    const qt = game.questTarget;
    if (qt) {
      const x = mapX(qt.x), y = mapY(qt.y);
      const pr = 0.5 + 0.5 * Math.sin(time * 4);
      ctx.strokeStyle = `rgba(226, 96, 58, ${0.55 + 0.35 * pr})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, 17 + pr * 5, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 214, 120, .9)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 12, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#ffd47a';
      ctx.beginPath();
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + time * 0.6, rr = k % 2 ? 4 : 9; const sx = x + Math.cos(a) * rr, sy = y + Math.sin(a) * rr; if (!k) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy); }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7a3a16'; ctx.lineWidth = 1.6; ctx.stroke();
    }
    // boat
    const bx = mapX(game.vehicle.x), by = mapY(game.vehicle.y);
    ctx.fillStyle = '#f8eed8'; ctx.strokeStyle = '#5f3d22'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(bx, by - 9); ctx.lineTo(bx + 7, by + 4); ctx.lineTo(bx - 7, by + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#9a643a'; ctx.fillRect(bx - 8, by + 4, 16, 3.5);
    // the wanderer
    drawArrow(ctx, mapX(px), mapY(py), game.mounted ? game.vehicle.angle : game.player.dir, 1.5);

    // checklist state icons + gathered tally
    const n = game.crystalsFound;
    ctx.textAlign = 'right';
    ctx.font = `700 19px ${SERIF}`; ctx.fillStyle = '#8a3f1c';
    ctx.fillText(`${n} / 12`, 1442, 421);
    ctx.textAlign = 'left';
    CRYSTALS.forEach((cr, i) => {
      const y = 448 + i * 23.5;
      const got = game.collected.has(cr.id);
      if (got) {
        drawDiamond(ctx, 1132, y, 6.6, '#e9b45c', '#8a5a22', 1.6);
        ctx.strokeStyle = '#4a2c10'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(1129, y); ctx.lineTo(1131.4, y + 2.4); ctx.lineTo(1135.4, y - 2.4); ctx.stroke();
      } else {
        drawDiamond(ctx, 1132, y, 6.6, '#fff7e0', '#a07a44', 1.8);
        ctx.fillStyle = '#ffd882'; ctx.beginPath(); ctx.arc(1132, y, 2.4, 0, TAU); ctx.fill();
      }
    });
  }
}

function drawLegendGlyph(ctx, kind, x, y) {
  if (kind === 'landmark') {
    ell(ctx, x, y, 10.5, 10.5, '#fbf1d9', '#7d5330', 2);
    drawIcon(ctx, 'house', x, y, 0.72, '#6b3f1f');
  } else if (kind === 'keeper') {
    ctx.fillStyle = '#fff3d8'; ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#6a4222'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#d9653f'; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, TAU); ctx.fill();
  } else if (kind === 'crystal') {
    drawDiamond(ctx, x, y, 8, '#ffd97e', '#6a3e14', 1.8);
    drawDiamond(ctx, x, y, 3.4, '#fffbe8', null, 0);
  } else if (kind === 'gathered') {
    drawDiamond(ctx, x, y, 7.6, '#e6d8bb', '#8a6a45', 1.8);
    ctx.strokeStyle = '#5f8a4a'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 3.2, y); ctx.lineTo(x - 0.8, y + 2.8); ctx.lineTo(x + 3.6, y - 2.6); ctx.stroke();
  } else if (kind === 'quest') {
    ctx.strokeStyle = '#e2603a'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#e9b45c'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(x, y, 4.6, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#ffd47a'; ctx.beginPath(); ctx.arc(x, y, 2.4, 0, TAU); ctx.fill();
  } else if (kind === 'you') {
    drawArrow(ctx, x - 1, y, 0, 0.85);
  } else if (kind === 'boat') {
    ctx.fillStyle = '#f8eed8'; ctx.strokeStyle = '#5f3d22'; ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x + 7, y + 4); ctx.lineTo(x - 7, y + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#9a643a'; ctx.fillRect(x - 8, y + 4, 16, 3.4);
  } else if (kind === 'anchor') {
    drawIcon(ctx, 'anchor', x, y, 1.0, '#6b3f1f');
  }
}

function drawCompass(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  // rings
  ell(ctx, 3, 4, r + 3, r + 3, 'rgba(60, 40, 20, .22)');
  ell(ctx, 0, 0, r + 3, r + 3, 'rgba(248, 238, 216, .92)', '#7d5330', 2.4);
  ell(ctx, 0, 0, r - 6, r - 6, null, 'rgba(125, 83, 48, .6)', 1.4);
  // points
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4 - Math.PI / 2;
    const len = k % 2 === 0 ? r + 6 : r * 0.6;
    const w = k % 2 === 0 ? 7.5 : 5;
    const ca = Math.cos(a), sa = Math.sin(a);
    ctx.beginPath();
    ctx.moveTo(ca * len, sa * len);
    ctx.lineTo(ca * 8 - sa * w, sa * 8 + ca * w);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fillStyle = k % 4 === 0 ? '#c9583a' : '#e9c47c'; ctx.fill();
    ctx.strokeStyle = 'rgba(70, 44, 20, .75)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ca * len, sa * len);
    ctx.lineTo(ca * 8 + sa * w, sa * 8 - ca * w);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fillStyle = k % 4 === 0 ? '#a8432c' : '#c79a52'; ctx.fill();
    ctx.stroke();
  }
  ell(ctx, 0, 0, 5, 5, '#f8e6b8', '#7d5330', 2);
  // letters
  ctx.font = `700 14px ${SERIF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const [t, dx, dy] of [['N', 0, -r - 14], ['E', r + 14, 0], ['S', 0, r + 14], ['W', -r - 14, 0]]) {
    ctx.fillStyle = '#f6ead0'; ctx.fillText(t, dx, dy + 2.4);
    ctx.fillStyle = '#5a3418'; ctx.fillText(t, dx, dy);
  }
  ctx.restore();
}

function drawShip(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  const g = ctx.createLinearGradient(0, -16, 0, 16);
  g.addColorStop(0, '#7a4a26'); g.addColorStop(1, '#4a2a14');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(-24, 0); ctx.quadraticCurveTo(-10, 11, 16, 9); ctx.quadraticCurveTo(28, 4, 30, -3); ctx.lineTo(14, 1); ctx.quadraticCurveTo(-6, 3, -24, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#3a2010'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.strokeStyle = '#4a2a14'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(2, 2); ctx.lineTo(2, -28); ctx.stroke();
  ctx.fillStyle = '#fbf1d9';
  ctx.beginPath(); ctx.moveTo(4, -27); ctx.quadraticCurveTo(22, -14, 4, -2); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, -25); ctx.lineTo(-14, -4); ctx.lineTo(0, -5); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#7d5330'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(4, -27); ctx.quadraticCurveTo(22, -14, 4, -2); ctx.moveTo(0, -25); ctx.lineTo(-14, -4); ctx.lineTo(0, -5); ctx.stroke();
  ctx.fillStyle = '#e9b45c'; ctx.beginPath(); ctx.moveTo(2, -28); ctx.lineTo(9, -25); ctx.lineTo(2, -22); ctx.closePath(); ctx.fill();
  ctx.restore();
}

export { CHART };
