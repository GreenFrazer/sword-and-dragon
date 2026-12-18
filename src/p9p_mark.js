// ======================= THE WYRM'S MARK =======================
// The wyrm leaves the world changed behind it, on every renderer (canvas drawing, so the split and canvas paths
// have it too):
//  · its eyes streak light when the head whips round (a trail of the last EYE_TRAIL seconds, brighter at
//    night, when it rears or lunges, and red once it is enraged);
//  · every footfall at a run leaves clawprints that glow and cool, longer when enraged;
//  · the breath burns the ground along its cone: charred scorch with smouldering embers that cool to black;
//  · an enraged wyrm drips molten scale that falls and burns small pits where it lands;
//  · the roar, take-off, landing, the fire nova and the Skyfire crash push a blast ring through the wind
//    field, so the grass is flung flat, the trees heel over and the leaves tear loose, away from it.
// Marks live in `scorch` (capped at SCORCH_MAX, cleared each wave), blasts in `wyrmBlasts`. Off with
// meta.wyrmFx === false. All local drawing, no files.
var scorch = [], wyrmBlasts = [], wyrmDrips = [], scorchSpr = null, scorchGlow = {};
const SCORCH_MAX = 170, EYE_TRAIL = 0.32, BLAST_W = 110;

function scorchMk(s, fn) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d'); if (g) fn(g, s); return c;
}
function scorchChar() { // the char: a soft black stain with a ragged rim and flecks of ash
  if (scorchSpr) return scorchSpr;
  scorchSpr = scorchMk(96, (g, s) => {
    const r = s / 2; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 9; i++) { // ragged: overlapping stains, not a disc
      const a = rnd() * TAU, d = i ? r * (0.2 + rnd() * 0.35) : 0, cx = r + Math.cos(a) * d, cy = r + Math.sin(a) * d, rr = r * (i ? 0.35 + rnd() * 0.25 : 0.6);
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, rr);
      gr.addColorStop(0, 'rgba(6,4,2,0.55)'); gr.addColorStop(0.6, 'rgba(16,9,5,0.3)'); gr.addColorStop(1, 'rgba(20,12,8,0)');
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
    }
    for (let i = 0; i < 40; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * r * 0.9; g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.5)' : 'rgba(90,80,70,0.35)'; g.beginPath(); g.arc(r + Math.cos(a) * d, r + Math.sin(a) * d, 0.8 + rnd() * 2.2, 0, TAU); g.fill(); }
  });
  return scorchSpr;
}
function scorchHot(col) { // the smoulder, in the wyrm's own fire
  if (scorchGlow[col]) return scorchGlow[col];
  const c = cRgb(col);
  return (scorchGlow[col] = scorchMk(64, (g, s) => {
    const r = s / 2, gr = g.createRadialGradient(r, r, 0, r, r, r);
    gr.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},0.45)`); gr.addColorStop(0.5, `rgba(${c[0]},${(c[1] * 0.45) | 0},${(c[2] * 0.3) | 0},0.12)`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 26; i++) { // a bed of live embers and cracks
      const a = rnd() * TAU, d = Math.sqrt(rnd()) * r * 0.7, x = r + Math.cos(a) * d, y = r + Math.sin(a) * d, hot = rnd();
      g.fillStyle = hot > 0.6 ? 'rgba(255,236,180,1)' : `rgba(${c[0]},${c[1]},${c[2]},0.95)`;
      g.beginPath(); g.ellipse(x, y, 0.8 + rnd() * 2.2, 0.6 + rnd() * 1.2, rnd() * TAU, 0, TAU); g.fill();
    }
    g.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},0.8)`; g.lineWidth = 1.1;
    for (let i = 0; i < 5; i++) { let x = r, y = r; g.beginPath(); g.moveTo(x, y); const a0 = rnd() * TAU; for (let k = 0; k < 4; k++) { const a = a0 + (rnd() - 0.5) * 1.2; x += Math.cos(a) * r * 0.16; y += Math.sin(a) * r * 0.16; g.lineTo(x, y); } g.stroke(); }
  }));
}
function scorchAdd(k, x, y, r, a, cool, life, col) {
  if (scorch.length >= SCORCH_MAX) scorch.shift();
  scorch.push({ k, x, y, r, a, t: 0, cool, life, col, ph: Math.random() * TAU });
}
function wyrmBlast(x, y, a, v) { if (wyrmBlasts.length < 4) wyrmBlasts.push({ x, y, a, v: v || 820, t: 0, life: 1.1 }); }

