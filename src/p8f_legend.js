// ======================= THE LEGEND CARD: a poster made from your own run =======================
// The share card used to be a flat gradient with numbers on it. Now it is a portrait (4:5, 1080×1350) poster
// cut from the run itself: the real frame of the hero toppling under the killing blow (grabbed from the game
// canvas a beat into The Fall, still in colour), and, if the run had one, a GLORY medallion holding the frame
// just after its finest kill (a dragon over a nemesis over a rare beast). Around them: the Ballad's name and
// epithet, the line, the killer, the wave, four stats, the death verse and the challenge link. Tap the card
// to share it (the same duel link as ⚔ CHALLENGE A FRIEND). Where there is no canvas to grab (the test stub,
// a failed read) a painted moonlit valley stands in, so the card is never empty.
const LC_W = 1080, LC_H = 1350, LC_SNAP = 0.25;
var legend = { fall: null, glory: null, gloryRank: 0, pend: null, earned: 0, rec: false, run: -1 };
const LC_GLORY = { rare: 1, nemesis: 2, dragon: 3 };

// cut a w×h (CSS px) window of the game canvas centred on a screen point into a new outW×outH canvas
function legendGrab(cx, cy, w, h, outW, outH) {
  try {
    const src = canvas; if (!src || !src.width || src.width < 32 || typeof document === 'undefined') return null;
    const s = src.width / Math.max(1, W), k = Math.min(1, W / w, H / h);
    const sw = w * k * s, sh = h * k * s;
    const sx = Math.max(0, Math.min(src.width - sw, cx * s - sw / 2)), sy = Math.max(0, Math.min(src.height - sh, cy * s - sh / 2));
    const c = document.createElement('canvas'); c.width = outW; c.height = outH;
    const g = c.getContext && c.getContext('2d'); if (!g || !g.drawImage) return null;
    g.drawImage(src, sx, sy, sw, sh, 0, 0, outW, outH);
    return c;
  } catch (e) { return null; }
}
function legendShotSize() { const cw = Math.min(W, H * 1.55, 640); return [cw, cw / 1.55]; }

// ---- the fall: grab the frame a beat in, before the colour drains ----
startFall = (function (orig) {
  return function () { legend.fall = null; legend.run = runId; return orig.apply(this, arguments); };
})(startFall);
drawFall = (function (orig) {
  return function () {
    if (legend.clean === 'fall' && fall && !legend.fall) {
      const [hx, hy] = toScreen(player.x, player.y - 30), [w, h] = legendShotSize();
      legend.fall = legendGrab(hx, hy, w, h, 930, 600) || 'none';
      legendPaint();
    }
    return orig.apply(this, arguments);
  };
})(drawFall);
// a frame meant for the card is drawn clean: no floating numbers, captions, cut-ins or letterbox
function lcQuiet(o) { return function () { if (legend.clean) return; return o.apply(this, arguments); }; }
drawSlain = lcQuiet(drawSlain); drawCutIn = lcQuiet(drawCutIn); drawFinaleCut = lcQuiet(drawFinaleCut);

// ---- glory: the frame on screen as the run's finest kill lands ----
killEnemy = (function (orig) {
  return function (e) {
    let rank = 0, label = '';
    try {
      if (e && !e.dead && state === 'play') {
        if (e.type === 'dragon') { rank = LC_GLORY.dragon; label = 'Slew ' + titleCase(String((e.skin && e.skin.name) || 'the Dragon')); }
        else if (e.nemesis) { rank = LC_GLORY.nemesis; label = 'Avenged on ' + (e.nName || 'the Nemesis'); }
        else if (e.rare) { rank = LC_GLORY.rare; label = 'Felled ' + (e.name || 'a Rare Beast'); }
      }
    } catch (err) { rank = 0; }
    // the canvas still holds the last frame drawn: the beast on its feet as the blow lands
    if (rank && rank >= legend.gloryRank) { legend.pend = { rank, label, x: e.x, y: e.y, w: wave }; legendStep(); }
    return orig.apply(this, arguments);
  };
})(killEnemy);
function legendStep() {
  const p = legend.pend; if (!p) return;
  legend.pend = null;
  try {
    const [sx, sy] = toScreen(p.x, p.y - 40), side = Math.min(W, H, 380) * 0.9;
    const c = legendGrab(sx, sy, side, side, 420, 420);
    if (c) { legend.glory = { c, label: p.label, w: p.w }; legend.gloryRank = p.rank; }
  } catch (e) {}
}
render = (function (orig) {
  return function () {
    if (!(fall && !fall.shown && !legend.fall && fall.run === runId && fall.t + 0.02 >= LC_SNAP)) return orig();
    const ft = floatTexts; floatTexts = []; legend.clean = 'fall';
    try { orig(); } finally { floatTexts = ft; legend.clean = false; }
  };
})(render);
resetGame = (function (orig) {
  return function () { legend.glory = null; legend.gloryRank = 0; legend.pend = null; legend.fall = null; return orig.apply(this, arguments); };
})(resetGame);

