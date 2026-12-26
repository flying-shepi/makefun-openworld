// game.js — the fable's brain: quest chain, movement, sailing, dialogue scripts and state for the debug bridge.
import { clamp, lerp, TAU, getAmbience, periodOf, wrapHour, HOURS_PER_SECOND } from './core.js';
import {
  W, H, NPCS, CRYSTALS, LANDMARKS, PLAYER_START, BOAT_START, isBoatWater, canStand, nearestWalkable, regionAt, lakeValue,
} from './world.js';

export const REQUIRED = 5;

const QUEST = {
  meet_elder: { pill: 'Awakening', objective: 'Seek Elder Elowen on the green in Emberwick Village.' },
  gather: { pill: 'Gathering', objective: 'Recover sunstone crystals for the beacon — at least 5 are needed.' },
  to_lighthouse: { pill: 'To the Light', objective: 'Carry the five sunstones to Keeper Tavian at Dawnspire Lighthouse.' },
  return: { pill: 'Homeward', objective: 'Return to Elder Elowen in Emberwick Village.' },
  victory: { pill: 'Dawn Restored', objective: 'Dawn is restored — the beacon burns over Dawnspire once more.' },
  free_roam: { pill: 'Free Roam', objective: 'Free roam — the isle is yours to wander.' },
};