// The blast rides the wind field: each ring pushes outward along the axis the grass and trees bend on.
windAt = (function (orig) {
  return function (x, y) {
    let w = orig(x, y);
    if (wyrmBlasts.length) {
      const sg = windDX >= 0 ? 1 : -1;
      for (const b of wyrmBlasts) {
        const dx = x - b.x, dy = (y - b.y) * 1.3, d = Math.hypot(dx, dy); if (d < 1) continue;
        const s = (d - b.t * b.v) / BLAST_W; if (s < -2.5 || s > 2.5) continue;
        const k = b.a * Math.exp(-s * s) * (1 - b.t / b.life); w += k * (dx / d) * sg + 0.15 * k; // outward (the grass and trees bend on one axis), and a little shake
      }
    }
    return w;
  };
})(windAt);

function markStep(dt) {
  if (!(dt > 0) || !wfxOn()) return;
  dt = Math.min(dt, 0.05);
  for (const b of wyrmBlasts) b.t += dt;
  wyrmBlasts = wyrmBlasts.filter(b => b.t < b.life);
  for (const m of scorch) m.t += dt;
  if (scorch.length && scorch[0].t > scorch[0].life) scorch = scorch.filter(m => m.t < m.life);
  const G = typeof wfxGpu === 'function' && wfxGpu();
  for (const d of enemies) {
    if (d.type !== 'dragon') continue;
    const st = d.aiState, was = d._mst; d._mst = st;
    if (was !== st) {
      if (st === 'breath_telegraph') { const m = d._mouth || d; wyrmBlast(m.x, m.y + 30, 1.5, 700); if (G) wfxDust(d.x, d.y, 34, 160, 380, 15, 0.3); }
      else if (st === 'fly_telegraph') wyrmBlast(d.x, d.y, 2.2, 760);
      else if (st === 'recover' && (was === 'fly_telegraph' || was === 'sky_fall')) { wyrmBlast(d.x, d.y, 2.6, 900); for (let i = 0; i < 9; i++) { const a = Math.random() * TAU, r = 20 + Math.random() * 60; scorchAdd('claw', d.x + Math.cos(a) * r, d.y + Math.sin(a) * r * 0.6, 1, a, 1.5, 20, d.skin.fire[0]); } }
      else if (st === 'recover' && was === 'nova_telegraph') { wyrmBlast(d.x, d.y, 2.4, 950); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, r = 70 + Math.random() * 30; scorchAdd('burn', d.x + Math.cos(a) * r, d.y + Math.sin(a) * r * 0.62, 22 + Math.random() * 10, a, 5, 24, d.skin.fire[0]); } }
    }
    // clawprints at each footfall of the chase
    if (!d.flying && st === 'chase') {
      const step = Math.floor((d.walkPhase || 0) / Math.PI);
      if (d._mstep != null && step !== d._mstep) {
        const s = step % 2 ? 1 : -1, fx = d.x + Math.cos(d.facing + Math.PI / 2) * 24 * s + Math.cos(d.facing) * 10, fy = d.y + Math.sin(d.facing + Math.PI / 2) * 10 * s + 4;
        scorchAdd('claw', fx, fy, 1, d.facing, d.enraged ? 5 : 2.4, d.enraged ? 26 : 16, d.skin.fire[0]);
      }
      d._mstep = step;
    }
    // the breath burns the ground along its cone
    if (d._brT > 0 && d._brOut == null && typeof wfxFlame === 'function') {
      const F = wfxFlame(d), L = Math.hypot(F.ex - d.x, F.ey - d.y);
      if (L > 30) {
        const acc = (d._burnAcc || 0) + dt * 38; let n = acc | 0; d._burnAcc = acc - n;
        while (n-- > 0) {
          const u = 0.12 + Math.random() * 0.88, w = (F.w0 + (F.w1 - F.w0) * u) * 0.5 * (Math.random() * 2 - 1), cf = Math.cos(d.facing), sf = Math.sin(d.facing);
          const x = d.x + cf * (30 + u * (L - 30)) - sf * w, y = d.y + sf * (30 + u * (L - 30)) * 0.9 + cf * w * 0.6;
          scorchAdd('burn', x, y, 12 + 18 * u + Math.random() * 8, Math.random() * TAU, 3.5 + Math.random() * 3, 28, d.skin.fire[Math.random() < 0.5 ? 0 : 1]);
        }
      }
    }
    // molten drips off an enraged wyrm
    if (d.enraged && !d.flying && !(d.hp <= 0)) {
      const acc = (d._dripAcc || 0) + dt * 2.6; let n = acc | 0; d._dripAcc = acc - n;
      while (n-- > 0 && wyrmDrips.length < 24) { const h = 28 + Math.random() * 34; wyrmDrips.push({ x: d.x + (Math.random() - 0.5) * 80, y: d.y + (Math.random() - 0.5) * 16 + 4, h, t: 0, T: Math.sqrt(2 * h / 700), col: d.skin.fire[1] }); }
    }
  }
  for (const p of wyrmDrips) { p.t += dt; if (p.t >= p.T && !p.done) { p.done = true; scorchAdd('drip', p.x, p.y, 6 + Math.random() * 4, 0, 2.8, 14, p.col); if (G) embSpray(p.x, p.y - 2, 6, -Math.PI / 2, 2.4, 30, 110, 0.5, 2.5, 2, [p.col, '#ffd27a'], 260); } }
  wyrmDrips = wyrmDrips.filter(p => !p.done);
  // hot ground breathes sparks (GPU embers)
  if (G) for (const m of scorch) { if (m.k === 'claw') continue; const h = 1 - m.t / m.cool; if (h > 0.25 && embView(m.x, m.y, 60)) embRate(1.6 * h * (m.r / 20), dt, () => embPut(m.x + (Math.random() - 0.5) * m.r, m.y + (Math.random() - 0.5) * m.r * 0.5, (Math.random() - 0.5) * 14, -30 - Math.random() * 40, 0.9 + Math.random() * 0.8, 2 + Math.random() * 2, 0.6, m.col, -20, 0, 0, 1)); }
}

