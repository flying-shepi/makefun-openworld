// hud-sambanova.js — HUD/title/win screens for Tidewater Vale.
// NOTE: SambaNova API returned 402 PAYMENT_METHOD_REQUIRED (2026-12-26), so this
// code was generated instead by Groq openai/gpt-oss-120b (free tier), same spec.
/************************************************************************************
 * drawHUD(ctx, view, st, helpers)
 *
 * Draws the heads‑up‑display and full‑screen overlay for the game “Tidewater Vale”.
 *
 * Parameters
 *   ctx      – CanvasRenderingContext2D already set to the world canvas.
 *   view     – { w, h } size of the canvas (use for scaling, not hard‑coded 1280×720).
 *   st       – Game state object:
 *                mode: 'title' | 'play' | 'win' (any other value falls back to 'play')
 *                player: { x, y, vehicle: boolean }
 *                quest: { stage, text, target?: { x, y } }   (may be missing or target null)
 *                crystalsGot: number (0‑12)
 *                score: number
 *                message: string (toast)
 *                elapsed: seconds (if > 10000 treat as milliseconds and divide by 1000)
 *   helpers  – OPTIONAL { txt, set }:
 *                txt(t,x,y,sz=14,align='left')  – sets font & alignment then fillText.
 *                set(c)                         – sets both fillStyle and strokeStyle.
 *
 * If helpers or its members are missing, local fall‑backs are created.
 *
 * Integration
 *   Call drawHUD(ctx, view, st, {txt, set}) at the very end of your render loop
 *   (after drawing the world and minimap). This function does **not** touch the minimap
 *   area (top‑right 220×165) and leaves the canvas state clean (save/restore).
 *
 * The function works in three modes:
 *   • 'play' – draws only the in‑game HUD (panels, icons, toast, hint pill).
 *   • 'title' – full‑screen translucent gradient, big title, subtitle, controls card,
 *               decorative crystal, deterministic sparkles, sine‑wave “tide” lines,
 *               and a pulsing “Press Enter to explore” prompt.
 *   • 'win'   – similar overlay but with “The Vale is lit again!” heading,
 *               different subtitle, a stats card (crystals, score, time) and
 *               “Press R to play again” prompt.
 ************************************************************************************/