/** All dialogue is written here, state-aware for every keeper. */
export function dialogueFor(id, g) {
  const n = g.crystalsFound;
  if (id === 'elowen') {
    if (g.phase === 'meet_elder') {
      return { effect: 'accept', lines: [
        'Ah — a lamplighter\'s heart in a traveler\'s cloak. Welcome to Emberwick, child. You have come at a tender hour.',
        'Our beacon on Dawnspire has dimmed. Without its beam the sun rises late, and the tide forgets its song.',
        'Five sunstone crystals, singing together, can wake it again. They sleep all over Aurelia — in meadows, on hills, beside still water.',
        'I saw one gleaming by our own green only this morning. Gather five, and carry them to Keeper Tavian at the lighthouse. Will you do it?',
      ] };
    }
    if (g.phase === 'gather') {
      return { effect: null, lines: [
        n === 0 ? 'The sunstones are still sleeping, I see. No matter — they have waited a long while for a patient hand.' : `The sunstones are waking — I can feel ${n} of 5 already in your satchel, humming like bees.`,
        'Follow the glints of gold and teal. Larkspur Market, Galecrest Mill, the old observatory road — each keeps one close.',
        'Five is enough to wake the beacon. The rest may keep you company on the road, and there are twelve in all.',
      ] };
    }
    if (g.phase === 'to_lighthouse') {
      return { effect: null, lines: [
        'Five already! The crystals are humming so loudly I can hear them from here.',
        'Go to Keeper Tavian at Dawnspire Lighthouse, on the headland above the bay. He will know what to do with them.',
        'Mind the tide — and bring a warm word for him. He has kept that light alone too long.',
      ] };
    }
    if (g.phase === 'return') {
      return { effect: 'victory', lines: [
        'You are back — and the air tastes of salt and sunrise. Tavian sent word by gull? No matter. I see it in your eyes.',
        'Then let us wake the dawn together. Hold the sunstones high, child, and watch Emberwick\'s windows catch the light!',
      ] };
    }
    return { effect: null, lines: [
      'Look at that — every window in the village is gold again. You did that, little lamp-bearer.',
      n < 12 ? `${12 - n} sunstones still sleep out there — on the islet, in the grove, wherever the light likes to hide.` : 'All twelve sunstones! Aurelia will sing of this for a hundred summers.',
      'Go and wander. The isle is yours to enjoy, and the dawn is not going anywhere.',
    ] };
  }
  if (id === 'mira') {
    const gotMarket = g.collected.has('crystal-02');
    return { effect: null, lines: [
      'Larkspur\'s finest! Honeyed plums, ribbon bread, lucky sea-glass — and news, which is the best bargain of all.',
      g.phase === 'meet_elder'
        ? 'You\'re the one Elder Elowen has been watching for. Go and speak with her on Emberwick\'s green — she\'s got a quest with your name on it.'
        : (gotMarket ? 'You found the Market Lantern behind my berry stall? I knew those berries were lucky.' : 'A sunstone winked at me from behind my berry stall this morning — I left it be. It\'s yours, if you can find it.'),
      'Traders say another glint sleeps in the wheat at Galecrest Mill, and one more rests where the old observatory road bends.',
    ] };
  }
  if (id === 'orin') {
    return { effect: null, lines: [
      'Oh! Careful on the terrace — I was charting the dawn star and nearly dropped my notes. Orin, at your service.',
      g.phase === 'meet_elder' ? 'The beacon\'s light has thinned, and with it the colour of the sky. Elder Elowen will know what to do about it.' : 'The beacon\'s light has thinned, and with it the colour of the sky. Five sunstones would set it right.',
      'Starlight Crown rests on the hill behind my dome — you can nearly touch it from the top of the path.',
      'And the Islet Star? That one sleeps in the middle of Mirror Mere. No bridge will take you — borrow the Petrel from the pier on the north shore.',
    ] };
  }
  if (id === 'hana') {
    return { effect: null, lines: [
      'Welcome to the Whispering Shrine. Speak softly — the pool repeats what the heart already knows.',
      'Petals fall here even in still air. One sunstone blooms beside the still pool; it has been waiting for a gentle hand.',
      'And a secret glint hides in the grove on the eastern shore of Mirror Mere, where the blossoms keep their counsel.',
      'May your lantern stay lit, and your path turn kindly beneath your feet.',
    ] };
  }
  // Tavian
  if (g.phase === 'meet_elder') {
    return { effect: null, lines: [
      'Hm? Dawnspire\'s lamp is mine to tend, traveler — but the beacon answers to the sunstones, not to old Tavian.',
      'Speak with Elder Elowen in Emberwick first. She knows the old ways, and she has been expecting someone like you.',
    ] };
  }
  if (g.phase === 'gather') {
    return { effect: null, lines: [
      `Not enough light in your satchel yet — I count ${n} sunstone${n === 1 ? '' : 's'}. The beacon needs five to sing, and it will not stir for fewer.`,
      'Listen for the hum. When five crystals answer each other, bring them to me and I\'ll set them in the cradle.',
    ] };
  }
  if (g.phase === 'to_lighthouse') {
    return { effect: 'send_back', lines: [
      'By the tides... five sunstones, and every one of them singing! I can feel the lamp room warming already.',
      'Stand back — I\'ll set them in the cradle, and the old beam will remember its work. The whole coast will know before the gulls do.',
      'Now go! Tell Elder Elowen the light is kindling — she has waited longer than anyone for this dawn.',
    ] };
  }
  if (g.phase === 'return') {
    return { effect: null, lines: [
      'Off with you to Emberwick — the Elder will want to see the dawn break over her own green. Take the lighthouse road; it\'s quicker.',
    ] };
  }
  return { effect: null, lines: [
    'The beam sweeps the bay again, thanks to you. You\'re welcome at my fire any hour — and the Petrel\'s berth is yours whenever you want it.',
    'Look east at dusk. That\'s your light out there, cutting the dark in two.',
  ] };
}

const round2 = (v) => Math.round(v * 100) / 100;

export class Game {
  constructor() {
    this.resetToTitle();
    this.ui = null;
  }

