// ======================= LIVING CANOPIES & WIND =======================
// One wind field drives the grass, the trees and drifting leaves. Gust fronts roll across the map as a visible wave:
// the grass bows and catches the light, canopies lean and shed leaves (snow off the pines, ash off the dead trees).
// Trees are baked once per biome into painterly sprites built from dozens of lit leaf clumps, lean by shearing about
// the trunk base, and turn see-through when the hero or a foe stands behind them.
var gusts = [], leaves = [], gustNext = 3, windDX = 1, windDY = 0.2, windWave = -1, canopyCache = {};
const CANOPY_S = 2, CANOPY_V = 6, CANOPY_R = 32, LEAF_MAX = 150;

// ---------- the wind field ----------
function windStormy() { return weather === 'storm' || weather === 'blizzard'; }
function windReset() {
  gusts = []; leaves = []; gustNext = rand(1.2, 3);
  const a = rand(-0.4, 0.4) + (Math.random() < 0.5 ? 0 : Math.PI);
  windDX = Math.cos(a); windDY = Math.sin(a) * 0.6;
}
function windBase() { return (windStormy() ? 0.5 : weather === 'rain' ? 0.36 : 0.2) + 0.08 * Math.sin(time * 0.53); }
function windGust(p, w) { for (const g of gusts) { const s = (p - g.p) / g.w; if (s > -3 && s < 3) w += g.a * Math.exp(-s * s); } return w; }
// The field only varies along the wind (p = x·dx + y·dy) and is asked for ~600 times a frame (every blade of
// grass, every tree, every leaf), each time re-reading the weather and summing every gust's bell curve. Once a
// frame it is now sampled every WIND_STEP px of p across the view (gusts are 150px+ wide, so linear
// interpolation is exact to well under 1%), and each question is a table lookup. Off-view points are computed.
const WIND_STEP = 8;
var windTbl = new Float32Array(512), windTblT = NaN, windTblP0 = 0, windTblN = 0, windTblB = 0, windTblDX = NaN;
function windBuild() {
  windTblT = time; windTblDX = windDX + windDY * 1e-3 + gusts.length * 1e3; windTblB = windBase();
  const [x0, x1, y0, y1] = viewBox(200);
  const a = x0 * windDX, b = x1 * windDX, c = y0 * windDY, d = y1 * windDY;
  const p0 = Math.min(a, b) + Math.min(c, d), p1 = Math.max(a, b) + Math.max(c, d);
  const n = Math.min(4096, Math.ceil((p1 - p0) / WIND_STEP) + 2);
  if (windTbl.length < n) windTbl = new Float32Array(n);
  windTblP0 = p0; windTblN = n;
  for (let i = 0; i < n; i++) windTbl[i] = windGust(p0 + i * WIND_STEP, windTblB);
}
function windAt(x, y) {
  if (windTblT !== time || windTblDX !== windDX + windDY * 1e-3 + gusts.length * 1e3) windBuild();
  const p = x * windDX + y * windDY, f = (p - windTblP0) / WIND_STEP;
  if (!(f >= 0 && f < windTblN - 1)) return windGust(p, windTblB);
  const i = f | 0, w0 = windTbl[i];
  return w0 + (windTbl[i + 1] - w0) * (f - i);
}
function windSpan() {
  const c = [0, WORLD_W * windDX, WORLD_H * windDY, WORLD_W * windDX + WORLD_H * windDY];
  return [Math.min(...c) - 500, Math.max(...c) + 500];
}
function viewBox(pad) {
  const z = baseScale() * (1 + zoomKick);
  return [cam.x - pad, cam.x + W / z + pad, cam.y - pad, cam.y + H / z + pad];
}

