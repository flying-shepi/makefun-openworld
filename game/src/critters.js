// critters.js – ES module for Tidewater Vale
// Integration: initCritters(state) after reset, updateCritters(state,dt) in play loop, drawCritters(ctx,state,camera) after scene draw.
// Controls: Space or J to swing (once per press).

// ----- utilities -------------------------------------------------
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
const dist = (x1, y1, x2, y2) => {
  const dx = x2 - x1, dy = y2 - y1; return Math.hypot(dx, dy);
};
const norm = (dx, dy) => {
  const d = Math.hypot(dx, dy) || 1; return [dx / d, dy / d];
};
let activeState = null;
let keyInit = false;

// ----- message helper --------------------------------------------
function setMsg(s) {
  const st = activeState; if (!st) return;
  st.message = s; st.messageUntil = st.elapsed + 3.5;
}

// ----- init -------------------------------------------------------
export function initCritters(state) {
  state.critters = {
    sprites: [], codex: [], particles: [], floaters: [], swingQueued: false,
    swingCd: 0, swingTm: 0, invuln: 0, codexSet: new Set(), bannerTm: 0
  };
  const homes = [
    [560, 1860], [1620, 1120], [1920, 1400], [1100, 650],
    [2450, 1500], [700, 350], [3150, 420], [1500, 2080]
  ];
  homes.forEach((h, i) => {
    const speed = rand(165, 190);
    state.critters.sprites.push({
      id: i, home: h, x: h[0], y: h[1], dir: 1, target: h.slice(),
      wanderTm: rand(2, 4), chase: false, speed, stun: 0,
      scale: 1, fade: 1, respawn: 0, phase: rand(0, Math.PI * 2)
    });
  });
  const codexInfo = [
    {name: "Azure Cap",      pos: [1620, 1170], col: "#00ffff"},
    {name: "Coral Shell",    pos: [1900, 1430], col: "#ff7f50"},
    {name: "Verdant Cap",    pos: [680, 1820],  col: "#7fff00"},
    {name: "Violet Shell",   pos: [1180, 720],  col: "#ee82ee"},
    {name: "Amber Cap",      pos: [2380, 1430], col: "#ffbf00"},
    {name: "Magenta Shell",  pos: [3080, 500],  col: "#ff00ff"}
  ];
  codexInfo.forEach((c, i) => {
    state.critters.codex.push({id: i, name: c.name, pos: c.pos, col: c.col, rad: 42});
  });
  // key listener registration (once)
  if (typeof window !== "undefined" && !keyInit) {
    window.addEventListener("keydown", e => {
      if (e.repeat) return;
      if (e.code === "Space" || e.code === "KeyJ") {
        if (!activeState) return;
        const mode = activeState.mode;
        if (mode && mode !== "play") return;
        if (e.code === "Space") e.preventDefault();
        activeState.critters.swingQueued = true;
      }
    });
    keyInit = true;
  }
}

// ----- particle & floater spawners ---------------------------------
function spawnParticle(st, x, y, col) {
  const a = st.critters.particles;
  if (a.length >= 240) a.shift();
  const ang = rand(0, Math.PI * 2);
  a.push({
    x, y, vx: Math.cos(ang) * rand(20, 80), vy: Math.sin(ang) * rand(20, 80),
    life: rand(0.6, 1.2), size: rand(2, 5), col
  });
}
function spawnFloat(st, x, y, txt, col) {
  const a = st.critters.floaters;
  if (a.length >= 240) a.shift();
  a.push({
    x, y, vy: -30, life: 1.2, txt, col, alpha: 1
  });
}