  resetToTitle(hero = true) {
    this.screen = 'title';
    this.phase = 'meet_elder';
    this.collected = new Set();
    this.crystalsActive = false;
    this.mounted = false;
    this.player = { x: PLAYER_START.x, y: PLAYER_START.y, vx: 0, vy: 0, dir: Math.PI / 2, step: 0 };
    this.vehicle = { x: BOAT_START.x, y: BOAT_START.y, vx: 0, vy: 0, angle: -Math.PI / 2 };
    this.hour = 17.5;
    this.mapOpen = false;
    this.victoryOpen = false;
    this.dialogue = { open: false, npcId: null, lines: [], index: 0, effect: null };
    this.camera = hero ? { x: 960, y: 690, zoom: 0.84 } : { x: this.player.x, y: this.player.y, zoom: 1 };
    this.ambience = getAmbience(this.hour);
    this.beamLevel = 0.62;
    this.boatMoving = false;
    this.region = '';
    this.questTarget = null;
    this.stats = { seconds: 0, landmarks: new Set(), keepers: new Set() };
    this.nearNpc = null;
    this.pausedClock = false;
  }

  startRun(opts = {}) {
    this.screen = 'play';
    this.phase = opts.phase || 'meet_elder';
    this.collected = new Set(opts.collect || []);
    this.crystalsActive = this.collected.size > 0 || this.phase !== 'meet_elder';
    this.mounted = false;
    const sx = opts.x ?? PLAYER_START.x, sy = opts.y ?? PLAYER_START.y;
    this.player = { x: sx, y: sy, vx: 0, vy: 0, dir: opts.dir ?? Math.PI / 2, step: 0 };
    this.vehicle = { x: BOAT_START.x, y: BOAT_START.y, vx: 0, vy: 0, angle: -Math.PI / 2 };
    this.hour = opts.hour ?? 16.6;
    this.mapOpen = false;
    this.victoryOpen = false;
    this.dialogue = { open: false, npcId: null, lines: [], index: 0, effect: null };
    this.camera = { x: sx, y: sy, zoom: 1 };
    this.ambience = getAmbience(this.hour);
    this.beamLevel = this.phase === 'to_lighthouse' ? 0.8 : 0.62;
    this.boatMoving = false;
    this.stats = { seconds: 0, landmarks: new Set(), keepers: new Set() };
    this.updateRegion();
    this.updateQuestTarget();
    this.recordLandmark();
    if (this.ui) {
      this.ui.setScreen('play', this);
      this.ui.setDialogue(this);
      this.ui.showMap(false);
      this.ui.showVictory(this, false);
    }
  }

  startGame() {
    if (this.screen !== 'title') return;
    this.startRun();
    if (this.ui) this.ui.toast('Emberwick Village — seek Elder Elowen on the green.', { icon: '✦' });
  }

  applyPreset(shot) {
    if (shot === 'play') {
      this.startRun({ phase: 'gather', collect: ['crystal-01', 'crystal-02'], x: 968, y: 646, hour: 16.15, dir: -1.2 });
    } else if (shot === 'coast') {
      this.startRun({ phase: 'to_lighthouse', collect: ['crystal-01', 'crystal-02', 'crystal-03', 'crystal-04', 'crystal-05'], x: 2782, y: 1906, hour: 18.4, dir: -0.2 });
    } else if (shot === 'map') {
      this.startRun({ phase: 'gather', collect: ['crystal-01', 'crystal-02', 'crystal-06'], x: 985, y: 735, hour: 12.4, dir: 0 });
      this.toggleMap(true);
    } else {
      this.resetToTitle(true);
      if (this.ui) { this.ui.setScreen('title', this); this.ui.showMap(false); this.ui.showVictory(this, false); this.ui.setDialogue(this); }
    }
  }

  get crystalsFound() { return this.collected.size; }

  get quest() {
    if (this.phase === 'free_roam') {
      const left = 12 - this.crystalsFound;
      return { pill: 'Free Roam', objective: left > 0 ? `Free roam — ${left} sunstone${left === 1 ? '' : 's'} still hidden across Aurelia.` : 'Free roam — every sunstone found. Aurelia is yours to wander.' };
    }
    if (this.phase === 'gather') {
      return { pill: 'Gathering', objective: 'Recover sunstone crystals for the beacon — at least 5 are needed.' };
    }
    return QUEST[this.phase] || QUEST.meet_elder;
  }

