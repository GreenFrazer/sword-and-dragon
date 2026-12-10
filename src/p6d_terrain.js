// ======================= PAINTERLY TERRAIN =======================
// The ground is baked once per biome (one drawImage a frame). A height field gives gently rolling land, shaded by a
// low sun from the top left; a moisture field paints lush and dry patches. Roads are worn dirt with wheel ruts,
// pebbles and grass creeping in at the verges. Each biome adds its own ground detail: flower clusters and fairy rings,
// autumn leaf litter under the trees, wind-carved snow drifts and animal tracks, cracked basalt with layered lava seams.
const TERRAIN = [
  { lo: '#336f27', mid: '#4b8f35', hi: '#6db048', dry: '#a3a84c', grain: 0.05 },
  { lo: '#56632a', mid: '#78873a', hi: '#9ea84d', dry: '#b4863a', grain: 0.05 },
  { lo: '#9fb2c4', mid: '#c8d6e3', hi: '#f1f6fb', dry: '#aebfd0', grain: 0.025 },
  { lo: '#1f1818', mid: '#352a29', hi: '#4d3b36', dry: '#5e3424', grain: 0.06 }
];
var tSeams = [];
const ROADS = () => [
  [[120, WORLD_H * 0.5], [WORLD_W * 0.5, WORLD_H * 0.38], [WORLD_W - 120, WORLD_H * 0.52]],
  [[WORLD_W * 0.5, 120], [WORLD_W * 0.56, WORLD_H * 0.5], [WORLD_W * 0.48, WORLD_H - 120]]
];

function tNoise(seed) { // smooth value noise on an integer lattice
  const r = cRng(seed), P = new Uint8Array(512), V = new Float32Array(256);
  for (let i = 0; i < 256; i++) { P[i] = i; V[i] = r(); }
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0, t = P[i]; P[i] = P[j]; P[j] = t; }
  for (let i = 0; i < 256; i++) P[i + 256] = P[i];
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const X = xi & 255, Y = yi & 255, X1 = (X + 1) & 255, Y1 = (Y + 1) & 255;
    const a = V[P[X + P[Y]]], b = V[P[X1 + P[Y]]], c = V[P[X + P[Y1]]], d = V[P[X1 + P[Y1]]];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