// ----- update -----------------------------------------------------
export function updateCritters(state, dt) {
  if (!state.critters) initCritters(state);
  activeState = state;
  const cr = state.critters, p = state.player;
  cr.swingCd = Math.max(0, cr.swingCd - dt);
  cr.swingTm = Math.max(0, cr.swingTm - dt);
  cr.invuln = Math.max(0, cr.invuln - dt);
  // swing handling
  if (cr.swingQueued) {
    cr.swingQueued = false;
    if (cr.swingCd <= 0) {
      cr.swingCd = 0.45; cr.swingTm = 0.22;
      // hit test
      cr.sprites.forEach(s => {
        if (s.respawn > 0 || s.stun > 0) return;
        const d = dist(p.x, p.y, s.x, s.y);
        const rel = (s.x - p.x) * p.dir;
        if (d < 105 && rel > -25) {
          state.score = (state.score || 0) + 75;
          spawnFloat(state, s.x, s.y, "+75", "#ffd700");
          for (let i = 0; i < 12; i++) spawnParticle(state, s.x, s.y, "#ffefc1");
          setMsg("Gloom dispersed! +75");
          s.respawn = 8; s.scale = 0; s.fade = 0;
        }
      });
    }
  }
  // sprites AI
  cr.sprites.forEach(s => {
    if (s.respawn > 0) {
      s.respawn = Math.max(0, s.respawn - dt);
      if (s.respawn === 0) {
        s.x = s.home[0]; s.y = s.home[1];
        s.scale = 0; s.fade = 0;
      }
      return;
    }
    if (s.stun > 0) { s.stun = Math.max(0, s.stun - dt); return; }
    // chase logic
    const dP = dist(p.x, p.y, s.x, s.y);
    if (!s.chase && dP < 300) { s.chase = true; }
    if (s.chase && dP > 460) { s.chase = false; }
    // target update
    if (!s.chase) {
      s.wanderTm -= dt;
      if (s.wanderTm <= 0) {
        const rad = 260;
        s.target = [
          s.home[0] + rand(-rad, rad),
          s.home[1] + rand(-rad, rad)
        ];
        s.wanderTm = rand(2, 4);
      }
    } else {
      s.target = [p.x, p.y];
    }
    // move toward target
    const [dx, dy] = norm(s.target[0] - s.x, s.target[1] - s.y);
    const spd = s.chase ? s.speed : 70;
    s.x += dx * spd * dt;
    s.y += dy * spd * dt;
    s.dir = dx >= 0 ? 1 : -1;
    // bobbing scale (for visual only)
    // separation
    cr.sprites.forEach(o => {
      if (o.id === s.id || o.respawn > 0) return;
      const d = dist(s.x, s.y, o.x, o.y);
      if (d < 56 && d > 0) {
        const push = (56 - d) * 0.5;
        const [px, py] = norm(s.x - o.x, s.y - o.y);
        s.x += px * push * dt;
        s.y += py * push * dt;
        o.x -= px * push * dt;
        o.y -= py * push * dt;
      }
    });
    // fade/scale in after respawn
    if (s.scale < 1) s.scale = Math.min(1, s.scale + dt * 2);
    if (s.fade < 1) s.fade = Math.min(1, s.fade + dt * 2);
  });
  // codex collection
  cr.codex.forEach(c => {
    if (cr.codexSet.has(c.id)) return;
    if (dist(p.x, p.y, c.pos[0], c.pos[1]) < 42) {
      cr.codexSet.add(c.id);
      state.score = (state.score || 0) + 60;
      spawnFloat(state, c.pos[0], c.pos[1], "+60", "#ffd700");
      for (let i = 0; i < 10; i++) spawnParticle(state, c.pos[0], c.pos[1], c.col);
      setMsg("Codex: " + c.name + " (" + cr.codexSet.size + "/6)");
      if (cr.codexSet.size === 6) cr.bannerTm = 5;
    }
  });
  // particles update
  cr.particles.forEach(p => {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.93; p.vy *= 0.93;
    p.life -= dt;
  });
  cr.particles = cr.particles.filter(p => p.life > 0);
  // floaters update
  cr.floaters.forEach(f => {
    f.y += f.vy * dt; f.life -= dt;
    f.alpha = f.life / 1.2;
  });
  cr.floaters = cr.floaters.filter(f => f.life > 0);
  // player‑sprite collision
  if (cr.invuln <= 0) {
    cr.sprites.forEach(s => {
      if (s.respawn > 0 || s.stun > 0) return;
      if (dist(p.x, p.y, s.x, s.y) < 42) {
        state.score = (state.score || 0) - 30;
        state.score = Math.max(0, state.score);
        const [nx, ny] = norm(p.x - s.x, p.y - s.y);
        p.x = clamp(p.x + nx * 90, 30, 3570);
        p.y = clamp(p.y + ny * 90, 30, 2570);
        cr.invuln = 1.4;
        s.stun = 0.8;
        s.x -= nx * 70;
        s.y -= ny * 70;
        setMsg("A gloom sprite bumps you! -30");
      }
    });
  }
  // banner timer
  cr.bannerTm = Math.max(0, cr.bannerTm - dt);
}