export function drawHUD(ctx, view, st, helpers = {}) {
    // -------------------------------------------------------------------------
    // Helper defaults
    // -------------------------------------------------------------------------
    const txt = helpers.txt || ((t, x, y, sz = 14, align = 'left') => {
        ctx.font = `${sz}px sans-serif`;
        ctx.textAlign = align;
        ctx.fillText(t, x, y);
    });
    const set = helpers.set || ((c) => {
        ctx.fillStyle = c;
        ctx.strokeStyle = c;
    });

    // -------------------------------------------------------------------------
    // Generic utilities
    // -------------------------------------------------------------------------
    const rr = (x, y, w, h, r) => {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    };

    const wrapText = (text, maxW, lineH, maxLines, fontSize) => {
        ctx.font = `${fontSize}px sans-serif`;
        const words = text.split(/\s+/);
        const lines = [];
        let cur = '';
        for (let w of words) {
            const test = cur ? cur + ' ' + w : w;
            if (ctx.measureText(test).width <= maxW) {
                cur = test;
            } else {
                lines.push(cur);
                cur = w;
                if (lines.length >= maxLines) break;
            }
        }
        if (cur && lines.length < maxLines) lines.push(cur);
        return lines;
    };

    const formatTime = (seconds) => {
        const s = Math.floor(seconds);
        const m = Math.floor(s / 60);
        const ss = s % 60;
        return `${m}:${ss.toString().padStart(2, '0')}`;
    };

    // Normalize elapsed
    let elapsed = st.elapsed ?? 0;
    if (elapsed > 10000) elapsed /= 1000;

    // -------------------------------------------------------------------------
    // Mode dispatch
    // -------------------------------------------------------------------------
    const mode = st.mode === 'title' || st.mode === 'win' ? st.mode : 'play';

    if (mode === 'play') {
        drawPlayHUD();
    } else {
        drawOverlay(mode);
    }

    // -------------------------------------------------------------------------
    // PLAY HUD IMPLEMENTATION
    // -------------------------------------------------------------------------
    function drawPlayHUD() {
        ctx.save();

        const panelX = 20;
        const panelY = 20;
        const panelW = 300;
        const padding = 12;
        const lineH = 18;
        const titleSize = 17;
        const labelSize = 12;
        const contentSize = 14;
        const iconSize = 16;
        const statIconSize = 14;
        const chipHeight = 20;

        // Gather content measurements
        const quest = st.quest || {};
        const questText = quest.text || '';
        const target = quest.target || null;

        // Title row height (icon + text)
        const titleRowH = Math.max(iconSize, titleSize);

        // Quest label
        const questLabel = 'QUEST';
        // Quest text wrapped (max width = panelW - 2*padding)
        const questLines = wrapText(questText, panelW - 2 * padding, lineH, 3, contentSize);
        const questTextH = questLines.length * lineH;

        // Objective row (arrow + distance) if target exists
        const objectiveRowH = target ? lineH : 0;

        // Stats row height
        const statsRowH = Math.max(statIconSize, contentSize);

        // Chip row height (if vehicle)
        const chipRowH = st.player?.vehicle ? chipHeight : 0;

        // Compute total panel height
        const panelH = padding * 2 + titleRowH + padding + labelSize + padding +
            questTextH + (target ? padding + objectiveRowH : 0) + padding +
            statsRowH + (chipRowH ? padding + chipRowH : 0) + padding;

        // Background + border
        ctx.save();
        ctx.globalAlpha = 0.66;
        set('rgba(8,32,44,1)'); // deep teal/navy fill (alpha applied later)
        rr(panelX, panelY, panelW, panelH, 12);
        ctx.fill();
        ctx.globalAlpha = 0.55;
        set('rgba(232,197,106,1)'); // gold border
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();

        // ---------- Title Row ----------
        const titleX = panelX + padding + iconSize + 6;
        const titleY = panelY + padding + titleSize * 0.75;
        // Crystal diamond icon (simple rhombus)
        ctx.save();
        ctx.translate(panelX + padding, panelY + padding + iconSize / 2);
        ctx.rotate(-Math.PI / 6);
        ctx.beginPath();
        ctx.moveTo(0, -iconSize / 2);
        ctx.lineTo(iconSize / 2, 0);
        ctx.lineTo(0, iconSize / 2);
        ctx.lineTo(-iconSize / 2, 0);
        ctx.closePath();
        set('#f2d38a');
        ctx.fill();
        ctx.restore();

        set('#f2d38a');
        txt('Tidewater Vale', titleX, titleY, titleSize, 'left');

        // ---------- Quest Section ----------
        let curY = panelY + padding + titleRowH + padding;
        set('rgba(232,197,106,0.8)');
        txt(questLabel, panelX + padding, curY + labelSize * 0.8, labelSize, 'left');
        curY += labelSize + padding;

        // Quest text lines
        set('#f5f5f5');
        for (let line of questLines) {
            txt(line, panelX + padding, curY + contentSize * 0.8, contentSize, 'left');
            curY += lineH;
        }

        // Objective arrow + distance
        if (target) {
            const player = st.player || { x: 0, y: 0 };
            const dx = target.x - player.x;
            const dy = target.y - player.y;
            const angle = Math.atan2(dy, dx);
            const distM = Math.round(Math.hypot(dx, dy) / 10);
            const arrowSize = 12;
            const pulse = 0.9 + 0.1 * Math.sin(elapsed * 4);
            const arrowX = panelX + padding + arrowSize;
            const arrowY = curY + lineH / 2;

            // Pulsing arrow
            ctx.save();
            ctx.translate(arrowX, arrowY);
            ctx.rotate(angle);
            ctx.scale(pulse, pulse);
            ctx.beginPath();
            ctx.moveTo(arrowSize, 0);
            ctx.lineTo(-arrowSize * 0.7, arrowSize * 0.7);
            ctx.lineTo(-arrowSize * 0.7, -arrowSize * 0.7);
            ctx.closePath();
            set('#f2d38a');
            ctx.fill();
            ctx.restore();

            // Distance text
            txt(`${distM} m`, arrowX + arrowSize + 8, curY + lineH * 0.8,
                contentSize, 'left');
            curY += objectiveRowH + padding;
        }

        // ---------- Stats Row ----------
        const statsY = curY + statsRowH * 0.5;
        let statX = panelX + padding;

        // Crystal icon (diamond with facet lines)
        ctx.save();
        ctx.translate(statX + statIconSize / 2, statsY);
        ctx.rotate(-Math.PI / 6);
        ctx.beginPath();
        ctx.moveTo(0, -statIconSize / 2);
        ctx.lineTo(statIconSize / 2, 0);
        ctx.lineTo(0, statIconSize / 2);
        ctx.lineTo(-statIconSize / 2, 0);
        ctx.closePath();
        set('#00bcd4');
        ctx.fill();
        // facet lines
        ctx.strokeStyle = 'rgba(255,255,255,0.4)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, -statIconSize / 2);
        ctx.lineTo(0, statIconSize / 2);
        ctx.moveTo(-statIconSize / 2, 0);
        ctx.lineTo(statIconSize / 2, 0);
        ctx.stroke();
        ctx.restore();

        statX += statIconSize + 6;
        set('#e8c56a');
        txt(`${st.crystalsGot} / 12`, statX, statsY + contentSize * 0.3,
            contentSize, 'left');

        // Progress bar background
        const barW = 80;
        const barH = 8;
        const barX = panelX + panelW - padding - barW;
        const barY = statsY - barH / 2;
        ctx.save();
        ctx.globalAlpha = 0.3;
        set('#000');
        rr(barX, barY, barW, barH, 3);
        ctx.fill();
        ctx.restore();

        // Progress bar fill
        const fillW = Math.min(barW, (st.crystalsGot / 12) * barW);
        ctx.save();
        set('#00bcd4');
        rr(barX, barY, fillW, barH, 3);
        ctx.fill();
        ctx.restore();

        // Score icon (5‑point star)
        const starSize = statIconSize;
        const starX = statX + 60;
        const starY = statsY;
        ctx.save();
        ctx.translate(starX, starY);
        ctx.beginPath();
        const outer = starSize / 2;
        const inner = outer * 0.5;
        for (let i = 0; i < 5; i++) {
            const ang = (i * 2 * Math.PI) / 5 - Math.PI / 2;
            ctx.lineTo(Math.cos(ang) * outer, Math.sin(ang) * outer);
            const angInner = ang + Math.PI / 5;
            ctx.lineTo(Math.cos(angInner) * inner, Math.sin(angInner) * inner);
        }
        ctx.closePath();
        set('#f2d38a');
        ctx.fill();
        ctx.restore();

        // Score number
        txt(`${st.score}`, starX + starSize + 6, statsY + contentSize * 0.3,
            contentSize, 'left');

        // ---------- Vale‑cart Chip ----------
        if (st.player?.vehicle) {
            const chipW = ctx.measureText('Vale‑cart').width + 20;
            const chipX = panelX + panelW - padding - chipW;
            const chipY = curY + chipRowH;
            ctx.save();
            set('#004d40');
            rr(chipX, chipY, chipW, chipHeight, 6);
            ctx.fill();
            // wheel glyph (simple circle with spokes)
            const wheelR = 4;
            const wheelX = chipX + 8;
            const wheelY = chipY + chipHeight / 2;
            ctx.beginPath();
            ctx.arc(wheelX, wheelY, wheelR, 0, 2 * Math.PI);
            set('#b2dfdb');
            ctx.fill();
            ctx.strokeStyle = '#004d40';
            ctx.lineWidth = 1;
            for (let i = 0; i < 4; i++) {
                const a = (i * Math.PI) / 2;
                ctx.beginPath();
                ctx.moveTo(wheelX + Math.cos(a) * wheelR, wheelY + Math.sin(a) * wheelR);
                ctx.lineTo(wheelX - Math.cos(a) * wheelR, wheelY - Math.sin(a) * wheelR);
                ctx.stroke();
            }
            // Text
            set('#e8c56a');
            txt('Vale‑cart', chipX + 14, chipY + chipHeight * 0.7,
                contentSize, 'left');
            ctx.restore();
        }

        // ---------- Bottom‑center Controls Pill ----------
        const hintLines = [
            'WASD / Arrows  move',
            'E  talk / interact',
            'F  vale‑cart'
        ];
        const hintText = hintLines.join('    ');
        const hintFont = 13;
        ctx.font = `${hintFont}px sans-serif`;
        const hintW = ctx.measureText(hintText).width + 40;
        const pillH = 28;
        const pillX = (view.w - hintW) / 2;
        const pillY = view.h - pillH - 20;
        ctx.save();
        ctx.globalAlpha = 0.6;
        set('#111');
        rr(pillX, pillY, hintW, pillH, pillH / 2);
        ctx.fill();
        ctx.restore();

        set('#e8c56a');
        txt(hintText, view.w / 2, pillY + pillH * 0.63, hintFont, 'center');

        // ---------- Toast (message) ----------
        if (st.message) {
            const toastFont = 15;
            const toastLines = wrapText(st.message, view.w * 0.7, lineH, 2, toastFont);
            const toastW = Math.max(...toastLines.map(l => ctx.measureText(l).width)) + 30;
            const toastH = toastLines.length * lineH + 20;
            const toastX = (view.w - toastW) / 2;
            const toastY = pillY - toastH - 10;
            ctx.save();
            ctx.globalAlpha = 0.8;
            set('#222');
            rr(toastX, toastY, toastW, toastH, 10);
            ctx.fill();
            ctx.restore();

            set('#f2d38a');
            const txtY0 = toastY + lineH;
            toastLines.forEach((l, i) => {
                txt(l, view.w / 2, txtY0 + i * lineH, toastFont, 'center');
            });
        }

        ctx.restore();
    }

    // -------------------------------------------------------------------------
    // OVERLAY (title / win) IMPLEMENTATION
    // -------------------------------------------------------------------------
    function drawCrystal(x, y, size, color) {
        ctx.save();
        set(color);
        const w = size * 0.62, h = size;
        const top = {x: x, y: y - h / 2},
              right = {x: x + w / 2, y: y},
              bottom = {x: x, y: y + h / 2},
              left = {x: x - w / 2, y: y};

        ctx.beginPath();
        ctx.moveTo(top.x, top.y);
        ctx.lineTo(right.x, right.y);
        ctx.lineTo(bottom.x, bottom.y);
        ctx.lineTo(left.x, left.y);
        ctx.closePath();
        ctx.fill();

        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(0,0,0,0.6)";
        ctx.stroke();

        ctx.strokeStyle = "rgba(255,255,255,0.45)";
        ctx.lineWidth = 0.8;
        const pts = [top, right, bottom, left];
        for (let i = 0; i < pts.length; i++) {
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(pts[i].x, pts[i].y);
            ctx.stroke();
        }

        const hlRadius = size * 0.07,
              hlOffset = size * 0.12;
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.beginPath();
        ctx.arc(top.x, top.y + hlOffset, hlRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    function drawOverlay(overlayMode) {
        ctx.save();

        // Gradient overlay
        const grad = ctx.createLinearGradient(0, 0, 0, view.h);
        grad.addColorStop(0, 'rgba(8,32,44,0.55)');
        grad.addColorStop(1, 'rgba(0,0,0,0.75)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, view.w, view.h);

        // Deterministic sparkles (small circles)
        const sparkCount = 12;
        for (let i = 0; i < sparkCount; i++) {
            const phase = (i * 0.7 + elapsed * 0.5) % (2 * Math.PI);
            const radius = 2 + Math.sin(phase * 3) * 1;
            const alpha = 0.5 + 0.5 * Math.sin(phase * 2);
            const x = (Math.sin(phase * 0.9) * 0.5 + 0.5) * view.w;
            const y = (Math.cos(phase * 1.1) * 0.5 + 0.5) * view.h * 0.6;
            ctx.save();
            ctx.globalAlpha = alpha;
            set('#f2d38a');
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, 2 * Math.PI);
            ctx.fill();
            ctx.restore();
        }

        // Bottom sine‑wave lines (tide motif)
        const waveCount = 3;
        const waveY = view.h - 70;
        ctx.save();
        ctx.lineWidth = 2;
        for (let i = 0; i < waveCount; i++) {
            const amp = 8 + i * 3;
            const freq = 0.02 + i * 0.005;
            const offset = (elapsed * 30 + i * 40) % view.w;
            ctx.beginPath();
            for (let x = -view.w; x <= view.w * 2; x += 4) {
                const y = waveY + Math.sin((x + offset) * freq) * amp;
                ctx.lineTo(x, y);
            }
            set(i % 2 === 0 ? '#00bcd4' : '#f2d38a');
            ctx.stroke();
        }
        ctx.restore();

        // Title & subtitle
        const bigTitle = overlayMode === 'title' ? 'Tidewater Vale' : 'The Vale is lit again!';
        const subTitle = overlayMode === 'title'
            ? 'Where the fading light whispers secrets of the sea and sky.'
            : 'Every crystal hums with tide‑light once more.';
        const titleY = view.h * 0.30;

        // Glowing crystal above title
        ctx.save();
        ctx.shadowColor = 'rgba(242,211,138,0.8)';
        ctx.shadowBlur = 12;
        drawCrystal(view.w / 2, titleY - 60, 44, '#f2d38a');
        ctx.restore();

        // Title text
        ctx.save();
        ctx.font = '68px Georgia, "Times New Roman", serif';
        ctx.textAlign = 'center';
        const goldGrad = ctx.createLinearGradient(0, 0, 0, 80);
        goldGrad.addColorStop(0, '#f2d38a');
        goldGrad.addColorStop(1, '#c5a15b');
        ctx.fillStyle = goldGrad;
        ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.shadowBlur = 6;
        ctx.fillText(bigTitle, view.w / 2, titleY);
        ctx.restore();

        // Subtitle
        ctx.save();
        ctx.font = '19px sans-serif';
        ctx.fillStyle = '#f5f5dc';
        ctx.textAlign = 'center';
        ctx.fillText(subTitle, view.w / 2, titleY + 40);
        ctx.restore();

        // Common card geometry (centered below subtitle)
        const cardW = view.w * 0.6;
        const lineHc = 22;
        const cardX = (view.w - cardW) / 2;
        const cardY = titleY + 80;

        if (overlayMode === 'title') {
            // Controls card
            const ctrlLines = [
                ['Enter', '— begin exploring'],
                ['WASD / Arrow keys', '— move'],
                ['E', '— talk / interact'],
                ['F', '— hop on the vale‑cart']
            ];
            const cardH = ctrlLines.length * lineHc + 40;

            ctx.save();
            ctx.globalAlpha = 0.6;
            set('#111');
            rr(cardX, cardY, cardW, cardH, 12);
            ctx.fill();
            ctx.restore();

            // Render control rows
            ctx.save();
            ctx.font = '16px sans-serif';
            ctx.textBaseline = 'middle';
            const keyColor = '#f2d38a';
            const descColor = '#f5f5dc';
            ctrlLines.forEach((pair, idx) => {
                const y = cardY + 20 + idx * lineHc + lineHc / 2;
                set(keyColor);
                txt(pair[0], cardX + 20, y, 16, 'left');
                set(descColor);
                txt(pair[1], cardX + cardW * 0.45, y, 16, 'left');
            });
            ctx.restore();

            // Prompt (pulsing)
            const promptText = 'Press Enter to explore';
            const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3);
            ctx.save();
            ctx.globalAlpha = pulse;
            ctx.font = '22px sans-serif';
            ctx.fillStyle = '#f2d38a';
            ctx.textAlign = 'center';
            ctx.fillText(promptText, view.w / 2, cardY + cardH + 40);
            ctx.restore();
        } else if (overlayMode === 'win') {
            // Stats card (replaces controls card)
            const statsW = 260;
            const statsH = 100;
            const statsX = (view.w - statsW) / 2;
            const statsY = cardY; // same vertical start as controls card would be

            ctx.save();
            ctx.globalAlpha = 0.7;
            set('#111');
            rr(statsX, statsY, statsW, statsH, 10);
            ctx.fill();
            ctx.restore();

            const crystalsGot = st?.crystalsGot ?? 0;
            const score = st?.score ?? 0;
            const timeStr = formatTime(elapsed);

            ctx.save();
            ctx.font = '18px sans-serif';
            ctx.textAlign = 'center';
            set('#e8c56a');
            txt(`Crystals: ${crystalsGot} / 12`, statsX + statsW / 2, statsY + 28, 18, 'center');
            txt(`Score: ${score}`, statsX + statsW / 2, statsY + 56, 18, 'center');
            txt(`Time: ${timeStr}`, statsX + statsW / 2, statsY + 84, 18, 'center');
            ctx.restore();

            // Prompt (pulsing)
            const promptText = 'Press R to play again';
            const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3);
            ctx.save();
            ctx.globalAlpha = pulse;
            ctx.font = '22px sans-serif';
            ctx.fillStyle = '#f2d38a';
            ctx.textAlign = 'center';
            ctx.fillText(promptText, view.w / 2, statsY + statsH + 40);
            ctx.restore();
        }

        ctx.restore();
    }
}
