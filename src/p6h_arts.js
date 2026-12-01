// ======================= SIGNATURE ARTS =======================
// Every special move gets its own look:
//   Dash   - a tapered streak of light and speed lines along the path
//   Spin   - a vortex of blade-light crescents and a cracked shockwave on the ground
//   Cast   - a magic circle at the hand that the bolt bursts through, and a comet ribbon behind each bolt
//   Meteor - the sky darkens, a rune sigil opens round the hero, a light pillar rises, comets streak in
//            on a slant with fiery tails and leave craters whose cracks glow and cool
//   Combos - Whirlwind Rush, Arcane Fan and Starcall get a slanted cut-in band with the move's name
// World effects step with the simulation (stepArts, from updateFx); screen effects run on real time.
let arts = [], craters = [], sigil = null, cutIn = null, skyA = 0, stormSide = 1;
const CRATER_MAX = 22, CUT_LEN = 1.15, STORM_FALL = 0.5, STORM_DX = 0.45, STORM_H = 640;
const CUT_COMBOS = { 'WHIRLWIND RUSH': 'DASH → SPIN', 'ARCANE FAN': 'SPIN → CAST', 'STARCALL': 'CAST → METEOR' };

function artsReset() { arts = []; craters = []; sigil = null; cutIn = null; skyA = 0; }
function artsCol() { const b = bladeStyle(); return b.glow || (b.fill === '#e9ecef' ? '#ffe066' : b.fill); }
function jag(seed, n, R) { // a jagged crack from the centre outwards, as flat [x, y] pairs
  const pts = [0, 0]; let a = seed, r = 0;
  for (let i = 1; i <= n; i++) { r = R * i / n; a += (Math.sin(seed * 13.7 + i * 5.3) * 0.5); pts.push(Math.cos(a) * r, Math.sin(a) * r * 0.72); }
  return pts;
}
function strokePts(pts) { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.stroke(); }

// ---------- hooks on the moves (the buttons and keys call these late-bound, so wrapping works) ----------
triggerDash = (function (orig) { return function () {
  const cd = player.dashCd, x = player.x, y = player.y; orig();
  if (player.dashCd > cd) arts.push({ k: 'dash', x0: x, y0: y, x1: x, y1: y, life: 0.34, max: 0.34, ang: player.facing });
}; })(triggerDash);
triggerSpin = (function (orig) { return function () {
  const cd = player.spinCd, rush = comboReady('dash', 'rush'); orig();
  if (player.spinCd <= cd) return;
  const R = player.range * 1.45 * (rush ? 1.35 : 1), col = rush ? '#74c0fc' : artsCol();
  arts.push({ k: 'spin', R, col, rush, life: 0.46, max: 0.46, dir: Math.random() < 0.5 ? 1 : -1, a0: Math.random() * TAU });
  const cr = []; for (let i = 0; i < 9; i++) cr.push(jag(i * TAU / 9 + Math.random() * 0.4, 5, R * (0.6 + Math.random() * 0.35)));
  arts.push({ k: 'crack', x: player.x, y: player.y, R, cr, col, life: 0.9, max: 0.9 });
}; })(triggerSpin);
triggerCast = (function (orig) { return function () {
  const n = player.cast; orig();
  if (player.cast >= n) return;
  const a = player.facing, fan = player.lastMove === 'cast' && cutIn && time - cutIn.t0 < 0.05;
  arts.push({ k: 'rune', x: player.x + Math.cos(a) * 30, y: player.y - 20 + Math.sin(a) * 18, ang: a, life: 0.5, max: 0.5, col: fan ? '#d0bfff' : '#b197fc', rot: Math.random() * TAU });
}; })(triggerCast);
triggerUlt = (function (orig) { return function () {
  const had = player.ult, before = meteors.length; orig();
  if (player.ult >= had) return;
  stormSide = player.x > WORLD_W / 2 ? -1 : 1; // comets come in from the open side of the map
  let last = 0; for (let i = before; i < meteors.length; i++) { meteors[i].side = stormSide; meteors[i].spin = Math.random() * TAU; last = Math.max(last, meteors[i].delay); }
  const star = player.lastMove === 'ult' && cutIn && cutIn.name === 'STARCALL' && time - cutIn.t0 < 0.05;
  sigil = { x: player.x, y: player.y, t: 0, life: last + 0.7, col: star ? '#b197fc' : '#ffb347', star };
  arts.push({ k: 'pillar', x: player.x, y: player.y, life: 0.8, max: 0.8, col: sigil.col });
}; })(triggerUlt);
comboMove = (function (orig) { return function (name, col) {
  orig(name, col);
  const N = String(name).toUpperCase();
  if (!CUT_COMBOS[N] || state !== 'play') return;
  const ft = floatTexts[floatTexts.length - 1]; if (ft && ft.text === N + '!') floatTexts.pop(); // the cut-in names it instead
  cutIn = { name: N, keys: CUT_COMBOS[N], col: col || '#ffd43b', t0: time };
  hitStop = Math.max(hitStop, 0.06);
}; })(comboMove);
startWave = (function (orig) { return function (w) { artsReset(); return orig(w); }; })(startWave);

