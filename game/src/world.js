// world.js — the island of Aurelia: terrain model, named places, roads, props, and collision grid.
import { clamp, dist, mulberry32, TAU } from './core.js';

export const W = 3600;
export const H = 2600;

/** Southern coastline: where the Sunlit Sea begins for a given x. */
export function seaY(x) {
  return 2085 + 85 * Math.sin(x * 0.0019 + 0.4) + 42 * Math.sin(x * 0.0047 + 1.7) + 18 * Math.sin(x * 0.011 + 0.3)
    - 210 * Math.exp(-(((x - 3080) / 300) ** 2)) + 120 * Math.exp(-(((x - 370) / 260) ** 2));
}
export function beachW(x) {
  return 86 + 24 * Math.sin(x * 0.0045 + 0.9) + 10 * Math.sin(x * 0.012 + 2);
}
export function isSea(x, y) { return y > seaY(x); }

export const LAKE = { x: 1370, y: 1700, rx: 420, ry: 250 };
export const ISLET = { x: 1500, y: 1720, rx: 64, ry: 46 };
export const POOL = { x: 2650, y: 1265, rx: 66, ry: 42 };
export const lakeValue = (x, y) => ((x - LAKE.x) / LAKE.rx) ** 2 + ((y - LAKE.y) / LAKE.ry) ** 2;
export const isletValue = (x, y) => ((x - ISLET.x) / ISLET.rx) ** 2 + ((y - ISLET.y) / ISLET.ry) ** 2;
export const poolValue = (x, y) => ((x - POOL.x) / POOL.rx) ** 2 + ((y - POOL.y) / POOL.ry) ** 2;
export function isLakeWater(x, y) { return lakeValue(x, y) < 1 && isletValue(x, y) > 1; }
export function isWater(x, y) { return isSea(x, y) || isLakeWater(x, y) || poolValue(x, y) < 1; }
/** Navigable water for the Petrel: lake interior with margin, clear of the islet and never the sea. */
export function isBoatWater(x, y) {
  return lakeValue(x, y) < 0.88 && isletValue(x, y) > 1.72;
}

/** The named places of Aurelia. The first six are the great landmarks; mere and harbor guide the map. */
export const LANDMARKS = [
  { id: 'emberwick', name: 'Emberwick Village', short: 'Emberwick', x: 700, y: 660, r: 250, main: true, icon: 'house' },
  { id: 'larkspur', name: 'Larkspur Market', short: 'Larkspur', x: 1250, y: 825, r: 220, main: true, icon: 'stall' },
  { id: 'galecrest', name: 'Galecrest Mill', short: 'Galecrest', x: 1120, y: 435, r: 210, main: true, icon: 'mill' },
  { id: 'celestia', name: 'Celestia Observatory', short: 'Celestia', x: 2380, y: 520, r: 210, main: true, icon: 'dome' },
  { id: 'shrine', name: 'Whispering Shrine', short: 'Whispering', x: 2545, y: 1215, r: 190, main: true, icon: 'torii' },
  { id: 'lighthouse', name: 'Dawnspire Lighthouse', short: 'Dawnspire', x: 2915, y: 1860, r: 200, main: true, icon: 'lighthouse' },
  { id: 'mere', name: 'Mirror Mere', short: 'Mirror Mere', x: 1370, y: 1700, r: 330, main: false, icon: 'wave' },
  { id: 'harbor', name: 'Dawnspire Harbor', short: 'Harbor', x: 3080, y: 1820, r: 130, main: false, icon: 'anchor' },
];
export const landmarkById = (id) => LANDMARKS.find((l) => l.id === id);

