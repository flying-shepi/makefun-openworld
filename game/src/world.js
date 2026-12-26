// world.js – Tidewater Vale
export const WORLD = { w: 3600, h: 2600 };

export const LANDMARKS = [
  { id: 1, name: "Emberwick Village", x: 600,  y: 1900, kind: "village",    desc: "Timber homes glow softly, their warmth a beacon in the dimming vale." },
  { id: 2, name: "Saltspire Lighthouse", x: 3150, y: 420,  kind: "lighthouse", desc: "Its silent beam, once a guide, now waits for the return of its light." },
  { id: 3, name: "Galeheart Windmill",   x: 1100, y: 650,  kind: "windmill",   desc: "Creaking blades turn lazily, catching the last breaths of the fading breeze." },
  { id: 4, name: "Moonshrine",          x: 2450, y: 1500, kind: "shrine",     desc: "Moonlight pools in silence, a sanctuary where shadows dance longer." },
  { id: 5, name: "Crossroads Market",   x: 1750, y: 1250, kind: "market",     desc: "Traders huddle closer, their voices hushed as the light wanes overhead." },
  { id: 6, name: "Starfall Observatory",x: 700,  y: 350,  kind: "observatory",desc: "Stars flicker like fallen embers, their glow dimmed by the vale's twilight." }
];

export const NPCS = [
  { id: 1, name: "Mara",   x: 640, y: 1860, color: "#ffb347", role: "elder",      lines: [
    "Crystals fall like stars, gather them before they sink into the earth.",
    "The heavens weep light, but the vale needs your hands to catch it.",
    "Each crystal is a fallen star, waiting to be lifted back to the sky."
  ]},
  { id: 2, name: "Bram",   x: 1500, y: 2050, color: "#6b8e23", role: "fisher",    lines: [
    "The lake's depths hide many secrets.",
    "A silver fish slipped past my net today.",
    "Could you fetch a crystal from the shore?"
  ]},
  { id: 3, name: "Odde",   x: 1780, y: 1210, color: "#c0c0c0", role: "smith",     lines: [
    "My hammer sings for strong arms.",
    "A broken sword needs a keen eye.",
    "Bring me ore, and I’ll forge a blade."
  ]},
  { id: 4, name: "Lina",   x: 3110, y: 470,  color: "#1e90ff", role: "keeper",    lines: [
    "The light never wanes from the tower.",
    "Storms brew beyond the cliffs.",
    "Watch the horizon; ships speak of danger."
  ]},
  { id: 5, name: "Pell",   x: 740, y: 390,  color: "#dda0dd", role: "astronomer",lines: [
    "Stars align, heralding change.",
    "Map the constellations for guidance.",
    "A comet will fall near the shrine soon."
  ]}
];

export const ROADS = [
  // village -> market -> lighthouse
  [[600,1900],[1200,1600],[1750,1250],[2600,900],[3150,420]],
  // village -> windmill -> observatory
  [[600,1900],[850,1300],[1100,650],[900,500],[700,350]],
  // market -> shrine
  [[1750,1250],[2100,1375],[2450,1500]],
  // village -> lake shore
  [[600,1900],[1100,2000],[1500,2000]]
];

export const LAKE = { x: 1500, y: 2150, rx: 520, ry: 300 };

export const RIVER = [
  [2600,   0],
  [2500, 200],
  [2400, 400],
  [2300, 600],
  [2150, 800],
  [2000,1000],
  [1850,1200],
  [1700,1950]
];

// PRNG – mulberry32
function mulberry32(a) {
  return function() {
    let t = a += 0x6D2B79F5;
    t = Math.imul(t ^ t>>>15, t | 1);
    t ^= t + Math.imul(t ^ t>>>7, t | 61);
    return ((t ^ t>>>14) >>> 0) / 4294967296;
  };
}

// helpers
function randRange(r, min, max) { return r() * (max - min) + min; }
function dist(ax, ay, bx, by) { return Math.hypot(ax-bx, ay-by); }
function insideLake(x, y) {
  const dx = (x - LAKE.x) / LAKE.rx;
  const dy = (y - LAKE.y) / LAKE.ry;
  return dx*dx + dy*dy < 1;
}
function farFromPoints(x, y, pts, min) {
  return pts.every(p => dist(x, y, p.x, p.y) >= min);
}

// world generator
export function makeWorld(seed) {
  const r = mulberry32(seed);
  const landmarks = LANDMARKS.map(l=>({x:l.x,y:l.y}));
  const trees = [], rocks = [], crystals = [], flowers = [], houses = [];

  // trees ~260
  while (trees.length < 260) {
    const x = randRange(r, 0, WORLD.w);
    const y = randRange(r, 0, WORLD.h);
    if (insideLake(x,y)) continue;
    if (!farFromPoints(x,y,landmarks,90)) continue;
    trees.push({ x, y, r: randRange(r,5,12)|0, kind: r()<0.5?"pine":"oak" });
  }

  // rocks ~70
  while (rocks.length < 70) {
    const x = randRange(r, 0, WORLD.w);
    const y = randRange(r, 0, WORLD.h);
    if (insideLake(x,y)) continue;
    rocks.push({ x, y, r: randRange(r,4,9)|0 });
  }

  // crystals exactly 12, spaced ~300
  const attempts = 0;
  while (crystals.length < 12 && attempts < 5000) {
    const x = randRange(r, 200, WORLD.w-200);
    const y = randRange(r, 200, WORLD.h-200);
    if (insideLake(x,y)) continue;
    if (!farFromPoints(x,y,crystals,300)) continue;
    crystals.push({ x, y, id: crystals.length+1, taken: false });
  }

  // flowers ~180
  const palette = ["#ff69b4","#ffa500","#90ee90","#add8e6","#ffd700"];
  while (flowers.length < 180) {
    const x = randRange(r, 0, WORLD.w);
    const y = randRange(r, 0, WORLD.h);
    if (insideLake(x,y)) continue;
    const color = palette[(r()*palette.length)|0];
    flowers.push({ x, y, color });
  }

  // houses 9 clustered near village (600,1900) and market (1750,1250)
  const clusters = [
    { cx: 600,  cy:1900, count:5 },
    { cx:1750, cy:1250, count:4 }
  ];
  clusters.forEach(c=>{
    for(let i=0;i<c.count;i++){
      const x = c.cx + randRange(r,-80,80);
      const y = c.cy + randRange(r,-80,80);
      houses.push({
        x, y,
        w: 40, h: 30,
        roof: "gabled"
      });
    }
  });

  return { trees, rocks, crystals, flowers, houses };
}