  npcById(id) { return NPCS.find((n) => n.id === id) || null; }
  crystalById(id) { return CRYSTALS.find((c) => c.id === id) || null; }

  // ------------------------------------------------------------------ per-frame update

  update(dt, input) {
    dt = Math.min(dt, 0.05);
    if (this.screen === 'title') {
      this.hour = wrapHour(this.hour + dt * 0.015);
      this.ambience = getAmbience(this.hour);
      this.camera.x = 960; this.camera.y = 690; this.camera.zoom = 0.84;
      this.boatMoving = false;
      return;
    }
    const paused = this.mapOpen || this.victoryOpen || this.dialogue.open;
    if (!paused) {
      this.hour = wrapHour(this.hour + dt * HOURS_PER_SECOND);
      this.stats.seconds += dt;
    }
    this.ambience = getAmbience(this.hour);
    if (this.mapOpen) this.updateQuestTarget();

    const mv = paused ? { x: 0, y: 0, sprint: false } : input.move();
    const len = Math.hypot(mv.x, mv.y);
    const dx = len > 0 ? mv.x / len : 0, dy = len > 0 ? mv.y / len : 0;

    if (this.mounted) {
      this.updateBoat(dt, dx, dy, mv.sprint, len > 0);
    } else {
      this.updateWalker(dt, dx, dy, mv.sprint, len > 0);
      // the moored boat settles
      this.vehicle.vx = lerp(this.vehicle.vx, 0, 1 - Math.exp(-dt * 6));
      this.vehicle.vy = lerp(this.vehicle.vy, 0, 1 - Math.exp(-dt * 6));
      this.boatMoving = false;
    }

    // camera follows with a gentle glide and a little look-ahead
    const tx = this.player.x + this.player.vx * 0.16, ty = this.player.y + this.player.vy * 0.16;
    const k = 1 - Math.exp(-dt * 4.6);
    this.camera.x = lerp(this.camera.x, tx, k);
    this.camera.y = lerp(this.camera.y, ty, k);
    this.camera.zoom = lerp(this.camera.zoom, 1, 1 - Math.exp(-dt * 3));
    if (paused) { this.camera.x = lerp(this.camera.x, this.player.x, k); this.camera.y = lerp(this.camera.y, this.player.y, k); }

    if (!paused) {
      this.updateRegion();
      this.recordLandmark();
      this.updateQuestTarget();
    }
  }