/** The five keepers. Positions are real walkable interaction points. */
export const NPCS = [
  { id: 'elowen', name: 'Elder Elowen', role: 'Village Elder of Emberwick', x: 770, y: 642, hair: '#dcd6cc', skin: '#f2c7a2', outfit: '#5c8a68', accent: '#d9b45a', prop: 'staff' },
  { id: 'mira', name: 'Mira', role: 'Keeper of Larkspur Market', x: 1234, y: 858, hair: '#b8572d', skin: '#f4c9a4', outfit: '#d9653f', accent: '#2f8f8a', prop: 'basket' },
  { id: 'orin', name: 'Orin', role: 'Astronomer of Celestia', x: 2438, y: 566, hair: '#3a3350', skin: '#e8b98f', outfit: '#34437e', accent: '#e9b45c', prop: 'spyglass' },
  { id: 'hana', name: 'Hana', role: 'Keeper of the Whispering Shrine', x: 2504, y: 1248, hair: '#2a2730', skin: '#f6d0ae', outfit: '#f6efe2', accent: '#c9483a', prop: 'fan' },
  { id: 'tavian', name: 'Keeper Tavian', role: 'Keeper of Dawnspire Lighthouse', x: 2862, y: 1908, hair: '#b9b4ad', skin: '#e9bd94', outfit: '#274064', accent: '#e9b45c', prop: 'lantern' },
];

/** Twelve sunstone crystals: eleven on foot, one on the lake islet for the Petrel alone. */
export const CRYSTALS = [
  { id: 'crystal-01', name: 'Hearthglow', x: 632, y: 728, region: 'Emberwick Village' },
  { id: 'crystal-02', name: 'Market Lantern', x: 1290, y: 905, region: 'Larkspur Market' },
  { id: 'crystal-03', name: 'Millrace Gleam', x: 985, y: 600, region: 'Galecrest Mill' },
  { id: 'crystal-04', name: 'Meadow Whisper', x: 400, y: 310, region: 'Wildflower Meadow' },
  { id: 'crystal-05', name: 'Starlight Crown', x: 2470, y: 400, region: 'Celestia Hill' },
  { id: 'crystal-06', name: "Pilgrim's Rest", x: 1850, y: 662, region: 'Old Observatory Road' },
  { id: 'crystal-07', name: 'Petal Offering', x: 2598, y: 1188, region: 'Whispering Shrine' },
  { id: 'crystal-08', name: "Grove's Secret", x: 2880, y: 1080, region: 'Eastwood Grove' },
  { id: 'crystal-09', name: 'Reedlight', x: 1040, y: 1500, region: 'Mirror Mere Shore' },
  { id: 'crystal-10', name: 'Islet Star', x: 1500, y: 1720, region: 'Mirror Mere Islet', boatOnly: true },
  { id: 'crystal-11', name: 'Beacon Tear', x: 2780, y: 1800, region: 'Dawnspire Headland' },
  { id: 'crystal-12', name: 'Tidepool Spark', x: 610, y: 2136, region: 'Sands of Aurelia' },
];

export const HOUSES = [
  { id: 'elder', x: 700, y: 495, w: 160, h: 100, roof: '#c65a3c', roof2: '#a8462e', wall: '#f6e8cc', smoke: true },
  { id: 'h1', x: 530, y: 570, w: 120, h: 88, roof: '#3c8683', roof2: '#2c6a69', wall: '#f3e3c6', smoke: true },
  { id: 'h2', x: 880, y: 590, w: 124, h: 92, roof: '#c65a3c', roof2: '#a8462e', wall: '#f6e8cc', smoke: false },
  { id: 'h3', x: 525, y: 790, w: 112, h: 84, roof: '#b6803c', roof2: '#946428', wall: '#f0dfc0', smoke: false },
  { id: 'h4', x: 885, y: 790, w: 134, h: 96, roof: '#8f5a8c', roof2: '#744672', wall: '#f6e8cc', smoke: true },
  { id: 'harbor', x: 3175, y: 1735, w: 92, h: 72, roof: '#3f7f92', roof2: '#2f6475', wall: '#f0e2c8', smoke: false },
];

export const STALLS = [
  { x: 1150, y: 748, c1: '#d9653f', c2: '#f8eed8', produce: 'apple' },
  { x: 1362, y: 752, c1: '#2f8f8a', c2: '#f8eed8', produce: 'lemon' },
  { x: 1152, y: 900, c1: '#e0a23f', c2: '#f8eed8', produce: 'pumpkin' },
  { x: 1372, y: 902, c1: '#8f5a8c', c2: '#f8eed8', produce: 'berry' },
];