// ground marks, under everyone (drawArtsGround runs in world space after the scorches)
function drawMarks() {
  if (!scorch.length || !wfxOn()) return;
  const [x0, x1, y0, y1] = viewBox(60), ch = scorchChar(); if (!ch) return;
  ctx.save();
  // the char
  for (const m of scorch) {
    if (m.x < x0 || m.x > x1 || m.y < y0 || m.y > y1 || m.k === 'claw') continue;
    const al = Math.min(1, (m.life - m.t) / 4) * Math.min(1, m.t * 6);
    ctx.save(); ctx.globalAlpha = al * (m.k === 'drip' ? 0.8 : 0.75);
    ctx.translate(m.x, m.y); ctx.scale(1, 0.58); ctx.rotate(m.a); ctx.drawImage(ch, -m.r, -m.r, m.r * 2, m.r * 2);
    ctx.restore();
  }
  // clawprints: three gouges, dark, with a molten line while hot
  ctx.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    for (const m of scorch) {
      if (m.k !== 'claw' || m.x < x0 || m.x > x1 || m.y < y0 || m.y > y1) continue;
      const heat = Math.max(0, 1 - m.t / m.cool), al = Math.min(1, (m.life - m.t) / 4);
      if (pass && heat <= 0) continue;
      const cf = Math.cos(m.a), sf = Math.sin(m.a) * 0.6;
      ctx.globalCompositeOperation = pass ? 'lighter' : 'source-over';
      ctx.strokeStyle = pass ? m.col : 'rgba(14,9,6,1)'; ctx.lineWidth = pass ? 1.6 : 3.6; ctx.globalAlpha = pass ? heat * (0.75 + 0.25 * Math.sin(time * 9 + m.ph)) : al * 0.6;
      ctx.beginPath();
      for (let i = -1; i <= 1; i++) {
        const ox = m.x - sf * i * 6, oy = m.y + cf * i * 4;
        ctx.moveTo(ox - cf * 4, oy - sf * 4); ctx.quadraticCurveTo(ox + cf * 8 - sf * i * 2, oy + sf * 8 + cf * i * 1.5, ox + cf * 17, oy + sf * 17);
      }
      ctx.stroke();
    }
  }
  // the smoulder
  ctx.globalCompositeOperation = 'lighter';
  for (const m of scorch) {
    if (m.k === 'claw' || m.x < x0 || m.x > x1 || m.y < y0 || m.y > y1) continue;
    const heat = Math.max(0, 1 - m.t / m.cool); if (heat <= 0) continue;
    const g = scorchHot(m.col); if (!g) continue;
    const fl = 0.75 + 0.25 * Math.sin(time * (5 + m.ph) + m.ph * 3), r = m.r * (0.5 + 0.25 * heat);
    ctx.globalAlpha = Math.min(1, Math.pow(heat, 1.4)) * fl; ctx.drawImage(g, m.x - r, m.y - r * 0.58, r * 2, r * 1.16);
  }
  ctx.restore();
}
// molten drops in the air, and the eyes' trails, over the world
// These glow, so they are drawn after the night (with the sky layer, in screen space), never dimmed by it.
function drawDrips(z) {
  if (!wyrmDrips.length) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const p of wyrmDrips) {
    const k = Math.min(1, p.t / p.T), s = worldToScreen(p.x, p.y - p.h * (1 - k * k));
    ctx.globalAlpha = 0.95; ctx.fillStyle = p.col; ctx.beginPath(); ctx.ellipse(s.x, s.y, 2.2 * z, (3.6 + 3 * k) * z, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.arc(s.x, s.y, 7 * z, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
function noteEyeTrail(d) { // recorded while the wyrm is drawn; drawn later, over the night
  const e = d._eye; if (!e || e.t !== time || !(d.hp > 0)) return;
  const tr = d._eyeTr || (d._eyeTr = []);
  if (Math.sin(d.facing) < -0.35 && !d.flying) { tr.length = 0; return; } // facing away: the head is behind the body, no eyes to see
  if (!tr.length || tr[tr.length - 1].t !== time) tr.push({ x: e.x, y: e.y, t: time });
  while (tr.length && time - tr[0].t > EYE_TRAIL) tr.shift();
}
function drawEyeTrail(d, z) {
  const tr = d._eyeTr; if (!tr || tr.length < 3 || !(d.hp > 0) || time - tr[tr.length - 1].t > 0.05) return;
  let len = 0; for (let i = 1; i < tr.length; i++) len += Math.hypot(tr[i].x - tr[i - 1].x, tr[i].y - tr[i - 1].y);
  if (len < 8) return;
  const dark = typeof darkLevel === 'function' ? darkLevel() : 0.3, flare = Math.max(d._rear || 0, d._lunge || 0);
  const k = Math.min(1, (0.35 + 0.55 * dark + 0.4 * flare + (d.enraged ? 0.35 : 0)) * Math.min(1, len / 40));
  const col = d.enraged ? '#ff3a2a' : '#ffd84a';
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.strokeStyle = col;
  let p0 = worldToScreen(tr[0].x, tr[0].y);
  for (let i = 1; i < tr.length; i++) {
    const p1 = worldToScreen(tr[i].x, tr[i].y), a = 1 - (time - tr[i].t) / EYE_TRAIL;
    if (a > 0) {
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y);
      ctx.strokeStyle = col; ctx.globalAlpha = k * a; ctx.lineWidth = (2 + 7 * a) * z; ctx.stroke(); // the glow
      ctx.strokeStyle = '#fff4d8'; ctx.globalAlpha = k * a * a; ctx.lineWidth = (0.8 + 2.2 * a) * z; ctx.stroke(); // the white-hot core
    }
    p0 = p1;
  }
  ctx.restore();
}
drawDragon = (function (orig) { return function (d) { const r = orig.apply(this, arguments); try { if (wfxOn()) noteEyeTrail(d); } catch (e) {} return r; }; })(drawDragon);
// the herald's marker is the last thing in the sky layer, which comes after the night on every renderer
drawHeraldGlyph = (function (orig) { return function () { orig.apply(this, arguments); try { if (wfxOn() && state !== 'title') { const z = baseScale() * (1 + zoomKick); for (const d of enemies) if (d.type === 'dragon') drawEyeTrail(d, z); drawDrips(z); } } catch (e) {} }; })(drawHeraldGlyph);
// the hottest burns light the night around them
gatherLights = (function (orig) {
  return function (add) {
    orig.apply(this, arguments);
    if (!scorch.length || !wfxOn()) return;
    let n = 0;
    for (let i = scorch.length - 1; i >= 0 && n < 10; i--) { const m = scorch[i]; if (m.k === 'claw' || m.r < 14) continue; const h = 1 - m.t / m.cool; if (h < 0.3) continue; add(m.x, m.y, m.r * 3.2, 0.45 * h, m.col, false, null); n++; }
  };
})(gatherLights);
drawArtsGround = (function (orig) { return function () { orig.apply(this, arguments); try { drawMarks(); } catch (e) {} }; })(drawArtsGround);
updateFx = (function (orig) { return function (dt) { orig(dt); try { if (state === 'play') markStep(dt); } catch (e) {} }; })(updateFx);
startWave = (function (orig) { return function (w) { scorch = []; wyrmBlasts = []; wyrmDrips = []; return orig.apply(this, arguments); }; })(startWave);
