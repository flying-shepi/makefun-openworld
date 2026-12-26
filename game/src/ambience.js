// ambience.js — PART 1 of 2
// Tidewater Vale ambience layer. Exports (added in part 2):
//   drawAmbienceBack(ctx,state,camera,W,H)  — draw after terrain/water, before entities
//   drawAmbienceFront(ctx,state,camera,W,H) — draw after entities, before HUD
//   drawAmbience(ctx,state,camera,W,H)      — convenience: back+front in one call
// Part 1 implements: helpers, drawMist, drawCloudShadows, drawWaterGlints.

const TAU = Math.PI * 2;
const WORLD_W = 3600, WORLD_H = 2600;
const LAKE = { x: 1500, y: 2150, rx: 520, ry: 300 };
const RIVER = [[2600,0],[2400,400],[2150,800],[2000,1000],[1850,1200],[1700,1950]];
const FOG_CREAM = '255,247,223';
const FOG_BLUE  = '214,228,238';

// Deterministic hash2 -> 0..1
function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

// Darkness 0..1 from timeOfDay (0.32 start, dark grows after 0.45)
function darkness(state) {
  const t = state.timeOfDay;
  if (t <= 0.45) return 0;
  return clamp01((t - 0.45) / 0.30);
}

// Soft radial-gradient blob (world coords already transformed by caller or screen coords)
function softBlob(ctx, x, y, rx, ry, r, g, b, alpha) {
  if (alpha <= 0.001 || rx <= 0 || ry <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  grad.addColorStop(0,   'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')');
  grad.addColorStop(0.55,'rgba(' + r + ',' + g + ',' + b + ',' + (alpha * 0.55) + ')');
  grad.addColorStop(1,   'rgba(' + r + ',' + g + ',' + b + ',0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 1. Distant mist bands + far mountain silhouettes (screen-space parallax)
// ---------------------------------------------------------------------------
function drawMist(ctx, state, camera, W, H) {
  const d = darkness(state);
  // Stronger toward north (camera.y small) and at dusk
  const north = 1 - clamp01(camera.y / 900);
  const strength = clamp01(0.30 + north * 0.45 + d * 0.35);
  if (strength <= 0.02) return;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';

  // Far mountain silhouettes peeking above top fog band when camera.y < 500
  if (camera.y < 500) {
    const fade = 1 - clamp01(camera.y / 500);
    const par = camera.x * 0.18; // slower than camera
    ctx.fillStyle = 'rgba(126,150,168,' + (0.22 * fade * (0.6 + d * 0.4)) + ')';
    ctx.beginPath();
    const baseY = 92;
    ctx.moveTo(0, baseY);
    const step = 64;
    for (let sx = 0; sx <= W + step; sx += step) {
      const k = Math.floor((sx + par) / step);
      const hgt = 34 + hash2(k, 7) * 58 + hash2(k >> 1, 13) * 26;
      ctx.lineTo(sx, baseY - hgt * fade);
    }
    ctx.lineTo(W, baseY);
    ctx.closePath();
    ctx.fill();
  }

  // Three slow-drifting horizontal fog bands
  for (let i = 0; i < 3; i++) {
    const t = state.elapsed;
    const y = 40 + i * 74 + Math.sin(t * 0.11 + i * 1.7) * 14;
    const drift = Math.sin(t * 0.07 + i * 2.1) * 90 + Math.cos(t * 0.045 + i) * 50;
    const bandH = 92 + i * 26;
    const a = strength * (0.16 - i * 0.028);
    if (a <= 0.004) continue;
    const g = ctx.createLinearGradient(0, y - bandH * 0.5, 0, y + bandH * 0.5);
    const col = i === 1 ? FOG_BLUE : FOG_CREAM;
    g.addColorStop(0,    'rgba(' + col + ',0)');
    g.addColorStop(0.35, 'rgba(' + col + ',' + a + ')');
    g.addColorStop(0.62, 'rgba(' + col + ',' + (a * 0.8) + ')');
    g.addColorStop(1,    'rgba(' + col + ',0)');
    ctx.fillStyle = g;
    ctx.fillRect(drift - 200, y - bandH * 0.5, W + 400, bandH);
    // second offset puff for softness
    ctx.fillRect(-drift * 0.6 - 150, y - bandH * 0.38 + 12, W + 300, bandH * 0.76);
  }

  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 2. Large soft cloud shadows drifting over world ground
// ---------------------------------------------------------------------------
function drawCloudShadows(ctx, state, camera, W, H) {
  const day = 1 - darkness(state);
  if (day <= 0.03) return;
  const t = state.elapsed;

  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  for (let i = 0; i < 6; i++) {
    const seed = i * 97 + 11;
    const speed = 12 + hash2(seed, 3) * 16;
    const bx = (hash2(seed, 1) * WORLD_W + t * speed) % (WORLD_W + 900) - 450;
    const by = hash2(seed, 2) * WORLD_H + Math.sin(t * 0.05 + i * 1.3) * 40;
    const rx = 260 + hash2(seed, 4) * 220;
    const ry = rx * (0.45 + hash2(seed, 5) * 0.2);
    // cull off-screen
    if (bx + rx < camera.x - 50 || bx - rx > camera.x + W + 50) continue;
    if (by + ry < camera.y - 50 || by - ry > camera.y + H + 50) continue;
    const alpha = (0.10 + hash2(seed, 6) * 0.06) * day;
    // multiply with a mid-gray tint produces soft darkening; use softBlob in world space
    softBlob(ctx, bx, by, rx, ry, 58, 88, 78, alpha);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 3. Water glints: star sparkles + shimmer strokes on lake & river
// ---------------------------------------------------------------------------
function drawWaterGlints(ctx, state, camera, W, H) {
  const d = darkness(state);
  const t = state.elapsed;
  // Warm gold at dusk, pale white by day
  const dusk = clamp01((state.timeOfDay - 0.34) / 0.24);
  const col = dusk > 0.4 ? '255,226,150' : '246,252,255';
  const vis = 1 - d * 0.55;
  if (vis <= 0.05) return;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';

  const camL = camera.x - 20, camR = camera.x + W + 20;
  const camT = camera.y - 20, camB = camera.y + H + 20;

  // --- Lake glints ---
  const N = 90;
  for (let i = 0; i < N; i++) {
    const a = hash2(i, 201) * TAU;
    const rr = Math.sqrt(hash2(i, 202)) * 0.94;
    const wx = LAKE.x + Math.cos(a) * rr * LAKE.rx;
    const wy = LAKE.y + Math.sin(a) * rr * LAKE.ry;
    if (wx < camL || wx > camR || wy < camT || wy > camB) continue;
    const tw = 0.5 + 0.5 * Math.sin(t * (1.1 + hash2(i, 203) * 1.6) + hash2(i, 204) * TAU);
    const alpha = (0.25 + tw * 0.55) * vis;
    if (alpha < 0.06) continue;
    const size = 1.2 + hash2(i, 205) * 2.6 * (0.6 + tw * 0.6);
    ctx.fillStyle = 'rgba(' + col + ',' + alpha + ')';
    if (i % 3 === 0) {
      // horizontal shimmer stroke
      const len = 6 + hash2(i, 206) * 14;
      ctx.fillRect(wx - len * 0.5, wy, len, 1.1);
    } else {
      // 4-point star glint
      ctx.beginPath();
      ctx.moveTo(wx, wy - size);
      ctx.lineTo(wx + size * 0.32, wy - size * 0.32);
      ctx.lineTo(wx + size, wy);
      ctx.lineTo(wx + size * 0.32, wy + size * 0.32);
      ctx.lineTo(wx, wy + size);
      ctx.lineTo(wx - size * 0.32, wy + size * 0.32);
      ctx.lineTo(wx - size, wy);
      ctx.lineTo(wx - size * 0.32, wy - size * 0.32);
      ctx.closePath();
      ctx.fill();
    }
  }

  // --- River glints along polyline segments ---
  for (let s = 0; s < RIVER.length - 1; s++) {
    const ax = RIVER[s][0], ay = RIVER[s][1];
    const bx = RIVER[s + 1][0], by = RIVER[s + 1][1];
    const segLen = Math.hypot(bx - ax, by - ay);
    const count = Math.max(2, Math.round(segLen / 46));
    const dx = (bx - ax) / segLen, dy = (by - ay) / segLen;
    const nx = -dy, ny = dx; // perpendicular
    for (let j = 0; j < count; j++) {
      const idx = s * 1000 + j;
      const f = (j + hash2(idx, 301)) / count;
      const off = (hash2(idx, 302) - 0.5) * 46;
      const wx = ax + dx * segLen * f + nx * off;
      const wy = ay + dy * segLen * f + ny * off;
      if (wx < camL || wx > camR || wy < camT || wy > camB) continue;
      const tw = 0.5 + 0.5 * Math.sin(t * (1.3 + hash2(idx, 303) * 1.5) + hash2(idx, 304) * TAU);
      const alpha = (0.22 + tw * 0.5) * vis;
      if (alpha < 0.06) continue;
      const size = 1 + hash2(idx, 305) * 2.2 * (0.6 + tw * 0.5);
      ctx.fillStyle = 'rgba(' + col + ',' + alpha + ')';
      if (idx % 4 === 0) {
        const len = 5 + hash2(idx, 306) * 10;
        ctx.fillRect(wx - len * 0.5, wy, len, 1);
      } else {
        ctx.beginPath();
        ctx.moveTo(wx, wy - size);
        ctx.lineTo(wx + size * 0.3, wy - size * 0.3);
        ctx.lineTo(wx + size, wy);
        ctx.lineTo(wx + size * 0.3, wy + size * 0.3);
        ctx.lineTo(wx, wy + size);
        ctx.lineTo(wx - size * 0.3, wy + size * 0.3);
        ctx.lineTo(wx - size, wy);
        ctx.lineTo(wx - size * 0.3, wy - size * 0.3);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}

function drawFireflies(ctx,state,camera,W,H){
  if(!ctx)return;
  state=state||{}; camera=camera||{x:0,y:0}; W=W||1280; H=H||720;
  const elapsed=state.elapsed||0, dark=darkness(state);
  const strength=0.25+0.75*dark;
  ctx.save(); ctx.globalCompositeOperation='lighter';
  function glow(x,y,r,a){
    if(x<-40||x>W+40||y<-40||y>H+40)return;
    const halo=ctx.createRadialGradient(x,y,0,x,y,r*3.2);
    halo.addColorStop(0,'rgba(190,255,120,'+(0.35*a).toFixed(3)+')');
    halo.addColorStop(0.35,'rgba(130,230,80,'+(0.16*a).toFixed(3)+')');
    halo.addColorStop(1,'rgba(70,160,30,0)');
    ctx.fillStyle=halo; ctx.globalAlpha=1;
    ctx.beginPath(); ctx.arc(x,y,r*3.2,0,TAU); ctx.fill();
    const core=ctx.createRadialGradient(x,y,0,x,y,r);
    core.addColorStop(0,'rgba(245,255,180,'+a.toFixed(3)+')');
    core.addColorStop(0.55,'rgba(210,255,120,'+(0.7*a).toFixed(3)+')');
    core.addColorStop(1,'rgba(150,220,70,0)');
    ctx.fillStyle=core;
    ctx.beginPath(); ctx.arc(x,y,r,0,TAU); ctx.fill();
  }
  const cell=125;
  const x0=Math.floor((camera.x-160)/cell), x1=Math.floor((camera.x+W+160)/cell);
  const y0=Math.floor((camera.y-160)/cell), y1=Math.floor((camera.y+H+160)/cell);
  for(let cy=y0;cy<=y1;cy++){
    for(let cx=x0;cx<=x1;cx++){
      if(hash2(cx*17+3,cy*23+7)>0.68)continue;
      const h1=hash2(cx+101,cy+53), h2=hash2(cx+211,cy+19), h3=hash2(cx+307,cy+71);
      let wx=(cx+0.15+h1*0.7)*cell, wy=(cy+0.15+h2*0.7)*cell;
      wx+=Math.sin(elapsed*(0.35+h3*0.4)+h1*TAU)*18;
      wy+=Math.cos(elapsed*(0.27+h1*0.35)+h2*TAU)*14;
      const sx=wx-camera.x, sy=wy-camera.y;
      const pulse=0.55+0.45*Math.sin(elapsed*(1.4+h3*1.6)+h2*TAU);
      const a=clamp01((0.25+0.75*pulse)*strength);
      glow(sx,sy,2.2+h3*2.2,a);
    }
  }
  const pl=state.player||{x:camera.x+W/2,y:camera.y+H/2};
  for(let i=0;i<5;i++){
    const h=hash2(i*31+7,91), g=hash2(i*47+3,17);
    let wx=pl.x+(h-0.5)*180+Math.sin(elapsed*(0.5+i*0.11)+i)*20;
    let wy=pl.y+(g-0.5)*140+Math.cos(elapsed*(0.43+i*0.13)+i*2)*16;
    const pulse=0.65+0.35*Math.sin(elapsed*(1.1+i*0.2)+i*1.7);
    glow(wx-camera.x,wy-camera.y,4.2+h*2.2,clamp01((0.4+0.6*pulse)*strength));
  }
  ctx.restore(); ctx.globalAlpha=1; ctx.globalCompositeOperation='source-over';
}

function drawPetals(ctx,state,camera,W,H){
  if(!ctx)return;
  state=state||{}; camera=camera||{x:0,y:0}; W=W||1280; H=H||720;
  const elapsed=state.elapsed||0, dark=darkness(state);
  const count=Math.max(18,Math.floor(55*(1-0.35*dark)));
  ctx.save(); ctx.globalCompositeOperation='source-over';
  for(let i=0;i<count;i++){
    const h1=hash2(i*3+1,11), h2=hash2(i*3+2,23), h3=hash2(i*7+5,37), h4=hash2(i*11+9,53);
    const wind=Math.sin(elapsed*0.7+i*1.3)*18+Math.sin(elapsed*0.23+i*0.6)*10;
    const fall=(10+h3*22)*(1-0.18*dark);
    const drift=(16+h4*30)*(1-0.12*dark);
    const x=((h1*W+elapsed*drift+wind)%W+W)%W;
    const y=((h2*H+elapsed*fall+Math.sin(elapsed*0.9+i)*7)%H+H)%H;
    const size=(3.2+h3*3.2)*(1-0.25*dark);
    const alpha=(0.55+0.35*h4)*(1-0.16*dark);
    const rot=elapsed*(0.35+h4*0.7)+i*1.17;
    ctx.save(); ctx.translate(x,y); ctx.rotate(rot);
    ctx.globalAlpha=clamp01(alpha);
    ctx.fillStyle=h3>0.5?'rgba(255,190,210,1)':'rgba(255,238,205,1)';
    ctx.beginPath(); ctx.ellipse(0,0,size,size*0.55,0,0,TAU); ctx.fill();
    ctx.strokeStyle='rgba(190,110,130,0.55)'; ctx.lineWidth=0.8;
    ctx.beginPath(); ctx.moveTo(-size*0.78,0); ctx.lineTo(size*0.78,0); ctx.stroke();
    ctx.restore();
  }
  ctx.restore(); ctx.globalAlpha=1; ctx.globalCompositeOperation='source-over';
}

function drawGrade(ctx,state,W,H){
  if(!ctx)return;
  state=state||{}; W=W||1280; H=H||720;
  const tod=clamp01(typeof state.timeOfDay==='number'?state.timeOfDay:0.5);
  const warm=Math.pow(Math.sin(Math.PI*tod),1.5);
  ctx.save(); ctx.globalCompositeOperation='source-over';
  const cx=W*0.5, cy=H*0.48, rad=Math.sqrt(W*W+H*H)*0.62;
  const vg=ctx.createRadialGradient(cx,cy,rad*0.45,cx,cy,rad*1.15);
  vg.addColorStop(0,'rgba(0,0,0,0)');
  vg.addColorStop(0.72,'rgba(0,0,0,0.06)');
  vg.addColorStop(1,'rgba(0,0,0,0.28)');
  ctx.fillStyle=vg; ctx.globalAlpha=1; ctx.fillRect(0,0,W,H);
  ctx.globalAlpha=0.11*warm;
  ctx.fillStyle='rgba(255,170,80,1)';
  ctx.fillRect(0,0,W,H);
  ctx.restore(); ctx.globalAlpha=1; ctx.globalCompositeOperation='source-over';
}

export function drawAmbienceBack(ctx,state,camera,W,H){
  if(!ctx)return;
  state=state||{}; camera=camera||{x:0,y:0}; W=W||1280; H=H||720;
  ctx.save();
  drawMist(ctx,state,camera,W,H);
  drawCloudShadows(ctx,state,camera,W,H);
  drawWaterGlints(ctx,state,camera,W,H);
  ctx.restore(); ctx.globalAlpha=1; ctx.globalCompositeOperation='source-over';
}

export function drawAmbienceFront(ctx,state,camera,W,H){
  if(!ctx)return;
  state=state||{}; camera=camera||{x:0,y:0}; W=W||1280; H=H||720;
  ctx.save();
  drawPetals(ctx,state,camera,W,H);
  drawFireflies(ctx,state,camera,W,H);
  drawGrade(ctx,state,W,H);
  ctx.restore(); ctx.globalAlpha=1; ctx.globalCompositeOperation='source-over';
}

export function drawAmbience(ctx,state,camera,W,H){
  if(!ctx)return;
  state=state||{}; camera=camera||{x:0,y:0}; W=W||1280; H=H||720;
  ctx.save();
  // Splitting back/front around entities looks better; this is the single-call convenience.
  drawAmbienceBack(ctx,state,camera,W,H);
  drawAmbienceFront(ctx,state,camera,W,H);
  ctx.restore(); ctx.globalAlpha=1; ctx.globalCompositeOperation='source-over';
}