function stepWind(dt) {
  if (windWave !== wave) { windWave = wave; windReset(); }
  const span = windSpan(), storm = windStormy();
  gustNext -= dt;
  if (gustNext <= 0) {
    gustNext = rand(4, 8) * (storm ? 0.55 : 1);
    gusts.push({ p: span[0], w: rand(150, 260), a: rand(0.55, 0.95) * (storm ? 1.35 : 1), v: rand(300, 430) });
  }
  for (const g of gusts) g.p += g.v * dt;
  gusts = gusts.filter(g => g.p < span[1]);

  const [x0, x1, y0, y1] = viewBox(120), kind = biome.tree === 'pine' ? 'snow' : biome.tree === 'dead' ? 'ash' : 'leaf';
  const cols = kind === 'leaf' ? [biome.leaf1, biome.leaf2, ...(biome.ambCols || [])] : (biome.ambCols || ['#fff']);
  for (const t of trees) {
    if (t.x < x0 || t.x > x1 || t.y < y0 || t.y > y1 || !treeAlive(t)) { t.xr = 0; continue; }
    const k = t.r / CANOPY_R;
    // see-through canopy: anyone standing behind the crown makes it fade
    let behind = 0;
    const cy = t.y - 64 * k, rx = 50 * k, ry = 48 * k;
    const test = (e) => { if (e.y < t.y + 4) { const dx = (e.x - t.x) / rx, dy = (e.y - 22 - cy) / ry; if (dx * dx + dy * dy < 1) behind = 1; } };
    test(player);
    if (!behind) for (const e of enemies) { if (e.type !== 'dragon') { test(e); if (behind) break; } }
    t.xr = (t.xr || 0) + (behind - (t.xr || 0)) * Math.min(1, dt * 7);
    // gusts shake loose leaves
    const w = windAt(t.x, t.y) - 0.42;
    if (w > 0 && leaves.length < LEAF_MAX && Math.random() < dt * w * (kind === 'leaf' ? 4 : 6)) {
      leaves.push({ kind, x: t.x + rand(-26, 26) * k, y: t.y + rand(-6, 8), z: rand(36, 78) * k, s: kind === 'snow' ? rand(1.6, 3) : rand(2.6, 4.2),
        col: cols[(Math.random() * cols.length) | 0], rot: rand(0, TAU), vr: rand(-6, 6), ph: rand(0, TAU), fq: rand(4, 9),
        fall: kind === 'snow' ? rand(38, 60) : kind === 'ash' ? rand(10, 22) : rand(16, 28), life: rand(7, 11) });
    }
  }
  for (const l of leaves) {
    l.life -= dt;
    if (l.z <= 0) continue;
    const w = windAt(l.x, l.y), push = 40 + w * 190;
    l.ph += dt * l.fq;
    l.x += (windDX * push + Math.sin(l.ph) * 26) * dt; l.y += (windDY * push + Math.cos(l.ph * 0.7) * 8) * dt;
    l.z -= l.fall * dt * (0.45 + 0.9 * Math.pow(Math.sin(l.ph * 0.5), 2)) - (l.kind === 'ash' ? w * 6 * dt : 0);
    l.rot += l.vr * dt * (0.4 + w);
    if (l.z <= 0) { l.z = 0; l.life = l.kind === 'leaf' ? Math.min(l.life, 3) : 0; }
  }
  leaves = leaves.filter(l => l.life > 0 && l.x > -60 && l.x < WORLD_W + 60 && l.y > -60 && l.y < WORLD_H + 60);
}

