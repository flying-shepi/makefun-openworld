// ui.js — the DOM layer: title screen, HUD, dialogue card, toasts, prompts, victory overlay and minimap host.
import { formatHour, formatDuration, periodOf } from './core.js';

const $ = (id) => document.getElementById(id);

export class UI {
  constructor(game, renderer, mapView) {
    this.game = game;
    this.renderer = renderer;
    this.mapView = mapView;
    this.el = {
      hud: $('hud'), title: $('title-screen'), startBtn: $('start-btn'),
      region: $('region-name'), pill: $('quest-phase-pill'), objective: $('quest-objective'),
      beaconPips: $('beacon-pips'), crystalPips: $('crystal-pips'), beaconCount: $('beacon-count'), crystalCount: $('crystal-count'),
      clockIcon: $('clock-icon'), clockPeriod: $('clock-period'), clockTime: $('clock-time'), clockFill: $('clock-fill'),
      minimap: $('minimap'), prompt: $('prompt-area'), toasts: $('toasts'),
      dialogue: $('dialogue'), dlgPortrait: $('dlg-portrait'), dlgName: $('dlg-name'), dlgRole: $('dlg-role'),
      dlgText: $('dlg-text'), dlgDots: $('dlg-dots'), dlgNext: $('dlg-next'),
      mapOverlay: $('map-overlay'), chart: $('chart'),
      victory: $('victory'), victoryArt: $('victory-art'), victoryBtn: $('victory-btn'),
      vsCrystals: $('vs-crystals'), vsTime: $('vs-time'), vsPlaces: $('vs-places'), vsKeepers: $('vs-keepers'),
      scene: $('scene'),
    };
    this.beaconPips = [];
    this.crystalPips = [];
    for (let i = 0; i < 5; i++) {
      const s = document.createElement('span');
      s.className = 'pip pip-beacon';
      this.el.beaconPips.appendChild(s);
      this.beaconPips.push(s);
    }
    for (let i = 0; i < 12; i++) {
      const s = document.createElement('span');
      s.className = 'pip pip-crystal' + (i < 5 ? ' extra' : '');
      this.el.crystalPips.appendChild(s);
      this.crystalPips.push(s);
    }
    this.lastPrompt = '';
    this.lastPips = { n: -1, phase: '' };
    this.el.startBtn.addEventListener('click', () => game.startGame());
    this.el.dlgNext.addEventListener('click', () => game.advanceDialogue());
    this.el.victoryBtn.addEventListener('click', () => game.dismissVictory());
    this.el.dialogue.addEventListener('click', (e) => { if (e.target === this.el.dialogue) game.advanceDialogue(); });
    this.el.victoryArt.width = 560; this.el.victoryArt.height = 180;
    this.victoryArtDrawn = false;
    this.buildControls();
  }

  buildControls() {
    const tip = document.createElement('div');
    tip.className = 'toast';
    tip.style.cssText = 'position:absolute;left:0;bottom:0;opacity:0;pointer-events:none';
    tip.textContent = 'x';
  }

  setScreen(screen, game) {
    const title = screen === 'title';
    this.el.title.classList.toggle('hidden', !title);
    this.el.hud.classList.toggle('hidden', title);
    if (!title) this.sync(game, 0, true);
  }

