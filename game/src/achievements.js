const EASE_OUT = t => 1 - Math.pow(1 - t, 3);

export function drawAchievementBanner(ctx, ach, t, W, H) {
    if (t >= 4) return false;
    ctx.save();
    const panelW = W * 0.42;
    const panelH = H * 0.15;
    const y = H * (-0.16 + EASE_OUT(Math.min(t, 1)) * 0.2);
    const fade = t > 3.2 ? 1 - EASE_OUT((t - 3.2) / 0.8) : 1;
    ctx.globalAlpha = fade;

    // Background
    ctx.fillStyle = '#fff7df';
    ctx.strokeStyle = '#ffd45a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    roundRectPath(ctx, W / 2 - panelW / 2, y, panelW, panelH, 10);
    ctx.fill();
    ctx.stroke();

    // Shadow
    ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 5;
    ctx.fillRect(W / 2 - panelW / 2, y, panelW, panelH);
    ctx.shadowBlur = 0;

    // Shimmer
    const shimmerPos = (t % 2) * panelW;
    ctx.fillStyle = `rgba(255, 212, 90, ${fade * 0.3})`;
    ctx.fillRect(shimmerPos - panelW / 2, y, panelW / 2, panelH);

    // Medallion
    ctx.font = '36px serif';
    const iconSize = 64;
    ctx.fillStyle = '#fff7df';
    ctx.strokeStyle = '#ffd45a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(W / 2 - panelW / 2 + iconSize / 2 + 10, y + panelH / 2, iconSize / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#000';
    ctx.textAlign = 'center';
    ctx.fillText(ach.icon, W / 2 - panelW / 2 + iconSize / 2 + 10, y + panelH / 2 + 15);

    // Sparkles
    if (t < 1) {
        ctx.fillStyle = '#ffd45a';
        for (let i = 0; i < 5; i++) {
            const angle = (t * 10 + i * 0.6) % (Math.PI * 2);
            const dist = Math.sin(t * 10 + i * 0.6) * 20;
            ctx.fillRect(W / 2 - panelW / 2 + iconSize / 2 + 10 + Math.cos(angle) * dist,
                         y + panelH / 2 + Math.sin(angle) * dist, 2, 2);
        }
    }

    // Text
    ctx.fillStyle = '#000';
    ctx.font = 'bold 24px serif';
    ctx.textAlign = 'left';
    ctx.fillText('ACHIEVEMENT UNLOCKED', W / 2 - panelW / 2 + iconSize + 20, y + panelH * 0.3);
    ctx.font = '20px serif';
    ctx.fillText(ach.name, W / 2 - panelW / 2 + iconSize + 20, y + panelH * 0.55);
    ctx.font = '16px serif';
    ctx.fillText(ach.desc, W / 2 - panelW / 2 + iconSize + 20, y + panelH * 0.75);

    ctx.restore();
    return true;
}

export function drawCodexPanel(ctx, entries, W, H) {
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#fff7df';
    ctx.strokeStyle = '#ffd45a';
    ctx.lineWidth = 4;
    ctx.textAlign = 'center';
    ctx.font = 'bold 32px serif';
    ctx.fillText('Vale Codex', W / 2, H * 0.1);

    const panelW = W * 0.8;
    const panelH = H * 0.7;
    const startX = W / 2 - panelW / 2;
    const startY = H * 0.15;
    const rowH = panelH / 4;
    const colW = panelW / 2;
    const iconSize = 48;

    ctx.beginPath();
    roundRectPath(ctx, startX, startY, panelW, panelH, 10);
    ctx.fill();
    ctx.stroke();

    entries.forEach((entry, i) => {
        const rowY = startY + (i % 4) * rowH;
        const colX = startX + (Math.floor(i / 4) % 2) * colW;
        ctx.fillStyle = entry.unlocked ? '#000' : '#888';
        ctx.font = '20px serif';
        ctx.fillText(entry.unlocked ? entry.name : '???', colX + iconSize + 10, rowY + rowH * 0.55);
        ctx.font = '16px serif';
        ctx.fillText(entry.unlocked ? entry.desc : '', colX + iconSize + 10, rowY + rowH * 0.75);

        ctx.fillStyle = entry.unlocked ? '#fff7df' : '#888';
        ctx.strokeStyle = entry.unlocked ? '#ffd45a' : '#888';
        ctx.beginPath();
        ctx.arc(colX + iconSize / 2, rowY + rowH / 2, iconSize / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#000';
        ctx.font = '32px serif';
        ctx.fillText(entry.unlocked ? entry.icon : '?', colX + iconSize / 2, rowY + rowH / 2 + 15);
    });

    ctx.fillStyle = '#fff7df';
    ctx.font = '16px serif';
    ctx.fillText('Press Tab to close', W / 2, H * 0.9);
    ctx.restore();
}

export function makeAchievementQueue() {
    let queue = [];
    let current = null;
    let startTime = 0;

    function push(ach) {
        queue.push(ach);
    }

    function draw(ctx, dt, W, H) {
        if (!current && queue.length > 0) {
            current = queue.shift();
            startTime = performance.now() / 1000;
        }
        if (current) {
            const t = performance.now() / 1000 - startTime;
            if (!drawAchievementBanner(ctx, current, t, W, H)) {
                current = null;
            }
        }
    }

    return { push, draw };
}

function roundRectPath(ctx, x, y, w, h, r) {
    if (w < 2 * r) r = w / 2;
    if (h < 2 * r) r = h / 2;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}
