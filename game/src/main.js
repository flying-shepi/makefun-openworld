import { WORLD, LANDMARKS, NPCS, makeWorld } from './world.js';
import { drawScene } from './render.js';
import { initQuest2, updateQuest2, drawQuest2 } from './quest2.js';
import { initCritters, updateCritters, drawCritters } from './critters.js';
import { makeAchievementQueue, drawCodexPanel } from './achievements.js';
const achQ = makeAchievementQueue();
const ACH = [
 {id:'first',icon:'✦',name:'First Light',desc:'Collect your first tide-crystal',unlocked:false},
 {id:'five',icon:'◆',name:'Crystal Bearer',desc:'Gather five tide-crystals',unlocked:false},
 {id:'beacon',icon:'♜',name:'Beacon Keeper',desc:'Relight Saltspire Lighthouse',unlocked:false},
 {id:'codex',icon:'❀',name:'Vale Naturalist',desc:'Complete the Vale Codex',unlocked:false},
 {id:'chapter2',icon:'☾',name:'The Tide Turns',desc:'Begin Chapter Two',unlocked:false},
 {id:'finale',icon:'✺',name:'Festival of Light',desc:'Finish the lighthouse celebration',unlocked:false}];
let showCodex=false;
function unlock(id){const a=ACH.find(x=>x.id===id);if(a&&!a.unlocked){a.unlocked=true;achQ.push(a);}}

const canvas = document.getElementById('game');
canvas.width = 1280;
canvas.height = 720;
const ctx = canvas.getContext('2d');

let state = {};
const keys = {};

