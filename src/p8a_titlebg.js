// ======================= TITLE SCREEN BACKDROP (procedural, parallax, animated) =======================
const TB = { cv: null, c: null, w: 0, h: 0, dpr: 1, t: 0, mx: 0, my: 0, tmx: 0, tmy: 0, stars: [], emb: [], ready: false, flash: 0, nextFlash: 6, sprE: null, sprF: null, seeds: [] };
function tbInit() {
  TB.cv = $('title-bg'); TB.c = TB.cv.getContext('2d');
  TB.sprE = document.createElement('canvas'); TB.sprE.width = TB.sprE.height = 32;
  let g = TB.sprE.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(0.3, 'rgba(255,150,40,0.7)'); gr.addColorStop(1, 'rgba(255,60,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  TB.sprF = document.createElement('canvas'); TB.sprF.width = TB.sprF.height = 128;
  g = TB.sprF.getContext('2d'); gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  TB.sprT = document.createElement('canvas'); TB.sprT.width = 48; TB.sprT.height = 96; // a flame tongue: hot base, licking tip
  g = TB.sprT.getContext('2d'); gr = g.createLinearGradient(0, 96, 0, 0);
  gr.addColorStop(0, 'rgba(255,245,210,1)'); gr.addColorStop(0.25, 'rgba(255,190,70,0.95)'); gr.addColorStop(0.6, 'rgba(255,90,20,0.7)'); gr.addColorStop(1, 'rgba(200,30,0,0)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(24, 0); g.bezierCurveTo(30, 30, 46, 52, 44, 74); g.quadraticCurveTo(40, 96, 24, 96); g.quadraticCurveTo(8, 96, 4, 74); g.bezierCurveTo(2, 52, 18, 30, 24, 0); g.fill();
  for (let i = 0; i < 140; i++) TB.stars.push({ x: Math.random(), y: Math.random() * 0.6, s: rand(0.4, 1.5), p: rand(0, 6) });
  for (let i = 0; i < 4; i++) TB.seeds.push([rand(0, 9), rand(0, 9), rand(0, 9)]);
  for (let i = 0; i < 120; i++) TB.emb.push(tbEmber(true));
  TBP.still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  tbResize(); window.addEventListener('resize', tbResize);
  window.addEventListener('mousemove', e => { TB.tmx = e.clientX / window.innerWidth - 0.5; TB.tmy = e.clientY / window.innerHeight - 0.5; });
  TB.ready = true;
}
function tbResize() {
  if (!TB.cv) return;
  TB.dpr = Math.min(1.5, window.devicePixelRatio || 1); TB.w = window.innerWidth; TB.h = window.innerHeight;
  TB.cv.width = Math.round(TB.w * TB.dpr); TB.cv.height = Math.round(TB.h * TB.dpr);
}
function tbEmber(init) { return { x: Math.random(), y: init ? Math.random() : 1.05, vx: rand(-0.01, 0.02), vy: rand(0.03, 0.12), s: rand(4, 14), ph: rand(0, 6), l: rand(0.4, 1) }; }

// layered ridge height (0..1 of H), seeded sine sum with jagged abs term
function tbRidge(x, L) {
  const s = TB.seeds[L];
  const base = [0.62, 0.7, 0.8, 0.9][L], amp = [0.17, 0.12, 0.08, 0.05][L];
  return base - amp * (0.55 * Math.abs(Math.sin(x * 2.1 + s[0])) + 0.3 * Math.sin(x * 5.3 + s[1]) * 0.5 + 0.25 * Math.abs(Math.sin(x * 9.7 + s[2])) * 0.6 + 0.2 * Math.sin(x * 1.2 + s[0]));
}
// Each ridge is the same shape every frame, only slid sideways by the pointer's parallax (|off| ≤ 45px), so it
// is drawn once into a strip TB_RM wider than the screen (with its gradient and fog) and then blitted: no
// path of ~260 points, two gradients and two full fills per layer per frame on the title screen.
const TB_RM = 64;
var tbLayerCache = [];
function tbLayerPaint(c, L, color, fogA, x0, x1, top) {
  const w = TB.w, h = TB.h;
  c.beginPath(); c.moveTo(x0, h + 10);
  for (let x = x0; x <= x1; x += 8) c.lineTo(x, tbRidge(x / w * 3.2, L) * h);
  c.lineTo(x1, h + 10); c.closePath();
  const gr = c.createLinearGradient(0, h * (0.5 + L * 0.06), 0, h);
  gr.addColorStop(0, color[0]); gr.addColorStop(1, color[1]); c.fillStyle = gr; c.fill();
  if (fogA) { const fg = c.createLinearGradient(0, h * (0.55 + L * 0.08), 0, h * (0.78 + L * 0.06)); fg.addColorStop(0, `rgba(160,60,40,${fogA})`); fg.addColorStop(1, 'rgba(160,60,40,0)'); c.fillStyle = fg; c.fill(); }
}
function tbLayer(c, L, color, off, fogA) {
  const w = TB.w, h = TB.h;
  let k = 1; try { const tr = c.getTransform && c.getTransform(); if (tr && tr.a > 0 && isFinite(tr.a)) k = tr.a; } catch (e) {}
  const top = Math.floor(h * 0.4); // every ridge stays below 0.45 of the height
  let L$ = tbLayerCache[L];
  if (!L$ || L$.w !== w || L$.h !== h || L$.k !== k || L$.seeds !== TB.seeds[L] || L$.col !== color[0] + fogA) {
    let cv = L$ && L$.cv; if (!cv && typeof document !== 'undefined') cv = document.createElement('canvas');
    const g = cv && cv.getContext ? cv.getContext('2d') : null;
    if (!g) { L$ = null; }
    else {
      const bw = w + 2 * TB_RM + 20, bh = h + 10 - top;
      cv.width = Math.max(2, Math.ceil(bw * k)); cv.height = Math.max(2, Math.ceil(bh * k));
      g.setTransform(k, 0, 0, k, (TB_RM + 10) * k, -top * k); // canvas x = ridge x + TB_RM + 10
      tbLayerPaint(g, L, color, fogA, -TB_RM - 10, w + TB_RM + 10, top);
      L$ = tbLayerCache[L] = { cv, w, h, k, seeds: TB.seeds[L], col: color[0] + fogA };
    }
  }
  if (!L$ || Math.abs(off) > TB_RM) { // no offscreen canvas, or the parallax ran past the strip: draw it directly
    c.save(); c.translate(-off, 0); tbLayerPaint(c, L, color, fogA, off - 10, off + w + 10, top); c.restore(); return;
  }
  // ridge x = screen x + off, so the strip's left edge (ridge x = -TB_RM - 10) lands at screen x = -TB_RM - 10 - off
  c.drawImage(L$.cv, -TB_RM - 10 - off, top, L$.cv.width / k, L$.cv.height / k);
}
// ---- The Wyrm's Pass: the title dragon is a moon-rimmed wyrm. It drifts across the moon, then turns, swoops out of
// the haze straight at the viewer, scorches the valley in a river of fire and roars over the camera, darkening the
// screen with its wings. The village it burned keeps burning, lighting the hills, until the next pass.
const TBP = { cyc: -2.2, jet: [], fires: [], px: 0, py: 0, shake: 0, roared: false, breath: 0, gust: 0, still: false };
const TB_PASS = 7.5, TB_CYCLE = 31, TB_CROSS0 = 11, TB_CROSS1 = 28;
// local frame: facing +x, origin at the middle of the body; all parts filled with the current style when `rim` is set
function tbWing(c, sx, sy, f, span, rim, back) {
  let k = f; if (Math.abs(k) < 0.13) k = k < 0 ? -0.13 : 0.13;
  const P = (x, y) => [sx + x * span, sy + y * k], wr = P(26, -112), sh = P(0, 0), el = P(-4, -52);
  const tips = [P(-62, -126), P(-114, -90), P(-134, -40)], root = P(-84, 4);
  c.beginPath(); c.moveTo(sh[0], sh[1]); c.lineTo(el[0], el[1]); c.lineTo(wr[0], wr[1]);
  const cl = P(36, -124); c.lineTo(cl[0], cl[1]); c.lineTo(wr[0] - 2, wr[1] + 4 * Math.sign(k));
  c.lineTo(tips[0][0], tips[0][1]);
  const scal = (a, b) => { const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; c.quadraticCurveTo(mx + (wr[0] - mx) * 0.3, my + (wr[1] - my) * 0.3, b[0], b[1]); };
  scal(tips[0], tips[1]); scal(tips[1], tips[2]); scal(tips[2], root); c.closePath();
  if (rim) { c.fill(); return; }
  const g = c.createLinearGradient(wr[0], wr[1], root[0], root[1]);
  g.addColorStop(0, back ? '#1a080c' : '#3c1216'); g.addColorStop(0.55, back ? '#10050a' : '#22090e'); g.addColorStop(1, '#0a0407');
  c.fillStyle = g; c.fill();
  // finger bones and the arm catch the moon on their leading edges
  c.strokeStyle = back ? '#170a0e' : '#26101a'; c.lineCap = 'round'; c.lineJoin = 'round';
  c.lineWidth = 5; c.beginPath(); c.moveTo(sh[0], sh[1]); c.lineTo(el[0], el[1]); c.lineTo(wr[0], wr[1]); c.stroke();
  c.lineWidth = 2.4; c.beginPath(); for (const t of tips) { c.moveTo(wr[0], wr[1]); c.lineTo(t[0], t[1]); } c.stroke();
  if (!back) {
    c.strokeStyle = 'rgba(255,140,70,0.28)'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(el[0], el[1] - 2); c.lineTo(wr[0], wr[1] - 2); for (const t of tips) { c.moveTo(wr[0], wr[1]); c.quadraticCurveTo((wr[0] + t[0]) / 2, (wr[1] + t[1]) / 2 - 6 * Math.sign(k), t[0], t[1]); } c.stroke();
  }
}
function tbWyrmBody(c, ph, breath, rim) {
  const body = rim ? null : (() => { const g = c.createLinearGradient(0, -44, 0, 26); g.addColorStop(0, '#3a1820'); g.addColorStop(0.45, '#1a0a10'); g.addColorStop(1, '#070306'); return g; })();
  if (!rim) c.fillStyle = body;
  if (!rim) c.strokeStyle = body;
  // tail: a tapering ribbon that whips slowly, a spade at the end
  const N = 16, L = [], R = [], pts = [];
  for (let i = 0; i <= N; i++) { const q = i / N; pts.push([-40 - q * 178, 4 + q * 10 + Math.sin(q * 4.2 - ph * 0.55) * q * 16]); }
  for (let i = 0; i <= N; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, wd = 12 * (1 - i / N) + 1.2;
    L.push([pts[i][0] - dy / l * wd, pts[i][1] + dx / l * wd]); R.push([pts[i][0] + dy / l * wd, pts[i][1] - dx / l * wd]);
  }
  c.beginPath(); c.moveTo(L[0][0], L[0][1]); for (const p of L) c.lineTo(p[0], p[1]); for (let i = N; i >= 0; i--) c.lineTo(R[i][0], R[i][1]); c.closePath(); c.fill();
  const tp = pts[N], pr = pts[N - 1], ta = Math.atan2(tp[1] - pr[1], tp[0] - pr[0]);
  c.save(); c.translate(tp[0], tp[1]); c.rotate(ta); c.beginPath(); c.moveTo(-4, 0); c.lineTo(8, -10); c.lineTo(20, 0); c.lineTo(8, 10); c.closePath(); c.fill(); c.restore();
  // dorsal spines down the tail
  c.beginPath(); for (let i = 1; i < N - 2; i += 2) { const p = R[i], h = 8 * (1 - i / N) + 2; c.moveTo(p[0] - 3, p[1] + 1); c.lineTo(p[0] - 5, p[1] - h); c.lineTo(p[0] + 3, p[1] + 1); } c.fill();
  // legs tucked up beneath
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.lineWidth = 9; c.beginPath(); c.moveTo(-28, 6); c.lineTo(-38, 26); c.lineTo(-24, 34); c.stroke();
  c.lineWidth = 6; c.beginPath(); c.moveTo(22, 6); c.lineTo(30, 22); c.lineTo(42, 24); c.stroke();
  // torso with a deep chest
  c.beginPath(); c.moveTo(-50, -4); c.quadraticCurveTo(-14, -26, 30, -18); c.quadraticCurveTo(54, -10, 46, 8); c.quadraticCurveTo(4, 24, -50, 10); c.closePath(); c.fill();
  // neck: a thick S-curve up to the head
  const hx = 96, hy = -44 + Math.sin(ph * 0.5) * 3;
  c.lineWidth = 15; c.beginPath(); c.moveTo(28, -8); c.bezierCurveTo(60, -2, 62, -36, hx - 4, hy + 2); c.stroke();
  c.lineWidth = 10; c.beginPath(); c.moveTo(50, -10); c.bezierCurveTo(64, -18, 70, -36, hx, hy); c.stroke();
  // spines along the back and neck
  c.beginPath(); for (const [x, y, hh] of [[-38, -9, 7], [-22, -15, 9], [-6, -19, 10], [10, -20, 10], [24, -19, 9], [52, -20, 8], [62, -30, 7], [72, -38, 6]]) { c.moveTo(x - 4, y + 2); c.lineTo(x - 6, y - hh); c.lineTo(x + 4, y + 2); } c.fill();
  // head: skull, an opening jaw, swept horns
  const open = 0.08 + breath * 0.42;
  c.save(); c.translate(hx, hy); c.rotate(0.18 + breath * 0.12);
  c.beginPath(); c.moveTo(-8, -7); c.lineTo(8, -12); c.quadraticCurveTo(26, -10, 36, -3); c.lineTo(38, 0); c.lineTo(8, 2); c.lineTo(-8, 6); c.closePath(); c.fill();
  c.save(); c.translate(-2, 2); c.rotate(open);
  c.beginPath(); c.moveTo(0, -1); c.lineTo(34, 0); c.lineTo(30, 4); c.quadraticCurveTo(12, 8, -2, 6); c.closePath(); c.fill(); c.restore();
  c.beginPath(); c.moveTo(0, -9); c.quadraticCurveTo(-14, -16, -28, -16); c.quadraticCurveTo(-14, -10, -2, -4); c.moveTo(6, -11); c.quadraticCurveTo(-4, -22, -16, -28); c.quadraticCurveTo(-6, -16, 2, -6); c.fill();
  if (!rim) {
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = `rgba(255,${150 + breath * 80 | 0},60,${0.75 + 0.25 * Math.sin(ph * 3)})`; c.beginPath(); c.ellipse(18, -5, 2.6, 1.6, -0.2, 0, TAU); c.fill();
    if (breath > 0.05) { // the furnace shows between the jaws
      const g = c.createRadialGradient(28, 2, 0, 28, 2, 26); g.addColorStop(0, `rgba(255,230,160,${breath})`); g.addColorStop(0.4, `rgba(255,120,30,${breath * 0.6})`); g.addColorStop(1, 'rgba(255,60,0,0)');
      c.fillStyle = g; c.fillRect(0, -24, 56, 52);
    }
    c.globalCompositeOperation = 'source-over';
  }
  c.restore();
  if (!rim && breath > 0.05) { // the throat and chest glow as it draws breath
    c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(40, -8, 2, 40, -8, 46); g.addColorStop(0, `rgba(255,150,50,${breath * 0.55})`); g.addColorStop(1, 'rgba(255,60,0,0)');
    c.fillStyle = g; c.fillRect(-10, -56, 100, 96); c.globalCompositeOperation = 'source-over';
  }
}
// the mouth in the body frame, for aiming the fire
function tbMouth(ph, breath) {
  const hx = 96, hy = -44 + Math.sin(ph * 0.5) * 3, r = 0.18 + breath * 0.12;
  return [hx + Math.cos(r) * 36 - Math.sin(r) * 2, hy + Math.sin(r) * 36 + Math.cos(r) * 2];
}
// draws the whole wyrm at x,y (scale s, pitch rot) with a rim of light on the side facing (lx, ly)
function tbWyrm(c, x, y, s, rot, ph, breath, lx, ly, rimA, fireA) {
  const f = Math.sin(ph), fb = Math.sin(ph - 0.55);
  const parts = (rim) => { tbWing(c, 6, -12, fb * 0.92, 1.18, rim, true); tbWyrmBody(c, ph, breath, rim); tbWing(c, 14, -10, f, 1.3, rim, false); };
  const ax = lx - x, ay = ly - y, al = Math.hypot(ax, ay) || 1, off = Math.max(1.4, Math.min(4, s * 1.6));
  c.save();
  if (rimA > 0) { // moonlight rim: the silhouette in bright orange, nudged toward the moon, under the body
    c.save(); c.globalAlpha = rimA; c.translate(x + ax / al * off, y + ay / al * off); c.rotate(rot); c.scale(s, s);
    c.fillStyle = c.strokeStyle = '#ffb066'; c.shadowColor = 'rgba(255,140,60,0.9)'; c.shadowBlur = Math.min(22, 6 * s); parts(true); c.restore();
  }
  if (fireA > 0.02) { // firelight from below while it breathes
    c.save(); c.globalAlpha = fireA; c.translate(x, y + off * 1.6); c.rotate(rot); c.scale(s, s);
    c.fillStyle = c.strokeStyle = '#ffd27a'; c.shadowColor = 'rgba(255,170,60,1)'; c.shadowBlur = Math.min(30, 9 * s); parts(true); c.restore();
  }
  c.translate(x, y); c.rotate(rot); c.scale(s, s); parts(false);
  c.restore();
}
// fire on the near hills: ridge 2, in that layer's own coordinates so it moves with its parallax
function tbGround2(x) { return tbRidge((x - TB.mx * 62) / TB.w * 3.2, 2) * TB.h; }
function tbIgnite(sx) { const wx = sx + TB.mx * 62, gap = TB.w * 0.022; if (TBP.fires.length < 18 && !TBP.fires.some(f => Math.abs(f.wx - wx) < gap)) TBP.fires.push({ wx, age: 0, life: rand(11, 17), s: rand(0.7, 1.35), ph: rand(0, 6) }); }
// the pass: u 0..1 over TB_PASS seconds. Out of the haze on the left horizon, low over the valley, then up over the camera
function tbPassAt(u) {
  const w = TB.w, h = TB.h, base = Math.min(w, h) / 620;
  // wide screens keep it higher, in the open sky above the menu panels
  const y = w > h ? 0.38 + 0.1 * Math.sin(Math.PI * u * 0.92) - 0.85 * u * u * u : 0.44 + 0.27 * Math.sin(Math.PI * u * 0.92) - 0.95 * u * u * u;
  return { x: w * (0.02 + 1.12 * u), y: h * y, s: base * (0.1 + 2.9 * Math.pow(u, 2.3)) };
}
function tbStepPass(c, dt, t, moonX, moonY) {
  const w = TB.w, h = TB.h; TBP.cyc += dt; if (TBP.cyc >= TB_CYCLE) { TBP.cyc -= TB_CYCLE; TBP.roared = false; }
  const cy = TBP.cyc; TBP.breath = 0; TBP.gust = 0; TBP.jm = null;
  if (cy >= 0 && cy < TB_PASS) {
    const u = cy / TB_PASS, p = tbPassAt(u), q = tbPassAt(Math.min(1, u + 0.01));
    const rot = Math.max(-0.42, Math.min(0.4, Math.atan2(q.y - p.y, q.x - p.x) * 0.6));
    const br = u > 0.3 && u < 0.64 ? Math.min(1, (u - 0.3) * 14, (0.64 - u) * 14) : 0;
    TBP.breath = br; TBP.gust = u > 0.7 ? Math.sin(Math.min(1, (u - 0.7) / 0.3) * Math.PI) : 0;
    if (u > 0.27 && !TBP.roared) { TBP.roared = true; if (typeof sfx === 'function') { sfx('roar'); setTimeout(() => sfx('fire'), 500); } }
    const ph = t * (7.2 - 2.6 * u);
    if (br > 0.2) { // the jet: from the mouth to a point that sweeps across the valley ahead of it
      const m = tbMouth(ph, br), cr = Math.cos(rot), sr = Math.sin(rot);
      const mx = p.x + (m[0] * cr - m[1] * sr) * p.s, my = p.y + (m[0] * sr + m[1] * cr) * p.s;
      const tall = h > w, tx = mx + w * (tall ? 0.01 : 0.07) + (u - 0.3) * w * (tall ? 0.08 : 0.2), ty = tbGround2(tx);
      TBP.jm = [mx, my, tx, ty, br, p.s];
      for (let k = 0; k < 9 && TBP.jet.length < 340; k++) {
        const life = rand(0.38, 0.55), spr = rand(-1, 1) * w * 0.035;
        TBP.jet.push({ x: mx + rand(-3, 3) * p.s, y: my + rand(-3, 3) * p.s, vx: (tx + spr - mx) / life + (q.x - p.x) * 30, vy: (ty + rand(-6, 10) - my) / life, a: 0, life, s0: 6 * p.s + 4, hit: false });
      }
    }
    // shake as it roars overhead
    if (u > 0.78 && !TBP.still) TBP.shake = Math.max(TBP.shake, (u - 0.78) * 6);
    TBP.px = p.x; TBP.py = p.y;
    return { x: p.x, y: p.y, s: p.s, rot, ph, br, u };
  }
  return null;
}
function tbDrawJet(c, dt) {
  c.globalCompositeOperation = 'lighter';
  if (TBP.jm) { // the white-hot throat of the jet: a flickering cone from the jaws
    const [mx, my, tx, ty, br, s] = TBP.jm, dx = tx - mx, dy = ty - my, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, reach = 0.5 + 0.08 * Math.sin(TB.t * 40);
    const ex = mx + dx * reach, ey = my + dy * reach, wd = l * 0.09, g = c.createLinearGradient(mx, my, ex, ey);
    g.addColorStop(0, `rgba(255,250,220,${br})`); g.addColorStop(0.3, `rgba(255,190,80,${0.85 * br})`); g.addColorStop(1, 'rgba(255,80,10,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(mx - nx * 2 * s, my - ny * 2 * s); c.quadraticCurveTo(mx + dx * 0.25 - nx * wd, my + dy * 0.25 - ny * wd, ex, ey);
    c.quadraticCurveTo(mx + dx * 0.25 + nx * wd, my + dy * 0.25 + ny * wd, mx + nx * 2 * s, my + ny * 2 * s); c.closePath(); c.fill();
  }
  for (let i = TBP.jet.length - 1; i >= 0; i--) {
    const j = TBP.jet[i]; j.a += dt; j.x += j.vx * dt; j.y += j.vy * dt;
    const g = tbGround2(j.x);
    if (!j.hit && j.y >= g) { j.hit = true; j.vx *= 0.15; j.vy = -60; if (Math.random() < 0.05) tbIgnite(j.x); }
    if (j.a >= j.life + (j.hit ? 0.25 : 0)) { if (!j.hit && Math.random() < 0.15) tbIgnite(j.x); TBP.jet.splice(i, 1); continue; }
    const q = j.a / j.life, sz = j.s0 * (1 + q * 5);
    c.globalAlpha = Math.max(0, (1 - q * 0.75) * (j.hit ? 0.5 : 0.85));
    c.drawImage(TB.sprE, j.x - sz / 2, j.y - sz / 2, sz, sz);
    if (q < 0.35) { c.globalAlpha = (0.35 - q) * 2; c.drawImage(TB.sprF, j.x - sz * 0.3, j.y - sz * 0.3, sz * 0.6, sz * 0.6); }
  }
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
}
// burning hills: flame tongues on ridge 2. Returns [light 0..1, x of its centre]
function tbDrawFires(c, dt, t) {
  let L = 0, sx = 0; const base = Math.min(TB.w, TB.h) / 620;
  c.globalCompositeOperation = 'lighter';
  for (let i = TBP.fires.length - 1; i >= 0; i--) {
    const f = TBP.fires[i]; f.age += dt; if (f.age > f.life) { TBP.fires.splice(i, 1); continue; }
    const k = Math.min(1, f.age * 2.5, (f.life - f.age) / 4) * f.s, x = f.wx - TB.mx * 62, y = tbGround2(x) + 3;
    L += k; sx += x * k;
    c.globalAlpha = 0.4 * Math.min(1, k); c.drawImage(TB.sprE, x - 70 * base * k, y - 80 * base * k, 140 * base * k, 110 * base * k);
    for (let n = 0; n < 5; n++) { // licking tongues, each flickering and leaning with the wind
      const fl = 0.65 + 0.35 * Math.sin(t * (8 + n * 2.7) + f.ph + n * 1.9), hh = (26 + (n % 3) * 12) * base * k * fl, ww = hh * 0.42;
      const ox = (n - 2) * 7 * base * k, lean = Math.sin(t * 2.2 + f.ph + n) * 0.12 + TBP.gust * 0.5;
      c.save(); c.translate(x + ox, y); c.rotate(lean); c.globalAlpha = Math.min(1, 0.9 * k); c.drawImage(TB.sprT, -ww / 2, -hh, ww, hh); c.restore();
    }
  }
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  return [Math.min(1, L * 0.22), L ? sx / L : 0];
}
// hill rims catch the firelight
function tbRidgeGlow(c, L, off, light, cx, cy) {
  if (light < 0.02) return;
  const w = TB.w, h = TB.h, r = w * 0.32;
  const g = c.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(255,170,80,${0.9 * light})`); g.addColorStop(1, 'rgba(255,90,20,0)');
  c.globalCompositeOperation = 'lighter'; c.strokeStyle = g; c.lineWidth = 2.2; c.beginPath();
  for (let x = Math.max(-10, cx - r); x <= Math.min(w + 10, cx + r); x += 6) { const y = tbRidge((x + off) / w * 3.2, L) * h; x === Math.max(-10, cx - r) ? c.moveTo(x, y) : c.lineTo(x, y); }
  c.stroke(); c.globalCompositeOperation = 'source-over';
}
function tbHero(c, x, y, s, t) {
  c.save(); c.translate(x, y); c.scale(s, s);
  const sway = Math.sin(t * 1.7), gust = Math.sin(t * 0.9) * 0.5 + 0.5;
  c.fillStyle = '#030204'; c.strokeStyle = 'rgba(255,150,70,0.55)'; c.lineWidth = 1.4;
  // cape (streams left)
  c.beginPath(); c.moveTo(-6, -92); c.quadraticCurveTo(-34 - gust * 18, -80 + sway * 4, -58 - gust * 30, -38 + sway * 8); c.quadraticCurveTo(-44 - gust * 10, -34, -52 - gust * 24, -6 + sway * 5); c.quadraticCurveTo(-28, -22, -8, -10); c.lineTo(6, -88); c.closePath(); c.fill(); c.stroke();
  // legs & body
  c.beginPath(); c.moveTo(-9, 0); c.lineTo(-7, -40); c.lineTo(7, -40); c.lineTo(10, 0); c.lineTo(3, 0); c.lineTo(0, -34); c.lineTo(-3, 0); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(-10, -94); c.lineTo(10, -94); c.lineTo(9, -40); c.lineTo(-9, -40); c.closePath(); c.fill(); c.stroke();
  // pauldron + head/helm
  c.beginPath(); c.arc(8, -90, 8, Math.PI, 0); c.fill(); c.beginPath(); c.arc(0, -108, 9, 0, TAU); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(-3, -116); c.lineTo(3, -134 - sway * 2); c.lineTo(7, -115); c.fill();
  // raised sword arm + blade
  c.lineWidth = 6; c.lineCap = 'round'; c.strokeStyle = '#030204'; c.beginPath(); c.moveTo(8, -88); c.lineTo(26, -112); c.stroke();
  c.save(); c.translate(26, -112); c.rotate(-0.35);
  c.fillStyle = '#0a0608'; c.fillRect(-6, -3, 12, 5); c.fillRect(-2, -3, 4, 16);
  c.beginPath(); c.moveTo(-3.5, -3); c.lineTo(0, -92); c.lineTo(3.5, -3); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(255,190,110,0.75)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(2, -4); c.lineTo(0.5, -88); c.stroke();
  const gl = (Math.sin(t * 1.3) * 0.5 + 0.5); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.25 + gl * 0.6; c.drawImage(TB.sprE, -14, -64, 28, 28);
  c.restore(); c.restore();
}
function tbDraw(dt) {
  if (!TB.ready) tbInit();
  const c = TB.c, w = TB.w, h = TB.h, t = TB.t += dt;
  TB.mx += (TB.tmx - TB.mx) * Math.min(1, dt * 3); TB.my += (TB.tmy - TB.my) * Math.min(1, dt * 3);
  TBP.shake = Math.max(0, TBP.shake - dt * 3);
  const shk = TBP.shake * Math.min(w, h) / 160, sxo = shk ? rand(-shk, shk) : 0, syo = shk ? rand(-shk, shk) : 0;
  c.setTransform(TB.dpr, 0, 0, TB.dpr, sxo * TB.dpr, syo * TB.dpr); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  TB.nextFlash -= dt; if (TB.nextFlash <= 0) { TB.nextFlash = rand(7, 14); TB.flash = 1; } TB.flash = Math.max(0, TB.flash - dt * 2.2);
  // sky
  let g = c.createLinearGradient(0, 0, 0, h * 0.85);
  g.addColorStop(0, '#04050d'); g.addColorStop(0.45, '#170b1d'); g.addColorStop(0.8, '#4a1a14'); g.addColorStop(1, '#b4511a');
  c.fillStyle = g; c.fillRect(-20, -20, w + 40, h + 40);
  for (const s of TB.stars) { c.globalAlpha = (0.35 + 0.65 * Math.abs(Math.sin(t * 1.3 + s.p))) * (1 - s.y * 1.2); c.fillStyle = '#ffe9cf'; c.fillRect(s.x * w - TB.mx * 6, s.y * h, s.s, s.s); }
  c.globalAlpha = 1;
  // blood moon
  const mx = w * 0.7 - TB.mx * 18, my = h * 0.3 - TB.my * 10, mr = Math.min(w, h) * 0.17;
  c.globalCompositeOperation = 'lighter';
  g = c.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 3.4); g.addColorStop(0, 'rgba(255,120,40,0.45)'); g.addColorStop(1, 'rgba(255,60,10,0)'); c.fillStyle = g; c.fillRect(mx - mr * 3.5, my - mr * 3.5, mr * 7, mr * 7);
  c.globalCompositeOperation = 'source-over';
  g = c.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr); g.addColorStop(0, '#ffe7b8'); g.addColorStop(0.6, '#ff9a4a'); g.addColorStop(1, '#c2410c'); c.fillStyle = g; c.beginPath(); c.arc(mx, my, mr, 0, TAU); c.fill();
  c.fillStyle = 'rgba(120,30,10,0.18)'; for (const [dx, dy, r] of [[-0.3, -0.1, 0.12], [0.28, 0.22, 0.16], [0.05, -0.38, 0.08], [-0.15, 0.4, 0.07], [0.4, -0.2, 0.05]]) { c.beginPath(); c.arc(mx + dx * mr, my + dy * mr, r * mr, 0, TAU); c.fill(); }
  // between passes the wyrm drifts across the moon, rimmed by it
  const pass = tbStepPass(c, dt, t, mx, my);
  if (TBP.cyc >= TB_CROSS0 && TBP.cyc < TB_CROSS1) {
    const dp = (TBP.cyc - TB_CROSS0) / (TB_CROSS1 - TB_CROSS0) * 1.5 - 0.25, dx = dp * w - TB.mx * 30, dy = my + Math.sin(t * 0.5) * 24 + 12 - (dp - 0.5) * 40;
    tbWyrm(c, dx, dy, Math.min(w, h) / 680, -0.06 + Math.sin(t * 2.4) * 0.03, t * 2.4, 0, mx, my, Math.max(0, 1 - Math.hypot(dx - mx, dy - my) / (mr * 3.2)), 0);
  }
  if (pass && pass.u < 0.2) tbWyrm(c, pass.x, pass.y, pass.s, pass.rot, pass.ph, 0, mx, my, 0.5, 0); // still far off: behind the hills
  // far lightning glow
  if (TB.flash > 0) { c.globalAlpha = TB.flash * 0.22; c.fillStyle = '#b8c8ff'; c.fillRect(0, 0, w, h); c.globalAlpha = 1; }
  // mountains
  tbLayer(c, 0, ['#2a1426', '#14091a'], -TB.mx * 24, 0.35);
  // castle on the mid ridge
  const cx = w * 0.56 - TB.mx * 36;
  tbLayer(c, 1, ['#1a0d1e', '#0c0610'], -TB.mx * 40, 0.25);
  c.fillStyle = '#0a050c'; const cs = Math.min(w, h) / 700;
  c.save(); c.translate(cx, tbRidge((cx - TB.mx * 40) / w * 3.2, 1) * h + 2); c.scale(cs, cs);
  c.fillRect(-60, -58, 120, 60); for (const tx of [-70, 56]) { c.fillRect(tx, -92, 16, 94); c.beginPath(); c.moveTo(tx - 4, -92); c.lineTo(tx + 8, -122); c.lineTo(tx + 20, -92); c.fill(); }
  c.fillRect(-14, -96, 28, 40); c.beginPath(); c.moveTo(-18, -96); c.lineTo(0, -132); c.lineTo(18, -96); c.fill();
  c.globalCompositeOperation = 'lighter';
  for (const [wx, wy] of [[-40, -40], [-20, -30], [20, -44], [42, -32], [0, -76], [-62, -70], [62, -70]]) { c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 3 + wx); c.fillStyle = '#ffb347'; c.fillRect(wx - 2, wy, 4, 6); }
  c.restore(); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  // burning village glow on near hills
  tbLayer(c, 2, ['#100810', '#07040a'], -TB.mx * 62, 0.2);
  for (const vx of [0.36, 0.44, 0.9]) {
    const px = vx * w - TB.mx * 62, py = tbRidge((px - TB.mx * 62) / w * 3.2, 2) * h;
    c.fillStyle = '#050307'; c.fillRect(px - 9, py - 12, 18, 12); c.beginPath(); c.moveTo(px - 12, py - 12); c.lineTo(px, py - 24); c.lineTo(px + 12, py - 12); c.fill();
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5 + 0.35 * Math.sin(t * 9 + vx * 20); c.drawImage(TB.sprE, px - 26, py - 44, 52, 52); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  // the valley burns where the wyrm breathed
  const [fireL, fireX] = tbDrawFires(c, dt, t), lightL = Math.max(fireL, TBP.breath * 0.8), lightX = TBP.breath > fireL ? TBP.px + w * 0.12 : fireX;
  if (lightL > 0.02) {
    const ly = h * 0.78; c.globalCompositeOperation = 'lighter';
    g = c.createRadialGradient(lightX, ly, 0, lightX, ly, w * 0.45); g.addColorStop(0, `rgba(255,110,30,${0.3 * lightL})`); g.addColorStop(1, 'rgba(255,60,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over';
    tbRidgeGlow(c, 2, -TB.mx * 62, lightL, lightX, h * 0.78);
  }
  // foreground ridge + hero
  tbLayer(c, 3, ['#060309', '#020104'], -TB.mx * 90, 0);
  tbRidgeGlow(c, 3, -TB.mx * 90, lightL * 0.7, lightX, h * 0.85);
  const hx = w * 0.84 - TB.mx * 90, hy = tbRidge((hx - TB.mx * 90) / w * 3.2, 3) * h + 4;
  if (w > 1000) tbHero(c, hx, hy, Math.min(w, h) / 560, t);
  // fog banks
  c.globalCompositeOperation = 'source-over';
  TB.fogOff = (TB.fogOff || 0) + TBP.gust * dt * 260;
  for (let i = 0; i < 5; i++) { const fx = ((t * (8 + i * 3) + i * 400 + TB.fogOff * (1 + i * 0.2)) % (w + 600)) - 300; c.globalAlpha = 0.16; c.drawImage(TB.sprF, fx, h * (0.62 + i * 0.05), 520, 160); }
  // the pass itself: fire, then the wyrm over it, then its shadow across everything as it goes overhead
  tbDrawJet(c, dt);
  if (pass && pass.u >= 0.2) tbWyrm(c, pass.x, pass.y, pass.s, pass.rot, pass.ph, pass.br, mx, my, Math.min(1, (pass.u - 0.2) * 5) * 0.9, pass.br);
  if (pass && pass.u > 0.7) { c.globalAlpha = 0.42 * Math.sin(Math.min(1, (pass.u - 0.7) / 0.3) * Math.PI); c.fillStyle = '#05020a'; c.fillRect(-20, -20, w + 40, h + 40); c.globalAlpha = 1; }
  // embers (the wingbeat flings them)
  c.globalCompositeOperation = 'lighter';
  for (const e of TB.emb) {
    e.y -= e.vy * dt; e.x += (e.vx + Math.sin(t * 0.8 + e.ph) * 0.012 + TBP.gust * 0.35) * dt; if (e.x > 1.05) e.x -= 1.1;
    if (e.y < -0.05) Object.assign(e, tbEmber(false));
    c.globalAlpha = Math.min(1, e.y * 2.2) * e.l * (0.5 + 0.5 * Math.sin(t * 5 + e.ph));
    c.drawImage(TB.sprE, e.x * w - TB.mx * 40 * e.l, e.y * h, e.s, e.s);
  }
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
}