// ---------- meteors ----------
function meteorPos(m) { // where a falling comet is now: it comes in on a slant from the storm's side
  const k = Math.max(0, Math.min(1, m.delay / STORM_FALL)), h = k * k * 0.25 * STORM_H + k * 0.75 * STORM_H;
  return { x: m.x - h * STORM_DX * (m.side || 1), y: m.y - h, k };
}
function meteorLanded(m) {
  const cr = [], n = 7 + (Math.random() * 3 | 0);
  for (let i = 0; i < n; i++) cr.push(jag(i * TAU / n + Math.random() * 0.5, 4, m.r * (0.45 + Math.random() * 0.3)));
  craters.push({ x: m.x, y: m.y, r: m.r * 0.42, cr, life: 11, max: 11, rocks: Array.from({ length: 7 }, () => [rand(-1, 1), rand(-1, 1), rand(2, 5)]) });
  if (craters.length > CRATER_MAX) craters.shift();
  arts.push({ k: 'dust', x: m.x, y: m.y, R: m.r * 1.15, life: 0.55, max: 0.55 });
}
function drawMeteorFall(m) {
  if (m.delay >= STORM_FALL) { // gathering overhead: a faint shadow pools where it will land
    const g = 1 - Math.min(1, (m.delay - STORM_FALL) / 0.6);
    if (g > 0) { ctx.fillStyle = `rgba(0,0,0,${0.12 * g})`; ctx.beginPath(); ctx.ellipse(m.x, m.y, 16, 11, 0, 0, TAU); ctx.fill(); }
    return;
  }
  const p = meteorPos(m), near = 1 - p.k, side = m.side || 1;
  ctx.fillStyle = `rgba(0,0,0,${0.18 + 0.4 * near})`; ctx.beginPath(); ctx.ellipse(m.x, m.y, 14 + 34 * near, (14 + 34 * near) * 0.6, 0, 0, TAU); ctx.fill();
  // fiery tail along the line of flight
  const dl = Math.hypot(STORM_DX, 1), dx = STORM_DX * side / dl, dy = 1 / dl, L = 150 + 90 * near, hx = p.x, hy = p.y - 10;
  const tx = hx - dx * L, ty = hy - dy * L, nx = -dy, ny = dx, w = 15 + 6 * near;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const gr = ctx.createLinearGradient(hx, hy, tx, ty);
  gr.addColorStop(0, 'rgba(255,245,210,0.95)'); gr.addColorStop(0.18, 'rgba(255,170,60,0.85)'); gr.addColorStop(0.6, 'rgba(255,80,20,0.35)'); gr.addColorStop(1, 'rgba(120,20,0,0)');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(hx + nx * w, hy + ny * w);
  ctx.quadraticCurveTo(hx - dx * L * 0.4 + nx * w * 0.6, hy - dy * L * 0.4 + ny * w * 0.6, tx, ty);
  ctx.quadraticCurveTo(hx - dx * L * 0.4 - nx * w * 0.6, hy - dy * L * 0.4 - ny * w * 0.6, hx - nx * w, hy - ny * w); ctx.closePath(); ctx.fill();
  ctx.restore();
  drawGlow(hx, hy, 70 + 30 * near, '#ff7a2a', 0.9);
  // the rock: dark crust over a molten core, tumbling
  ctx.save(); ctx.translate(hx, hy); ctx.rotate((m.spin || 0) + time * 6 * side);
  ctx.fillStyle = '#3a2216'; ctx.beginPath();
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, r = 12 + 3 * Math.sin(i * 2.7 + (m.spin || 0)); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(2, 1); ctx.lineTo(7, -5); ctx.moveTo(0, 1); ctx.lineTo(-2, 8); ctx.stroke();
  ctx.restore();
  drawGlow(hx + dx * 4, hy + dy * 4, 22, '#ffffff', 0.85);
}