function resetGame() {
  state = {
    mode: 'title',
    player: { x: 600, y: 1950, dir: 1, moving: false, vehicle: false },
    camera: { x: 0, y: 1880 },
    world: makeWorld(7),
    taken: new Set(),
    discovered: new Set(),
    score: 0,
    crystalsGot: 0,
    timeOfDay: 0.32,
    message: '',
    messageUntil: 0,
    elapsed: 0,
    quest: {
      stage: 0,
      text: "Speak to Elder Mara in Emberwick Village.",
      target: { x: 640, y: 1860 }
    }
  };
}
function afterReset(){ initQuest2(state); initCritters(state); }
function startGame() {
  state.mode = 'play';
  state.elapsed = 0;
}
function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}
function updatePlayer(dt) {
  const p = state.player;
  let dx = 0,
    dy = 0;
  if (keys['KeyW'] || keys['ArrowUp']) dy -= 1;
  if (keys['KeyS'] || keys['ArrowDown']) dy += 1;
  if (keys['KeyA'] || keys['ArrowLeft']) dx -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) dx += 1;
  if (dx || dy) {
    const len = Math.hypot(dx, dy);
    dx /= len;
    dy /= len;
    let speed = p.vehicle ? 460 : keys['ShiftLeft'] || keys['ShiftRight'] ? 380 : 240;
    p.x = clamp(p.x + dx * speed * dt, 30, WORLD.w - 30);
    p.y = clamp(p.y + dy * speed * dt, 30, WORLD.h - 30);
    if (dx !== 0) p.dir = dx > 0 ? 1 : -1;
    p.moving = true;
  } else {
    p.moving = false;
  }
}
function nearestEntity(arr, limit) {
  let best = null,
    bestDist = Infinity;
  for (const e of arr) {
    const d = Math.hypot(state.player.x - e.x, state.player.y - e.y);
    if (d < limit && d < bestDist) {
      bestDist = d;
      best = e;
    }
  }
  return best;
}
function interact() {
  const npc = nearestEntity(NPCS, 70);
  if (!npc) return;
  const line = npc.lines[0] || '';
  state.message = line;
  state.messageUntil = state.elapsed + 3.5;
  if (npc.name === 'Mara') {
    if (state.quest.stage === 0) {
      advanceQuest();
    } else if (state.quest.stage === 3) {
      state.mode = 'win';
      state.score += 500; // win bonus
    }
  }
}
function toggleVehicle() {
  state.player.vehicle = !state.player.vehicle;
  state.message = state.player.vehicle ? 'You hop on the vale‑cart' : 'You hop off';
  state.messageUntil = state.elapsed + 3.5;
}
function collectCrystals() {
  const world = state.world;
  for (const c of world.crystals) {
    if (state.taken.has(c.id)) continue;
    const d = Math.hypot(state.player.x - c.x, state.player.y - c.y);
    if (d < 36) {
      state.taken.add(c.id);
      state.crystalsGot++;
      state.score += 100;
      state.message = 'Crystal collected!';
      state.messageUntil = state.elapsed + 3.5;
      if (state.quest.stage === 1 && state.crystalsGot >= 5) advanceQuest();
    }
  }
}
function discoverLandmarks() {
  for (const lm of LANDMARKS) {
    if (state.discovered.has(lm.id)) continue;
    const d = Math.hypot(state.player.x - lm.x, state.player.y - lm.y);
    if (d < 160) {
      state.discovered.add(lm.id);
      state.score += 50;
      state.message = `Discovered ${lm.name}`;
      state.messageUntil = state.elapsed + 3.5;
    }
  }
}
function nearestCrystal() {
  const world = state.world;
  let best = null,
    bestDist = Infinity;
  for (const c of world.crystals) {
    if (state.taken.has(c.id)) continue;
    const d = Math.hypot(state.player.x - c.x, state.player.y - c.y);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
}
function advanceQuest() {
  const q = state.quest;
  if (q.stage === 0) {
    q.stage = 1;
    q.text = `Gather ${state.crystalsGot}/5 tide-crystals across the vale, gleaming in dusk.`;
    const n = nearestCrystal();
    q.target = n ? { x: n.x, y: n.y } : null;
  } else if (q.stage === 1) {
    q.stage = 2;
    q.text = "Place the crystals in Saltspire Lighthouse.";
    q.target = { x: 3000, y: 560 };
  } else if (q.stage === 2) {
    q.stage = 3;
    q.text = "Return to Elder Mara in Emberwick Village.";
    const mara = NPCS.find(n => n.name === 'Mara');
    q.target = mara ? { x: mara.x, y: mara.y } : null;
  }
}
function updateQuest() {
  const q = state.quest;
  if (q.stage === 1) {
    q.text = `Gather ${state.crystalsGot}/5 tide-crystals across the vale, gleaming in dusk.`;
    if (!state.taken.has(q.target?.id)) {
      const n = nearestCrystal();
      if (n) q.target = { x: n.x, y: n.y };
    }
  } else if (q.stage === 2) {
    const d = Math.hypot(state.player.x - q.target.x, state.player.y - q.target.y);
    if (d < 90) advanceQuest();
  }
}
function updateCamera() {
  const cam = state.camera;
  cam.x = clamp(state.player.x - 640, 0, WORLD.w - 1280);
  cam.y = clamp(state.player.y - 360, 0, WORLD.h - 720);
}
function frame(ts) {
  if (!state._last) state._last = ts;
  let dt = (ts - state._last) / 1000;
  state._last = ts;
  dt = Math.min(dt, 0.05);
  if (state.mode === 'play') {
    state.elapsed += dt;
    state.timeOfDay = (state.timeOfDay + dt / 240) % 1;
    updatePlayer(dt);
    collectCrystals();
    discoverLandmarks();
    updateQuest();
    updateCritters(state, dt);
    updateCamera();
    if (state.message && state.elapsed > state.messageUntil) state.message = '';
  }
  updateQuest2(state, dt);
  if (state.crystalsGot>=1) unlock('first');
  if (state.crystalsGot>=5) unlock('five');
  if (state.quest.stage>=3) unlock('beacon');
  if (state.critters && state.critters.codexSet && state.critters.codexSet.size>=6) unlock('codex');
  if (state.quest2 && state.quest2.active) unlock('chapter2');
  if (state.quest2 && state.quest2.done) unlock('finale');
  if (state.mode==='win' && !state._winVoice){ state._winVoice=true; try{new Audio('./win-voice.mp3').play();}catch(e){} }
  drawScene(ctx, { w: 1280, h: 720 }, state);
  if (state.mode==='play'){ drawCritters(ctx, state, state.camera); drawQuest2(ctx, state, state.camera); }
  achQ.draw(ctx, dt, 1280, 720);
  if (showCodex) drawCodexPanel(ctx, ACH, 1280, 720);
  requestAnimationFrame(frame);
}
function applyShot() { ACH.forEach(a=>a.unlocked=true);
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (!shot) return;
  if (shot === 'title') {
    state.mode = 'title';
  } else if (shot === 'play') {
    startGame();
    state.player.x = 1750;
    state.player.y = 1300;
    state.quest.stage = 1;
    state.crystalsGot = 3;
    state.taken.add(0);
    state.taken.add(1);
    state.taken.add(2);
    state.score = 450;
    state.timeOfDay = 0.35;
    state.elapsed = 12; state.message = 'Discovered Crossroads Market';
    state.messageUntil = state.elapsed + 3.5;
    const n = nearestCrystal();
    state.quest.target = n ? { x: n.x, y: n.y } : null;
  } else if (shot === 'coast') {
    startGame();
    state.player.x = 3000;
    state.player.y = 560;
    state.quest.stage = 2;
    state.quest.text = "Place the crystals in Saltspire Lighthouse.";
    state.quest.target = { x: 3000, y: 560 };
    state.crystalsGot = 5;
    for (let i = 0; i < 5; i++) state.taken.add(i);
    state.score = 500; state.elapsed = 30;
    state.timeOfDay = 0.62;
  } else if (shot === 'map') {
    startGame();
    state.player.x = 1100;
    state.player.y = 720;
    state.quest.stage = 1;
    const n = nearestCrystal();
    state.quest.target = n ? { x: n.x, y: n.y } : null;
  }
}
window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Enter') {
    if (state.mode === 'title') { try { new Audio('./title-voice.mp3').play(); } catch(e) {} startGame(); }
  }
  if (e.code === 'KeyR' && state.mode === 'win') { resetGame(); afterReset(); }
  if (e.code === 'Tab') { e.preventDefault(); showCodex=!showCodex; }
  if (e.code === 'KeyE' && state.mode === 'play') interact();
  if (e.code === 'KeyF' && state.mode === 'play') toggleVehicle();
});
window.addEventListener('keyup', e => {
  keys[e.code] = false;
});
resetGame(); afterReset();
applyShot();
requestAnimationFrame(frame);