// leaves on the ground are drawn under everyone; leaves in the air above everyone
function drawLeaves(grounded) {
  const [x0, x1, y0, y1] = viewBox(40);
  for (const l of leaves) {
    if ((l.z <= 0) !== grounded || l.x < x0 || l.x > x1 || l.y < y0 || l.y > y1) continue;
    const a = Math.max(0, Math.min(1, l.life / 1.2));
    if (l.kind === 'snow') { ctx.globalAlpha = a * 0.9; ctx.fillStyle = '#f8fbff'; ctx.beginPath(); ctx.arc(l.x, l.y - l.z, l.s * 0.75, 0, TAU); ctx.fill(); continue; }
    if (l.kind === 'ash') { drawGlow(l.x, l.y - l.z, l.s * 2.4, l.col, a * (0.55 + 0.35 * Math.sin(l.ph * 2))); continue; }
    if (!grounded) { ctx.globalAlpha = a * 0.22; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(l.x, l.y, l.s, l.s * 0.45, 0, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = a; ctx.fillStyle = l.col;
    ctx.save(); ctx.translate(l.x, l.y - l.z); ctx.rotate(l.rot); ctx.scale(1, grounded ? 0.55 : 0.2 + 0.8 * Math.abs(Math.sin(l.ph)));
    ctx.beginPath(); ctx.ellipse(0, 0, l.s, l.s * 0.5, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// ---------- grass: one wind field, with a sheen where a gust bows it ----------
function drawGrass() {
  const [x0, x1, y0, y1] = viewBox(30), dir = windDX >= 0 ? 1 : -1, sheen1 = [], sheen2 = [];
  ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass ? biome.t2 : biome.t1; ctx.beginPath();
    for (const g of grassBlades) {
      if (g.c !== pass || g.x < x0 || g.x > x1 || g.y < y0 || g.y > y1) continue;
      const w = windAt(g.x, g.y);
      let bend = dir * w * 11 + Math.sin(time * (1.8 + w * 4) + g.x * 0.02 + g.ph) * (1.4 + w * 2.6);
      const dx = g.x - player.x, dy = g.y - player.y;
      if (Math.abs(dx) < 46 && Math.abs(dy) < 30) bend += (dx < 0 ? -1 : 1) * (46 - Math.abs(dx)) * 0.4;
      const h = g.h * (1 - Math.min(0.35, Math.abs(bend) * 0.018));
      ctx.moveTo(g.x, g.y); ctx.quadraticCurveTo(g.x + bend * 0.35, g.y - h * 0.6, g.x + bend, g.y - h);
      if (w > 0.55) { (w > 0.8 ? sheen2 : sheen1).push(g.x + bend * 0.35, g.y - h * 0.6, g.x + bend, g.y - h); }
    }
    ctx.stroke();
  }
  const sh = biome.tree === 'dead' ? '255,150,90' : '255,255,225';
  for (const [arr, al] of [[sheen1, 0.16], [sheen2, 0.32]]) {
    if (!arr.length) continue;
    ctx.strokeStyle = `rgba(${sh},${al})`; ctx.beginPath();
    for (let i = 0; i < arr.length; i += 4) { ctx.moveTo(arr[i], arr[i + 1]); ctx.lineTo(arr[i + 2], arr[i + 3]); }
    ctx.stroke();
  }
}

// ---------- painterly tree sprites ----------
function cRgb(hex) { const n = parseInt(String(hex).slice(1, 7), 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function cShade(hex, f) { // f < 0 darkens, f > 0 lightens
  let [r, g, b] = cRgb(hex);
  if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
  return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, v | 0)).toString(16).padStart(2, '0')).join('');
}
function cMix(h1, h2, t) { const a = cRgb(h1), b = cRgb(h2); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
function cRng(s) { s = (s % 2147483646) + 1; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

function canopyCanvas(w, top, bot) {
  const cv = document.createElement('canvas'); cv.width = Math.ceil(w * CANOPY_S); cv.height = Math.ceil((top + bot) * CANOPY_S);
  const g = cv.getContext('2d'); g.scale(CANOPY_S, CANOPY_S); g.translate(w / 2, top);
  return { cv, g, w, h: top + bot, ax: w / 2, ay: top };
}
function bakeTrunk(g, trunk, h) {
  const tg = g.createLinearGradient(-7, 0, 7, 0);
  tg.addColorStop(0, cShade(trunk, 0.28)); tg.addColorStop(0.45, trunk); tg.addColorStop(1, cShade(trunk, -0.5));
  g.fillStyle = tg; g.beginPath();
  g.moveTo(-12, 3); g.quadraticCurveTo(-5, 0, -5, -14); g.lineTo(-4, -h); g.lineTo(4, -h); g.lineTo(5, -14); g.quadraticCurveTo(5, 0, 12, 3);
  g.quadraticCurveTo(0, 6, -12, 3); g.fill();
  g.strokeStyle = cShade(trunk, -0.35); g.lineWidth = 1;
  for (const [x, y] of [[-2, -10], [1.5, -22], [-1, -30]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 0.5, y - 6); g.stroke(); }
}
function bakeRound(v) {
  const R = CANOPY_R, rng = cRng(v * 7919 + 131), s = canopyCanvas(132, 124, 12), g = s.g, cy = -62;
  bakeTrunk(g, biome.trunk, 40);
  g.strokeStyle = cShade(biome.trunk, -0.15); g.lineCap = 'round';
  for (const d of [-1, 1]) { g.lineWidth = 3.5; g.beginPath(); g.moveTo(0, -30); g.quadraticCurveTo(d * 6, -40, d * 16, -50); g.stroke(); }
  const pal = [biome.leaf2, cMix(biome.leaf1, biome.leaf2, 0.5), cShade(biome.leaf2, 0.22), cMix(biome.leaf1, biome.leaf2, 0.25)];
  if (biome.tint && biome.ambCols) pal.push(...biome.ambCols); // autumn: a riot of colour
  const cl = [{ x: 0, y: cy + 4, r: R * 0.85, c: pal[1] }];
  const n = 15 + (v % 3) * 2;
  for (let i = 0; i < n; i++) {
    const a = rng() * TAU, d = Math.sqrt(rng());
    cl.push({ x: Math.cos(a) * d * R * 1.02, y: cy + Math.sin(a) * d * R * 0.74 - (1 - d) * 10, r: R * (0.36 + rng() * 0.24), c: pal[(rng() * pal.length) | 0] });
  }
  // dark silhouette first: gives every crown a soft outline and deep gaps between clumps
  g.fillStyle = cShade(biome.leaf1, -0.45);
  for (const c of cl) { g.beginPath(); g.arc(c.x + 1.5, c.y + 2.5, c.r + 1.5, 0, TAU); g.fill(); }
  cl.sort((a, b) => b.y - a.y); // lower clumps first, the sunlit crown on top
  for (const c of cl) {
    const gr = g.createRadialGradient(c.x - c.r * 0.38, c.y - c.r * 0.48, c.r * 0.08, c.x, c.y, c.r * 1.1);
    gr.addColorStop(0, cShade(c.c, 0.5)); gr.addColorStop(0.5, cShade(c.c, 0.08)); gr.addColorStop(1, cShade(c.c, -0.3));
    g.fillStyle = gr; g.beginPath(); g.arc(c.x, c.y, c.r, 0, TAU); g.fill();
    // leaf flecks: bright on the sunny side, dark on the shade side
    for (let j = 0; j < 9; j++) {
      const a = rng() * TAU, d = rng() * c.r * 0.85, fx = c.x + Math.cos(a) * d, fy = c.y + Math.sin(a) * d * 0.9, lit = (fx - c.x) + (fy - c.y) < 0;
      g.fillStyle = lit ? cShade(c.c, 0.55) : cShade(c.c, -0.55); g.globalAlpha = lit ? 0.55 : 0.35;
      g.beginPath(); g.ellipse(fx, fy, 2.6, 1.5, a, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
  }
  // ambient occlusion under the crown and a warm rim of sky light on top
  g.globalCompositeOperation = 'source-atop';
  const ao = g.createLinearGradient(0, cy - R * 0.4, 0, cy + R * 0.95);
  ao.addColorStop(0, 'rgba(0,0,0,0)'); ao.addColorStop(1, 'rgba(0,0,0,0.26)');
  g.fillStyle = ao; g.fillRect(-66, cy - R * 1.8, 132, R * 3.2);
  const rim = g.createRadialGradient(-R * 0.4, cy - R * 0.9, 2, -R * 0.2, cy - R * 0.5, R * 1.1);
  rim.addColorStop(0, 'rgba(255,248,210,0.32)'); rim.addColorStop(1, 'rgba(255,248,210,0)');
  g.fillStyle = rim; g.fillRect(-66, cy - R * 1.8, 132, R * 2.2);
  g.globalCompositeOperation = 'source-over';
  return s;
}
function bakePine(v) {
  const R = CANOPY_R, rng = cRng(v * 6151 + 17), s = canopyCanvas(100, 134, 12), g = s.g, tiers = 4;
  bakeTrunk(g, biome.trunk, 30);
  const snow = biome.leaf2, needle = biome.leaf1;
  for (let i = 0; i < tiers; i++) {
    const by = -20 - i * 23, w = R * (1.32 - i * 0.27) * (0.92 + rng() * 0.16), ay = by - 40 - (i === tiers - 1 ? 8 : 0), tip = (rng() - 0.5) * 3;
    const pts = [];
    const teeth = 6 + ((rng() * 3) | 0);
    for (let j = 0; j <= teeth; j++) { const t = j / teeth, x = -w + 2 * w * t; pts.push([x, by + (j % 2 ? -4 - rng() * 3 : 2 + rng() * 3) + Math.sin(t * Math.PI) * 4]); }
    const shape = (dy) => {
      g.beginPath(); g.moveTo(tip, ay + dy);
      g.quadraticCurveTo(-w * 0.35, by - 16 + dy, pts[0][0], pts[0][1] + dy);
      for (const p of pts) g.lineTo(p[0], p[1] + dy);
      g.quadraticCurveTo(w * 0.35, by - 16 + dy, tip, ay + dy); g.closePath();
    };
    g.fillStyle = 'rgba(0,0,0,0.35)'; shape(4); g.fill();
    const gr = g.createLinearGradient(-w, ay, w, by);
    gr.addColorStop(0, cShade(needle, 0.3)); gr.addColorStop(0.5, needle); gr.addColorStop(1, cShade(needle, -0.55));
    g.fillStyle = gr; shape(0); g.fill();
    // snow cap on the upper slopes with a lumpy lower edge
    g.save(); shape(0); g.clip();
    const sg = g.createLinearGradient(-w, ay, w * 0.6, by);
    sg.addColorStop(0, '#ffffff'); sg.addColorStop(0.6, snow); sg.addColorStop(1, '#a9c3d6');
    g.fillStyle = sg; g.beginPath(); g.moveTo(-w - 4, ay - 4); g.lineTo(w + 4, ay - 4);
    const sy = by - 13 - rng() * 5;
    for (let j = 6; j >= 0; j--) { const x = -w + (2 * w * j) / 6; g.lineTo(x, sy + (j % 2 ? 4 : -2) + rng() * 4 + Math.abs(x) * 0.12); }
    g.closePath(); g.fill(); g.restore();
    g.fillStyle = 'rgba(255,255,255,0.7)';
    for (let j = 0; j < 3; j++) { const p = pts[(1 + rng() * (pts.length - 2)) | 0]; g.beginPath(); g.ellipse(p[0], p[1] - 2, 3 + rng() * 2, 1.6, 0, 0, TAU); g.fill(); }
  }
  return s;
}
function bakeDead(v) {
  const rng = cRng(v * 4099 + 7), s = canopyCanvas(128, 104, 12), g = s.g, tr = biome.trunk;
  g.lineCap = 'round'; g.lineJoin = 'round';
  const cracks = [];
  const branch = (x, y, a, len, wd, d) => {
    const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len, mx = (x + ex) / 2 + (rng() - 0.5) * len * 0.3, my = (y + ey) / 2 + (rng() - 0.5) * len * 0.2;
    g.strokeStyle = tr; g.lineWidth = wd; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mx, my, ex, ey); g.stroke();
    g.strokeStyle = cShade(tr, 0.35); g.lineWidth = Math.max(0.8, wd * 0.28); g.beginPath(); g.moveTo(x - wd * 0.3, y); g.quadraticCurveTo(mx - wd * 0.3, my, ex - wd * 0.2, ey); g.stroke();
    if (d < 3 && wd > 4) cracks.push([x, y, mx, my, ex, ey]);
    if (d >= 4 || wd < 1.4) return;
    const kids = d === 0 ? 3 : 2;
    for (let i = 0; i < kids; i++) branch(ex, ey, a + (i - (kids - 1) / 2) * (0.55 + rng() * 0.4) + (rng() - 0.5) * 0.3, len * (0.62 + rng() * 0.15), wd * 0.62, d + 1);
  };
  g.fillStyle = tr; g.beginPath(); g.moveTo(-12, 3); g.quadraticCurveTo(-4, -2, -5, -12); g.lineTo(5, -12); g.quadraticCurveTo(4, -2, 12, 3); g.closePath(); g.fill();
  branch(0, 0, -Math.PI / 2 + (rng() - 0.5) * 0.2, 36, 10, 0);
  // smouldering cracks that glow from within
  for (const [w, c] of [[3, 'rgba(255,90,20,0.35)'], [1.1, '#ffb347']]) {
    g.strokeStyle = c; g.lineWidth = w;
    for (const [x, y, mx, my, ex, ey] of cracks) { g.beginPath(); g.moveTo(x + 1, y - 2); g.quadraticCurveTo(mx + 1.5, my, (mx + ex) / 2, (my + ey) / 2); g.stroke(); }
  }
  return s;
}
function canopySet() {
  const key = biome.tree + biome.leaf1 + biome.leaf2 + biome.trunk;
  let set = canopyCache[key];
  if (!set) {
    set = canopyCache[key] = [];
    for (let v = 0; v < CANOPY_V; v++) set.push(biome.tree === 'pine' ? bakePine(v) : biome.tree === 'dead' ? bakeDead(v) : bakeRound(v));
  }
  return set;
}
function treeLean(t) { return (windDX >= 0 ? 1 : -1) * (windAt(t.x, t.y) - 0.15) * 11; }
function drawTreeBody(t, sw) {
  const set = canopySet(), sp = set[t.look == null ? (t.look = Math.abs(Math.floor(t.x * 7.3 + t.y * 3.1)) % CANOPY_V) : t.look], k = t.r / CANOPY_R;
  sw += treeLean(t);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(t.x, t.y + 4, t.r * 0.62, t.r * 0.26, 0, 0, TAU); ctx.fill();
  ctx.save(); ctx.translate(t.x, t.y); ctx.transform(1, 0, -sw / 55, 1, 0, 0); ctx.scale(k, k);
  if (t.xr > 0.02) ctx.globalAlpha *= 1 - t.xr * 0.6;
  ctx.drawImage(sp.cv, -sp.ax, -sp.ay, sp.w, sp.h);
  ctx.restore();
  if (biome.tree === 'dead') drawGlow(t.x, t.y - 20, 36, '#ff4d1a', 0.12);
}