export const FIELDS = [
  { x: 884, y: 268, w: 176, h: 232, hue: 'wheat' },
  { x: 1214, y: 248, w: 196, h: 204, hue: 'wheat' },
  { x: 760, y: 930, w: 150, h: 118, hue: 'lavender' },
];

export const WELL = { x: 688, y: 690, r: 20 };
export const WINDMILL = { x: 1120, y: 435, r: 46, hubX: 1120, hubY: 402, sail: 110 };
export const OBSERVATORY = { x: 2380, y: 470, r: 72, topX: 2380, topY: 470 };
export const LIGHTHOUSE = { x: 2915, y: 1845, r: 52, lampX: 2915, lampY: 1706 };
export const TORII = { x: 2545, y: 1132, half: 35 };
export const SHRINE = { x: 2545, y: 1066, w: 76, h: 46 };
export const LANTERNS = [
  { x: 2482, y: 1118 }, { x: 2608, y: 1118 }, { x: 2478, y: 1298 }, { x: 2608, y: 1352 },
];
export const PIER = { x: 1300, y1: 1424, y2: 1548, w: 34 };
export const HARBOR_PIER = { x: 3080, y1: 1816, y2: 1966, w: 40 };
export const BOAT_START = { x: 1352, y: 1520 };
export const PLAYER_START = { x: 700, y: 748 };

/** Every road on the island: kind controls how the terrain painter treats it. */
export const PATHS = [
  { kind: 'stone', w: 48, pts: [[795, 690], [900, 712], [1000, 742], [1090, 775], [1160, 810], [1215, 832]] },
  { kind: 'dirt', w: 34, pts: [[1238, 778], [1216, 700], [1180, 620], [1152, 550], [1124, 502]] },
  { kind: 'dirt', w: 40, pts: [[1412, 792], [1500, 730], [1600, 676], [1700, 648], [1830, 612], [1980, 568], [2120, 530], [2240, 548], [2330, 608], [2378, 652]] },
  { kind: 'stone', w: 46, pts: [[2150, 524], [2240, 548], [2330, 608], [2378, 652], [2404, 674]] },
  { kind: 'dirt', w: 38, pts: [[1215, 880], [1218, 960], [1262, 1060], [1318, 1170], [1352, 1280], [1338, 1370], [1312, 1420]] },
  { kind: 'dirt', w: 32, pts: [[800, 628], [872, 580], [962, 558], [1048, 540], [1100, 506]] },
  { kind: 'dirt', w: 30, pts: [[606, 688], [500, 682], [410, 642], [360, 560], [330, 470], [342, 385], [388, 325]] },
  { kind: 'dirt', w: 30, pts: [[668, 768], [648, 850], [590, 960], [520, 1090], [462, 1250], [440, 1430], [452, 1620], [492, 1790], [548, 1980], [585, 2100]] },
  { kind: 'dirt', w: 36, pts: [[2400, 646], [2470, 712], [2560, 780], [2660, 860], [2720, 950], [2680, 1035], [2610, 1080], [2548, 1114], [2545, 1205]] },
  { kind: 'dirt', w: 36, pts: [[2545, 1285], [2562, 1360], [2630, 1440], [2722, 1520], [2812, 1598], [2876, 1676], [2890, 1755], [2868, 1836], [2852, 1872]] },
  { kind: 'dirt', w: 30, pts: [[2868, 1888], [2960, 1872], [3030, 1842], [3072, 1798], [3080, 1770]] },
  { kind: 'stone', w: 44, pts: [[2545, 1130], [2545, 1228]] },
];

export const CLEARINGS = [
  { x: 700, y: 680, r: 252 }, { x: 1250, y: 825, r: 222 }, { x: 1120, y: 435, r: 150 },
  { x: 2380, y: 500, r: 142 }, { x: 2545, y: 1215, r: 150 }, { x: 2915, y: 1860, r: 136 },
  { x: 3140, y: 1760, r: 122 },
];

