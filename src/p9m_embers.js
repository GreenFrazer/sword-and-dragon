// ======================= GPU EMBERS (particles on the GPU) =======================
// When the GPU compositor runs, fire gets far more of itself: campfires and burning houses loose
// streams of rising embers, the wyrm's breath is a roaring cone of sparks, falling comets leave
// burning trails and burst on landing, pools of dragon fire and the lava lands spit, cast bolts
// trail violet motes and every spark burst (hits, kills, blasts) throws a shower of extra sparks.
// They are stateless: each is written once into a ring of EMB_CAP slots (start, velocity, birth,
// life, size, drag, colour, lift) and the vertex shader works out where it is now from the game's
// `time`, so the CPU does nothing per particle per frame. They are drawn additively onto the
// composite (gpuFrame) before it is copied back to #game, so the replay, photos and the Legend
// card see them. The canvas particles are untouched; without the GPU none of this runs. The
// Governor's `parts` scales how many are made (1 on HIGH, 0.7 FINE, 0.45 SWIFT, none on canvas).
const EMB_CAP = 16384, EMB_F = 16; // floats a particle
var emb = { ok: false, data: null, head: 0, start: 0, pend: 0, clear: true, lastT: 0, n: 0 };

function embMake() {
  if (!gpu.ok || emb.ok) return emb.ok;
  const gl = gpu.gl;
  const VS = `#version 300 es
layout(location = 0) in vec4 aP; // start x, y, velocity x, y (world px, px/s)
layout(location = 1) in vec4 aT; // birth, life, size, drag
layout(location = 2) in vec4 aC; // colour, fall (px/s², negative rises)
layout(location = 3) in vec4 aX; // kind (0 ember, 1 smoke or dust, 2 glow), growth, opacity, seed
uniform float uT, uZ, uDpr; uniform vec2 uCam, uView;
out vec3 vC; out float vA; flat out float vK; out float vS;
void main() {
  float age = uT - aT.x, life = aT.y;
  vK = aX.x; vS = aX.w;
  if (age < 0.0 || age > life || life <= 0.0) { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); gl_PointSize = 0.0; vC = vec3(0.0); vA = 0.0; return; }
  float k = aT.w, m = k > 0.001 ? (1.0 - exp(-k * age)) / k : age, u = age / life, seed = fract(aP.x * 0.137 + aP.y * 0.071 + aT.x * 3.7);
  vec2 p = aP.xy + aP.zw * m;
  p.y += 0.5 * aC.w * age * age;
  if (aC.w < 0.0) p.x += sin(age * (3.0 + seed * 4.0) + seed * 6.28) * (4.0 + 10.0 * seed) * min(1.0, age * 2.0); // embers flutter as they rise
  vec2 s = (p - uCam) * uZ + uView * 0.5;
  gl_Position = vec4(s.x / uView.x * 2.0 - 1.0, 1.0 - s.y / uView.y * 2.0, 0.0, 1.0);
  if (aX.x > 0.5 && aX.x < 1.5) { // smoke and dust: swell, darken nothing but what they cover, fade out
    gl_PointSize = max(1.0, aT.z * uZ * uDpr * (1.0 + aX.y * sqrt(u)));
    vC = aC.rgb; vA = aX.z * smoothstep(0.0, 0.12, u) * (1.0 - smoothstep(0.45, 1.0, u)); return;
  }
  if (aX.x > 1.5) { gl_PointSize = max(1.0, aT.z * uZ * uDpr * (1.0 + aX.y * u)); vC = aC.rgb; vA = aX.z * sin(3.14159 * u); return; } // a soft glow, no white heart
  gl_PointSize = max(1.0, aT.z * uZ * uDpr * (1.0 - 0.55 * u));
  vC = mix(vec3(1.0, 0.86, 0.55), aC.rgb, smoothstep(0.0, 0.3, u)) * (1.0 - 0.45 * smoothstep(0.55, 1.0, u)); // white-hot, then its colour, then cooling
  vA = 1.5 * pow(1.0 - u, 1.3) * smoothstep(0.0, 0.18, age); // fade in, so they do not pile up white over the flame
}`;
  const FS = `#version 300 es
precision mediump float;
in vec3 vC; in float vA; flat in float vK; in float vS; out vec4 o;
void main() {
  vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0;
  if (vK > 0.5 && vK < 1.5) { // a lumpy puff: over-blended, so smoke darkens and dust veils
    float an = atan(c.y, c.x), lump = 0.82 + 0.1 * sin(an * 3.0 + vS * 40.0) + 0.08 * sin(an * 5.0 - vS * 23.0);
    float a = smoothstep(lump, lump * 0.35, d) * vA; o = vec4(vC * a, a); return;
  }
  float a = max(0.0, 1.0 - d); a *= a; vec3 lc = min(vC * a * vA, vec3(1.0)); o = vec4(lc, max(lc.r, max(lc.g, lc.b))); // light: as bright as it is opaque
}`;
  try {
    const sh = (t, src) => { const x = gl.createShader(t); gl.shaderSource(x, src); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    emb.prog = p; emb.u = {};
    for (const n of ['uT', 'uZ', 'uDpr', 'uCam', 'uView']) emb.u[n] = gl.getUniformLocation(p, n);
    emb.data = new Float32Array(EMB_CAP * EMB_F);
    emb.vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, emb.vbo); gl.bufferData(gl.ARRAY_BUFFER, emb.data.byteLength, gl.DYNAMIC_DRAW);
    emb.vao = gl.createVertexArray(); gl.bindVertexArray(emb.vao);
    for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, EMB_F * 4, i * 16); }
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null);
    emb.ok = true; emb.clear = true;
  } catch (e) { emb.ok = false; gpu.why = 'embers: ' + (e && e.message || e); }
  return emb.ok;
}
function embOn() { return gpuOn() && state === 'play' && !(meta && meta.embers3d === false) && (govLevel().parts || 0) > 0; }
function embScale() { return govLevel().parts || 0; }
// one particle: x, y, vx, vy (world), life (s), size (world px), drag, colour '#rrggbb', fall (px/s²)
function embPut(x, y, vx, vy, life, size, drag, col, fall, kind, grow, alpha) {
  if (!emb.ok) return;
  const i = emb.head, o = i * EMB_F, d = emb.data, c = gpuRgb(col);
  d[o] = x; d[o + 1] = y; d[o + 2] = vx; d[o + 3] = vy;
  d[o + 4] = time; d[o + 5] = life; d[o + 6] = size; d[o + 7] = drag;
  d[o + 8] = c[0]; d[o + 9] = c[1]; d[o + 10] = c[2]; d[o + 11] = fall;
  d[o + 12] = kind || 0; d[o + 13] = grow || 0; d[o + 14] = alpha == null ? 1 : alpha; d[o + 15] = Math.random();
  if (!emb.pend) emb.start = i;
  emb.pend++; emb.head = (i + 1) % EMB_CAP; emb.n++;
}
// a spray: n particles from (x, y) at angle a ± spread, speed v0..v1
function embSpray(x, y, n, a, spread, v0, v1, life, size, drag, cols, fall) {
  n = Math.round(n * embScale()); if (!emb.ok || n <= 0) return;
  for (let k = 0; k < n; k++) {
    const an = a + (Math.random() - 0.5) * spread, v = v0 + Math.random() * (v1 - v0);
    embPut(x + (Math.random() - 0.5) * 6, y + (Math.random() - 0.5) * 6, Math.cos(an) * v, Math.sin(an) * v,
      life * (0.6 + Math.random() * 0.7), size * (0.6 + Math.random() * 0.8), drag, cols[(Math.random() * cols.length) | 0], fall);
  }
}
// a steady emitter: about `rate` a second (the fraction is rounded at random, so slow ones still emit)
function embRate(rate, dt, fn) {
  const a = rate * embScale() * dt; let n = a | 0; if (Math.random() < a - n) n++;
  while (n-- > 0) fn();
}
const EMB_FIRE = ['#ff9a3c', '#ffb347', '#ff6a1a', '#ffd27a'];
function embView(x, y, pad) { // on screen (world point), with a margin in screen px
  const z = baseScale() * (1 + zoomKick), sx = (x - camCX()) * z + W / 2, sy = (y - camCY()) * z + H / 2;
  return sx > -pad && sx < W + pad && sy > -pad && sy < H + pad;
}
function embStep(dt) {
  if (!embOn() || !embMake() || !(dt > 0)) return;
  dt = Math.min(dt, 0.05);
  for (let i = 0; i < fires.length; i++) { const f = fires[i]; if (!embView(f.x, f.y, 120)) continue;
    const k = 0.5 + 0.5 * Math.min(1, f.life / f.maxLife);
    embRate(46 * k, dt, () => embPut(f.x + (Math.random() - 0.5) * 22, f.y - 26, (Math.random() - 0.5) * 30, -40 - Math.random() * 50, 1.3 + Math.random() * 1.4, 5 + Math.random() * 4, 0.6, EMB_FIRE[(Math.random() * 4) | 0], -55)); }
  if (village) for (let i = 0; i < village.houses.length; i++) { const h = village.houses[i]; if (!h.dead || !embView(h.x, h.y, 140)) continue;
    embRate(34, dt, () => embPut(h.x + (Math.random() - 0.5) * 60, h.y - 20 - Math.random() * 20, (Math.random() - 0.5) * 40, -50 - Math.random() * 60, 1.6 + Math.random() * 1.6, 5 + Math.random() * 4, 0.5, EMB_FIRE[(Math.random() * 4) | 0], -45)); }
  for (const e of enemies) {
    if (e.type !== 'dragon' || !embView(e.x, e.y, 400)) continue;
    const fc = e.skin && e.skin.fire ? e.skin.fire : ['#ff8a3a', '#ffd27a'];
    if (e.aiState === 'breath_fire') { // the cone the hit test uses: 340 px, about ±0.4 rad
      const mx = e._mouth ? e._mouth.x : e.x + Math.cos(e.facing) * 45, my = e._mouth ? e._mouth.y : e.y + Math.sin(e.facing) * 45 - 40;
      embRate(typeof wfxGpu === 'function' && wfxGpu() ? 160 : 520, dt, () => { const an = e.facing + (Math.random() - 0.5) * 0.7, v = 420 + Math.random() * 380;
        embPut(mx, my, Math.cos(an) * v, Math.sin(an) * v, 0.55 + Math.random() * 0.4, 5 + Math.random() * 7, 2.6, Math.random() < 0.5 ? fc[0] : fc[1], -40); });
    } else if (e.enraged && !e.flying) embRate(26, dt, () => embPut(e.x + (Math.random() - 0.5) * 90, e.y - 30 - Math.random() * 40, (Math.random() - 0.5) * 30, -30 - Math.random() * 40, 1.2 + Math.random(), 3 + Math.random() * 3, 0.6, fc[(Math.random() * fc.length) | 0], -50));
  }
  for (let i = 0; i < rarePools.length; i++) { const p = rarePools[i]; if (p.warn > 0 || !embView(p.x, p.y, 100)) continue;
    embRate(16, dt, () => { const a = Math.random() * TAU, r = Math.random() * p.r; embPut(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * 0.6, (Math.random() - 0.5) * 20, -30 - Math.random() * 40, 0.8 + Math.random() * 0.8, 3 + Math.random() * 2.5, 0.8, EMB_FIRE[(Math.random() * 4) | 0], -60); }); }
  if (biomeIdx === 3) for (let i = 0; i < lavaLights.length; i++) { const L = lavaLights[i]; if (!embView(L.x, L.y, 60)) continue;
    embRate(2.2, dt, () => embPut(L.x + (Math.random() - 0.5) * 30, L.y, (Math.random() - 0.5) * 20, -25 - Math.random() * 30, 1.5 + Math.random() * 1.5, 2.5 + Math.random() * 2, 0.4, '#ff5a1a', -35)); }
  for (const m of meteors) if (m.delay < STORM_FALL) { const q = meteorPos(m); if (!embView(q.x, q.y, 200)) continue;
    embRate(160, dt, () => embPut(q.x + (Math.random() - 0.5) * 14, q.y + (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60, 0.5 + Math.random() * 0.5, 4 + Math.random() * 4, 1.2, EMB_FIRE[(Math.random() * 4) | 0], 30)); }
  for (const p of projectiles) {
    if (p.kind === 'arrow' || !embView(p.x, p.y, 60)) continue;
    const col = p.kind === 'fire' ? '#ff922b' : (p.col || '#b197fc');
    embRate(70, dt, () => embPut(p.x + (Math.random() - 0.5) * 8, p.y - 22 + (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 50, (Math.random() - 0.5) * 50, 0.35 + Math.random() * 0.3, 3 + Math.random() * 2.5, 1.5, col, 0));
  }
  if (player.burnT > 0) embRate(30, dt, () => embPut(player.x + (Math.random() - 0.5) * 20, player.y - 10 - Math.random() * 30, (Math.random() - 0.5) * 20, -40 - Math.random() * 40, 0.8 + Math.random() * 0.6, 3 + Math.random() * 2, 0.6, EMB_FIRE[(Math.random() * 4) | 0], -50));
}
// Draw every live particle onto the composite (the GL canvas's default framebuffer), additively.
function embDraw() {
  if (!emb.ok || !embOn()) return false;
  const gl = gpu.gl;
  if (time < emb.lastT - 0.001) emb.clear = true; // a new run restarted the clock: old births would rise again
  emb.lastT = time;
  gl.bindBuffer(gl.ARRAY_BUFFER, emb.vbo);
  if (emb.clear) { emb.data.fill(0); emb.head = 0; gl.bufferSubData(gl.ARRAY_BUFFER, 0, emb.data); emb.clear = false; }
  else if (emb.pend) { // only the slots written since the last frame, in one or two runs round the ring
    const a = emb.start, n = Math.min(emb.pend, EMB_CAP);
    if (n >= EMB_CAP) gl.bufferSubData(gl.ARRAY_BUFFER, 0, emb.data);
    else if (a + n <= EMB_CAP) gl.bufferSubData(gl.ARRAY_BUFFER, a * EMB_F * 4, emb.data, a * EMB_F, n * EMB_F);
    else { gl.bufferSubData(gl.ARRAY_BUFFER, a * EMB_F * 4, emb.data, a * EMB_F, (EMB_CAP - a) * EMB_F); gl.bufferSubData(gl.ARRAY_BUFFER, 0, emb.data, 0, (a + n - EMB_CAP) * EMB_F); }
  }
  emb.pend = 0;
  gl.useProgram(emb.prog);
  gl.uniform1f(emb.u.uT, time); gl.uniform1f(emb.u.uZ, baseScale() * (1 + zoomKick)); gl.uniform1f(emb.u.uDpr, canvas.width / W);
  gl.uniform2f(emb.u.uCam, camCX(), camCY()); gl.uniform2f(emb.u.uView, W, H);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
  gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); // premultiplied over, into the overlay layer
  gl.bindVertexArray(emb.vao); gl.drawArrays(gl.POINTS, 0, EMB_CAP);
  gl.bindVertexArray(gpu.vao); gl.disable(gl.BLEND); gl.bindBuffer(gl.ARRAY_BUFFER, null);
  return true;
}
function embAlive() { return emb.ok && emb.n > 0 && embOn(); }

// steady emitters run with the effects clock
updateFx = (function (orig) { return function (dt) { orig(dt); try { embStep(dt); } catch (e) {} }; })(updateFx);
// every spark burst throws a shower of GPU sparks too
spawnBurst = (function (orig) {
  return function (x, y, color, count, kind) {
    orig.apply(this, arguments);
    try {
      if (!embOn() || !embMake()) return;
      const col = typeof color === 'string' && color[0] === '#' ? color : '#ffd27a', n = Math.min(90, (count || 6) * 3);
      if (kind === 'ember') embSpray(x, y, n, -Math.PI / 2, 2.4, 40, 160, 1.1, 4, 1.4, [col, '#ffb347'], -60);
      else embSpray(x, y, n, 0, TAU, 120, 420, 0.45, 3.2, 3.2, [col, '#fff1c4'], 260);
    } catch (e) {}
  };
})(spawnBurst);
// a comet's landing: a ring of sparks and a column of embers
meteorLanded = (function (orig) {
  return function (m) {
    const r = orig.apply(this, arguments);
    try { if (embOn() && embMake()) { embSpray(m.x, m.y - 6, 220, 0, TAU, 160, 620, 0.7, 4.5, 2.6, EMB_FIRE, 340); embSpray(m.x, m.y - 10, 120, -Math.PI / 2, 1.2, 80, 260, 1.6, 5, 1.1, EMB_FIRE, -40); } } catch (e) {}
    return r;
  };
})(meteorLanded);
startWave = (function (orig) { return function (w) { emb.clear = true; emb.pend = 0; return orig.apply(this, arguments); }; })(startWave);
