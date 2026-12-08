
// ======================= THE WYRM ROAD (the run as a hand-inked map) =======================
// A strip of lit parchment on the blessing screen (`#up-road`) and in the war tent (`#pz-road`): the road of the hunt
// drawn as an old map, one seal per wave. Cleared waves are inked solid, the wave ahead glows gold, the dragon waves are
// red wax seals, trials, villages and camps carry their own glyph, and the biome's woods, autumn trees, pines and
// volcanoes line the verge in tinted ink. On the blessing screen the hero's token walks from the wave just won to the
// next (`WR_WALK`), leaving footprints. Lands beyond your best run lie under fog ("Here be dragons"), with a pennant on
// your best; your nemesis and your heir's grave are marked where they wait. Under the map a caption names the next wave,
// how far the Wyrm is and how far your best. Nothing is stored: it is drawn from `wave`, `waveKind()`, `bestWave`,
// `meta.nemesis` and `meta.grave`. Drawn from the wrapped `counterDraw()` (no second rAF); off in the Pit.
const WR_S = 78, WR_H = 104, WR_WALK = 1.5, WR_WAIT = 0.45;
const WR_INK = ['#4d6e26', '#a9531c', '#4f7898', '#8c2a14']; // meadow, autumn, tundra, volcano
var wrT0 = 0;
function wrNow() { return (typeof performance !== 'undefined' && performance.now) ? performance.now() / 1000 : time; }
function wrCalm() { try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
function wrBiome(w) { return Math.floor((Math.max(1, w) - 1) / 3) % 4; }
function wrY(xw, h) { return h * 0.54 + Math.sin(xw * 0.9) * 7 + Math.sin(xw * 2.3 + 1) * 3; }
function wrRnd(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function wrKind(w) { try { return waveKind(w); } catch (e) { return w % 3 === 0 ? 'boss' : w % 3 === 2 ? 'village' : 'plain'; } }
function wrNem() { const n = typeof meta !== 'undefined' && meta && meta.nemesis; if (!n || nemSeen) return 0; let w = Math.max(nemWave(n), wave + 1); if (w % 3 === 0) w++; return w; }
function wrGrave() { const g = typeof meta !== 'undefined' && meta && meta.grave; return g && g.run !== runId && g.w > wave ? g.w : 0; }
function wrKindName(k) {
  if (k === 'boss') return 'THE WYRM';
  if (TRIAL_NAMES && TRIAL_NAMES[k]) return 'Trial: ' + TRIAL_NAMES[k];
  return k === 'village' ? 'a village to hold' : 'the wild camp';
}
function wrCaption(next, now) {
  const d = Math.ceil(next / 3) * 3, dw = d - next, out = [];
  out.push(`<span class="wr-next">${now ? "Now" : "Next"} · <b>wave ${next}</b> · ${wrKindName(wrKind(next))}</span>`);
  if (wrKind(next) !== 'boss') out.push(`<span class="wr-wyrm">🐉 the Wyrm ${dw === 1 ? 'in 1 more wave' : 'in ' + dw + ' waves'}</span>`);
  if (next > bestWave && bestWave > 1) out.push('<span class="wr-new">✦ new ground: beyond your best</span>');
  else if (bestWave > 1) { const g = bestWave + 1 - next; out.push(`<span class="wr-best">⚑ best: wave ${bestWave} · beat it in ${g}</span>`); }
  const nw = wrNem(); if (nw) out.push(`<span class="wr-nem">☠ ${meta.nemesis.name} waits at wave ${nw}</span>`);
  const gw = wrGrave(); if (gw) out.push(`<span class="wr-grave">🪦 a fallen heir lies at wave ${gw}</span>`);
  return out.join('');
}
function wrHtml(id, next, now) {
  return `<div class="wr-road"><canvas id="${id}" width="560" height="${WR_H}" aria-label="The road of the hunt"></canvas><div class="wr-cap">${wrCaption(next, now)}</div></div>`;
}

// ---- glyphs (drawn about 0,0 in the current ink) ----
function rgTent(c) { c.beginPath(); c.moveTo(-7, 5); c.lineTo(0, -6); c.lineTo(7, 5); c.closePath(); c.fill(); c.beginPath(); c.moveTo(0, -6); c.lineTo(0, -9); c.stroke(); }
function rgHouse(c) { c.fillRect(-6, -1, 12, 7); c.beginPath(); c.moveTo(-8, -1); c.lineTo(0, -8); c.lineTo(8, -1); c.closePath(); c.fill(); }
function rgWyrm(c) {
  c.beginPath(); c.moveTo(0, 4); c.quadraticCurveTo(-4, -2, -11, -6); c.quadraticCurveTo(-7, 0, -9, 3); c.quadraticCurveTo(-4, 2, 0, 6);
  c.quadraticCurveTo(4, 2, 9, 3); c.quadraticCurveTo(7, 0, 11, -6); c.quadraticCurveTo(4, -2, 0, 4); c.fill();
  c.beginPath(); c.ellipse(0, -2, 2.4, 5, 0, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(0, -7.5, 2.6, 0, Math.PI * 2); c.fill();
}
function rgFlame(c) { c.beginPath(); c.moveTo(0, -8); c.bezierCurveTo(6, -2, 6, 6, 0, 6); c.bezierCurveTo(-6, 6, -6, -1, -2, -3); c.bezierCurveTo(-1, 0, 1, 0, 0, -8); c.fill(); }
function rgBridge(c) { c.lineWidth = 2; c.beginPath(); c.moveTo(-8, 4); c.quadraticCurveTo(0, -8, 8, 4); c.stroke(); c.beginPath(); c.moveTo(-9, 0); c.quadraticCurveTo(0, -11, 9, 0); c.stroke(); c.lineWidth = 1.2; }
function rgBeacon(c) { c.beginPath(); c.moveTo(-4, 6); c.lineTo(-2, -2); c.lineTo(2, -2); c.lineTo(4, 6); c.closePath(); c.fill(); c.save(); c.translate(0, -5); c.scale(0.55, 0.55); rgFlame(c); c.restore(); }
function rgSkull(c) { c.beginPath(); c.arc(0, -1, 5, 0, Math.PI * 2); c.fill(); c.fillRect(-3, 2, 6, 3.5); }
function rgStone(c) { c.beginPath(); c.moveTo(-4, 5); c.lineTo(-4, -2); c.arc(0, -2, 4, Math.PI, 0); c.lineTo(4, 5); c.closePath(); c.fill(); }
function rgTree(c, b, s) {
  if (b === 2) { c.beginPath(); c.moveTo(0, -8 * s); c.lineTo(4 * s, 0); c.lineTo(-4 * s, 0); c.closePath(); c.fill(); c.fillRect(-0.6, 0, 1.2, 2.5 * s); return; }
  if (b === 3) { c.beginPath(); c.moveTo(-9 * s, 3); c.lineTo(-2 * s, -7 * s); c.lineTo(2 * s, -7 * s); c.lineTo(9 * s, 3); c.closePath(); c.fill(); return; }
  c.beginPath(); c.arc(0, -4 * s, 3.6 * s, 0, Math.PI * 2); c.arc(-2.4 * s, -2 * s, 2.6 * s, 0, Math.PI * 2); c.arc(2.4 * s, -2 * s, 2.6 * s, 0, Math.PI * 2); c.fill(); c.fillRect(-0.6, -1, 1.2, 3.5 * s);
}
function rgKind(c, k) {
  if (k === 'boss') rgWyrm(c); else if (k === 'village') rgHouse(c); else if (k === 'bridge') rgBridge(c);
  else if (k === 'ember') rgFlame(c); else if (k === 'beacon') rgBeacon(c); else rgTent(c);
}

// ---- the map: cur = the wave in hand (glowing), p = where the hero token stands (in waves) ----
var wrPaper = null;
function wrBakePaper(W, H, dpr) {
  if (wrPaper && wrPaper.width === W && wrPaper.height === H) return wrPaper;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext && cv.getContext('2d'); if (!c) return null;
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#e7cf9c'); g.addColorStop(0.5, '#f0dcaf'); g.addColorStop(1, '#d6b57c');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (let i = 0; i < W * H / (90 * dpr * dpr); i++) { // fibres and foxing
    const x = wrRnd(i * 3.1) * W, y = wrRnd(i * 7.7 + 2) * H, r = (0.4 + wrRnd(i * 1.3) * (i % 23 === 0 ? 5 : 1.1)) * dpr;
    c.fillStyle = i % 23 === 0 ? 'rgba(140,90,40,0.07)' : 'rgba(90,60,30,0.06)'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }
  const v = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(70,35,10,0.42)');
  c.fillStyle = v; c.fillRect(0, 0, W, H);
  wrPaper = cv; return cv;
}
function wrDraw(cv, cur, p, opts) {
  if (!cv || !cv.getContext) return; const c = cv.getContext('2d'); if (!c) return;
  const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
  const cw = Math.max(240, Math.round(cv.clientWidth || 560)), W = Math.round(cw * dpr), H = Math.round(WR_H * dpr);
  if (cv.width !== W) cv.width = W; if (cv.height !== H) cv.height = H;
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H);
  const paper = wrBakePaper(W, H, dpr); if (paper) c.drawImage(paper, 0, 0); else { c.fillStyle = '#ecd6a6'; c.fillRect(0, 0, W, H); }
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const h = WR_H, S = cw < 420 ? 64 : WR_S, hx = cw * 0.36, t = wrNow();
  const sx = w => hx + (w - p) * S, w0 = Math.max(1, Math.floor(p - hx / S) - 1), w1 = Math.ceil(p + (cw - hx) / S) + 1;
  const fogW = Math.max(bestWave, cur) + 0.5;
  // verge: woods in the biome's ink, and the biome's name where it begins
  let labEnd = -1e9;
  for (let w = w0; w <= w1; w++) {
    const b = wrBiome(w); c.fillStyle = WR_INK[b]; c.globalAlpha = 0.5;
    for (let k = 0; k < 4; k++) {
      const r = wrRnd(w * 9 + k), xw = w - 0.42 + k * 0.28 + (r - 0.5) * 0.12, up = k % 2 === 0;
      const y = wrY(xw, h) + (up ? -22 - r * 10 : 20 + r * 8);
      c.save(); c.translate(sx(xw), y); rgTree(c, b, 0.8 + r * 0.5); c.restore();
    }
    c.globalAlpha = 1;
    if (w % 3 === 1) {
      c.font = 'italic 10px Georgia, serif'; c.fillStyle = WR_INK[b]; c.textAlign = 'left';
      const bn = BIOMES[b] ? BIOMES[b].name : '', bw = c.measureText ? (c.measureText(bn).width || 0) : 0;
      const bx = Math.max(6, Math.min(sx(w) - 30, cw - bw - 6));
      // a land name never runs into the one before it (pushed against the right edge they used to overlap)
      if (bx >= labEnd + 8 && bx + bw <= cw - 4) { c.fillText(bn, bx, 12); labEnd = bx + bw; }
    }
  }
  // the road: ink where you have walked, dashes ahead
  const seg = (a, z, dash, lw, col) => {
    if (z <= a) return; c.save(); c.setLineDash(dash); c.lineWidth = lw; c.strokeStyle = col; c.beginPath();
    for (let x = sx(a); x <= sx(z) + 0.5; x += 4) { const xw = p + (x - hx) / S; x === sx(a) ? c.moveTo(x, wrY(xw, h)) : c.lineTo(x, wrY(xw, h)); }
    c.stroke(); c.restore();
  };
  const r0 = Math.max(0.6, w0 - 1), r1 = w1 + 1;
  seg(r0, Math.min(p, r1), [], 3, 'rgba(59,36,20,0.85)');
  seg(Math.max(r0, p), r1, [5, 5], 1.6, 'rgba(59,36,20,0.55)');
  // footprints behind the token
  c.fillStyle = 'rgba(59,36,20,0.45)';
  for (let xw = Math.floor(p * 6) / 6 - 1 / 6, i = 0; xw > p - 1.3 && xw > 1; xw -= 1 / 6, i++) {
    const x = sx(xw), y = wrY(xw, h) + (i % 2 ? 4 : -4); c.beginPath(); c.ellipse(x, y, 1.6, 1.1, 0, 0, Math.PI * 2); c.fill();
  }
  if (sx(1) > -20) { c.fillStyle = '#3b2414'; c.font = 'bold 8px Georgia, serif'; c.textAlign = 'center'; c.fillText('SET OUT', Math.max(20, sx(1) - S * 0.5), wrY(0.5, h) - 12); }
  // the seals
  const nw = wrNem(), gw = wrGrave();
  for (let w = w0; w <= w1; w++) {
    const k = wrKind(w), x = sx(w), y = wrY(w, h), boss = k === 'boss', done = w < cur, now = w === cur, R = boss ? 15 : 12;
    if (x < -30 || x > cw + 30) continue;
    if (now) { const pu = 0.5 + 0.5 * Math.sin(t * 4); c.fillStyle = `rgba(255,190,70,${0.25 + 0.25 * pu})`; c.beginPath(); c.arc(x, y, R + 6 + pu * 3, 0, Math.PI * 2); c.fill(); }
    if (boss) {
      const g = c.createRadialGradient(x - 4, y - 5, 2, x, y, R + 2); g.addColorStop(0, done ? '#8a3a2a' : '#d2412b'); g.addColorStop(1, done ? '#4a1a12' : '#7a140c');
      c.fillStyle = g; c.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, rr = R + (i % 2 ? 1.5 : -0.5); c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); c.fill();
    } else {
      c.fillStyle = done ? '#3b2414' : '#f3e2b8'; c.beginPath(); c.arc(x, y, R, 0, Math.PI * 2); c.fill();
    }
    c.lineWidth = now ? 2.4 : 1.2; c.strokeStyle = now ? '#c98a1a' : boss ? '#4a120a' : '#3b2414'; c.beginPath(); c.arc(x, y, R, 0, Math.PI * 2); c.stroke();
    c.save(); c.translate(x, y + 1); c.lineWidth = 1.2;
    const ic = boss ? (done ? '#c9a06a' : '#ffd9a0') : done ? '#e7cf9c' : '#3b2414'; c.fillStyle = ic; c.strokeStyle = ic; rgKind(c, k); c.restore();
    if (done && !boss) { c.strokeStyle = 'rgba(178,40,20,0.85)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x + 6, y - 11); c.lineTo(x + 12, y - 5); c.moveTo(x + 12, y - 11); c.lineTo(x + 6, y - 5); c.stroke(); }
    c.fillStyle = now ? '#8a4a08' : '#3b2414'; c.font = (now ? 'bold ' : '') + '10px Georgia, serif'; c.textAlign = 'center';
    c.fillText(String(w), x, y + R + 12);
    if (w === nw) { c.save(); c.translate(x + R - 1, y - R + 1); c.fillStyle = '#7a0c0c'; c.beginPath(); c.arc(0, 0, 6.5, 0, Math.PI * 2); c.fill(); c.fillStyle = '#f3e2b8'; c.scale(0.7, 0.7); rgSkull(c); c.restore(); }
    if (w === gw) { c.save(); c.translate(x - R + 1, y - R + 1); c.fillStyle = '#5a5248'; c.scale(0.9, 0.9); rgStone(c); c.restore(); }
    if (w === bestWave && bestWave > 1) { // your best: a pennant
      const fx = x + (boss ? 3 : 2), fy = y - R - 2; c.strokeStyle = '#3b2414'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx, fy - 20); c.stroke();
      const wv = Math.sin(t * 3) * 1.5; c.fillStyle = '#b3261e'; c.beginPath(); c.moveTo(fx, fy - 20); c.quadraticCurveTo(fx + 8, fy - 18 + wv, fx + 15, fy - 16); c.lineTo(fx, fy - 12); c.closePath(); c.fill();
      c.fillStyle = '#3b2414'; c.font = 'bold 7px Georgia, serif'; c.textAlign = 'left'; c.fillText('BEST', Math.min(fx + 3, cw - 22), fy - 22);
    }
  }
  // fog over the lands you have never reached
  const fx = sx(fogW);
  if (fx < cw) {
    const g = c.createLinearGradient(fx - 10, 0, fx + 70, 0); g.addColorStop(0, 'rgba(46,26,12,0)'); g.addColorStop(1, 'rgba(46,26,12,0.62)');
    c.fillStyle = g; c.fillRect(fx - 10, 0, cw - fx + 10, h);
    if (fx + 70 < cw - 60) {
      c.save(); c.translate(Math.min(cw - 52, fx + 70 + Math.min(120, (cw - fx - 70) * 0.5)), h - 7); c.rotate(-0.04);
      c.font = 'italic 13px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(243,226,184,0.82)'; c.fillText('Here be dragons', 0, 0); c.restore();
    }
  }
  // the hero's token
  const walking = opts && opts.walk, bob = walking ? Math.abs(Math.sin(t * 11)) * 3 : Math.sin(t * 2) * 0.8;
  const tx = sx(p), ty = wrY(p, h) - 24 - bob;
  c.fillStyle = 'rgba(40,20,8,0.3)'; c.beginPath(); c.ellipse(tx, wrY(p, h) - 1, 7, 2.4, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#3b2414'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(tx, ty + 7); c.lineTo(tx, wrY(p, h) - 2); c.stroke();
  c.beginPath(); c.moveTo(tx - 7, ty - 8); c.lineTo(tx + 7, ty - 8); c.lineTo(tx + 7, ty); c.quadraticCurveTo(tx + 6, ty + 6, tx, ty + 9); c.quadraticCurveTo(tx - 6, ty + 6, tx - 7, ty); c.closePath();
  const sg = c.createLinearGradient(tx - 7, ty - 8, tx + 7, ty + 9); sg.addColorStop(0, '#ffe08a'); sg.addColorStop(1, '#c47f12');
  c.fillStyle = sg; c.fill(); c.strokeStyle = '#5a3208'; c.stroke();
  c.fillStyle = '#a3201a'; c.fillRect(tx - 1.2, ty - 6, 2.4, 13); c.fillRect(tx - 5, ty - 2.5, 10, 2.4);
  // burnt edges
  const e = c.createLinearGradient(0, 0, cw, 0); e.addColorStop(0, 'rgba(20,10,4,0.9)'); e.addColorStop(0.04, 'rgba(20,10,4,0)'); e.addColorStop(0.96, 'rgba(20,10,4,0)'); e.addColorStop(1, 'rgba(20,10,4,0.9)');
  c.fillStyle = e; c.fillRect(0, 0, cw, h);
}

// ---- where it shows ----
function wrOn() { return !(typeof pitRun !== 'undefined' && pitRun); }
openUpgradeModal = (function (orig) {
  return function () {
    const r = orig.apply(this, arguments);
    const st = $('up-stage'); if (!st || state !== 'upgrade' || !wrOn()) return r;
    if (st.insertAdjacentHTML) st.insertAdjacentHTML('afterbegin', wrHtml('up-road', wave + 1));
    wrT0 = wrNow();
    return r;
  };
})(openUpgradeModal);
pzCampHtml = (function (orig) { return function () { return (wrOn() ? wrHtml('pz-road', wave, true) : '') + orig.apply(this, arguments); }; })(pzCampHtml);
counterDraw = (function (orig) {
  return function (dt) {
    orig.apply(this, arguments);
    if (!wrOn()) return;
    const um = $('upgrade-modal');
    if (um && um.style.display === 'flex') {
      const k = wrCalm() ? 1 : Math.max(0, Math.min(1, (wrNow() - wrT0 - WR_WAIT) / WR_WALK)), ek = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      wrDraw($('up-road'), wave + 1, wave + ek, { walk: k > 0 && k < 1 });
    }
    const pm = $('pause-modal');
    if (pm && pm.style.display === 'flex') wrDraw($('pz-road'), wave, wave, {});
  };
})(counterDraw);