// ---------- stepping ----------
function stepArts(dt) {
  for (let i = arts.length - 1; i >= 0; i--) {
    const a = arts[i]; a.life -= dt;
    if (a.k === 'dash' && player.dashTime > 0) { a.x1 = player.x; a.y1 = player.y; }
    if (a.life <= 0) arts.splice(i, 1);
  }
  for (let i = craters.length - 1; i >= 0; i--) if ((craters[i].life -= dt) <= 0) craters.splice(i, 1);
  if (sigil) { sigil.t += dt; if (sigil.t >= sigil.life) sigil = null; }
  const want = sigil || meteors.length ? 1 : 0; skyA += (want - skyA) * Math.min(1, dt * (want ? 5 : 1.6));
  for (const p of projectiles) if (p.kind === 'bolt' && p.friendly) { (p.tr || (p.tr = [])).push(p.x, p.y - 22); if (p.tr.length > 24) p.tr.splice(0, 2); }
}
updateFx = (function (orig) { return function (dt) { orig(dt); stepArts(dt); }; })(updateFx);
function artsLights(add) {
  for (const c of craters) { const heat = Math.max(0, 1 - (c.max - c.life) / 4); if (heat > 0) add(c.x, c.y, c.r * 2.4, heat * 0.9); }
  if (sigil) add(sigil.x, sigil.y, 260, Math.min(1, sigil.t * 3) * 0.8);
}