/** Distance from a point to a polyline (world units). */
export function polyDist(x, y, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0], ay = pts[i][1], bx = pts[i + 1][0], by = pts[i + 1][1];
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy || 1;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1);
    const d = Math.hypot(x - (ax + dx * t), y - (ay + dy * t));
    if (d < best) best = d;
  }
  return best;
}

// ------------------------------------------------------------------ rocks and trees (deterministic)

const rng = mulberry32(20261224);

export const ROCKS = [
  // the islet's crown of rocks, leaving the north landing and the crystal clear
  { x: 1551, y: 1720, r: 11 }, { x: 1542, y: 1701, r: 9 }, { x: 1456, y: 1737, r: 10 },
  { x: 1452, y: 1709, r: 10 }, { x: 1518, y: 1752, r: 9 },
];

function rockOk(x, y, r) {
  if (x < 40 || x > W - 40 || y < 40 || y > H - 40) return false;
  if (isWater(x, y) || y > seaY(x) - 34) return false;
  if (lakeValue(x, y) < 1.08) return false;
  if (poolValue(x, y) < 1.7) return false;
  for (const lm of CLEARINGS) if (dist(x, y, lm.x, lm.y) < lm.r * 0.86) return false;
  for (const p of PATHS) if (polyDist(x, y, p.pts) < p.w / 2 + 24) return false;
  for (const c of CRYSTALS) if (dist(x, y, c.x, c.y) < 62) return false;
  for (const n of NPCS) if (dist(x, y, n.x, n.y) < 72) return false;
  for (const h of HOUSES) if (Math.abs(x - h.x) < h.w / 2 + 34 && Math.abs(y - h.y) < h.h / 2 + 34) return false;
  for (const f of FIELDS) if (x > f.x - 20 && x < f.x + f.w + 20 && y > f.y - 20 && y < f.y + f.h + 20) return false;
  for (const rk of ROCKS) if (dist(x, y, rk.x, rk.y) < r + rk.r + 16) return false;
  for (const p of [PIER, HARBOR_PIER]) if (Math.abs(x - p.x) < p.w + 26 && y > p.y1 - 34 && y < p.y2 + 16) return false;
  return true;
}

// rocky headland around Dawnspire
for (let i = 0; i < 26; i++) {
  const x = 2690 + rng() * 360, y = seaY(x) - 34 - rng() * 135, r = 13 + rng() * 14;
  if (x > 2790 && x < 2950 && y > 1760 && y < 1930) continue; // lighthouse apron stays open
  if (rockOk(x, y, r)) ROCKS.push({ x, y, r });
}
// scattered boulders across the isle
for (let i = 0; i < 160; i++) {
  const x = 60 + rng() * (W - 120), y = 60 + rng() * (H - 160), r = 11 + rng() * 12;
  const w = y > 1850 ? 0.22 : 0.5;
  if (rng() > w) continue;
  if (ROCKS.length > 58) break;
  if (rockOk(x, y, r)) ROCKS.push({ x, y, r });
}

export const TREES = [];

function treeOk(x, y, r) {
  if (x < 44 || x > W - 44 || y < 44 || y > H - 44) return false;
  if (isWater(x, y) || y > seaY(x) - 92) return false;
  if (lakeValue(x, y) < 1.24) return false;
  if (poolValue(x, y) < 2.1) return false;
  for (const lm of CLEARINGS) if (dist(x, y, lm.x, lm.y) < lm.r) return false;
  for (const f of FIELDS) if (x > f.x - 26 && x < f.x + f.w + 26 && y > f.y - 26 && y < f.y + f.h + 26) return false;
  for (const p of PATHS) if (polyDist(x, y, p.pts) < p.w / 2 + 30) return false;
  for (const h of HOUSES) if (Math.abs(x - h.x) < h.w / 2 + 44 && Math.abs(y - h.y) < h.h / 2 + 52) return false;
  for (const c of CRYSTALS) if (dist(x, y, c.x, c.y) < 66) return false;
  for (const n of NPCS) if (dist(x, y, n.x, n.y) < 74) return false;
  for (const t of TREES) if (dist(x, y, t.x, t.y) < 48) return false;
  for (const rk of ROCKS) if (dist(x, y, rk.x, rk.y) < rk.r + r + 12) return false;
  for (const p of [PIER, HARBOR_PIER]) if (Math.abs(x - p.x) < p.w + 30 && y > p.y1 - 40 && y < p.y2 + 20) return false;
  if (dist(x, y, BOAT_START.x, BOAT_START.y) < 120) return false;
  return true;
}