function tFbm(n, x, y, oct) { let s = 0, a = 0.5, f = 1, t = 0; for (let i = 0; i < oct; i++) { s += n(x * f, y * f) * a; t += a; a *= 0.5; f *= 2.03; } return s / t; }
function tSmooth(a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
function quadAt(q, t) { const u = 1 - t; return [u * u * q[0][0] + 2 * u * t * q[1][0] + t * t * q[2][0], u * u * q[0][1] + 2 * u * t * q[1][1] + t * t * q[2][1]]; }
function quadNormal(q, t) {
  const dx = 2 * (1 - t) * (q[1][0] - q[0][0]) + 2 * t * (q[2][0] - q[1][0]), dy = 2 * (1 - t) * (q[1][1] - q[0][1]) + 2 * t * (q[2][1] - q[1][1]), l = Math.hypot(dx, dy) || 1;
  return [-dy / l, dx / l];
}

// rolling land: height-shaded, moisture-painted, baked small and smoothly upscaled
const landCache = {}; // one small land canvas per biome (about 0.6 MB each); roads and details are re-baked every time
// The land is the one heavy bake (a height field, a moisture field and a colour pass over ~157k cells: ~40ms on
// a laptop, several times that on a phone) and it used to run inside startWave() on the first wave in each
// land, a visible hitch as the field appeared. It is now a job that can run in slices: landAhead(ms) works on
// the next wave's land while a page is open (the world is frozen behind it, see p9i_still.js) or on the title,
// so the wave starts with the land already in landCache. bakeLand() finishes any job left over at once.
var landJob = null;
function landStart(T) {
  const S = 4, w = Math.ceil(WORLD_W / S), h = Math.ceil(WORLD_H / S), seed = (Math.random() * 1e6) | 0;
  return { T, S, w, h, y: 0, phase: 0, hn: tNoise(seed), mn: tNoise(seed + 77), dn: tNoise(seed + 151), H: new Float32Array(w * h), D: new Uint8ClampedArray(w * h * 4),
    lo: cRgb(T.lo), mid: cRgb(T.mid), hi: cRgb(T.hi), dry: cRgb(T.dry) };
}
// one row: phase 0 fills the height field, phase 1 shades and colours (it reads heights two rows on)
function landRow(j) {
  const { S, w, h, H, D, T } = j, y = j.y;
  if (j.phase === 0) { for (let x = 0; x < w; x++) H[y * w + x] = tFbm(j.hn, x * S / 420, y * S / 420, 4); }
  else {
    const lo = j.lo, mid = j.mid, hi = j.hi, dry = j.dry;
    for (let x = 0; x < w; x++) {
      const i = y * w + x, hh = H[i];
      const sh = (H[Math.max(0, y - 2) * w + Math.max(0, x - 2)] - H[Math.min(h - 1, y + 2) * w + Math.min(w - 1, x + 2)]) * 9; // light from the top left
      const m = tFbm(j.mn, x * S / 300, y * S / 300, 3), d = tSmooth(0.56, 0.72, tFbm(j.dn, x * S / 520, y * S / 520, 2));
      const k = tSmooth(0.25, 0.75, m), lit = 1 + sh + (hh - 0.5) * 0.22 + (Math.random() - 0.5) * T.grain, o = i * 4;
      for (let c = 0; c < 3; c++) {
        let v = k < 0.5 ? lo[c] + (mid[c] - lo[c]) * k * 2 : mid[c] + (hi[c] - mid[c]) * (k - 0.5) * 2;
        v += (dry[c] - v) * d * 0.75;
        D[o + c] = Math.max(0, Math.min(255, v * lit));
      }
      D[o + 3] = 255;
    }
  }
  if (++j.y >= h) { j.y = 0; j.phase++; }
  return j.phase >= 2;
}
function landFinish(j) {
  const cv = document.createElement('canvas'); cv.width = j.w; cv.height = j.h;
  const c = cv.getContext('2d'), img = c.createImageData(j.w, j.h);
  img.data.set(j.D); c.putImageData(img, 0, 0);
  landCache[j.T.lo] = cv;
  return cv;
}
// work on a land for at most `ms` (rows are ~0.1ms each); true once it is in the cache
function landWork(T, ms) {
  if (landCache[T.lo]) return true;
  if (!landJob || landJob.T !== T) landJob = landStart(T);
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  let done = false, n = 0;
  do { done = landRow(landJob); n++; } while (!done && (ms === Infinity || (n & 7) || performance.now() - t0 < ms));
  if (done) { landFinish(landJob); landJob = null; }
  return done;
}
// the land the next wave will stand on (null if it is this one, or unknown)
function landNext() {
  let w = 1;
  if (state === 'title') w = 1;
  else if (typeof pitRun !== 'undefined' && pitRun) return null; // the Pit keeps one arena
  else w = (wave || 0) + 1;
  const bi = Math.floor((w - 1) / 3) % BIOMES.length;
  return TERRAIN[bi] || null;
}
function landAhead(ms) {
  const T = landNext(); if (!T || landCache[T.lo]) return false;
  landWork(T, ms); return true;
}
function bakeLand(g, T) {
  if (!landCache[T.lo]) landWork(T, Infinity); // anything not baked ahead is finished now
  const hit = landCache[T.lo];
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(hit, 0, 0, WORLD_W, WORLD_H);
}

// short painted strokes so the land reads as grass, snow crust or ash rather than flat colour
function bakeBrush(g) {
  const n = biome.tree === 'pine' ? 900 : 2200;
  for (let i = 0; i < n; i++) {
    const x = rand(0, WORLD_W), y = rand(0, WORLD_H), a = rand(-0.5, 0.5) - Math.PI / 2, l = rand(4, 9);
    g.strokeStyle = Math.random() < 0.5 ? biome.t1 : biome.t2; g.globalAlpha = rand(0.25, 0.6); g.lineWidth = rand(1.2, 2.2); g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  g.globalAlpha = 1;
}

function bakeRoads(g) {
  const roads = ROADS(), dark = cShade(biome.path2, -0.35);
  const stroke = (lw, col, a, off) => {
    g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath();
    for (const q of roads) {
      const nx = off ? quadNormal(q, 0.5)[0] * off : 0, ny = off ? quadNormal(q, 0.5)[1] * off : 0;
      g.moveTo(q[0][0] + nx, q[0][1] + ny); g.quadraticCurveTo(q[1][0] + nx, q[1][1] + ny, q[2][0] + nx, q[2][1] + ny);
    }
    g.stroke();
  };
  stroke(136, dark, 0.18, 0); stroke(122, dark, 0.22, 0);   // trampled verge
  stroke(110, biome.path, 1, 0); stroke(84, biome.path2, 0.55, 0); stroke(60, biome.path2, 0.55, 0);
  g.globalAlpha = 1;
  // dappled dirt
  for (const q of roads) for (let i = 0; i < 700; i++) {
    const t = Math.random(), p = quadAt(q, t), n = quadNormal(q, t), o = rand(-50, 50);
    g.fillStyle = Math.random() < 0.5 ? cShade(biome.path, 0.18) : cShade(biome.path2, -0.25); g.globalAlpha = rand(0.15, 0.4);
    g.beginPath(); g.ellipse(p[0] + n[0] * o, p[1] + n[1] * o, rand(2, 7), rand(1.5, 4), rand(0, 3), 0, TAU); g.fill();
  }
  // wheel ruts
  for (const q of roads) for (const off of [-17, 17]) {
    g.strokeStyle = dark; g.globalAlpha = 0.35; g.lineWidth = 5; g.beginPath();
    for (let i = 0; i <= 60; i++) { const t = 0.03 + i / 60 * 0.94, p = quadAt(q, t), n = quadNormal(q, t), o = off + Math.sin(t * 40) * 1.5; i ? g.lineTo(p[0] + n[0] * o, p[1] + n[1] * o) : g.moveTo(p[0] + n[0] * o, p[1] + n[1] * o); }
    g.stroke();
    g.strokeStyle = cShade(biome.path, 0.3); g.globalAlpha = 0.25; g.lineWidth = 1.5; g.translate(-1.5, -2); g.stroke(); g.translate(1.5, 2);
  }
  g.globalAlpha = 1;
  // pebbles with a lit top and a shadow
  for (const q of roads) for (let i = 0; i < 130; i++) {
    const t = Math.random(), p = quadAt(q, t), n = quadNormal(q, t), o = rand(-54, 54), x = p[0] + n[0] * o, y = p[1] + n[1] * o, r = rand(1.5, 4);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(x + 1, y + r * 0.5, r, r * 0.6, 0, 0, TAU); g.fill();
    g.fillStyle = biome.lava ? '#4a3a36' : '#9a948a'; g.beginPath(); g.ellipse(x, y, r, r * 0.75, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(x - r * 0.3, y - r * 0.3, r * 0.4, r * 0.28, 0, 0, TAU); g.fill();
  }
  // grass creeping in at the edges of the road
  if (biome.tree !== 'dead') for (const q of roads) for (let i = 0; i < 260; i++) {
    const t = Math.random(), p = quadAt(q, t), n = quadNormal(q, t), side = Math.random() < 0.5 ? -1 : 1, o = side * rand(46, 60), x = p[0] + n[0] * o, y = p[1] + n[1] * o;
    g.strokeStyle = Math.random() < 0.5 ? biome.t1 : biome.t2; g.lineWidth = 1.6; g.globalAlpha = 0.85;
    g.beginPath(); for (let b = 0; b < 3; b++) { const bx = x + rand(-3, 3); g.moveTo(bx, y); g.lineTo(bx + rand(-3, 3), y - rand(4, 8)); } g.stroke();
  }
  g.globalAlpha = 1;
}

function flower(g, x, y, col, r) {
  g.fillStyle = col;
  for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; g.beginPath(); g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, r * 0.75, 0, TAU); g.fill(); }
  g.fillStyle = '#ffe066'; g.beginPath(); g.arc(x, y, r * 0.55, 0, TAU); g.fill();
}
function bakeDetail(g) {
  const kind = biome.tree === 'pine' ? 'snow' : biome.tree === 'dead' ? 'ash' : 'leaf', autumn = !!biome.tint && kind === 'leaf';
  if (kind === 'leaf') {
    // clover and moss patches
    for (let i = 0; i < 40; i++) {
      const cx = rand(40, WORLD_W - 40), cy = rand(40, WORLD_H - 40);
      for (let k = 0; k < 14; k++) { g.fillStyle = cShade(biome.t1, -0.2); g.globalAlpha = 0.5; const x = cx + rand(-22, 22), y = cy + rand(-14, 14); for (let l = 0; l < 3; l++) { g.beginPath(); g.arc(x + Math.cos(l * 2.1) * 2.2, y + Math.sin(l * 2.1) * 2.2, 2, 0, TAU); g.fill(); } }
    }
    g.globalAlpha = 1;
    // clustered wildflowers
    const cols = biome.flowers || ['#fff'];
    for (let i = 0; i < (autumn ? 30 : 70); i++) {
      const cx = rand(40, WORLD_W - 40), cy = rand(40, WORLD_H - 40), col = cols[(Math.random() * cols.length) | 0], n = (rand(5, 14)) | 0;
      for (let k = 0; k < n; k++) {
        const x = cx + rand(-20, 20), y = cy + rand(-13, 13);
        g.strokeStyle = cShade(biome.t1, -0.1); g.lineWidth = 1; g.beginPath(); g.moveTo(x, y + 5); g.lineTo(x, y); g.stroke();
        flower(g, x, y, col, rand(1.3, 2.1));
      }
    }
    // a fairy ring of tiny mushrooms
    if (!autumn || Math.random() < 0.6) for (let r = 0; r < 2; r++) {
      const cx = rand(200, WORLD_W - 200), cy = rand(200, WORLD_H - 200), R = rand(34, 50);
      g.fillStyle = 'rgba(30,70,20,0.22)'; g.beginPath(); g.ellipse(cx, cy, R + 8, (R + 8) * 0.7, 0, 0, TAU); g.ellipse(cx, cy, R - 8, (R - 8) * 0.7, 0, 0, TAU); g.fill('evenodd');
      for (let k = 0; k < 16; k++) {
        const a = k / 16 * TAU + rand(-0.1, 0.1), x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R * 0.7;
        g.fillStyle = '#efe6d2'; g.fillRect(x - 0.8, y - 3, 1.6, 3);
        g.fillStyle = k % 3 ? '#c9a27a' : '#d9534f'; g.beginPath(); g.ellipse(x, y - 3, 3, 1.8, 0, Math.PI, TAU); g.fill();
      }
    }
    // autumn: drifts of fallen leaves pile up under every tree
    if (autumn) {
      const lc = [biome.leaf1, biome.leaf2, ...biome.ambCols];
      const leaf = (x, y) => { g.fillStyle = lc[(Math.random() * lc.length) | 0]; g.globalAlpha = rand(0.55, 0.95); g.beginPath(); g.ellipse(x, y, rand(2.2, 3.8), rand(1.2, 2), rand(0, TAU), 0, TAU); g.fill(); };
      for (const t of trees) for (let k = 0; k < 70; k++) { const a = rand(0, TAU), d = Math.sqrt(Math.random()) * t.r * 2; leaf(t.x + Math.cos(a) * d, t.y + 6 + Math.sin(a) * d * 0.6); }
      for (let k = 0; k < 500; k++) leaf(rand(0, WORLD_W), rand(0, WORLD_H));
      g.globalAlpha = 1;
    }
  } else if (kind === 'snow') {
    // wind-carved drifts: bright crest, blue shadow on the lee side
    for (let i = 0; i < 34; i++) {
      const x = rand(40, WORLD_W - 40), y = rand(40, WORLD_H - 40), w = rand(40, 105), hgt = rand(8, 16), a = rand(-0.25, 0.25);
      g.save(); g.translate(x, y); g.rotate(a); g.globalAlpha = 0.75;
      g.fillStyle = 'rgba(70,110,170,0.2)'; g.beginPath(); g.ellipse(4, hgt * 0.45, w, hgt * 0.7, 0, 0, TAU); g.fill();
      const gr = g.createLinearGradient(0, -hgt, 0, hgt); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(212,226,238,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, w, hgt, 0, Math.PI, TAU); g.quadraticCurveTo(0, hgt * 0.5, -w, 0); g.fill();
      g.restore();
    }
    // frozen puddles
    for (let i = 0; i < 10; i++) {
      const x = rand(80, WORLD_W - 80), y = rand(80, WORLD_H - 80), r = rand(18, 34);
      const gr = g.createLinearGradient(x - r, y - r, x + r, y + r); gr.addColorStop(0, 'rgba(200,235,255,0.75)'); gr.addColorStop(1, 'rgba(120,170,215,0.6)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * 0.6, rand(-0.3, 0.3), 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - r * 0.5, y - r * 0.15); g.lineTo(x + r * 0.2, y + r * 0.1); g.lineTo(x + r * 0.4, y - r * 0.2); g.stroke();
    }
    // animal tracks wandering across the snow
    for (let i = 0; i < 4; i++) {
      let x = rand(100, WORLD_W - 100), y = rand(100, WORLD_H - 100), a = rand(0, TAU);
      g.fillStyle = 'rgba(80,110,150,0.4)';
      for (let k = 0; k < 40; k++) {
        a += rand(-0.25, 0.25); x += Math.cos(a) * 14; y += Math.sin(a) * 10;
        const s = k % 2 ? 4 : -4; g.beginPath(); g.ellipse(x - Math.sin(a) * s, y + Math.cos(a) * s * 0.7, 2.2, 1.6, a, 0, TAU); g.fill();
      }
    }
    // glitter
    for (let i = 0; i < 900; i++) { g.fillStyle = Math.random() < 0.7 ? '#ffffff' : '#bfe3ff'; g.globalAlpha = rand(0.5, 1); g.fillRect(rand(0, WORLD_W), rand(0, WORLD_H), 1.4, 1.4); }
    g.globalAlpha = 1;
  } else {
    // cracked basalt plates
    g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 1.6; g.lineJoin = 'round';
    for (let i = 0; i < 160; i++) {
      let x = rand(0, WORLD_W), y = rand(0, WORLD_H), a = rand(0, TAU);
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { a += rand(-0.9, 0.9); x += Math.cos(a) * rand(10, 26); y += Math.sin(a) * rand(8, 20); g.lineTo(x, y); }
      g.stroke();
    }
    // pale ash drifts
    for (let i = 0; i < 40; i++) {
      const x = rand(0, WORLD_W), y = rand(0, WORLD_H), r = rand(30, 90), gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(150,140,135,0.22)'); gr.addColorStop(1, 'rgba(150,140,135,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * 0.6, 0, 0, TAU); g.fill();
    }
    // lava seams: scorched halo, molten body, white-hot core
    const seams = tSeams = [];
    for (let i = 0; i < 16; i++) {
      let x = rand(80, WORLD_W - 80), y = rand(80, WORLD_H - 80); const pts = [[x, y]];
      for (let k = 0; k < 8; k++) { x += rand(-40, 40); y += rand(-30, 40); pts.push([x, y]); }
      seams.push(pts);
    }
    const seam = (lw, col, a) => {
      g.strokeStyle = col; g.globalAlpha = a; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
      for (const pts of seams) { g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); }
    };
    seam(26, '#ff3d00', 0.08); seam(14, '#ff5a1a', 0.16); seam(6, '#ff7a2a', 0.85); seam(3, '#ffb347', 0.95); seam(1.2, '#fff2c0', 0.9);
    g.globalAlpha = 1;
  }
}

function bakeRocks(g) {
  const cap = biome.tree === 'pine' ? '#ffffff' : biome.tree === 'dead' ? null : cShade(biome.t1, -0.05);
  for (let i = 0; i < 22; i++) {
    const x = rand(80, WORLD_W - 80), y = rand(80, WORLD_H - 80), r = rand(9, 19), base = biome.lava ? '#3d3030' : '#868c93';
    g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.ellipse(x + r * 0.25, y + r * 0.45, r * 1.25, r * 0.55, 0, 0, TAU); g.fill();
    const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.1);
    gr.addColorStop(0, cShade(base, 0.45)); gr.addColorStop(0.6, base); gr.addColorStop(1, cShade(base, -0.45));
    g.fillStyle = gr; g.beginPath();
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, rr = r * (0.85 + ((k * 37 + i * 13) % 7) / 30); k ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.72) : g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.72); }
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - r * 0.2, y - r * 0.5); g.lineTo(x + r * 0.05, y); g.lineTo(x - r * 0.1, y + r * 0.4); g.stroke();
    if (cap) { g.fillStyle = cap; g.globalAlpha = 0.85; g.beginPath(); g.ellipse(x - r * 0.15, y - r * 0.38, r * 0.62, r * 0.28, -0.15, 0, TAU); g.fill(); g.globalAlpha = 1; }
    else { g.fillStyle = 'rgba(255,120,40,0.5)'; g.fillRect(x + r * 0.05, y - r * 0.1, 1.2, r * 0.4); }
  }
}