// ----- draw -------------------------------------------------------
export function drawCritters(ctx, state, camera) {
  if (!state.critters) initCritters(state);
  activeState = state;
  const cr = state.critters, p = state.player;
  const cam = camera || state.camera || {x: 0, y: 0};
  const offX = -cam.x, offY = -cam.y;
  // ambient sparkles (deterministic)
  ctx.save();
  ctx.fillStyle = "#cfd8ff";
  for (let i = 0; i < 30; i++) {
    const phase = i * 0.21;
    const sx = (Math.sin(state.elapsed * 0.7 + phase) * 200) + 640;
    const sy = (Math.cos(state.elapsed * 0.5 + phase) * 150) + 360;
    ctx.globalAlpha = 0.4 + 0.2 * Math.sin(state.elapsed * 3 + phase);
    ctx.fillRect(sx + offX, sy + offY, 2, 2);
  }
  ctx.restore();
  // draw sprites
  cr.sprites.forEach(s => {
    if (s.respawn > 0) return;
    const sx = s.x + offX, sy = s.y + offY;
    if (sx < -160 || sy < -160 || sx > 1440 || sy > 880) return;
    const bob = Math.sin(state.elapsed * 2 + s.phase) * 4;
    ctx.save();
    ctx.translate(sx, sy + bob);
    ctx.scale(s.dir * s.scale * 0.55, s.scale * 0.55);
    ctx.globalAlpha = s.fade;
    // shadow
    ctx.fillStyle = "rgba(0,0,0,0.2)";
    ctx.beginPath(); ctx.ellipse(0, 12, 30, 10, 0, 0, Math.PI * 2); ctx.fill();
    // body base
    const grad = ctx.createRadialGradient(0, -20, 0, 0, -20, 30);
    grad.addColorStop(0, "#3e001f");
    grad.addColorStop(1, "#1a0010");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(-30, 0); ctx.bezierCurveTo(-30, -40, -15, -70, 0, -70);
    ctx.bezierCurveTo(15, -70, 30, -40, 30, 0); ctx.lineTo(30, 20);
    ctx.quadraticCurveTo(15, 35, 0, 30); ctx.quadraticCurveTo(-15, 35, -30, 20); ctx.closePath();
    ctx.fill();
    // eyes
    ctx.fillStyle = "#00ffff";
    ctx.beginPath(); ctx.arc(-10, -35, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffbf00";
    ctx.beginPath(); ctx.arc(10, -35, 6, 0, Math.PI * 2); ctx.fill();
    // pupils toward player
    const [px, py] = norm(p.x - s.x, p.y - s.y);
    ctx.fillStyle = "#000";
    ctx.beginPath(); ctx.arc(-10 + px * 2, -35 + py * 2, 2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(10 + px * 2, -35 + py * 2, 2, 0, Math.PI * 2); ctx.fill();
    // stunned stars
    if (s.stun > 0) {
      ctx.fillStyle = "#fff";
      for (let i = 0; i < 3; i++) {
        ctx.save(); ctx.rotate(state.elapsed * 5 + i);
        ctx.beginPath(); ctx.moveTo(0, -45); ctx.lineTo(-4, -35); ctx.lineTo(4, -35); ctx.closePath();
        ctx.fill(); ctx.restore();
      }
    }
    ctx.restore();
  });
  // draw codex items (if not collected)
  cr.codex.forEach(c => {
    if (cr.codexSet.has(c.id)) return;
    const sx = c.pos[0] + offX, sy = c.pos[1] + offY;
    if (sx < -160 || sy < -160 || sx > 1440 || sy > 880) return;
    const bob = Math.sin(state.elapsed * 2 + c.id) * 5;
    ctx.save(); ctx.translate(sx, sy + bob);
    ctx.fillStyle = c.col;
    if (c.id % 2 === 0) { // mushroom
      ctx.beginPath(); ctx.moveTo(-20, 0); ctx.quadraticCurveTo(0, -30, 20, 0);
      ctx.lineTo(15, 30); ctx.lineTo(-15, 30); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(0, -10, 12, 0, Math.PI * 2); ctx.fill();
    } else { // shell
      ctx.beginPath(); ctx.ellipse(0, 0, 22, 16, Math.PI / 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2; ctx.stroke();
    }
    // name label if player close
    if (dist(p.x, p.y, c.pos[0], c.pos[1]) < 200) {
      ctx.font = '12px "Trebuchet MS",system-ui,sans-serif';
      ctx.textAlign = "center"; ctx.textBaseline = "bottom";
      ctx.fillStyle = "#fff7df";
      ctx.strokeStyle = "#000"; ctx.lineWidth = 2;
      ctx.strokeText(c.name, 0, -30);
      ctx.fillText(c.name, 0, -30);
    }
    ctx.restore();
  });
  // particles
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  cr.particles.forEach(p => {
    ctx.fillStyle = p.col;
    ctx.globalAlpha = p.life / 1.2;
    ctx.beginPath(); ctx.arc(p.x + offX, p.y + offY, p.size, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
  // floaters
  cr.floaters.forEach(f => {
    ctx.save();
    ctx.font = '14px "Trebuchet MS",system-ui,sans-serif';
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = f.col; ctx.globalAlpha = f.alpha;
    ctx.fillText(f.txt, f.x + offX, f.y + offY);
    ctx.restore();
  });
  // player shield (invuln)
  if (cr.invuln > 0) {
    ctx.save(); ctx.globalAlpha = 0.5;
    ctx.strokeStyle = "#00ffff"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(p.x + offX, p.y + offY, 48, 0, Math.PI * 2);
    ctx.stroke(); ctx.restore();
  }
  // swing visual
  if (cr.swingTm > 0) {
    const a = Math.PI / 6 * p.dir;
    ctx.save(); ctx.translate(p.x + offX, p.y + offY);
    ctx.rotate(a);
    ctx.strokeStyle = "#ffefc1"; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, 0, 40, Math.PI, Math.PI * 2);
    ctx.stroke();
    // sparks
    for (let i = 0; i < 6; i++) {
      const ang = rand(-0.5, 0.5);
      ctx.save(); ctx.rotate(ang);
      ctx.beginPath(); ctx.moveTo(40, 0); ctx.lineTo(55, -5);
      ctx.stroke(); ctx.restore();
    }
    ctx.restore();
  }
  // HUD panel
  ctx.save(); ctx.globalAlpha = 0.9;
  ctx.fillStyle = "#1a0010"; ctx.strokeStyle = "#5c1e5c";
  ctx.lineWidth = 2; ctx.beginPath();
  ctx.roundRect(12, 612, 190, 96, 8); ctx.fill(); ctx.stroke();
  // codex slots
  cr.codex.forEach((c, i) => {
    ctx.fillStyle = cr.codexSet.has(c.id) ? c.col : "#555";
    ctx.beginPath(); ctx.arc(30 + i * 26, 640, 8, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.font = '14px "Trebuchet MS",system-ui,sans-serif';
  ctx.fillStyle = "#fff7df"; ctx.textAlign = "left";
  ctx.fillText("Vale Codex " + cr.codexSet.size + "/6", 12, 680);
  ctx.fillText("Space/J: swing", 12, 700);
  ctx.restore();
  // banner on completion
  if (cr.bannerTm > 0) {
    const a = cr.bannerTm / 5;
    const y = 24 + (1 - a) * 30;
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = "#1a0010"; ctx.strokeStyle = "#ffd700";
    ctx.lineWidth = 3; ctx.beginPath();
    ctx.roundRect(370, y, 540, 92, 12); ctx.fill(); ctx.stroke();
    ctx.font = '28px "Trebuchet MS",system-ui,sans-serif';
    ctx.fillStyle = "#ffd700"; ctx.textAlign = "center";
    ctx.fillText("🏆 Vale Codex Complete!", 640, y + 40);
    ctx.font = '16px "Trebuchet MS",system-ui,sans-serif';
    ctx.fillText("All codex entries collected", 640, y + 68);
    ctx.restore();
  }
}