function densityAt(x, y) {
  let d = 0.34;
  if (y < 270) d = 0.96;
  if (x > 2720 && y > 840 && y < 1580) d = 0.94;
  if (x < 430 && y > 880 && y < 1950) d = 0.72;
  if (y > 1870) d = 0.16;
  if (x > 1200 && x < 1700 && y > 1050 && y < 1420) d = 0.5;
  const dc = dist(x, y, 2380, 500);
  if (dc < 380 && dc > 150) d = Math.max(d, 0.72);
  const dl = lakeValue(x, y);
  if (dl > 1.24 && dl < 2.05) d = Math.max(d, 0.6);
  const dw = dist(x, y, 1120, 435);
  if (dw > 150 && dw < 330) d = Math.max(d, 0.5);
  return d;
}

function kindAt(x, y) {
  const roll = rng();
  const ds = dist(x, y, 2545, 1215);
  if (ds < 360 && roll < 0.58) return 'blossom';
  if (dist(x, y, 700, 680) < 360 && roll < 0.34) return 'blossom';
  if (lakeValue(x, y) < 2.25 && roll < 0.62) return 'willow';
  if ((y < 560 || (x > 2680 && y < 1560)) && roll < 0.78) return 'pine';
  if (roll < 0.2) return 'blossom';
  return 'oak';
}

for (let i = 0; i < 5200 && TREES.length < 288; i++) {
  const x = 50 + rng() * (W - 100), y = 50 + rng() * (H - 170);
  if (rng() > densityAt(x, y)) continue;
  const r = 25 + rng() * 15;
  if (!treeOk(x, y, r)) continue;
  TREES.push({ x, y, r, kind: kindAt(x, y), phase: rng() * TAU, sway: 0.5 + rng() * 0.6 });
}

// ------------------------------------------------------------------ collision

export const OBSTACLES = { rects: [], circles: [] };
for (const h of HOUSES) OBSTACLES.rects.push({ x: h.x - h.w / 2, y: h.y - h.h / 2, w: h.w, h: h.h });
for (const s of STALLS) OBSTACLES.rects.push({ x: s.x - 39, y: s.y - 28, w: 78, h: 56 });
OBSTACLES.rects.push({ x: SHRINE.x - SHRINE.w / 2, y: SHRINE.y - SHRINE.h / 2, w: SHRINE.w, h: SHRINE.h });
OBSTACLES.circles.push({ x: WELL.x, y: WELL.y, r: WELL.r });
OBSTACLES.circles.push({ x: WINDMILL.x, y: WINDMILL.y, r: WINDMILL.r });
OBSTACLES.circles.push({ x: OBSERVATORY.x, y: OBSERVATORY.y, r: OBSERVATORY.r });
OBSTACLES.circles.push({ x: LIGHTHOUSE.x, y: LIGHTHOUSE.y, r: LIGHTHOUSE.r });
OBSTACLES.circles.push({ x: TORII.x - TORII.half, y: TORII.y, r: 8 });
OBSTACLES.circles.push({ x: TORII.x + TORII.half, y: TORII.y, r: 8 });
for (const l of LANTERNS) OBSTACLES.circles.push({ x: l.x, y: l.y, r: 7 });
OBSTACLES.circles.push({ x: 3116, y: 1764, r: 13 }, { x: 3140, y: 1792, r: 10 });
for (const t of TREES) OBSTACLES.circles.push({ x: t.x, y: t.y + 6, r: 11 });
for (const rk of ROCKS) OBSTACLES.circles.push({ x: rk.x, y: rk.y, r: rk.r - 3 });

