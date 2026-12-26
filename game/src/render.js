import { WORLD, LANDMARKS, NPCS, ROADS, LAKE, RIVER } from "./world.js";
import { drawHUD } from "./hud.js";
import { drawAmbienceBack, drawAmbienceFront } from "./ambience.js";
import { drawMinimap } from "./minimap.js";

function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function hash1(n) {
  return hash2(n | 0, 0x9e3779b9 | 0);
}

function circle(ctx, x, y, r, fill) {
  if (r <= 0) return;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry, fill) {
  if (rx <= 0 || ry <= 0) return;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function rrect(ctx, x, y, w, h, r, fill) {
  const rr = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function poly(ctx, pts, fill) {
  if (!pts || pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function shadow(ctx, E, x, y, rx) {
  const sx = E.sx(x);
  const sy = E.sy(y);
  const rr = Math.max(1, rx);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(1, 0.45);
  const g = ctx.createRadialGradient(0, 0, rr * 0.18, 0, 0, rr);
  const a = 0.28 * (1 - (E.dark || 0) * 0.25);
  g.addColorStop(0, `rgba(30,38,32,${a})`);
  g.addColorStop(0.62, `rgba(30,38,32,${a * 0.45})`);
  g.addColorStop(1, "rgba(30,38,32,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rr, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function label(ctx, text, x, y, size) {
  ctx.save();
  ctx.font = `600 ${size}px "Trebuchet MS", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(2, size * 0.28);
  ctx.strokeStyle = "rgba(30,34,28,0.78)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = "#fff7df";
  ctx.fillText(text, x, y);
  ctx.restore();
}

function glow(ctx, x, y, r, color) {
  if (r <= 0) return;
  ctx.save();
  ctx.globalAlpha = 0.72;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(0.42, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGrass(ctx, E) {
  const w = E.w;
  const h = E.h;
  const dark = E.dark || 0;
  const k = 1 - dark * 0.32;
  const col = (r, g, b) => `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`;

  ctx.save();
  const base = ctx.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, col(184, 202, 160));
  base.addColorStop(0.55, col(172, 193, 148));
  base.addColorStop(1, col(158, 182, 136));
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  const tile = 64;
  const margin = tile;
  const startX = Math.floor((E.cam.x - margin) / tile) * tile;
  const startY = Math.floor((E.cam.y - margin) / tile) * tile;
  const endX = E.cam.x + w + margin;
  const endY = E.cam.y + h + margin;

  for (let wx = startX; wx < endX; wx += tile) {
    for (let wy = startY; wy < endY; wy += tile) {
      const tx = Math.floor(wx / tile);
      const ty = Math.floor(wy / tile);
      if (!E.inView(wx + tile * 0.5, wy + tile * 0.5, tile * 0.85)) continue;

      const sx = E.sx(wx);
      const sy = E.sy(wy);
      const tw = E.sx(wx + tile) - sx;
      const th = E.sy(wy + tile) - sy;
      const v = hash2(tx, ty);
      const warm = hash2(tx + 31, ty - 17);

      if (v > 0.48) {
        const a = 0.025 + (v - 0.48) * 0.075;
        ctx.fillStyle = warm > 0.54
          ? `rgba(206,196,142,${a})`
          : `rgba(126,154,112,${a})`;
        ctx.fillRect(sx, sy, tw + 1, th + 1);
      } else {
        const a = 0.02 + v * 0.045;
        ctx.fillStyle = `rgba(150,178,132,${a})`;
        ctx.fillRect(sx, sy, tw + 1, th + 1);
      }

      if (hash2(tx * 5 + 1, ty * 7 + 2) > 0.58) {
        const px = wx + 8 + hash2(tx * 13 + 3, ty * 17 + 5) * (tile - 16);
        const py = wy + 8 + hash2(tx * 19 + 7, ty * 23 + 11) * (tile - 16);
        const pr = 6 + hash2(tx * 29 + 13, ty * 31 + 17) * 10;
        if (E.inView(px, py, pr)) {
          ellipse(
            ctx,
            E.sx(px),
            E.sy(py),
            pr,
            pr * 0.55,
            warm > 0.5 ? "rgba(204,196,142,0.10)" : "rgba(122,152,108,0.10)"
          );
        }
      }

      for (let i = 0; i < 3; i++) {
        const hx = hash2(tx * 37 + i * 11, ty * 41 + i * 3);
        const hy = hash2(tx * 43 + i * 5, ty * 47 + i * 13);
        const txp = wx + 4 + hx * (tile - 8);
        const typ = wy + 4 + hy * (tile - 8);
        if (!E.inView(txp, typ, 10)) continue;

        const px = E.sx(txp);
        const py = E.sy(typ);
        const len = 3 + hash2(tx * 53 + i, ty * 59 + i) * 5;
        const shade = hash2(tx * 61 + i, ty * 67 + i);
        const blade = shade > 0.62
          ? "rgba(78,105,68,0.56)"
          : shade > 0.3
            ? "rgba(96,124,82,0.56)"
            : "rgba(128,151,104,0.46)";
        ctx.strokeStyle = blade;
        ctx.lineWidth = 1.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - 2 + shade * 4, py - len);
        ctx.moveTo(px + 1, py);
        ctx.lineTo(px + 2 - shade * 3, py - len * 0.85);
        if (i % 2 === 0) {
          ctx.moveTo(px - 1, py);
          ctx.lineTo(px - 3 + shade * 2, py - len * 0.7);
        }
        ctx.stroke();
      }

      for (let i = 0; i < 2; i++) {
        const hx = hash2(tx * 71 + i * 17, ty * 73 + i * 19);
        const hy = hash2(tx * 79 + i * 23, ty * 83 + i * 29);
        const pxw = wx + hx * tile;
        const pyw = wy + hy * tile;
        if (!E.inView(pxw, pyw, 4)) continue;
        const colr = hash2(tx * 89 + i, ty * 97 + i) > 0.55
          ? "rgba(224,214,170,0.34)"
          : "rgba(92,118,80,0.28)";
        circle(
          ctx,
          E.sx(pxw),
          E.sy(pyw),
          0.8 + hash2(tx * 101 + i, ty * 103 + i) * 1.2,
          colr
        );
      }
    }
  }
  ctx.restore();
}

function drawWater(ctx, E) {
  const t = E.elapsed || 0;
  const dark = E.dark || 0;
  const dk = 1 - dark * 0.3;
  ctx.save();

  const lake = LAKE;
  if (lake && lake.rx > 0 && lake.ry > 0) {
    const reach = Math.max(lake.rx, lake.ry) + 28;
    if (E.inView(lake.x, lake.y, reach)) {
      const cx = E.sx(lake.x);
      const cy = E.sy(lake.y);
      const rx = lake.rx;
      const ry = lake.ry;
      const shoreR = Math.round(216 * dk);
      const shoreG = Math.round(200 * dk);
      const shoreB = Math.round(158 * dk);

      ellipse(ctx, cx, cy, rx + 16, ry + 16, `rgba(${shoreR},${shoreG},${shoreB},0.95)`);
      ellipse(ctx, cx, cy, rx + 9, ry + 9, `rgba(${Math.round(228 * dk)},${Math.round(212 * dk)},${Math.round(170 * dk)},0.65)`);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      const g = ctx.createRadialGradient(-rx * 0.14, -rx * 0.16, rx * 0.08, 0, 0, rx);
      g.addColorStop(0, `rgba(${Math.round(166 * dk)},${Math.round(201 * dk)},${Math.round(212 * dk)},0.96)`);
      g.addColorStop(0.56, `rgba(${Math.round(120 * dk)},${Math.round(159 * dk)},${Math.round(178 * dk)},0.96)`);
      g.addColorStop(1, `rgba(${Math.round(88 * dk)},${Math.round(125 * dk)},${Math.round(145 * dk)},0.96)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ellipse(ctx, cx - rx * 0.16, cy - ry * 0.18, rx * 0.58, ry * 0.48, `rgba(184,216,224,${0.22 * (1 - dark * 0.2)})`);
      ellipse(ctx, cx + rx * 0.2, cy + ry * 0.16, rx * 0.32, ry * 0.2, "rgba(84,120,138,0.13)");

      ctx.setLineDash([6, 9]);
      ctx.lineDashOffset = -t * 12;
      ctx.strokeStyle = "rgba(238,246,240,0.36)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx + 2, ry + 2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;

      for (let i = 0; i < 28; i++) {
        const h1 = hash2(i * 13 + 1, i * 7 + 3);
        const h2 = hash2(i * 17 + 5, i * 11 + 9);
        const ang = h1 * Math.PI * 2;
        const rad = Math.sqrt(h2) * 0.78;
        const wx = lake.x + Math.cos(ang) * lake.rx * rad + Math.sin(t * 0.45 + h1 * 5) * 2;
        const wy = lake.y + Math.sin(ang) * lake.ry * rad * 0.86;
        if (!E.inView(wx, wy, 12)) continue;
        const tw = Math.sin(t * 1.55 + h1 * 9 + h2 * 5);
        if (tw <= 0.1) continue;
        const alpha = 0.08 + tw * 0.3;
        const px = E.sx(wx);
        const py = E.sy(wy);
        ctx.strokeStyle = `rgba(228,244,244,${alpha})`;
        ctx.lineWidth = 1.4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(px, py, 2.5 + h2 * 7, Math.PI * 1.08 + h1 * 0.5, Math.PI * 1.72 + h1 * 0.5);
        ctx.stroke();
        ellipse(ctx, px, py, 2.6 + h1 * 6, 0.9 + h2 * 1.4, `rgba(236,248,246,${alpha * 0.72})`);
      }
    }
  }

  const riverPolys = Array.isArray(RIVER?.[0]?.[0]) ? RIVER : (RIVER && RIVER.length > 1 ? [RIVER] : []);
  for (const river of riverPolys) {
    if (!river || river.length < 2) continue;
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(E.sx(river[0][0]), E.sy(river[0][1]));
      for (let i = 1; i < river.length; i++) ctx.lineTo(E.sx(river[i][0]), E.sy(river[i][1]));
    };
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.lineWidth = 52;
    ctx.strokeStyle = `rgba(${Math.round(208 * dk)},${Math.round(190 * dk)},${Math.round(150 * dk)},0.76)`;
    trace();
    ctx.stroke();

    ctx.lineWidth = 40;
    ctx.strokeStyle = `rgba(${Math.round(116 * dk)},${Math.round(154 * dk)},${Math.round(172 * dk)},0.95)`;
    trace();
    ctx.stroke();

    ctx.lineWidth = 22;
    ctx.strokeStyle = `rgba(${Math.round(164 * dk)},${Math.round(198 * dk)},${Math.round(208 * dk)},0.48)`;
    trace();
    ctx.stroke();

    ctx.setLineDash([12, 24]);
    ctx.lineDashOffset = -t * 30;
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = "rgba(232,246,246,0.38)";
    trace();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
  }

  ctx.restore();
}

function drawRoads(ctx, E) {
  if (!ROADS || !ROADS.length) return;
  const roads = Array.isArray(ROADS[0]?.[0]) ? ROADS : [ROADS];
  ctx.save();

  for (let ri = 0; ri < roads.length; ri++) {
    const road = roads[ri];
    if (!road || road.length < 2) continue;
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(E.sx(road[0][0]), E.sy(road[0][1]));
      for (let i = 1; i < road.length; i++) ctx.lineTo(E.sx(road[i][0]), E.sy(road[i][1]));
    };

    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    ctx.lineWidth = 36;
    ctx.strokeStyle = "rgba(92,74,54,0.42)";
    trace();
    ctx.stroke();

    ctx.lineWidth = 26;
    ctx.strokeStyle = "#cdb68c";
    trace();
    ctx.stroke();

    ctx.lineWidth = 13;
    ctx.strokeStyle = "rgba(226,207,168,0.55)";
    trace();
    ctx.stroke();

    for (let seg = 0; seg < road.length - 1; seg++) {
      const a = road[seg];
      const b = road[seg + 1];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy);
      if (len < 1) continue;
      const nx = -dy / len;
      const ny = dx / len;
      const steps = Math.max(1, Math.floor(len / 46));
      for (let j = 0; j < steps; j++) {
        const jf = hash2(ri * 97 + seg * 29 + j * 13, seg * 17 + j * 7);
        const f = (j + 0.18 + jf * 0.64) / steps;
        const off = (hash2(ri * 53 + seg * 11 + j * 19, j * 23 + 5) - 0.5) * 15;
        const pxw = a[0] + dx * f + nx * off;
        const pyw = a[1] + dy * f + ny * off;
        if (!E.inView(pxw, pyw, 6)) continue;
        const hv = hash2(ri * 67 + seg * 31 + j * 7, j * 41 + 3);
        const rr = 1.1 + hv * 2.1;
        const fill = hv > 0.62
          ? "rgba(132,114,88,0.46)"
          : hv > 0.3
            ? "rgba(102,88,68,0.36)"
            : "rgba(224,208,178,0.36)";
        ellipse(ctx, E.sx(pxw), E.sy(pyw), rr * 1.4, rr * 0.78, fill);
      }
    }
  }

  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawFlower(ctx,E,f){
  if(!E.inView(f.x,f.y,12)) return;
  const x=E.sx(f.x), y=E.sy(f.y);
  const h=hash2(f.x*1.7,f.y*1.3);
  const stemH=5+h*2;
  ctx.strokeStyle="#6f8f5f";
  ctx.lineWidth=1.4;
  ctx.beginPath();
  ctx.moveTo(x,y);
  ctx.quadraticCurveTo(x+(h-0.5)*2,y-stemH*0.5,x,y-stemH);
  ctx.stroke();
  const cx=x, cy=y-stemH-1.5;
  const col=f.color||"#e8c6c0";
  const a0=h*Math.PI*2;
  for(let i=0;i<5;i++){
    const a=a0+i*Math.PI*2/5;
    circle(ctx,cx+Math.cos(a)*3.1,cy+Math.sin(a)*3.1,2.5,col);
  }
  circle(ctx,cx,cy,1.9,"#e8cf7a");
  circle(ctx,cx-0.5,cy-0.6,0.7,"#f6e6a6");
}

function drawRock(ctx,E,r){
  const rad=(r.r||8)*1.45;
  if(!E.inView(r.x,r.y,rad+10)) return;
  shadow(ctx,E,r.x,r.y,r.r*1.15);
  const x=E.sx(r.x), y=E.sy(r.y);
  const cy=y-rad*0.48;
  const h=hash2(r.x*2.1,r.y*1.9);
  const pts=[];
  for(let i=0;i<6;i++){
    const a=i/6*Math.PI*2+h*0.5;
    const rr=rad*(0.72+hash2(r.x+i*13.1,r.y+i*7.7)*0.42);
    pts.push([x+Math.cos(a)*rr, cy+Math.sin(a)*rr*0.72]);
  }
  poly(ctx,pts,"#8b8f8a");
  poly(ctx,[pts[2],pts[3],pts[4],[x+rad*0.1,cy+rad*0.35]],"#747a77");
  poly(ctx,[pts[0],pts[1],pts[5],[x-rad*0.15,cy-rad*0.28]],"#a7aaa2");
  circle(ctx,x-rad*0.18,cy-rad*0.32,rad*0.10,"rgba(225,225,215,0.35)");
  ctx.strokeStyle="rgba(65,70,68,0.28)";
  ctx.lineWidth=1;
  ctx.beginPath();
  ctx.moveTo(x-rad*0.15,cy-rad*0.1);
  ctx.lineTo(x+rad*0.18,cy+rad*0.12);
  ctx.stroke();
}

function drawTree(ctx,E,t){
  const kind=t.kind||t.type||"oak";
  const r0=t.r||8;
  const canopyR=14+(r0-5)*2.2;
  if(!E.inView(t.x,t.y,canopyR+18)) return;
  shadow(ctx,E,t.x,t.y,r0*1.8);
  const x=E.sx(t.x), y=E.sy(t.y);
  const h=hash2(t.x*1.3+2.1,t.y*1.7+3.4);
  const h2=hash2(t.x*2.7,t.y*0.9+5.2);
  if(kind==="pine"){
    const trunkH=canopyR*0.35;
    const trunkW=Math.max(3,canopyR*0.11);
    ctx.fillStyle="#6d5541";
    ctx.beginPath();
    ctx.moveTo(x-trunkW,y);
    ctx.lineTo(x-trunkW*0.55,y-trunkH-canopyR*0.25);
    ctx.lineTo(x+trunkW*0.55,y-trunkH-canopyR*0.25);
    ctx.lineTo(x+trunkW,y);
    ctx.closePath();
    ctx.fill();
    const baseY=y-trunkH;
    const tiers=3;
    const tierH=canopyR*0.88;
    const cols=["#3f6251","#456b58","#4b735e"];
    for(let i=0;i<tiers;i++){
      const yb=baseY-i*tierH*0.70;
      const halfW=canopyR*(0.92-i*0.20)*(0.92+h*0.12);
      const ax=x+(h2-0.5)*canopyR*0.08;
      const ay=yb-tierH;
      const col=cols[(i+Math.floor(h*3))%3];
      poly(ctx,[[x-halfW,yb],[x+halfW,yb],[ax,ay]],col);
      poly(ctx,[[x-halfW,yb],[x-halfW*0.18,yb],[ax,ay],[x-halfW*0.45,yb-tierH*0.55]],"rgba(130,165,135,0.30)");
      ctx.strokeStyle="rgba(30,52,44,0.35)";
      ctx.lineWidth=1;
      ctx.beginPath();
      ctx.moveTo(x,yb+1);
      ctx.lineTo(ax,ay+2);
      ctx.stroke();
    }
    circle(ctx,x,y-canopyR*0.95,1.4,"rgba(210,225,190,0.25)");
    return;
  }
  const trunkH=canopyR*0.68;
  const trunkW=Math.max(3.5,canopyR*0.13);
  ctx.fillStyle="#71533d";
  ctx.beginPath();
  ctx.moveTo(x-trunkW,y);
  ctx.quadraticCurveTo(x-trunkW*0.7,y-trunkH*0.55,x-trunkW*0.42,y-trunkH);
  ctx.lineTo(x+trunkW*0.42,y-trunkH);
  ctx.quadraticCurveTo(x+trunkW*0.7,y-trunkH*0.55,x+trunkW,y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle="#5d4432";
  ctx.lineWidth=1.2;
  ctx.beginPath();
  ctx.moveTo(x-trunkW*0.15,y-trunkH*0.85);
  ctx.lineTo(x-trunkW*1.5,y-trunkH*1.15);
  ctx.moveTo(x+trunkW*0.2,y-trunkH*0.72);
  ctx.lineTo(x+trunkW*1.35,y-trunkH*0.98);
  ctx.stroke();
  const cy=y-trunkH-canopyR*0.32;
  const dark=["#4f6b4b","#567250","#4b6649"][Math.floor(h*3)];
  const mid="#64825a";
  const light="#7e9a6c";
  const blobs=[
    [-0.55,0.10,0.68],[0.50,0.12,0.66],[-0.18,-0.42,0.62],
    [0.28,-0.40,0.58],[0.02,0.28,0.72]
  ];
  for(let i=0;i<blobs.length;i++){
    const b=blobs[i];
    const jx=(hash2(t.x+i*9.3,t.y+i*4.1)-0.5)*canopyR*0.10;
    const jy=(hash2(t.x+i*3.7,t.y+i*11.2)-0.5)*canopyR*0.08;
    circle(ctx,x+b[0]*canopyR+jx,cy+b[1]*canopyR+jy,canopyR*b[2],dark);
  }
  for(let i=0;i<4;i++){
    const a=hash2(t.x+i*5.5+1,t.y+i*8.2)*Math.PI*2;
    const rr=canopyR*(0.20+hash2(t.x+i*2.1,t.y+i*6.4)*0.32);
    circle(ctx,x+Math.cos(a)*rr-canopyR*0.12,cy+Math.sin(a)*rr-canopyR*0.12,canopyR*(0.40+hash2(t.x+i,t.y+i)*0.10),mid);
  }
  for(let i=0;i<3;i++){
    const a=hash2(t.x+i*7.7+3,t.y+i*2.3)*Math.PI*2;
    const rr=canopyR*(0.12+hash2(t.x+i*4.2,t.y+i*9.1)*0.22);
    circle(ctx,x+Math.cos(a)*rr-canopyR*0.22,cy+Math.sin(a)*rr-canopyR*0.24,canopyR*(0.28+hash2(t.x+i,t.y+3)*0.08),light);
  }
  for(let i=0;i<10;i++){
    const a=hash2(t.x+i*12.7,t.y+i*5.1)*Math.PI*2;
    const rr=canopyR*(0.15+hash2(t.x+i*3.3,t.y+i*7.9)*0.58);
    const sx0=x+Math.cos(a)*rr, sy0=cy+Math.sin(a)*rr*0.85;
    const lightDot=hash2(t.x+i*2.4,t.y+i*6.6)>0.52;
    circle(ctx,sx0,sy0,1.1,lightDot?"rgba(190,210,160,0.32)":"rgba(35,58,40,0.30)");
  }
  if(h2>0.72){
    const fx=x+(h-0.5)*canopyR*0.9, fy=cy+(h2-0.5)*canopyR*0.55;
    circle(ctx,fx,fy,2.2,"#b96a52");
    circle(ctx,fx-0.6,fy-0.7,0.7,"rgba(240,200,160,0.5)");
  }
}

function drawHouse(ctx,E,h){
  if(!E.inView(h.x,h.y,86)) return;
  const x=E.sx(h.x), y=E.sy(h.y);
  const w=64, wh=46, foundation=8, roofH=27;
  const hh=hash2(h.x*1.9+4.2,h.y*2.3+1.1);
  const hh2=hash2(h.x*0.8+7.1,h.y*1.4+2.6);
  shadow(ctx,E,h.x,h.y,40);
  const wallCols=["#efe4cf","#efd9c5","#dfe5d0"];
  const roofCols=[
    ["#c57b61","#a85e48"],
    ["#72808a","#56646d"],
    ["#ad6147","#8f4a36"]
  ];
  const wall=wallCols[Math.floor(hh*3)];
  const roof=roofCols[Math.floor(hh2*3)];
  const wallBottom=y-foundation;
  const wallTop=wallBottom-wh;
  const ridgeY=wallTop-roofH;
  rrect(ctx,x-w/2,y-foundation,w,foundation,2,"#9a9488");
  rrect(ctx,x-w/2,y-foundation-2,w,3,1,"rgba(210,205,190,0.35)");
  rrect(ctx,x-w/2,wallTop,w,wh,2,wall);
  ctx.strokeStyle="rgba(107,79,58,0.78)";
  ctx.lineWidth=2;
  ctx.beginPath();
  ctx.moveTo(x-w/2+1,wallTop+wh*0.48);
  ctx.lineTo(x+w/2-1,wallTop+wh*0.48);
  ctx.moveTo(x-w/2+1,wallTop+1);
  ctx.lineTo(x-w/2+1,wallBottom-1);
  ctx.moveTo(x+w/2-1,wallTop+1);
  ctx.lineTo(x+w/2-1,wallBottom-1);
  ctx.moveTo(x-w/4,wallTop+1);
  ctx.lineTo(x-w/4,wallTop+wh*0.48);
  ctx.moveTo(x+w/4,wallTop+1);
  ctx.lineTo(x+w/4,wallTop+wh*0.48);
  ctx.moveTo(x-w/2+2,wallTop+2);
  ctx.lineTo(x-w/4,wallTop+wh*0.46);
  ctx.moveTo(x+w/2-2,wallTop+2);
  ctx.lineTo(x+w/4,wallTop+wh*0.46);
  ctx.stroke();
  const chX=x+w*0.24;
  const roofAtCh=ridgeY+(wallTop-ridgeY)*((chX-x)/(w/2+5));
  const chTop=roofAtCh-14;
  rrect(ctx,chX-5,chTop,10,24,2,"#876b5b");
  rrect(ctx,chX-6,chTop-2,12,4,1,"#6f584c");
  const doorX=x-w*0.10, doorW=15, doorH=27;
  rrect(ctx,doorX-doorW/2,wallBottom-doorH,doorW,doorH,7,"#775742");
  rrect(ctx,doorX-doorW/2+2,wallBottom-doorH+2,doorW-4,doorH-3,5,"#6a4b39");
  circle(ctx,doorX+3.6,wallBottom-doorH*0.48,1.4,"#d7b36a");
  ellipse(ctx,doorX,wallBottom+1,doorW*0.72,3.2,"#b8b0a0");
  const winY=wallTop+wh*0.33;
  const winPos=[[x+w*0.25,winY],[x-w*0.33,winY]];
  for(let i=0;i<2;i++){
    const wx=winPos[i][0], wy=winPos[i][1];
    if(E.dark>0.3) glow(ctx,wx,wy,18,"rgba(255,196,105,0.36)");
    rrect(ctx,wx-7,wy-7,14,14,2,"#6e533f");
    const pane=E.dark>0.3?"#ffd98a":"#e8d7aa";
    rrect(ctx,wx-5,wy-5,10,10,1,pane);
    ctx.strokeStyle="#5d4636";
    ctx.lineWidth=1.3;
    ctx.beginPath();
    ctx.moveTo(wx,wy-5);
    ctx.lineTo(wx,wy+5);
    ctx.moveTo(wx-5,wy);
    ctx.lineTo(wx+5,wy);
    ctx.stroke();
    if(i===0){
      rrect(ctx,wx-8,wy+7,16,4,1,"#7b5a43");
      for(let k=0;k<3;k++){
        circle(ctx,wx-5+k*5,wy+6.5,1.8,["#d9a6a0","#e4c77f","#c9d6b0"][k]);
      }
    }
  }
  poly(ctx,[[x-w/2-5,wallTop],[x,ridgeY],[x,wallTop]],roof[0]);
  poly(ctx,[[x,ridgeY],[x+w/2+5,wallTop],[x,wallTop]],roof[1]);
  ctx.strokeStyle="rgba(70,50,42,0.45)";
  ctx.lineWidth=1.2;
  ctx.beginPath();
  ctx.moveTo(x-w/2-5,wallTop);
  ctx.lineTo(x,ridgeY);
  ctx.lineTo(x+w/2+5,wallTop);
  ctx.stroke();
  ctx.strokeStyle="rgba(245,230,205,0.22)";
  ctx.lineWidth=1;
  ctx.beginPath();
  ctx.moveTo(x,ridgeY+2);
  ctx.lineTo(x,wallTop-1);
  ctx.stroke();
  const smokePhase=hash2(h.x+3.1,h.y+5.7);
  const elapsed=E.elapsed||0;
  for(let i=0;i<3;i++){
    const p=((elapsed*0.24+i/3+smokePhase)%1+1)%1;
    const px=chX+Math.sin(p*5.5+i*2.1+smokePhase*4)*5;
    const py=chTop-4-p*28;
    const rr=3.2+p*9;
    const alpha=(1-p)*0.27;
    circle(ctx,px,py,rr,"rgba(218,216,208,"+alpha.toFixed(3)+")");
  }
}

function drawNature(ctx,E){
  const world=E.st&&E.st.world;
  if(!world) return;
  const flowers=world.flowers||[];
  for(let i=0;i<flowers.length;i++){
    const f=flowers[i];
    if(E.inView(f.x,f.y,12)) drawFlower(ctx,E,f);
  }
  const items=[];
  const rocks=world.rocks||[];
  for(let i=0;i<rocks.length;i++){
    const r=rocks[i];
    if(E.inView(r.x,r.y,(r.r||8)*2.4)) items.push({y:r.y,k:0,o:r});
  }
  const trees=world.trees||[];
  for(let i=0;i<trees.length;i++){
    const t=trees[i];
    const rad=14+((t.r||8)-5)*2.2;
    if(E.inView(t.x,t.y,rad+18)) items.push({y:t.y,k:1,o:t});
  }
  const houses=world.houses||[];
  for(let i=0;i<houses.length;i++){
    const h=houses[i];
    if(E.inView(h.x,h.y,86)) items.push({y:h.y,k:2,o:h});
  }
  items.sort((a,b)=>a.y-b.y);
  for(let i=0;i<items.length;i++){
    const it=items[i];
    if(it.k===0) drawRock(ctx,E,it.o);
    else if(it.k===1) drawTree(ctx,E,it.o);
    else drawHouse(ctx,E,it.o);
  }
}

function drawLandmark(ctx,E,l){
  if(!l || !E.inView(l.x,l.y,190)) return;
  const x=E.sx(l.x), y=E.sy(l.y), t=E.elapsed, dark=E.dark||0;
  shadow(ctx,E,l.x,l.y,52);
  const timber='#8a6a4f', woodDark='#6b513d', cream='#efe3c8', terracotta='#b65f45';
  const slate='#5f6f78', sage='#7f9b7a', stone='#b9b2a0', stoneDark='#8f8a7c';

  switch(l.kind){
    case 'village': {
      for(let i=0;i<5;i++){
        const px=x-48+i*24+hash1(i+l.x)*8, py=y+2+Math.sin(i*1.7)*3;
        ellipse(ctx,px,py,7+hash1(i+3)*3,3,'rgba(210,198,170,0.65)');
      }
      ctx.save(); ctx.strokeStyle=woodDark; ctx.lineWidth=3; ctx.lineCap='round';
      for(let i=0;i<4;i++){ const fx=x+8+i*15; ctx.beginPath(); ctx.moveTo(fx,y); ctx.lineTo(fx,y-26); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(x+8,y-18); ctx.lineTo(x+53,y-18); ctx.moveTo(x+8,y-9); ctx.lineTo(x+53,y-9); ctx.stroke();
      rrect(ctx,x-27,y-78,4,78,1,woodDark);
      ctx.strokeStyle='#9a8a70'; ctx.lineWidth=1.5;
      ctx.beginPath(); ctx.moveTo(x-30,y-72); ctx.lineTo(x-30,y-60); ctx.moveTo(x-8,y-72); ctx.lineTo(x-8,y-60); ctx.stroke();
      rrect(ctx,x-44,y-64,38,22,3,cream);
      ctx.strokeStyle=timber; ctx.lineWidth=2; ctx.strokeRect(x-44,y-64,38,22);
      ctx.fillStyle=timber; ctx.fillRect(x-38,y-58,26,2); ctx.fillRect(x-38,y-52,18,2);
      // barrels and crate
      rrect(ctx,x+15,y-19,14,18,4,timber);
      ctx.strokeStyle='#5b4636'; ctx.lineWidth=1.5;
      ctx.beginPath(); ctx.moveTo(x+15,y-14); ctx.lineTo(x+29,y-14); ctx.moveTo(x+15,y-8); ctx.lineTo(x+29,y-8); ctx.stroke();
      rrect(ctx,x+34,y-15,14,14,2,'#b08b5e');
      ctx.strokeStyle='#6b513d'; ctx.lineWidth=1.5; ctx.strokeRect(x+34,y-15,14,14);
      // lantern posts
      for(const lx of [x-60,x+64]){
        rrect(ctx,lx-2,y-52,4,52,1,woodDark);
        const ly=y-56;
        rrect(ctx,lx-6,ly-6,12,14,2,'#d8c8a8');
        ctx.strokeStyle='#5f5344'; ctx.lineWidth=1.2; ctx.strokeRect(lx-6,ly-6,12,14);
        if(dark>0.15) glow(ctx,lx,ly+1,26,`rgba(255,214,140,${0.22+0.35*dark})`);
        circle(ctx,lx,ly+1,3.5,dark>0.15?'#ffe4a0':'#c8b88f');
      }
      break;
    }
    case 'lighthouse': {
      // rocks at base
      ellipse(ctx,x-28,y+2,14,6,'#8f8a7c'); ellipse(ctx,x+26,y+3,16,7,'#7f7b70'); ellipse(ctx,x+8,y+5,12,5,'#9a9486');
      // tapered tower with clipped stripes
      const tower=[[x-22,y],[x+22,y],[x+14,y-68],[x-14,y-68]];
      ctx.save();
      ctx.beginPath(); ctx.moveTo(x-22,y); ctx.lineTo(x+22,y); ctx.lineTo(x+14,y-68); ctx.lineTo(x-14,y-68); ctx.closePath();
      ctx.clip();
      ctx.fillStyle='#efe6d4'; ctx.fillRect(x-30,y-70,60,72);
      ctx.fillStyle='#b6503f';
      ctx.fillRect(x-30,y-58,60,10); ctx.fillRect(x-30,y-38,60,10); ctx.fillRect(x-30,y-18,60,10);
      ctx.restore();
      ctx.save(); ctx.strokeStyle='#6b6258'; ctx.lineWidth=1.8;
      ctx.beginPath(); ctx.moveTo(x-22,y); ctx.lineTo(x+22,y); ctx.lineTo(x+14,y-68); ctx.lineTo(x-14,y-68); ctx.closePath(); ctx.stroke(); ctx.restore();
      // windows
      const winCol=dark>0.25?'#e8c979':'#6f8790';
      rrect(ctx,x-4,y-47,8,10,2,winCol); rrect(ctx,x-3,y-27,6,8,2,winCol);
      // gallery
      rrect(ctx,x-24,y-73,48,6,2,slate);
      ctx.strokeStyle='#3f4b52'; ctx.lineWidth=1.4;
      for(const px of [x-22,x-16,x+16,x+22]){ ctx.beginPath(); ctx.moveTo(px,y-73); ctx.lineTo(px,y-83); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(x-22,y-83); ctx.lineTo(x-10,y-83); ctx.moveTo(x+10,y-83); ctx.lineTo(x+22,y-83); ctx.stroke();
      // lamp room and roof
      rrect(ctx,x-10,y-89,20,16,2,'#f3e8c8');
      ctx.strokeStyle='#59636a'; ctx.lineWidth=1.4; ctx.strokeRect(x-10,y-89,20,16);
      const ly=y-81;
      glow(ctx,x,ly,32+dark*14,`rgba(255,232,160,${0.35+0.35*dark})`);
      circle(ctx,x,ly,5.5,'#ffe9a0'); circle(ctx,x,ly,2.5,'#fff7d6');
      poly(ctx,[[x-16,y-89],[x,y-107],[x+16,y-89]],terracotta);
      // rotating beams
      const ang=t*0.5;
      ctx.save(); ctx.translate(x,ly);
      for(let k=0;k<2;k++){
        ctx.save(); ctx.rotate(ang+k*Math.PI);
        const g=ctx.createLinearGradient(0,0,220,0);
        g.addColorStop(0,'rgba(255,244,190,0.28)'); g.addColorStop(0.55,'rgba(255,244,190,0.10)'); g.addColorStop(1,'rgba(255,244,190,0)');
        ctx.fillStyle=g; ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(220,-30); ctx.lineTo(220,30); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      break;
    }
    case 'windmill': {
      const body=[[x-24,y],[x+24,y],[x+15,y-70],[x-15,y-70]];
      poly(ctx,body,'#cfc7b4');
      ctx.save(); ctx.beginPath(); ctx.moveTo(x-24,y); ctx.lineTo(x+24,y); ctx.lineTo(x+15,y-70); ctx.lineTo(x-15,y-70); ctx.closePath(); ctx.clip();
      for(let i=0;i<14;i++){
        const px=x-20+hash2(l.x+i,l.y)*40, py=y-64+hash2(l.x,l.y+i)*62;
        circle(ctx,px,py,1.2+hash1(i+l.y)*0.8,'rgba(120,115,100,0.28)');
      }
      ctx.restore();
      ctx.save(); ctx.strokeStyle='#8f8878'; ctx.lineWidth=1.6;
      ctx.beginPath(); ctx.moveTo(x-24,y); ctx.lineTo(x+24,y); ctx.lineTo(x+15,y-70); ctx.lineTo(x-15,y-70); ctx.closePath(); ctx.stroke(); ctx.restore();
      // arched door
      ctx.save(); ctx.fillStyle=woodDark; ctx.beginPath();
      ctx.moveTo(x-8,y); ctx.lineTo(x-8,y-16); ctx.arc(x,y-16,8,Math.PI,0); ctx.lineTo(x+8,y); ctx.closePath(); ctx.fill(); ctx.restore();
      // window
      rrect(ctx,x-4,y-46,8,10,2,dark>0.25?'#e8c979':'#6f8790');
      // cap roof
      poly(ctx,[[x-21,y-70],[x,y-90],[x+21,y-70]],slate);
      // sails
      const hubY=y-70, ang=t*0.6;
      ctx.save(); ctx.translate(x,hubY); ctx.rotate(ang);
      for(let i=0;i<4;i++){
        ctx.save(); ctx.rotate(i*Math.PI/2);
        ctx.fillStyle='rgba(239,227,200,0.55)'; ctx.strokeStyle='#6f5a46'; ctx.lineWidth=2;
        ctx.fillRect(9,-7,48,14); ctx.strokeRect(9,-7,48,14);
        ctx.beginPath();
        for(const bx of [20,32,44]){ ctx.moveTo(bx,-7); ctx.lineTo(bx,7); }
        ctx.moveTo(9,0); ctx.lineTo(57,0); ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      circle(ctx,x,hubY,6,'#6b513d'); circle(ctx,x,hubY,3,'#d8c8a8');
      break;
    }
    case 'shrine': {
      // platform + steps
      rrect(ctx,x-38,y-10,76,10,2,stoneDark);
      rrect(ctx,x-28,y,56,8,2,'#a8a294');
      // pillars
      for(const px of [x-22,x+22]){ rrect(ctx,px-4,y-64,8,56,1,'#b3543e'); rrect(ctx,px-5,y-6,10,5,1,'#8f3f32'); }
      // curved double top beams
      ctx.save(); ctx.fillStyle='#b3543e';
      ctx.beginPath(); ctx.moveTo(x-38,y-64); ctx.quadraticCurveTo(x,y-74,x+38,y-64); ctx.lineTo(x+36,y-58); ctx.quadraticCurveTo(x,y-67,x-36,y-58); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x-30,y-55); ctx.quadraticCurveTo(x,y-61,x+30,y-55); ctx.lineTo(x+29,y-51); ctx.quadraticCurveTo(x,y-57,x-29,y-51); ctx.closePath(); ctx.fill();
      ctx.restore();
      // shide paper strips
      for(const px of [x-10,x,x+10]){
        ctx.save(); ctx.strokeStyle='#f7f1df'; ctx.lineWidth=3; ctx.lineJoin='miter';
        ctx.beginPath(); ctx.moveTo(px,y-50); ctx.lineTo(px+2,y-45); ctx.lineTo(px-2,y-41); ctx.lineTo(px+1,y-36); ctx.stroke(); ctx.restore();
      }
      // floating orb
      const pulse=1.2+Math.sin(t*2.2)*0.35;
      glow(ctx,x,y-38,26*pulse,'rgba(255,232,160,0.42)');
      circle(ctx,x,y-38,6.5*pulse,'#ffe9a8'); circle(ctx,x,y-38,2.6*pulse,'#fffbe8');
      // stone lanterns
      for(const lx of [x-46,x+46]){
        rrect(ctx,lx-2,y-24,4,14,1,stoneDark);
        rrect(ctx,lx-6,y-32,12,8,2,stone);
        poly(ctx,[[lx-8,y-32],[lx,y-40],[lx+8,y-32]],'#9a9486');
        if(dark>0.2) glow(ctx,lx,y-29,18,`rgba(255,214,140,${0.18+0.3*dark})`);
        circle(ctx,lx,y-29,2.5,dark>0.2?'#ffe4a0':'#c8b88f');
      }
      break;
    }
    case 'market': {
      const colors=['#b6503f','#3f8f8a','#c79a3f'];
      // outer poles
      for(const px of [x-82,x+82]){ rrect(ctx,px-2,y-68,4,68,1,woodDark); }
      // bunting curve
      const x0=x-82, x1=x+82, cx=x, cy=y-44, y0=y-66;
      ctx.save(); ctx.strokeStyle='#7a6752'; ctx.lineWidth=1.5;
      ctx.beginPath(); ctx.moveTo(x0,y0); ctx.quadraticCurveTo(cx,cy,x1,y0); ctx.stroke(); ctx.restore();
      for(let i=1;i<=11;i++){
        const u=i/12, px=(1-u)*(1-u)*x0+2*(1-u)*u*cx+u*u*x1, py=(1-u)*(1-u)*y0+2*(1-u)*u*cy+u*u*y0;
        const fc=['#b6503f','#3f8f8a','#c79a3f','#7f9b7a','#efe3c8'][i%5];
        poly(ctx,[[px-4,py],[px+4,py],[px,py+8]],fc);
      }
      for(let s=0;s<3;s++){
        const sx=x-60+s*60, col=colors[s];
        // posts and counter
        rrect(ctx,sx-20,y-46,4,46,1,woodDark); rrect(ctx,sx+16,y-46,4,46,1,woodDark);
        rrect(ctx,sx-23,y-24,46,10,2,'#b08b5e');
        ctx.strokeStyle='#6b513d'; ctx.lineWidth=1.4; ctx.strokeRect(sx-23,y-24,46,10);
        // striped canopy
        ctx.save(); ctx.beginPath(); ctx.rect(sx-25,y-60,50,14); ctx.clip();
        for(let k=0;k<8;k++){ ctx.fillStyle=k%2?col:'#f4ead4'; ctx.fillRect(sx-25+k*6.25,y-60,6.25,14); }
        ctx.restore();
        ctx.save(); ctx.strokeStyle='#5f5344'; ctx.lineWidth=1.3; ctx.strokeRect(sx-25,y-60,50,14); ctx.restore();
        // goods dots
        for(let g=0;g<4;g++){
          const gx=sx-15+g*10, gy=y-26+((g+s)%2)*1.5;
          circle(ctx,gx,gy,2.6,['#d8c06a','#b6503f','#7f9b7a','#efe3c8'][g%4]);
        }
        // crates/barrels
        rrect(ctx,sx-18,y-12,12,12,2,'#a47b52');
        rrect(ctx,sx+8,y-11,10,11,2,'#8a6a4f');
      }
      break;
    }
    case 'observatory': {
      // stone base
      rrect(ctx,x-38,y-34,76,34,3,'#b9b2a0');
      ctx.save(); ctx.strokeStyle='#7f7a6c'; ctx.lineWidth=1.6; ctx.strokeRect(x-38,y-34,76,34); ctx.restore();
      for(let i=0;i<8;i++){
        const px=x-34+hash2(l.x+i,l.y)*68, py=y-30+hash2(l.x,l.y+i)*26;
        circle(ctx,px,py,1.1,'rgba(100,96,86,0.3)');
      }
      // door and windows
      ctx.save(); ctx.fillStyle=woodDark; ctx.beginPath(); ctx.moveTo(x-8,y); ctx.lineTo(x-8,y-15); ctx.arc(x,y-15,8,Math.PI,0); ctx.lineTo(x+8,y); ctx.closePath(); ctx.fill(); ctx.restore();
      const winCol=dark>0.25?'#e8c979':'#6f8790';
      rrect(ctx,x-28,y-25,9,9,1,winCol); rrect(ctx,x+19,y-25,9,9,1,winCol);
      // dome
      const dy=y-34, dr=34;
      ctx.save(); ctx.beginPath(); ctx.arc(x,dy,dr,Math.PI,0); ctx.closePath(); ctx.fillStyle='#5f6d7a'; ctx.fill(); ctx.clip();
      ctx.strokeStyle='rgba(35,45,52,0.35)'; ctx.lineWidth=1.2;
      for(let i=-2;i<=2;i++){ ctx.beginPath(); ctx.moveTo(x+i*10,dy); ctx.quadraticCurveTo(x+i*14,dy-18,x+i*6,dy-dr); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(x,dy,dr-12,Math.PI,0); ctx.stroke();
      // slit
      ctx.fillStyle='#2f3a42'; ctx.beginPath(); ctx.moveTo(x+2,dy-34); ctx.lineTo(x+20,dy-22); ctx.lineTo(x+14,dy-2); ctx.lineTo(x+2,dy-2); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.save(); ctx.strokeStyle='#3f4b52'; ctx.lineWidth=1.8; ctx.beginPath(); ctx.arc(x,dy,dr,Math.PI,0); ctx.stroke(); ctx.restore();
      // telescope
      const tx0=x+8, ty0=y-58, tx1=x+46, ty1=y-84;
      ctx.save(); ctx.lineCap='round';
      ctx.strokeStyle='#6d7378'; ctx.lineWidth=11; ctx.beginPath(); ctx.moveTo(tx0,ty0); ctx.lineTo(tx1,ty1); ctx.stroke();
      ctx.strokeStyle='#aeb3b6'; ctx.lineWidth=7; ctx.beginPath(); ctx.moveTo(tx0,ty0); ctx.lineTo(tx1,ty1); ctx.stroke();
      ctx.strokeStyle='#4e555a'; ctx.lineWidth=2;
      const vx=tx1-tx0, vy=ty1-ty0, len=Math.hypot(vx,vy), px=-vy/len, py=vx/len;
      for(const u of [0.25,0.5,0.75]){
        const bx=tx0+vx*u, by=ty0+vy*u;
        ctx.beginPath(); ctx.moveTo(bx-px*5,by-py*5); ctx.lineTo(bx+px*5,by+py*5); ctx.stroke();
      }
      ctx.restore();
      circle(ctx,tx1,ty1,5,'#bfe9f0'); glow(ctx,tx1,ty1,14,'rgba(190,240,245,0.35)'); circle(ctx,tx1-1,ty1-1,2,'#ffffff');
      // sparkle stars at night
      if(dark>0.3){
        ctx.save(); ctx.lineCap='round';
        for(let i=0;i<6;i++){
          const px=x-52+hash2(l.x+i*3,l.y)*104, py=y-92+hash2(l.x,l.y+i*5)*38;
          const a=0.25+0.65*Math.abs(Math.sin(t*2.3+i));
          ctx.strokeStyle=`rgba(255,245,210,${a})`; ctx.lineWidth=1.2;
          ctx.beginPath(); ctx.moveTo(px-3,py); ctx.lineTo(px+3,py); ctx.moveTo(px,py-3); ctx.lineTo(px,py+3); ctx.stroke();
        }
        ctx.restore();
      }
      break;
    }
  }
  label(ctx,l.name||l.kind||'',x,y+44,12);
}

function drawCrystal(ctx,E,c){
  if(!c || !E.inView(c.x,c.y,34)) return;
  const x=E.sx(c.x), y=E.sy(c.y), t=E.elapsed;
  const phase=hash2(c.x,c.y)*Math.PI*2;
  const bob=Math.sin(t*2+phase)*3;
  shadow(ctx,E,c.x,c.y,9);
  glow(ctx,x,y+bob,24+Math.sin(t*3+phase)*4,'rgba(110,225,235,0.36)');
  const top=y-17+bob, bot=y+17+bob, left=x-9, right=x+9, mid=y-2+bob;
  poly(ctx,[[x,top],[left,mid],[x,bot]],'#a9e8e4');
  poly(ctx,[[x,top],[right,mid],[x,bot]],'#59b4c6');
  poly(ctx,[[x,top],[x-5,y-7+bob],[x+5,y-7+bob]],'rgba(250,255,255,0.9)');
  ctx.save(); ctx.lineJoin='round'; ctx.strokeStyle='#2e7f8f'; ctx.lineWidth=1.5;
  ctx.beginPath(); ctx.moveTo(x,top); ctx.lineTo(right,mid); ctx.lineTo(x,bot); ctx.lineTo(left,mid); ctx.closePath(); ctx.stroke();
  ctx.strokeStyle='rgba(40,120,130,0.35)'; ctx.lineWidth=1;
  ctx.beginPath(); ctx.moveTo(x,top); ctx.lineTo(x,bot); ctx.stroke(); ctx.restore();
  const tw=0.35+0.65*Math.abs(Math.sin(t*4+phase));
  ctx.save(); ctx.strokeStyle=`rgba(255,255,255,${tw})`; ctx.lineWidth=1.5; ctx.lineCap='round';
  const sx=x+7, sy=y-14+bob;
  ctx.beginPath(); ctx.moveTo(sx-6,sy); ctx.lineTo(sx+6,sy); ctx.moveTo(sx,sy-6); ctx.lineTo(sx,sy+6); ctx.stroke();
  ctx.restore();
}

function drawCharacter(ctx,E,x,y,cloak,opts){
  if(!E.inView(x,y,45)) return;
  opts=opts||{};
  const sx=E.sx(x), sy=E.sy(y);
  shadow(ctx,E,x,y,11);
  let dx=0;
  if(typeof opts.dir==='number'){
    dx=Math.abs(opts.dir)<=1?opts.dir:Math.cos(opts.dir);
    dx=Math.max(-1,Math.min(1,dx));
  } else if(opts.dir==='left') dx=-1;
  else if(opts.dir==='right') dx=1;
  else if(opts.dir && typeof opts.dir==='object') dx=Math.max(-1,Math.min(1,opts.dir.x||0));
  if(opts.ring){
    ellipse(ctx,sx,sy+1,12,4,'rgba(240,200,110,0.14)');
    ctx.save(); ctx.strokeStyle='rgba(240,200,110,0.55)'; ctx.lineWidth=2;
    ctx.beginPath(); ctx.ellipse(sx,sy+1,12,4,0,0,Math.PI*2); ctx.stroke(); ctx.restore();
  }
  const bob=opts.bob||0, baseY=sy-bob;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(sx-7,baseY-6); ctx.lineTo(sx-5,baseY-23);
  ctx.quadraticCurveTo(sx,baseY-29,sx+5,baseY-23);
  ctx.lineTo(sx+7,baseY-6); ctx.quadraticCurveTo(sx,baseY-2,sx-7,baseY-6);
  ctx.closePath(); ctx.fillStyle=cloak; ctx.fill();
  ctx.strokeStyle='rgba(38,46,42,0.75)'; ctx.lineWidth=1.5; ctx.stroke();
  ctx.restore();
  rrect(ctx,sx-6,baseY-15,12,3,1,'#5b4636');
  rrect(ctx,sx+3,baseY-17,7,8,2,'#9c7a52');
  ctx.save(); ctx.strokeStyle='rgba(70,55,40,0.65)'; ctx.lineWidth=1.2;
  ctx.beginPath(); ctx.moveTo(sx-4,baseY-23); ctx.lineTo(sx+5,baseY-16); ctx.stroke(); ctx.restore();
  const hx=sx+dx*1.2, hy=baseY-29;
  ctx.save(); ctx.beginPath(); ctx.arc(hx,hy,8,0,Math.PI*2); ctx.fillStyle=cloak; ctx.fill();
  ctx.strokeStyle='rgba(38,46,42,0.75)'; ctx.lineWidth=1.5; ctx.stroke(); ctx.restore();
  const fx=sx+dx*2.0, fy=baseY-28;
  circle(ctx,fx,fy,5.2,'#f0c9a0');
  const eyeShift=dx*1.0;
  ctx.save(); ctx.fillStyle='#2b2f2c';
  ctx.beginPath(); ctx.arc(fx-1.8+eyeShift,fy,0.9,0,Math.PI*2); ctx.arc(fx+1.8+eyeShift,fy,0.9,0,Math.PI*2); ctx.fill(); ctx.restore();
}

function drawNPC(ctx,E,n){
  if(!E.inView(n.x,n.y,50)) return;
  const sx=E.sx(n.x), sy=E.sy(n.y);
  const bob=Math.sin(E.elapsed*2+hash2(n.x,n.y)*6.283)*1.1;
  drawCharacter(ctx,E,n.x,n.y,n.color||'#7f8f7a',{dir:1,bob});
  label(ctx,n.name,sx,sy-46,11);
  if(n.role==='elder'&&E.st.quest.stage===0){
    const b=Math.abs(Math.sin(E.elapsed*4))*4;
    const by=sy-64-b;
    glow(ctx,sx,by,16,'rgba(255,210,80,0.55)');
    circle(ctx,sx,by,9,'#f5b82e');
    circle(ctx,sx,by,7,'#ffe07a');
    rrect(ctx,sx-1.5,by-5,3,7,1.5,'#5a3700');
    circle(ctx,sx,by+4.5,1.5,'#5a3700');
  }
}
function drawPlayer(ctx,E){
  const p=E.st.player;
  const sx=E.sx(p.x), sy=E.sy(p.y);
  if(p.vehicle){
    shadow(ctx,E,p.x,p.y+2,28);
    ctx.save();
    ctx.strokeStyle='#5a3b22'; ctx.lineWidth=3; ctx.lineCap='round';
    ctx.beginPath();
    ctx.moveTo(sx+p.dir*22,sy-20);
    ctx.lineTo(sx+p.dir*38,sy-27);
    ctx.stroke();
    ctx.restore();
    const spin=E.elapsed*(p.moving?6:0.4);
    for(const off of [-14,14]){
      const wx=sx+off, wy=sy-5;
      circle(ctx,wx,wy,8,'#3b2a1a');
      circle(ctx,wx,wy,6,'#8a6a3f');
      ctx.save(); ctx.strokeStyle='#4a3420'; ctx.lineWidth=1.5;
      for(let i=0;i<4;i++){
        const a=spin+i*Math.PI/2;
        ctx.beginPath();
        ctx.moveTo(wx-Math.cos(a)*5,wy-Math.sin(a)*5);
        ctx.lineTo(wx+Math.cos(a)*5,wy+Math.sin(a)*5);
        ctx.stroke();
      }
      ctx.restore();
      circle(ctx,wx,wy,2,'#d9b36c');
    }
    rrect(ctx,sx-23,sy-27,46,20,4,'#8b5e34');
    ctx.save(); ctx.strokeStyle='#6b4524'; ctx.lineWidth=1.5;
    ctx.beginPath();
    ctx.moveTo(sx-20,sy-20); ctx.lineTo(sx+20,sy-20);
    ctx.moveTo(sx-20,sy-14); ctx.lineTo(sx+20,sy-14);
    ctx.stroke(); ctx.restore();
    rrect(ctx,sx-25,sy-29,50,4,2,'#a97a48');
    rrect(ctx,sx-25,sy-10,50,4,2,'#a97a48');
    ellipse(ctx,sx-11,sy-30,9,5,'#e3c25a');
    ellipse(ctx,sx-13,sy-31,5,3,'#f0d67a');
    rrect(ctx,sx+7,sy-37,13,11,2,'#7a4f2a');
    rrect(ctx,sx+9,sy-35,9,7,1,'#9c6a3c');
  }
  glow(ctx,sx,sy-18,34,'rgba(255,220,140,0.18)');
  const bob=p.moving?Math.abs(Math.sin(E.elapsed*10))*2.2:Math.sin(E.elapsed*2)*0.6;
  drawCharacter(ctx,E,p.x,p.y,'#1f7a78',{dir:p.dir,bob,ring:true});
}

function drawQuest(ctx,E){
  const st=E.st, target=st.quest&&st.quest.target;
  if(!target) return;
  const p=st.player;
  const tx=E.sx(target.x), ty=E.sy(target.y);
  if(E.inView(target.x,target.y,70)){
    const pulse=30+Math.sin(E.elapsed*3.2)*5;
    ctx.save();
    glow(ctx,tx,ty,56,'rgba(255,196,70,0.42)');
    ctx.lineWidth=3;
    ctx.strokeStyle='rgba(255,205,80,0.95)';
    ctx.beginPath(); ctx.arc(tx,ty,pulse,0,Math.PI*2); ctx.stroke();
    ctx.lineWidth=2;
    ctx.strokeStyle='rgba(255,232,150,0.65)';
    ctx.beginPath(); ctx.arc(tx,ty,pulse*0.6,0,Math.PI*2); ctx.stroke();
    const bob=Math.sin(E.elapsed*4.2)*5;
    ctx.translate(tx,ty-pulse-24+bob);
    ctx.beginPath();
    ctx.moveTo(0,11); ctx.lineTo(-9,-5); ctx.lineTo(-3,-5); ctx.lineTo(-3,-15);
    ctx.lineTo(3,-15); ctx.lineTo(3,-5); ctx.lineTo(9,-5); ctx.closePath();
    ctx.fillStyle='#ffd45a'; ctx.fill();
    ctx.lineWidth=2; ctx.strokeStyle='#4a3410'; ctx.stroke();
    ctx.restore();
  } else {
    const wdx=target.x-p.x, wdy=target.y-p.y;
    const ang=Math.atan2(wdy,wdx);
    const cx=E.w*0.5, cy=E.h*0.5, inset=44;
    const hw=Math.max(24,cx-inset), hh=Math.max(24,cy-inset);
    const ca=Math.cos(ang), sa=Math.sin(ang);
    let reach=Infinity;
    if(Math.abs(ca)>1e-4) reach=Math.min(reach,hw/Math.abs(ca));
    if(Math.abs(sa)>1e-4) reach=Math.min(reach,hh/Math.abs(sa));
    if(!isFinite(reach)) reach=0;
    const ax=cx+ca*reach, ay=cy+sa*reach;
    const rx=Math.max(inset,Math.min(E.w-inset,ax));
    const ry=Math.max(inset,Math.min(E.h-inset,ay));
    ctx.save();
    ctx.translate(rx,ry);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(17,0); ctx.lineTo(-10,-10); ctx.lineTo(-4,0); ctx.lineTo(-10,10); ctx.closePath();
    ctx.fillStyle='#ffd45a'; ctx.fill();
    ctx.lineWidth=2.5; ctx.strokeStyle='#3a2a10'; ctx.stroke();
    ctx.restore();
    const dist=Math.round(Math.hypot(wdx,wdy));
    const lx=Math.max(44,Math.min(E.w-44,rx-ca*38));
    const ly=Math.max(24,Math.min(E.h-24,ry-sa*38));
    label(ctx,dist+'m',lx,ly,13);
  }
}

function drawNight(ctx,E){
  const d=E.dark;
  if(d<=0.01) return;
  ctx.save();
  ctx.fillStyle='rgba(10,16,48,'+(d*0.45).toFixed(3)+')';
  ctx.fillRect(0,0,E.w,E.h);
  const cx=E.w*0.5, cy=E.h*0.5;
  const r0=Math.min(E.w,E.h)*0.28;
  const r1=Math.hypot(E.w,E.h)*0.58;
  const g=ctx.createRadialGradient(cx,cy,r0,cx,cy,r1);
  g.addColorStop(0,'rgba(6,10,34,0)');
  g.addColorStop(1,'rgba(6,10,34,'+(d*0.55).toFixed(3)+')');
  ctx.fillStyle=g;
  ctx.fillRect(0,0,E.w,E.h);
  ctx.restore();
}


export function drawScene(ctx,view,st){
  const cam=st.camera;
  const tod=(st.timeOfDay!==undefined?st.timeOfDay:0.4);
  const E={
    w:view.w, h:view.h, cam,
    sx:x=>x-cam.x,
    sy:y=>y-cam.y,
    inView:(x,y,r)=>{
      r=r||0;
      return x+r>=cam.x && x-r<=cam.x+view.w && y+r>=cam.y && y-r<=cam.y+view.h;
    },
    elapsed:(st.elapsed||0),
    st,
    dark:Math.max(0,Math.min(1,(tod-0.45)*1.6))
  };
  ctx.clearRect(0,0,view.w,view.h);
  ctx.fillStyle='#9fb58c';
  ctx.fillRect(0,0,view.w,view.h);
  drawGrass(ctx,E);
  drawWater(ctx,E);
  drawAmbienceBack(ctx,st,cam,view.w,view.h);
  drawRoads(ctx,E);
  drawNature(ctx,E);
  if(typeof LANDMARKS!=='undefined'&&LANDMARKS){
    for(const lm of LANDMARKS){
      if(E.inView(lm.x,lm.y,160)) drawLandmark(ctx,E,lm);
    }
  }
  const world=st.world||{};
  const crystals=world.crystals||[];
  for(const c of crystals){
    if(st.taken&&st.taken.has(c.id)) continue;
    if(E.inView(c.x,c.y,44)) drawCrystal(ctx,E,c);
  }
  if(typeof NPCS!=='undefined'&&NPCS){
    for(const n of NPCS){
      if(E.inView(n.x,n.y,70)) drawNPC(ctx,E,n);
    }
  }
  drawPlayer(ctx,E);
  drawQuest(ctx,E);
  drawNight(ctx,E);
  drawAmbienceFront(ctx,st,cam,view.w,view.h);
  drawMinimap(ctx,view,st,{WORLD,LANDMARKS,LAKE,RIVER,ROADS});
  drawHUD(ctx,view,st);

  ctx.globalAlpha=1;
  ctx.setLineDash([]);
  ctx.globalCompositeOperation='source-over';
}