function hedgeBush(g, x, y) {
  const r = rand(17, 24), cx = x + rand(-3, 3), cy = y + rand(-3, 3);
  const gr = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
  gr.addColorStop(0, cShade(biome.hedge2, 0.25)); gr.addColorStop(0.6, biome.hedge); gr.addColorStop(1, cShade(biome.hedge, -0.4));
  g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
  g.fillStyle = cShade(biome.hedge2, 0.35); g.globalAlpha = 0.5;
  for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(cx - r * 0.3 + rand(-5, 5), cy - r * 0.35 + rand(-4, 4), 2.4, 1.4, rand(0, 3), 0, TAU); g.fill(); }
  g.globalAlpha = 1;
}
function bakeBorder(g) {
  const fade = (x0, y0, x1, y1, w) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(0,0,0,0.38)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; return gr; };
  fade(0, 0, 0, 90); g.fillRect(0, 0, WORLD_W, 90);
  fade(0, WORLD_H, 0, WORLD_H - 90); g.fillRect(0, WORLD_H - 90, WORLD_W, 90);
  fade(0, 0, 90, 0); g.fillRect(0, 0, 90, WORLD_H);
  fade(WORLD_W, 0, WORLD_W - 90, 0); g.fillRect(WORLD_W - 90, 0, 90, WORLD_H);
  for (let x = 10; x < WORLD_W; x += 24) for (const y of [14, WORLD_H - 14]) hedgeBush(g, x, y);
  for (let y = 10; y < WORLD_H; y += 24) for (const x of [14, WORLD_W - 14]) hedgeBush(g, x, y);
}

// ---- pre-rendered ground (so a rich background costs one drawImage per frame) ----
function buildGround() {
  // one world-sized canvas (10MB) kept for the run instead of a new one for every land
  if (!ground || ground.width !== WORLD_W || ground.height !== WORLD_H) { ground = document.createElement('canvas'); ground.width = WORLD_W; ground.height = WORLD_H; }
  const g = ground.getContext('2d');
  if (g && g.setTransform) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, WORLD_W, WORLD_H); }
  const T = TERRAIN[Math.max(0, biomeIdx)] || TERRAIN[0];
  tSeams = [];
  bakeLand(g, T); bakeBrush(g); bakeRoads(g); bakeDetail(g); bakeRocks(g);
  bakePonds(g); buildGrass();
  lavaLights = [];
  if (biomeIdx === 3) for (const pts of tSeams) for (let k = 1; k < pts.length; k += 3) lavaLights.push({ x: pts[k][0], y: pts[k][1] }); // light where the lava actually is
  bakeBorder(g);
}