const CELL = 10;
export const GRID = { cell: CELL, cols: W / CELL, rows: H / CELL, data: new Uint8Array((W / CELL) * (H / CELL)) };

(function buildGrid() {
  const { cols, rows, data } = GRID;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = (i + 0.5) * CELL, y = (j + 0.5) * CELL;
      if (x < 22 || x > W - 22 || y < 22 || y > H - 22 || isWater(x, y)) data[j * cols + i] = 1;
    }
  }
  for (const r of OBSTACLES.rects) {
    const i0 = Math.max(0, Math.floor((r.x - 3) / CELL)), i1 = Math.min(cols - 1, Math.floor((r.x + r.w + 3) / CELL));
    const j0 = Math.max(0, Math.floor((r.y - 3) / CELL)), j1 = Math.min(rows - 1, Math.floor((r.y + r.h + 3) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const cx = clamp((i + 0.5) * CELL, r.x, r.x + r.w), cy = clamp((j + 0.5) * CELL, r.y, r.y + r.h);
      if (Math.abs(cx - (i + 0.5) * CELL) <= 5 && Math.abs(cy - (j + 0.5) * CELL) <= 5) data[j * cols + i] = 1;
    }
  }
  for (const c of OBSTACLES.circles) {
    const i0 = Math.max(0, Math.floor((c.x - c.r - 3) / CELL)), i1 = Math.min(cols - 1, Math.floor((c.x + c.r + 3) / CELL));
    const j0 = Math.max(0, Math.floor((c.y - c.r - 3) / CELL)), j1 = Math.min(rows - 1, Math.floor((c.y + c.r + 3) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (Math.hypot((i + 0.5) * CELL - c.x, (j + 0.5) * CELL - c.y) <= c.r + 5) data[j * cols + i] = 1;
    }
  }
})();

/** Whether a circle of radius r centred at (x,y) is clear of water, props and the world edge. */
export function canStand(x, y, r = 11) {
  if (x < 18 + r || x > W - 18 - r || y < 18 + r || y > H - 18 - r) return false;
  const { cols, rows, data } = GRID;
  const i0 = Math.max(0, Math.floor((x - r) / CELL)), i1 = Math.min(cols - 1, Math.floor((x + r) / CELL));
  const j0 = Math.max(0, Math.floor((y - r) / CELL)), j1 = Math.min(rows - 1, Math.floor((y + r) / CELL));
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      if (!data[j * cols + i]) continue;
      const nx = clamp(x, i * CELL, (i + 1) * CELL), ny = clamp(y, j * CELL, (j + 1) * CELL);
      if ((nx - x) ** 2 + (ny - y) ** 2 < r * r) return false;
    }
  }
  return true;
}

/** Nearest walkable point for a walker; returns {x,y} or null. */
export function nearestWalkable(x, y, maxR = 420, r = 11) {
  if (canStand(x, y, r)) return { x, y };
  for (let rad = 8; rad <= maxR; rad += 8) {
    const steps = Math.max(8, Math.round(rad / 5));
    for (let k = 0; k < steps; k++) {
      const a = (k / steps) * TAU + rad * 0.013;
      const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
      if (canStand(px, py, r)) return { x: px, y: py };
    }
  }
  return null;
}

/** Region name shown in the HUD, chosen from the nearest named place. */
export function regionAt(x, y) {
  let best = null, bestScore = Infinity;
  for (const lm of LANDMARKS) {
    const d = Math.max(0, dist(x, y, lm.x, lm.y) - lm.r);
    if (d < bestScore) { bestScore = d; best = lm; }
  }
  if (bestScore <= 150) return best.name;
  if (lakeValue(x, y) < 1.6) return 'Mirror Mere';
  if (y > seaY(x) - 140) return 'Sands of Aurelia';
  if (x > 2620 && y > 760 && y < 1620) return 'Eastwood';
  if (y < 280) return 'Northreach Pines';
  if (x < 520) return 'Western Downs';
  return 'The Open Meadow';
}
