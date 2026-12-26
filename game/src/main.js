// main.js — boot, input, the animation loop, screenshot presets and the window.__aureliaDebug bridge.
import { MapView } from './map.js';
import { Renderer } from './renderer.js';
import { UI } from './ui.js';
import { Game } from './game.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const sceneCanvas = document.getElementById('scene');
const chartCanvas = document.getElementById('chart');
const renderer = new Renderer(sceneCanvas);
const mapView = new MapView();
const game = new Game();
const ui = new UI(game, renderer, mapView);
game.ui = ui;

// ------------------------------------------------------------------ keyboard
const keys = new Set();
const MOVE_CODES = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);
const SWALLOW = new Set([...MOVE_CODES, 'Space', 'Enter', 'Tab', 'KeyE', 'KeyF', 'KeyM']);

const input = {
  move() {
    const x = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    const y = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
    const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    return { x, y, sprint };
  },
};

window.addEventListener('keydown', (ev) => {
  if (SWALLOW.has(ev.code) || ev.code === 'Escape') ev.preventDefault();
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (MOVE_CODES.has(ev.code)) keys.add(ev.code);
  if (ev.repeat) return;
  switch (ev.code) {
    case 'Enter':
    case 'Space':
      if (game.screen === 'title') game.startGame();
      else if (game.victoryOpen) game.dismissVictory();
      else if (game.dialogue.open) game.advanceDialogue();
      else if (game.mapOpen) game.toggleMap(false);
      break;
    case 'KeyE':
      if (game.screen === 'play') {
        if (game.victoryOpen) game.dismissVictory();
        else if (game.dialogue.open) game.advanceDialogue();
        else if (!game.mapOpen) game.interact();
      }
      break;
    case 'KeyF':
      if (game.screen === 'play') game.toggleBoat();
      break;
    case 'KeyM':
    case 'Tab':
      if (game.screen === 'play') game.toggleMap();
      break;
    case 'Escape':
      if (game.mapOpen) game.toggleMap(false);
      break;
    default:
      break;
  }
});

window.addEventListener('keyup', (ev) => {
  keys.delete(ev.code);
});
window.addEventListener('blur', () => keys.clear());

window.addEventListener('resize', () => renderer.resize());

// ------------------------------------------------------------------ start & presets
renderer.init();
if (shot === 'play' || shot === 'coast' || shot === 'map') game.applyPreset(shot);
else game.applyPreset('title');

// ------------------------------------------------------------------ loop
let last = performance.now();
let clock = 0;
let uiClock = 0;
let firstFrame = true;

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  clock += dt;
  game.update(dt, input);
  renderer.render(game, clock);
  if (game.screen === 'play') {
    uiClock += dt;
    if (uiClock >= 0.05 || firstFrame) {
      uiClock = 0;
      ui.sync(game, clock, false);
    }
    if (game.mapOpen) mapView.drawChart(chartCanvas, game, clock);
  }
  firstFrame = false;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ------------------------------------------------------------------ debug bridge (QA + lead review)
window.__aureliaDebug = {
  ready: true,
  getState() { return game.getState(); },
  teleport(x, y) { return game.teleport(x, y); },
  setTime(hours) { game.setTime(hours); },
  toggleMap() { game.toggleMap(); },
  interactTarget() { const t = game.findInteractTarget(); return t ? (t.type === 'npc' ? 'npc:' + t.npc.id : 'crystal:' + t.crystal.id) : null; },
  presets: ['title', 'play', 'coast', 'map'],
  _renderer: renderer,
  _game: game,
  _mapView: mapView,
};