  updateWalker(dt, dx, dy, sprint, moving) {
    const p = this.player;
    const maxSpeed = sprint ? 372 : 218;
    const tx = dx * maxSpeed, ty = dy * maxSpeed;
    const k = 1 - Math.exp(-dt * (moving ? 11 : 13));
    p.vx = lerp(p.vx, tx, k);
    p.vy = lerp(p.vy, ty, k);
    if (Math.abs(p.vx) < 1 && !moving) p.vx = 0;
    if (Math.abs(p.vy) < 1 && !moving) p.vy = 0;
    const r = 11;
    const nx = p.x + p.vx * dt;
    if (canStand(nx, p.y, r)) p.x = nx; else p.vx = 0;
    const ny = p.y + p.vy * dt;
    if (canStand(p.x, ny, r)) p.y = ny; else p.vy = 0;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > 8) {
      const want = Math.atan2(p.vy, p.vx);
      let d = want - p.dir;
      while (d > Math.PI) d -= TAU;
      while (d < -Math.PI) d += TAU;
      p.dir += d * Math.min(1, dt * 14);
      p.step += dt * (sp / 30);
    }
  }

  updateBoat(dt, dx, dy, sprint, moving) {
    const v = this.vehicle;
    const maxSpeed = sprint ? 310 : 212;
    const tx = dx * maxSpeed, ty = dy * maxSpeed;
    const k = 1 - Math.exp(-dt * (moving ? 5.5 : 7));
    v.vx = lerp(v.vx, tx, k);
    v.vy = lerp(v.vy, ty, k);
    if (!moving) { if (Math.abs(v.vx) < 1) v.vx = 0; if (Math.abs(v.vy) < 1) v.vy = 0; }
    const nx = v.x + v.vx * dt;
    if (isBoatWater(nx, v.y)) v.x = nx; else v.vx = 0;
    const ny = v.y + v.vy * dt;
    if (isBoatWater(v.x, ny)) v.y = ny; else v.vy = 0;
    const sp = Math.hypot(v.vx, v.vy);
    if (sp > 10) {
      let want = Math.atan2(v.vy, v.vx);
      let d = want - v.angle;
      while (d > Math.PI) d -= TAU;
      while (d < -Math.PI) d += TAU;
      v.angle += d * Math.min(1, dt * 4.2);
    }
    this.boatMoving = sp > 14;
    this.player.x = v.x; this.player.y = v.y;
    this.player.vx = v.vx; this.player.vy = v.vy;
  }

  updateRegion() {
    const px = this.player.x, py = this.player.y;
    this.region = regionAt(px, py);
  }

  recordLandmark() {
    if (this.screen !== 'play') return;
    const px = this.player.x, py = this.player.y;
    for (const lm of LANDMARKS) {
      if (!lm.main) continue;
      if (Math.hypot(px - lm.x, py - lm.y) < lm.r * 0.72) this.stats.landmarks.add(lm.id);
    }
  }

  updateQuestTarget() {
    if (this.screen !== 'play') { this.questTarget = null; return; }
    if (this.phase === 'meet_elder' || this.phase === 'return') {
      const e = this.npcById('elowen');
      this.questTarget = { x: e.x, y: e.y, label: 'Elder Elowen' };
    } else if (this.phase === 'to_lighthouse') {
      const t = this.npcById('tavian');
      this.questTarget = { x: t.x, y: t.y, label: 'Keeper Tavian' };
    } else if (this.phase === 'gather') {
      const px = this.player.x, py = this.player.y;
      let best = null, bd = Infinity;
      for (const c of CRYSTALS) {
        if (this.collected.has(c.id)) continue;
        if (c.boatOnly && !this.mounted) continue;
        const d = Math.hypot(px - c.x, py - c.y);
        if (d < bd) { bd = d; best = c; }
      }
      this.questTarget = best ? { x: best.x, y: best.y, label: best.name } : null;
    } else {
      this.questTarget = null;
    }
  }

  // ------------------------------------------------------------------ interaction

  findInteractTarget() {
    if (this.mounted) return null;
    const p = this.player;
    let best = null;
    for (const n of NPCS) {
      const d = Math.hypot(p.x - n.x, p.y - n.y);
      if (d < 98) {
        const score = d / 98;
        if (!best || score < best.score) best = { type: 'npc', npc: n, d, score };
      }
    }
    for (const c of CRYSTALS) {
      if (this.collected.has(c.id)) continue;
      const d = Math.hypot(p.x - c.x, p.y - c.y);
      if (d < 68) {
        const score = d / 68;
        if (!best || score < best.score) best = { type: 'crystal', crystal: c, d, score };
      }
    }
    return best;
  }

  prompts() {
    if (this.screen !== 'play' || this.mapOpen || this.victoryOpen || this.dialogue.open) return [];
    const out = [];
    if (this.mounted) {
      const landing = nearestWalkable(this.vehicle.x, this.vehicle.y, 86, 12);
      if (landing) out.push({ key: 'F', text: 'Step ashore', cls: 'gold' });
      else out.push({ key: 'F', text: 'Step ashore', detail: 'row closer to the bank', cls: 'dim' });
      return out;
    }
    const t = this.findInteractTarget();
    if (t) {
      if (t.type === 'npc') out.push({ key: 'E', text: `Talk to ${t.npc.name}`, cls: 'gold' });
      else if (this.crystalsActive) out.push({ key: 'E', text: `Gather ${t.crystal.name}`, cls: 'gold' });
      else out.push({ key: 'E', text: 'Dormant sunstone', detail: 'speak with Elder Elowen first', cls: 'dim' });
    }
    if (Math.hypot(this.player.x - this.vehicle.x, this.player.y - this.vehicle.y) < 100) {
      out.push({ key: 'F', text: 'Board the Petrel', cls: t ? '' : 'gold' });
    }
    return out;
  }

  npcMarker(id) {
    if (this.screen !== 'play' || this.mapOpen || this.victoryOpen) return null;
    if (this.phase === 'meet_elder' && id === 'elowen') return '!';
    if (this.phase === 'to_lighthouse' && id === 'tavian') return '!';
    if (this.phase === 'return' && id === 'elowen') return '!';
    return null;
  }

  interact() {
    if (this.screen !== 'play') return;
    if (this.victoryOpen) { this.dismissVictory(); return; }
    if (this.dialogue.open) { this.advanceDialogue(); return; }
    if (this.mapOpen) return;
    const t = this.findInteractTarget();
    if (!t) return;
    if (t.type === 'npc') {
      this.openDialogue(t.npc);
    } else if (!this.crystalsActive) {
      this.ui.toast('The sunstone sleeps. Speak with Elder Elowen in Emberwick first.', { icon: '☾' });
    } else {
      this.collectCrystal(t.crystal);
    }
  }

  openDialogue(npc) {
    const d = dialogueFor(npc.id, this);
    this.dialogue = { open: true, npcId: npc.id, lines: d.lines, index: 0, effect: d.effect };
    this.stats.keepers.add(npc.id);
    this.player.vx = 0; this.player.vy = 0;
    this.ui.setDialogue(this);
  }

  advanceDialogue() {
    if (!this.dialogue.open) return;
    if (this.dialogue.index < this.dialogue.lines.length - 1) {
      this.dialogue.index++;
      this.ui.setDialogue(this);
      return;
    }
    const effect = this.dialogue.effect;
    const npcId = this.dialogue.npcId;
    this.dialogue = { open: false, npcId: null, lines: [], index: 0, effect: null };
    this.ui.setDialogue(this);
    this.applyEffect(effect, npcId);
  }

  applyEffect(effect, npcId) {
    if (effect === 'accept' && this.phase === 'meet_elder') {
      this.phase = 'gather';
      this.crystalsActive = true;
      this.updateQuestTarget();
      this.ui.toast('Quest accepted — recover 5 sunstone crystals for the beacon.', { icon: '✦', gold: true, life: 4800 });
    } else if (effect === 'send_back' && this.phase === 'to_lighthouse') {
      this.phase = 'return';
      this.beamLevel = 0.84;
      this.updateQuestTarget();
      this.ui.toast('Tavian is kindling the beacon — return to Elder Elowen in Emberwick.', { icon: '✦', gold: true, life: 5200 });
    } else if (effect === 'victory' && this.phase === 'return') {
      this.phase = 'victory';
      this.victoryOpen = true;
      this.beamLevel = 1;
      this.player.vx = 0; this.player.vy = 0;
      this.updateQuestTarget();
      this.ui.showVictory(this, true);
    }
  }

  collectCrystal(c) {
    if (this.collected.has(c.id)) return;
    this.collected.add(c.id);
    this.ui.toast(`Sunstone gathered — ${c.name} (${this.crystalsFound} / 12)`, { icon: '◆', gold: true });
    if (this.phase === 'gather' && this.crystalsFound >= REQUIRED) {
      this.phase = 'to_lighthouse';
      this.ui.toast('Five sunstones sing as one! Carry them to Keeper Tavian at Dawnspire Lighthouse.', { icon: '✦', gold: true, life: 5600 });
    }
    this.updateQuestTarget();
  }

  dismissVictory() {
    if (!this.victoryOpen) return;
    this.victoryOpen = false;
    if (this.phase === 'victory') this.phase = 'free_roam';
    this.ui.showVictory(this, false);
    this.updateQuestTarget();
    this.ui.toast('Free roam — the isle is yours to wander. Hidden sunstones still wait.', { icon: '✦', life: 4400 });
  }

  toggleMap(force) {
    if (this.screen !== 'play' || this.dialogue.open || this.victoryOpen) return;
    const next = force === undefined ? !this.mapOpen : !!force;
    if (next === this.mapOpen) return;
    this.mapOpen = next;
    this.player.vx = 0; this.player.vy = 0;
    this.vehicle.vx = 0; this.vehicle.vy = 0;
    if (this.ui) this.ui.showMap(next);
    if (next) this.updateQuestTarget();
  }

  toggleBoat() {
    if (this.screen !== 'play' || this.mapOpen || this.victoryOpen || this.dialogue.open) return;
    if (this.mounted) {
      const landing = nearestWalkable(this.vehicle.x, this.vehicle.y, 86, 12);
      if (!landing) {
        this.ui.toast('Too deep to step off — row closer to the bank.', { icon: '≈' });
        return;
      }
      this.mounted = false;
      this.player.x = landing.x; this.player.y = landing.y;
      this.player.vx = this.vehicle.vx * 0.25; this.player.vy = this.vehicle.vy * 0.25;
      this.player.dir = this.vehicle.angle;
      this.vehicle.vx = 0; this.vehicle.vy = 0;
      this.boatMoving = false;
      this.updateRegion();
      this.updateQuestTarget();
      this.ui.toast('Ashore — the Petrel waits where you left her.', { icon: '⚓' });
    } else {
      if (Math.hypot(this.player.x - this.vehicle.x, this.player.y - this.vehicle.y) > 100) return;
      this.mounted = true;
      this.player.vx = 0; this.player.vy = 0;
      this.vehicle.vx = 0; this.vehicle.vy = 0;
      this.player.x = this.vehicle.x; this.player.y = this.vehicle.y;
      this.updateRegion();
      this.updateQuestTarget();
      this.ui.toast('You board the Petrel — WASD to row, F to step ashore.', { icon: '⛵' });
    }
  }

  // ------------------------------------------------------------------ debug bridge API

  teleport(x, y) {
    if (this.screen !== 'play' || this.mounted) return false;
    const px = Number(x), py = Number(y);
    if (!Number.isFinite(px) || !Number.isFinite(py)) return false;
    const p = nearestWalkable(px, py, 420, 11);
    if (!p) return false;
    this.player.x = p.x; this.player.y = p.y;
    this.player.vx = 0; this.player.vy = 0;
    this.camera.x = p.x; this.camera.y = p.y;
    this.updateRegion();
    this.recordLandmark();
    this.updateQuestTarget();
    return true;
  }

  setTime(hours) {
    const h = Number(hours);
    if (!Number.isFinite(h)) return;
    this.hour = wrapHour(h);
    this.ambience = getAmbience(this.hour);
  }

  getState() {
    return {
      phase: this.phase,
      crystalsFound: this.crystalsFound,
      required: REQUIRED,
      player: { x: round2(this.player.x), y: round2(this.player.y), onFoot: !this.mounted },
      mounted: this.mounted,
      vehicle: { x: round2(this.vehicle.x), y: round2(this.vehicle.y) },
      hour: Math.round(this.hour * 1000) / 1000,
      period: periodOf(this.hour),
      mapOpen: this.mapOpen,
      victoryOpen: this.victoryOpen,
      dialogue: { open: this.dialogue.open, npcId: this.dialogue.npcId },
      npcs: NPCS.map((n) => ({ id: n.id, name: n.name, x: n.x, y: n.y })),
      crystals: CRYSTALS.map((c) => ({ id: c.id, x: c.x, y: c.y, collected: this.collected.has(c.id) })),
      screen: this.screen,
      region: this.region,
      objective: this.quest.objective,
      crystalsActive: this.crystalsActive,
      interactTarget: (() => { const t = this.findInteractTarget(); return t ? (t.type === 'npc' ? 'npc:' + t.npc.id : 'crystal:' + t.crystal.id) : null; })(),
    };
  }
}