// ---- the card ----
function drawRunCard(earned) { legend.earned = earned | 0; legendPaint(); }
renderGameOver = (function (orig) {
  return function (earned, prevBest) { legend.rec = wave > prevBest && prevBest > 0; const r = orig.apply(this, arguments); legendPaint(); return r; };
})(renderGameOver);
function lcRank() { return wave >= 15 ? 'Wyrm-Bane' : wave >= 9 ? 'Dragon Slayer' : wave >= 6 ? 'Veteran' : wave >= 3 ? 'Squire' : 'Recruit'; }
function lcFit(g, text, maxW, size, style, min) {
  let s = size; g.font = `${style} ${s}px Georgia,'Times New Roman',serif`;
  while (s > (min || 12) && g.measureText(text).width > maxW) { s -= 2; g.font = `${style} ${s}px Georgia,'Times New Roman',serif`; }
  return s;
}
function lcWrap(g, text, maxW) {
  const words = String(text).split(/\s+/), lines = []; let cur = '';
  for (const wd of words) { const t = cur ? cur + ' ' + wd : wd; if (cur && g.measureText(t).width > maxW) { lines.push(cur); cur = wd; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}
function lcArch(g, x, y, w, h, a) {
  g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + a);
  g.bezierCurveTo(x, y + a * 0.35, x + w * 0.22, y, x + w / 2, y);
  g.bezierCurveTo(x + w * 0.78, y, x + w, y + a * 0.35, x + w, y + a);
  g.lineTo(x + w, y + h); g.closePath();
}
// a painted stand-in when there is no frame to show
function lcPainted(g, x, y, w, h) {
  const sky = g.createLinearGradient(0, y, 0, y + h); sky.addColorStop(0, '#1a0a12'); sky.addColorStop(0.55, '#4a160c'); sky.addColorStop(1, '#9a3a0c');
  g.fillStyle = sky; g.fillRect(x, y, w, h);
  const mx = x + w * 0.68, my = y + h * 0.3, mg = g.createRadialGradient(mx, my, 8, mx, my, h * 0.4);
  mg.addColorStop(0, 'rgba(255,220,150,.95)'); mg.addColorStop(0.2, 'rgba(255,170,80,.5)'); mg.addColorStop(1, 'rgba(255,120,40,0)');
  g.fillStyle = mg; g.fillRect(x, y, w, h);
  g.fillStyle = '#0c0506'; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + h * 0.72);
  for (let i = 0; i <= 32; i++) { const px = x + w * i / 32; g.lineTo(px, y + h * 0.72 - 40 * Math.abs(Math.sin(i * 0.7 + 1)) - 14); }
  g.lineTo(x + w, y + h); g.fill();
  // a wyrm across the moon
  g.save(); g.translate(mx - 30, my + 10); g.fillStyle = '#120608';
  g.beginPath(); g.moveTo(-90, 10); g.quadraticCurveTo(-20, -60, 0, -4); g.quadraticCurveTo(40, -70, 110, -6); g.quadraticCurveTo(40, -20, 10, 14); g.quadraticCurveTo(-30, -10, -90, 10); g.fill();
  g.beginPath(); g.ellipse(4, 6, 34, 10, -0.1, 0, TAU); g.fill(); g.beginPath(); g.moveTo(34, 2); g.lineTo(64, -8); g.lineTo(40, 12); g.fill();
  g.restore();
}
function lcFleuron(g, x, y, s) {
  g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillStyle = '#d9a441'; g.fillRect(-s / 2, -s / 2, s, s); g.fillStyle = '#140808'; g.fillRect(-s / 4, -s / 4, s / 2, s / 2); g.restore();
}
function legendPaint() {
  try {
    const c = $('go-card'); if (!c || !c.getContext) return;
    if (c.width !== LC_W) { c.width = LC_W; c.height = LC_H; }
    const g = c.getContext('2d'); if (!g) return;
    const B = typeof ballad !== 'undefined' && ballad ? ballad : null;
    const first = B ? B.first : 'The Hero', epi = B ? (B.epithet || (typeof balladEpithet === 'function' ? balladEpithet() : '')) : '';
    const ord = B && typeof lineOrd === 'function' ? lineOrd(B.n) : 'first';
    const killer = fall && fall.last && fall.last.n ? fall.last.n : 'an unknown blade';
    const weap = WEAPONS[selectedWeapon] ? WEAPONS[selectedWeapon].name : 'Longsword';
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.textBaseline = 'alphabetic';
    // ground: oxblood to ink, with a faint weave
    const bg = g.createRadialGradient(LC_W / 2, LC_H * 0.38, 60, LC_W / 2, LC_H * 0.45, LC_H * 0.8);
    bg.addColorStop(0, '#3c140e'); bg.addColorStop(0.6, '#1c0908'); bg.addColorStop(1, '#0a0405');
    g.fillStyle = bg; g.fillRect(0, 0, LC_W, LC_H);
    const rng = cRng(7331); g.fillStyle = 'rgba(255,200,140,.035)';
    for (let i = 0; i < 900; i++) g.fillRect(rng() * LC_W, rng() * LC_H, 2, 2);
    // gilded frame
    g.strokeStyle = '#d9a441'; g.lineWidth = 4; g.strokeRect(26, 26, LC_W - 52, LC_H - 52);
    g.strokeStyle = 'rgba(217,164,65,.45)'; g.lineWidth = 1.5; g.strokeRect(40, 40, LC_W - 80, LC_H - 80);
    for (const [fx, fy] of [[26, 26], [LC_W - 26, 26], [26, LC_H - 26], [LC_W - 26, LC_H - 26]]) lcFleuron(g, fx, fy, 22);
    g.textAlign = 'center';
    // kicker and title
    g.fillStyle = '#d9a441'; g.font = "600 22px Georgia,'Times New Roman',serif";
    g.fillText('S W O R D   &   D R A G O N   ·   A S H E S   O F   T H E   W Y R M', LC_W / 2, 92);
    const title = `The Ballad of ${first}${epi ? ' ' + epi : ''}`;
    lcFit(g, title, LC_W - 170, 60, 'italic 700', 34); g.fillStyle = '#fff3d6'; g.shadowColor = 'rgba(255,90,30,.55)'; g.shadowBlur = 22;
    g.fillText(title, LC_W / 2, 164); g.shadowBlur = 0;
    g.fillStyle = '#c9a87a'; g.font = "italic 26px Georgia,'Times New Roman',serif";
    g.fillText(`the ${ord} of the line  ·  ${weap}`, LC_W / 2, 206);
    // the picture
    const px = 75, py = 236, pw = 930, ph = 600, pa = 140;
    g.save(); lcArch(g, px, py, pw, ph, pa); g.clip();
    const shot = legend.fall && legend.fall !== 'none' ? legend.fall : null;
    if (shot) {
      g.drawImage(shot, px, py, pw, ph);
      // warm grade and a dark foot for the caption
      g.globalCompositeOperation = 'soft-light'; const gr = g.createLinearGradient(0, py, 0, py + ph);
      gr.addColorStop(0, 'rgba(255,170,90,.55)'); gr.addColorStop(1, 'rgba(90,10,10,.6)'); g.fillStyle = gr; g.fillRect(px, py, pw, ph);
      g.globalCompositeOperation = 'source-over';
    } else lcPainted(g, px, py, pw, ph);
    const vg = g.createRadialGradient(px + pw / 2, py + ph * 0.48, ph * 0.3, px + pw / 2, py + ph * 0.5, pw * 0.66);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(8,2,2,.78)'); g.fillStyle = vg; g.fillRect(px, py, pw, ph);
    const ft = g.createLinearGradient(0, py + ph - 190, 0, py + ph); ft.addColorStop(0, 'rgba(10,2,2,0)'); ft.addColorStop(1, 'rgba(10,2,2,.92)');
    g.fillStyle = ft; g.fillRect(px, py + ph - 190, pw, 190);
    g.restore();
    lcArch(g, px, py, pw, ph, pa); g.strokeStyle = '#d9a441'; g.lineWidth = 5; g.stroke();
    lcArch(g, px + 12, py + 12, pw - 24, ph - 24, pa - 10); g.strokeStyle = 'rgba(217,164,65,.35)'; g.lineWidth = 1.5; g.stroke();
    // caption: who did it
    const glory = legend.glory, capW = glory ? pw - 360 : pw - 80, capX = glory ? px + 40 + capW / 2 : LC_W / 2;
    g.fillStyle = '#ff6a50'; g.font = "700 22px Georgia,'Times New Roman',serif"; g.fillText('☠  SLAIN BY', capX, py + ph - 82);
    lcFit(g, killer.toUpperCase(), capW, 42, '700', 22); g.fillStyle = '#ffe2d6'; g.shadowColor = 'rgba(0,0,0,.9)'; g.shadowBlur = 10;
    g.fillText(killer.toUpperCase(), capX, py + ph - 34); g.shadowBlur = 0;
    // glory medallion, or the line's wax seal
    const mx = px + pw - 160, my = py + ph + 10, mr = 140;
    if (glory) {
      g.save(); g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.clip(); g.drawImage(glory.c, mx - mr, my - mr, mr * 2, mr * 2);
      g.globalCompositeOperation = 'soft-light'; g.fillStyle = 'rgba(255,190,90,.5)'; g.fillRect(mx - mr, my - mr, mr * 2, mr * 2); g.globalCompositeOperation = 'source-over';
      const mv = g.createRadialGradient(mx, my, mr * 0.55, mx, my, mr); mv.addColorStop(0, 'rgba(0,0,0,0)'); mv.addColorStop(1, 'rgba(10,4,2,.7)'); g.fillStyle = mv; g.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
      g.restore();
      g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.strokeStyle = '#d9a441'; g.lineWidth = 9; g.stroke();
      g.beginPath(); g.arc(mx, my, mr + 9, 0, TAU); g.strokeStyle = '#6b4a1e'; g.lineWidth = 3; g.stroke();
      // ribbon
      const rw = 300, ry = my + mr - 10;
      g.fillStyle = '#7a1a10'; g.beginPath(); g.moveTo(mx - rw / 2 - 18, ry); g.lineTo(mx - rw / 2, ry + 26); g.lineTo(mx - rw / 2 - 18, ry + 52); g.lineTo(mx + rw / 2 + 18, ry + 52); g.lineTo(mx + rw / 2, ry + 26); g.lineTo(mx + rw / 2 + 18, ry); g.closePath(); g.fill();
      g.strokeStyle = '#d9a441'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#ffd98a'; g.font = "700 15px Georgia,'Times New Roman',serif"; g.fillText(`GLORY  ·  WAVE ${glory.w}`, mx, ry + 20);
      lcFit(g, glory.label, rw - 10, 22, 'italic 700', 13); g.fillStyle = '#fff3d6'; g.fillText(glory.label, mx, ry + 44);
    } else {
      const sr = 92, sy = my + 20;
      const wx = g.createRadialGradient(mx - 20, sy - 24, 8, mx, sy, sr); wx.addColorStop(0, '#c0392b'); wx.addColorStop(1, '#5a0e0a');
      g.fillStyle = wx; g.beginPath();
      for (let i = 0; i <= 24; i++) { const a = i / 24 * TAU, rr = sr + (i % 2 ? 6 : 0); g.lineTo(mx + Math.cos(a) * rr, sy + Math.sin(a) * rr); }
      g.fill(); g.beginPath(); g.arc(mx, sy, sr - 22, 0, TAU); g.strokeStyle = 'rgba(255,200,170,.35)'; g.lineWidth = 3; g.stroke();
      g.fillStyle = '#ffe2d6'; g.font = "700 52px Georgia,'Times New Roman',serif"; g.fillText(ROMAN[(B ? B.n : 0) + 1] || String((B ? B.n : 0) + 1), mx, sy + 14);
      g.font = "600 13px Georgia,'Times New Roman',serif"; g.fillStyle = '#ffc9b8'; g.fillText('OF THE LINE', mx, sy + 40);
    }
    // the wave
    g.textAlign = 'left';
    if (legend.rec) { g.fillStyle = '#ffd43b'; g.font = "700 22px Georgia,'Times New Roman',serif"; g.fillText('★ NEW RECORD', px + 6, py + ph + 52); }
    g.fillStyle = '#fff3d6'; g.font = "700 112px Georgia,'Times New Roman',serif"; g.shadowColor = 'rgba(255,120,40,.45)'; g.shadowBlur = 26;
    g.fillText('WAVE ' + wave, px, py + ph + 156); g.shadowBlur = 0;
    g.fillStyle = '#ffd98a'; g.font = "italic 30px Georgia,'Times New Roman',serif"; g.fillText(lcRank(), px + 6, py + ph + 200);
    // stats
    const st = [[kills, 'FOES SLAIN'], ['×' + bestCombo, 'BEST COMBO'], [bossKills, bossKills === 1 ? 'DRAGON' : 'DRAGONS'], ['+' + legend.earned, 'EMBERS']];
    const sy0 = py + ph + 236, bw = (pw - 3 * 18) / 4;
    st.forEach((s, i) => {
      const x = px + i * (bw + 18);
      g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(x, sy0, bw, 104); g.fillStyle = '#d9a441'; g.fillRect(x, sy0, bw, 3);
      g.textAlign = 'center'; g.fillStyle = '#fff'; lcFit(g, String(s[0]), bw - 20, 46, '700', 20); g.fillText(String(s[0]), x + bw / 2, sy0 + 58);
      g.fillStyle = '#c9b79c'; g.font = "600 17px Georgia,'Times New Roman',serif"; g.fillText(s[1], x + bw / 2, sy0 + 88);
    });
    // the death verse
    g.textAlign = 'center';
    const dv = B && B.verses ? B.verses.filter(v => v.kind === 'death').pop() : null;
    const verse = dv ? dv.text.split(' / ').join(' ') : `${first} fell at wave ${wave}. The song is not finished.`;
    g.font = "italic 25px Georgia,'Times New Roman',serif"; g.fillStyle = '#e8d3b0';
    lcWrap(g, '“' + verse + '”', pw - 40).slice(0, 2).forEach((ln, i) => g.fillText(ln, LC_W / 2, sy0 + 150 + i * 32));
    // the dare
    g.fillStyle = '#ffb347'; lcFit(g, `Can you outlast ${first}?  ⚔  greenfrazer.github.io/sword-and-dragon`, LC_W - 140, 25, '700', 16);
    g.fillText(`Can you outlast ${first}?  ⚔  greenfrazer.github.io/sword-and-dragon`, LC_W / 2, LC_H - 52);
    g.restore();
    // share text and button label (as before)
    const rank = lcRank(), beat = typeof rival !== 'undefined' && rival && wave > rival.w;
    runCardText = beat ? `I beat your Wave ${rival.w}: ${first} ${epi} reached Wave ${wave} (${rank}) in Sword & Dragon with ${kills} foes slain, until ${killer} ended it. Your move.`
      : `The Ballad of ${first} ${epi}: Wave ${wave} (${rank}) in Sword & Dragon, ${kills} foes slain, slain by ${killer}. Can you outlast them?`;
    const sb = $('go-share'); if (sb) sb.textContent = beat ? '⚔ SEND IT BACK' : '⚔ CHALLENGE A FRIEND';
  } catch (e) {}
}
// the card itself is a share button
(function () {
  const c = $('go-card'), b = $('go-share'); if (!c || !b || !c.addEventListener) return;
  c.addEventListener('click', () => { try { b.click(); } catch (e) {} });
})();