  sync(game, time, force) {
    const el = this.el;
    // quest card
    el.region.textContent = game.region;
    if (force || this.lastPips.phase !== game.phase) {
      el.pill.textContent = game.quest.pill;
      el.objective.textContent = game.quest.objective;
      this.lastPips.phase = game.phase;
    } else if (this.lastObjective !== game.quest.objective) {
      el.objective.textContent = game.quest.objective;
    }
    this.lastObjective = game.quest.objective;
    const n = game.crystalsFound;
    if (force || this.lastPips.n !== n) {
      el.beaconCount.textContent = `${Math.min(5, n)} / 5`;
      el.crystalCount.textContent = `${n} / 12`;
      for (let i = 0; i < 5; i++) this.beaconPips[i].classList.toggle('on', i < n);
      for (let i = 0; i < 12; i++) this.crystalPips[i].classList.toggle('on', i < n);
      this.lastPips.n = n;
    }
    // clock
    const per = periodOf(game.hour);
    el.clockPeriod.textContent = per;
    el.clockTime.textContent = formatHour(game.hour);
    const icons = { Dawn: '◒', Day: '☀', Dusk: '◓', Night: '☾' };
    if (this.lastIcon !== per) {
      el.clockIcon.textContent = icons[per];
      el.clockIcon.classList.toggle('night', per === 'Night' || per === 'Dusk');
      this.lastIcon = per;
    }
    el.clockFill.style.width = `${(game.hour / 24) * 100}%`;
    // prompts
    const prompts = game.prompts();
    const key = prompts.map((p) => `${p.key}|${p.text}|${p.detail || ''}|${p.cls || ''}`).join('||');
    if (key !== this.lastPrompt) {
      this.lastPrompt = key;
      el.prompt.innerHTML = '';
      for (const p of prompts) {
        const d = document.createElement('div');
        d.className = 'prompt' + (p.cls ? ' ' + p.cls : '');
        const k = document.createElement('kbd'); k.textContent = p.key;
        const t = document.createElement('span'); t.textContent = p.text;
        d.appendChild(k); d.appendChild(t);
        if (p.detail) { const dd = document.createElement('span'); dd.className = 'prompt-detail'; dd.textContent = p.detail; d.appendChild(dd); }
        el.prompt.appendChild(d);
      }
    }
    // minimap
    if (this.mapView) this.mapView.drawMinimap(el.minimap, game, time);
  }

  setDialogue(game) {
    const el = this.el;
    const d = game.dialogue;
    if (!d.open) {
      el.dialogue.classList.add('hidden');
      return;
    }
    const npc = game.npcById(d.npcId);
    if (this.portraitFor !== d.npcId) {
      this.portraitFor = d.npcId;
      this.renderer.drawPortrait(el.dlgPortrait, npc);
    }
    el.dialogue.classList.remove('hidden');
    el.dlgName.textContent = npc.name;
    el.dlgRole.textContent = npc.role;
    el.dlgText.textContent = d.lines[d.index];
    el.dlgDots.innerHTML = '';
    for (let i = 0; i < d.lines.length; i++) {
      const dot = document.createElement('i');
      if (i === d.index) dot.className = 'on';
      el.dlgDots.appendChild(dot);
    }
    el.dlgNext.innerHTML = (d.index >= d.lines.length - 1 ? 'Close ' : 'Continue ') + '<kbd>E</kbd>';
  }

  showMap(open) {
    this.el.mapOverlay.classList.toggle('hidden', !open);
  }

  showVictory(game, open) {
    const el = this.el;
    el.victory.classList.toggle('hidden', !open);
    if (open) {
      if (!this.victoryArtDrawn) { this.renderer.drawVictoryArt(el.victoryArt); this.victoryArtDrawn = true; }
      el.vsCrystals.textContent = `${game.crystalsFound} / 12`;
      el.vsTime.textContent = formatDuration(game.stats.seconds);
      el.vsPlaces.textContent = `${Math.min(6, game.stats.landmarks.size)} / 6`;
      el.vsKeepers.textContent = `${Math.min(5, game.stats.keepers.size)} / 5`;
    }
  }

  toast(text, opts = {}) {
    const el = this.el;
    while (el.toasts.children.length >= 4) el.toasts.removeChild(el.toasts.firstChild);
    const d = document.createElement('div');
    d.className = 'toast' + (opts.gold ? ' gold' : '');
    const ic = document.createElement('span'); ic.className = 't-ic'; ic.textContent = opts.icon || '✦';
    const t = document.createElement('span'); t.textContent = text;
    d.appendChild(ic); d.appendChild(t);
    el.toasts.appendChild(d);
    const life = opts.life || 4200;
    setTimeout(() => d.classList.add('out'), life);
    setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, life + 550);
  }
}