// ---------- ground layer (under everything that stands) ----------
function drawArtsGround() {
  for (const c of craters) {
    const age = c.max - c.life, fade = Math.min(1, c.life / 3), heat = Math.max(0, 1 - age / 3.5), pop = Math.min(1, age / 0.12);
    ctx.save(); ctx.translate(c.x, c.y); ctx.globalAlpha = fade;
    ctx.fillStyle = 'rgba(20,10,6,0.42)'; ctx.beginPath(); ctx.ellipse(0, 0, c.r * 1.9 * pop, c.r * 1.35 * pop, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(12,6,4,0.7)'; ctx.beginPath(); ctx.ellipse(0, 2, c.r * pop, c.r * 0.66 * pop, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(150,110,80,0.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 2, c.r * pop, c.r * 0.66 * pop, 0, Math.PI * 1.05, Math.PI * 1.85); ctx.stroke();
    ctx.fillStyle = 'rgba(60,40,30,0.8)'; for (const r of c.rocks) { ctx.beginPath(); ctx.arc(r[0] * c.r * 1.5, r[1] * c.r, r[2], 0, TAU); ctx.fill(); }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(10,5,3,0.75)'; ctx.lineWidth = 3; for (const p of c.cr) strokePts(p);
    if (heat > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255,${90 + 100 * heat | 0},30,${heat})`; ctx.lineWidth = 2.6; for (const p of c.cr) strokePts(p);
      ctx.strokeStyle = `rgba(255,240,200,${heat * heat})`; ctx.lineWidth = 1; for (const p of c.cr) strokePts(p);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
    if (heat > 0) drawGlow(c.x, c.y, c.r * 1.6, '#ff6a1a', heat * 0.8 * fade);
  }
  for (const a of arts) if (a.k === 'crack') {
    const p = 1 - a.life / a.max, grow = Math.min(1, p * 6);
    ctx.save(); ctx.translate(a.x, a.y); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalAlpha = (1 - p) * 0.8; ctx.strokeStyle = 'rgba(15,10,6,0.9)'; ctx.lineWidth = 3;
    ctx.scale(grow, grow); for (const c of a.cr) strokePts(c);
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = a.col; ctx.lineWidth = 1.6; ctx.globalAlpha = (1 - p) * (1 - p); for (const c of a.cr) strokePts(c);
    ctx.restore();
  }
  for (const a of arts) if (a.k === 'dust') {
    const p = 1 - a.life / a.max, r = a.R * (0.4 + 0.6 * (1 - Math.pow(1 - p, 3)));
    ctx.globalAlpha = (1 - p) * 0.5; ctx.strokeStyle = 'rgba(140,110,80,0.9)'; ctx.lineWidth = 14 * (1 - p) + 2;
    ctx.beginPath(); ctx.ellipse(a.x, a.y, r, r * 0.7, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
  }
  if (sigil) drawSigil(sigil);
}
function drawSigil(s) {
  const open = Math.min(1, s.t / 0.35), fade = Math.min(1, (s.life - s.t) / 0.6), e = 1 - Math.pow(1 - open, 3), R = 150 * e;
  ctx.save(); ctx.translate(s.x, s.y); ctx.scale(1, 0.62); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.85 * fade;
  ctx.strokeStyle = s.col; ctx.fillStyle = s.col; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
  ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, R * 0.86, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, R * 0.4, 0, TAU); ctx.stroke();
  // runes round the band
  ctx.save(); ctx.rotate(s.t * 0.9);
  for (let i = 0; i < 24; i++) { ctx.rotate(TAU / 24); const h = Math.sin(i * 7.31) * 0.5 + 0.5; ctx.fillRect(R * 0.89, -1.5, R * (0.04 + 0.05 * h), 3); if (i % 3 === 0) { ctx.beginPath(); ctx.arc(R * 0.93, 0, 3, 0, TAU); ctx.fill(); } }
  ctx.restore();
  // a star of interlocking lines, turning the other way
  ctx.save(); ctx.rotate(-s.t * 0.6); const pts = s.star ? 8 : 6, step = s.star ? 3 : 2;
  ctx.lineWidth = 2; ctx.beginPath();
  for (let i = 0; i <= pts; i++) { const a = (i * step % pts) / pts * TAU; ctx.lineTo(Math.cos(a) * R * 0.84, Math.sin(a) * R * 0.84); }
  ctx.stroke(); ctx.restore();
  ctx.globalAlpha = 0.18 * fade * (0.8 + 0.2 * Math.sin(time * 8)); ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
  ctx.restore();
}

// ---------- air layer (over the depth-sorted world) ----------
function drawArtsAir() {
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (const a of arts) {
    const p = 1 - a.life / a.max;
    if (a.k === 'dash') {
      const len = Math.hypot(a.x1 - a.x0, a.y1 - a.y0); if (len < 4) continue;
      const ang = Math.atan2(a.y1 - a.y0, a.x1 - a.x0), f = 1 - p;
      ctx.save(); ctx.translate(a.x1, a.y1 - 18); ctx.rotate(ang);
      const g = ctx.createLinearGradient(-len, 0, 0, 0); g.addColorStop(0, 'rgba(116,192,252,0)'); g.addColorStop(0.7, `rgba(116,192,252,${0.55 * f})`); g.addColorStop(1, `rgba(230,245,255,${0.9 * f})`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-len, 0); ctx.lineTo(0, -16 * f); ctx.quadraticCurveTo(14, 0, 0, 16 * f); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = `rgba(200,235,255,${0.7 * f})`; ctx.lineWidth = 1.5;
      for (let i = 0; i < 5; i++) { const o = (i - 2) * 9, s = (Math.sin(i * 3.1) * 0.3 + 0.6) * len; ctx.beginPath(); ctx.moveTo(-s - 30 * p, o * 1.6); ctx.lineTo(-s * 0.25 - 30 * p, o * 1.6); ctx.stroke(); }
      ctx.restore();
    } else if (a.k === 'spin') {
      const e = 1 - Math.pow(1 - Math.min(1, p * 1.6), 3), f = 1 - p, R = a.R * (0.55 + 0.5 * e), turn = a.a0 + a.dir * p * TAU * 2.2;
      ctx.save(); ctx.translate(player.x, player.y - 14); ctx.scale(1, 0.78);
      for (let b = 0; b < 3; b++) {
        const a1 = turn + b * TAU / 3, a0 = a1 - a.dir * 1.5;
        ctx.globalAlpha = 0.5 * f; ctx.fillStyle = a.col;
        ctx.beginPath(); ctx.arc(0, 0, R, a0, a1, a.dir < 0); ctx.arc(0, 0, R * 0.72, a1, a0, a.dir > 0); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 0.9 * f; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, R * 0.98, a1 - a.dir * 0.55, a1, a.dir < 0); ctx.stroke();
      }
      ctx.globalAlpha = 0.35 * f; ctx.strokeStyle = a.col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, R * 1.08, 0, TAU); ctx.stroke();
      if (a.rush) { // wind dragged in towards the blades
        ctx.strokeStyle = '#d0ebff'; ctx.lineWidth = 2;
        for (let i = 0; i < 10; i++) { const an = i / 10 * TAU + p * 3 * a.dir, r0 = a.R * (1.9 - 1.1 * p), r1 = r0 * 0.7; ctx.globalAlpha = 0.6 * f;
          ctx.beginPath(); ctx.moveTo(Math.cos(an) * r0, Math.sin(an) * r0); ctx.lineTo(Math.cos(an + 0.35 * a.dir) * r1, Math.sin(an + 0.35 * a.dir) * r1); ctx.stroke(); }
      }
      ctx.restore();
    } else if (a.k === 'rune') {
      const e = 1 - Math.pow(1 - Math.min(1, p * 4), 3), f = 1 - p, r = 30 * e;
      ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.ang); ctx.scale(0.38, 1); ctx.rotate(a.rot + p * 5);
      ctx.globalAlpha = f; ctx.strokeStyle = a.col; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, r * 0.74, 0, TAU); ctx.stroke();
      ctx.beginPath(); for (let i = 0; i <= 3; i++) { const an = (i * 2 % 6) / 6 * TAU; ctx.lineTo(Math.cos(an) * r * 0.74, Math.sin(an) * r * 0.74); } ctx.stroke();
      ctx.beginPath(); for (let i = 0; i <= 3; i++) { const an = (i * 2 + 1) / 6 * TAU; ctx.lineTo(Math.cos(an) * r * 0.74, Math.sin(an) * r * 0.74); } ctx.stroke();
      ctx.restore();
      drawGlow(a.x, a.y, 40 * e, a.col, 0.7 * f);
    } else if (a.k === 'pillar') {
      const f = 1 - p, w = 70 * f * (0.6 + 0.4 * Math.sin(Math.min(1, p * 5) * Math.PI / 2)), top = a.y - 900;
      const g = ctx.createLinearGradient(0, a.y, 0, top); g.addColorStop(0, `rgba(255,240,210,${0.9 * f})`); g.addColorStop(0.3, a.col); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.85 * f; ctx.fillStyle = g; ctx.fillRect(a.x - w / 2, top, w, a.y - top);
      ctx.globalAlpha = f; ctx.fillStyle = '#fff'; ctx.fillRect(a.x - w * 0.12, top, w * 0.24, a.y - top);
    }
  }
  ctx.restore(); ctx.globalAlpha = 1;
}
// comet ribbon behind a cast bolt (drawn under the bolt itself)
drawBolt = (function (orig) { return function (p) {
  const t = p.tr;
  if (t && t.length >= 4) {
    const c = p.col || '#b197fc', n = t.length / 2;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.strokeStyle = c;
    for (let i = 1; i < n; i++) { const k = i / n; ctx.globalAlpha = k * 0.8; ctx.lineWidth = 2 + 12 * k; ctx.beginPath(); ctx.moveTo(t[i * 2 - 2], t[i * 2 - 1]); ctx.lineTo(t[i * 2], t[i * 2 + 1]); ctx.stroke(); }
    ctx.strokeStyle = '#ffffff'; for (let i = Math.floor(n / 2); i < n; i++) { const k = i / n; ctx.globalAlpha = k * 0.7; ctx.lineWidth = 3 * k; ctx.beginPath(); ctx.moveTo(t[i * 2 - 2], t[i * 2 - 1]); ctx.lineTo(t[i * 2], t[i * 2 + 1]); ctx.stroke(); }
    ctx.restore();
  }
  orig(p);
}; })(drawBolt);

// ---------- screen layer ----------
function drawArtsSky() { // the storm darkens the sky and lights the top of the screen like a burning horizon
  if (skyA < 0.01) return;
  const warm = sigil && sigil.star ? '70,30,120' : '120,30,0';
  ctx.fillStyle = `rgba(8,4,18,${0.32 * skyA})`; ctx.fillRect(0, 0, W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.55); g.addColorStop(0, `rgba(${warm},${0.5 * skyA})`); g.addColorStop(1, `rgba(${warm},0)`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.55);
}
function drawCutIn() {
  if (!cutIn) return;
  const el = time - cutIn.t0; if (el >= CUT_LEN) { cutIn = null; return; }
  const inK = Math.min(1, el / 0.14), outK = Math.max(0, (el - (CUT_LEN - 0.22)) / 0.22), ein = 1 - Math.pow(1 - inK, 3), eout = outK * outK;
  const bh = Math.max(64, Math.min(120, H * 0.15)), cy = H * 0.64, slant = bh * 0.5, off = (1 - ein) * -W * 1.2 + eout * W * 1.2, c = cutIn.col;
  ctx.save(); ctx.translate(off, 0);
  // band
  ctx.beginPath(); ctx.moveTo(-slant, cy - bh / 2); ctx.lineTo(W + slant * 2, cy - bh / 2 - slant); ctx.lineTo(W + slant * 2, cy + bh / 2 - slant); ctx.lineTo(-slant, cy + bh / 2); ctx.closePath();
  const g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(8,6,16,0.2)'); g.addColorStop(0.25, 'rgba(8,6,16,0.82)'); g.addColorStop(0.75, 'rgba(8,6,16,0.82)'); g.addColorStop(1, 'rgba(8,6,16,0.2)');
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = c; ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) { // speed lines racing through the band
    const h = Math.sin(i * 12.9898) * 43758.5453, r = h - Math.floor(h), y = cy - bh / 2 + r * bh - slant * 0.5, sp = (el * (900 + r * 900) + r * W) % (W * 1.4) - W * 0.2, L = 60 + r * 160;
    ctx.globalAlpha = 0.25 + r * 0.35; ctx.lineWidth = 1 + (i % 3); ctx.beginPath(); ctx.moveTo(W - sp, y); ctx.lineTo(W - sp + L, y - L * slant / (W + slant * 3)); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.globalAlpha = 1;
  ctx.beginPath(); ctx.moveTo(-slant, cy - bh / 2); ctx.lineTo(W + slant * 2, cy - bh / 2 - slant); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-slant, cy + bh / 2); ctx.lineTo(W + slant * 2, cy + bh / 2 - slant); ctx.stroke();
  // name, set on the slant
  const fs = Math.max(26, Math.min(64, bh * 0.52)), tx = W * 0.5, ty = cy - slant * 0.5 + fs * 0.12;
  ctx.save(); ctx.translate(tx, ty); ctx.rotate(-Math.atan2(slant, W + slant * 3)); ctx.textAlign = 'center';
  ctx.font = `700 ${Math.round(fs * 0.3)}px 'Segoe UI', sans-serif`; ctx.fillStyle = c; ctx.globalAlpha = 0.95;
  ctx.fillText('COMBO  ·  ' + cutIn.keys, 0, -fs * 0.62);
  ctx.font = `italic 900 ${Math.round(fs)}px Georgia, 'Times New Roman', serif`;
  let tw = ctx.measureText(cutIn.name).width; const mx = W * 0.86; if (tw > mx) { ctx.font = `italic 900 ${Math.round(fs * mx / tw)}px Georgia, 'Times New Roman', serif`; tw = mx; }
  ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.strokeText(cutIn.name, 0, fs * 0.3);
  const tg = ctx.createLinearGradient(0, -fs * 0.5, 0, fs * 0.35); tg.addColorStop(0, '#ffffff'); tg.addColorStop(0.55, '#ffffff'); tg.addColorStop(1, c);
  ctx.fillStyle = tg; ctx.fillText(cutIn.name, 0, fs * 0.3);
  // a glint sweeping across the letters
  const sw = (el - 0.12) / 0.5;
  if (sw > 0 && sw < 1) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.8; ctx.fillStyle = '#fff'; ctx.transform(1, 0, -0.4, 1, 0, 0); ctx.fillRect(-tw / 2 - 40 + sw * (tw + 80), -fs * 0.7, fs * 0.25, fs * 1.2); }
  ctx.restore();
  ctx.restore(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
