// ======================= THE WYRM UNLEASHED =======================
// Makes the wyrm the most alive thing on the field, built on the GPU compositor (p9k_gpu.js) and its
// embers (p9m_embers.js), with canvas stand-ins where the GPU is not running:
//  - Motion (canvas and GPU): it breathes (chest heave), its head tracks the hero, it rears back with
//    wings raised and spread before the breath and thrusts its head forward to pour it, recoils from
//    blows, bobs with its stride. The throat and chest glow from inside as the fire rises. Worked out
//    by wyrmMotion() into d._pose, which drawDragon() hands to drawWyrm().
//  - The breath is a shader flame on the GPU (wfxDrawFlames(): domain-warped noise in a cone from the
//    snout, white-hot core to the skin's fire colours, smoke rolling off its far end), drawn over the
//    composite; on the canvas it is a stack of glowing blobs. Three lights ride the flame and throw
//    moving shadows (gatherLights() wrapped); the throat lights the ground while it charges.
//  - The charge pulls sparks in toward the jaws; the roar sends a ripple through the air (refWaves).
//  - Its tread raises dust and shakes the ground near the hero; take-off and landing blow out a ring
//    of dust and throw debris; the nova sends a ring of fire; fireballs smoke; smoke curls from its
//    nostrils; low flight kicks up dust under it.
//  - Its death: molten veins blaze, beams of light break out of the body and it bursts into embers
//    and smoke with a shock ripple (wfxDeath(), from drawCorpse()).
// meta.wyrmFx === false turns the extra particles and flame off (motion stays).
const WFX_DUST = ['#a8966e', '#b08a5a', '#e4ecf2', '#6a5a52'], WFX_SMOKE = '#2b2522';
var wfx = { ok: false, why: '', prog: null, u: null };

function wfxOn() { return !(meta && meta.wyrmFx === false); }
function wfxGpu() { return wfxOn() && typeof embOn === 'function' && embOn() && embMake(); }

// ---------- motion ----------
function wyrmMotion(d) {
  const dt = Math.max(0, Math.min(0.05, time - (d._mt == null ? time : d._mt))); d._mt = time;
  const st = d.aiState, E = (cur, goal, k) => cur + (goal - cur) * Math.min(1, dt * k);
  const charging = st === 'breath_telegraph' || st === 'nova_telegraph' || st === 'barrage_telegraph';
  d._rear = E(d._rear || 0, charging ? 1 : 0, st === 'breath_telegraph' ? 4 : 9);
  d._lunge = E(d._lunge || 0, st === 'breath_fire' ? 1 : 0, 14);
  d._throat = E(d._throat || 0, st === 'breath_telegraph' ? 1 : st === 'breath_fire' ? 0.8 : 0, 5);
  const want = st === 'breath_fire' || d.flying ? 0 : Math.max(-0.65, Math.min(0.65, normalizeAngle(Math.atan2(player.y - d.y, player.x - d.x) - d.facing)));
  d._look = E(d._look || 0, want, 3.5);
  d._rec = E(d._rec || 0, d.hitFlash > 0 ? 1 : 0, d.hitFlash > 0 ? 30 : 8);
  const shake = st === 'breath_telegraph' ? Math.sin(time * 47) * 0.05 * d._rear : 0; // it trembles with the fire held in
  d._pose = { rear: d._rear, lunge: d._lunge, look: d._look + shake, heave: Math.sin(time * (d.enraged ? 3.4 : 2.1)), throat: d._throat };
}
drawDragon = (function (orig) {
  return function (d) {
    try { wyrmMotion(d); } catch (e) {}
    const a = Math.atan2(d.y - player.y, d.x - player.x), rec = d._rec || 0, bob = d.flying ? 0 : -Math.abs(Math.sin(d.walkPhase || 0)) * 3;
    ctx.save(); ctx.translate(Math.cos(a) * 7 * rec, Math.sin(a) * 4 * rec + bob);
    orig.apply(this, arguments);
    ctx.restore();
    if (d.aiState === 'breath_fire' && wfxOn() && !wfxGpu()) wfxCanvasFlame(d);
  };
})(drawDragon);

// ---------- the flame's geometry: from the snout down to the end of the hit cone ----------
function wfxFlame(d) {
  const m0 = d._mouth || { x: d.x + Math.cos(d.facing) * 45, y: d.y + Math.sin(d.facing) * 45 - 40 };
  const m = { x: m0.x, y: m0.y }, fw = Math.sin(d.facing) < -0.35 ? 26 : 0; // facing away, the head is behind the body: start the jet clear of the back
  if (fw) { m.x += Math.cos(d.facing) * fw; m.y += Math.sin(d.facing) * fw; }
  const grow = Math.min(1, (d._brT || 0) / 0.16), L = 360 * (0.25 + 0.75 * grow);
  return { mx: m.x, my: m.y, ex: d.x + Math.cos(d.facing) * L, ey: d.y + Math.sin(d.facing) * L, w0: 9, w1: L * Math.tan(0.42) * 1.05, i: Math.min(1, (d._brT || 0) / 0.08) * (d._brOut == null ? 1 : Math.max(0, 1 - d._brOut / 0.28)) };
}
function wfxCanvasFlame(d) { // canvas stand-in: glowing blobs down the cone
  const F = wfxFlame(d), sk = d.skin, go = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 9; k++) {
    const u = (k + 0.5) / 9, x = F.mx + (F.ex - F.mx) * u, y = F.my + (F.ey - F.my) * u, r = (F.w0 + (F.w1 - F.w0) * u) * (0.75 + 0.25 * Math.sin(time * 23 + k * 1.7));
    drawGlow(x, y, r, k < 3 ? sk.fire[1] : sk.fire[0], 0.42 * (1 - u * 0.6) * F.i);
  }
  ctx.globalCompositeOperation = go;
}

// ---------- the GPU flame ----------
function wfxMake() {
  if (wfx.ok || wfx.why || !gpu.ok) return wfx.ok;
  const gl = gpu.gl;
  const VS = `#version 300 es
uniform vec4 uBox; // the flame's screen bounds in clip space
void main() { vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); gl_Position = vec4(mix(uBox.xy, uBox.zw, c), 0.0, 1.0); }`;
  const FS = `#version 300 es
precision highp float;
uniform vec2 uA, uB, uR; uniform float uW0, uW1, uT, uI, uSeed; uniform vec3 uC0, uC1; out vec4 o;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * n2(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
void main() {
  vec2 p = vec2(gl_FragCoord.x, uR.y - gl_FragCoord.y), d = uB - uA; float L = max(1.0, length(d)); vec2 t = d / L, nr = vec2(-t.y, t.x);
  float u = dot(p - uA, t) / L, w = mix(uW0, uW1, clamp(u, 0.0, 1.25)), v = dot(p - uA, nr) / w;
  if (u < -0.12 || u > 1.3 || abs(v) > 1.9) discard;
  vec2 q = vec2(u * 8.0 - uT * 9.0, v * 2.0 + uSeed);
  float warp = fbm(q * 0.65 + vec2(-uT * 2.2, uT * 0.6));
  float n = fbm(q + vec2(warp * 1.7, warp * 0.9));
  float body = smoothstep(0.95, 0.4, abs(v) * (0.55 + 0.9 * n));
  float tail = 1.0 - smoothstep(0.72 + 0.3 * n, 1.2, u), head = smoothstep(-0.1, 0.05, u);
  float heat = body * tail * head * (2.1 - 0.9 * u) * (0.35 + 1.7 * n * n); // licking tongues, not a flat wash
  heat += smoothstep(0.35, 0.0, abs(v)) * smoothstep(0.4, 0.0, u) * head * 0.55 * (0.6 + 0.6 * n); // the white-hot jet near the jaws
  vec3 col = mix(vec3(0.45, 0.06, 0.02) + uC0 * 0.2, uC0, smoothstep(0.05, 0.55, heat)); // ember red at the ragged edges
  col = mix(col, mix(uC0, uC1, 0.6), smoothstep(0.6, 1.2, heat)); // stays orange: the night's blue grade turns pure yellow green
  col = mix(col, vec3(1.0, 0.93, 0.7), smoothstep(1.2, 1.9, heat)); // a warm white at the jet, never cold
  vec3 light = col * min(heat, 1.5) * 1.1 + uC0 * exp(-abs(v) * 2.2) * tail * head * 0.08; // and a faint halo round it
  float sm = smoothstep(0.75, 1.12, u) * smoothstep(1.2, 0.4, abs(v)) * smoothstep(0.38, 0.72, fbm(q * 0.8 + 3.0)) * (1.0 - smoothstep(1.12, 1.3, u));
  float sa = sm * 0.22 * (1.0 - min(1.0, heat)); // smoke rolls off the far end
  float cover = clamp(heat * 0.6 - 0.1, 0.0, 0.8); // the flame hides the ground behind it, so its colour stays rich
  vec3 c = min((light + vec3(0.05, 0.04, 0.04) * sa) * uI, vec3(1.0));
  o = vec4(c, max(min(1.0, sa + cover) * uI, max(c.r, max(c.g, c.b))));
}`;
  try {
    const sh = (t, src) => { const x = gl.createShader(t); gl.shaderSource(x, src); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    wfx.prog = p; wfx.u = {};
    for (const n of ['uBox', 'uA', 'uB', 'uR', 'uW0', 'uW1', 'uT', 'uI', 'uSeed', 'uC0', 'uC1']) wfx.u[n] = gl.getUniformLocation(p, n);
    wfx.ok = true;
  } catch (e) { wfx.why = String(e && e.message || e); }
  return wfx.ok;
}
function wfxBreathing() { for (const e of enemies) if (e.type === 'dragon' && e._brT > 0) return true; return false; }
// called by gpuFrame() over the composite, before the embers
function wfxDrawFlames() {
  if (!wfxGpu() || !wfxBreathing() || !wfxMake()) return false;
  const gl = gpu.gl, U = wfx.u, cw = canvas.width, ch = canvas.height, k = cw / W, z = baseScale() * (1 + zoomKick);
  const S = (x, y) => [((x - camCX()) * z + W / 2) * k, ((y - camCY()) * z + H / 2) * k];
  gl.useProgram(wfx.prog); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cw, ch);
  gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform2f(U.uR, cw, ch); gl.uniform1f(U.uT, time);
  for (const d of enemies) {
    if (d.type !== 'dragon' || !(d._brT > 0)) continue;
    const F = wfxFlame(d); if (F.i <= 0) continue;
    const A = S(F.mx, F.my), B = S(F.ex, F.ey), w0 = F.w0 * z * k, w1 = F.w1 * z * k;
    const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; // bounds of the cone's quad, padded for the halo and smoke
    for (const [u, v] of [[-0.12, -1.9], [-0.12, 1.9], [1.3, -1.9], [1.3, 1.9]]) {
      const w = w0 + (w1 - w0) * Math.max(0, Math.min(1.25, u)), x = A[0] + dx * u + nx * v * w, y = A[1] + dy * u + ny * v * w;
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    if (x1 < 0 || y1 < 0 || x0 > cw || y0 > ch) continue;
    gl.uniform4f(U.uBox, x0 / cw * 2 - 1, 1 - y0 / ch * 2, x1 / cw * 2 - 1, 1 - y1 / ch * 2);
    gl.uniform2f(U.uA, A[0], A[1]); gl.uniform2f(U.uB, B[0], B[1]); gl.uniform1f(U.uW0, w0); gl.uniform1f(U.uW1, w1);
    gl.uniform1f(U.uI, F.i); gl.uniform1f(U.uSeed, (d.id || 0) * 7.3);
    const c0 = gpuRgb(d.skin.fire[0]), c1 = gpuRgb(d.skin.fire[1]);
    gl.uniform3f(U.uC0, c0[0], c0[1], c0[2]); gl.uniform3f(U.uC1, c1[0], c1[1], c1[2]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  gl.disable(gl.BLEND);
  return true;
}

// ---------- lights ----------
gatherLights = (function (orig) {
  return function (add) {
    orig.apply(this, arguments);
    try {
      for (const d of enemies) {
        if (d.type !== 'dragon') continue;
        if (d._brT > 0) { const F = wfxFlame(d); if (F.i > 0) for (const u of [0.25, 0.55, 0.85]) add(F.mx + (F.ex - F.mx) * u, F.my + (F.ey - F.my) * u + 20, 200 + 60 * u, 0.95 * F.i, d.skin.fire[u < 0.4 ? 1 : 0], true, d); }
        else if ((d._throat || 0) > 0.05 && d._mouth) add(d._mouth.x, d._mouth.y + 10, 110 + 130 * d._throat, 0.85 * d._throat, d.skin.glow, true, d);
      }
      for (const c of corpses) if (c.wyrm && c.t < 1.9) add(c.x, c.y - 40, 120 + 120 * Math.min(1, c.t / 1.5), 0.6 * Math.min(1, c.t / 0.8), c.s.skin.glow, false, null);
    } catch (e) {}
  };
})(gatherLights);

// ---------- particles: dust, smoke, sparks ----------
function wfxDust(x, y, n, v0, v1, size, alpha) {
  embSpray(x, y, n, 0, TAU, v0, v1, 1.1, size, 2.6, [WFX_DUST[biomeIdx] || WFX_DUST[0]], -6);
  // (embSpray makes embers; turn the last n into dust puffs)
  wfxKind(n, 1, 2.6, alpha);
}
function wfxKind(n, kind, grow, alpha) { // re-mark the last n particles written
  n = Math.round(n * embScale());
  for (let k = 1; k <= n; k++) { const i = (emb.head - k + EMB_CAP) % EMB_CAP, o = i * EMB_F; emb.data[o + 12] = kind; emb.data[o + 13] = grow; emb.data[o + 14] = alpha; }
}
function wfxSmoke(x, y, vx, vy, life, size, alpha) { embPut(x, y, vx, vy, life, size, 0.9, WFX_SMOKE, -18, 1, 3, alpha); }
function wfxRipple(x, y, r, life) { if (typeof refWaves !== 'undefined' && refWaves) { if (refWaves.length >= (typeof REF_MAX === 'number' ? REF_MAX : 8)) refWaves.shift(); refWaves.push({ x, y, maxR: r, life, max: life, str: 1.1, col: '#ffffff' }); } }
function wfxNear(d, r) { return Math.hypot(player.x - d.x, player.y - d.y) < r; }

function wfxStep(dt) {
  if (!(dt > 0)) return;
  dt = Math.min(dt, 0.05);
  const G = wfxGpu();
  for (const d of enemies) {
    if (d.type !== 'dragon') continue;
    const st = d.aiState, was = d._wst; d._wst = st;
    // the breath's clock (and a short fade after)
    if (st === 'breath_fire') { if (!(d._brT > 0)) d._brT = 0; d._brT += dt; d._brOut = null; }
    else if (d._brT > 0) { d._brOut = (d._brOut || 0) + dt; if (d._brOut > 0.28) { d._brT = 0; d._brOut = null; } }
    if (was === st) { /* steady */ }
    else if (st === 'breath_telegraph') { // the roar
      const m = d._mouth || d; wfxRipple(m.x, m.y, 240, 0.7); if (wfxNear(d, 700)) { shake = Math.max(shake, 7); zoomKick = Math.max(zoomKick, 0.025); }
    } else if (st === 'fly_telegraph') { // take-off: a down-draught
      if (G) { wfxDust(d.x, d.y, 44, 160, 380, 18, 0.42); embSpray(d.x, d.y - 10, 30, -Math.PI / 2, 2.2, 60, 200, 0.9, 4, 2, [d.skin.fire[0]], 120); }
      wfxRipple(d.x, d.y, 200, 0.5); shake = Math.max(shake, 6);
    } else if (st === 'recover' && (was === 'fly_telegraph' || was === 'sky_fall')) { // landing
      if (G) { wfxDust(d.x, d.y, 80, 220, 520, 22, 0.5); embSpray(d.x, d.y - 10, 140, -Math.PI / 2, 2.6, 160, 520, 0.9, 5, 2.2, [d.skin.fire[0], d.skin.fire[1], '#ffffff'], 520);
        for (let k = 0; k < 14; k++) wfxSmoke(d.x + (Math.random() - 0.5) * 120, d.y - Math.random() * 30, (Math.random() - 0.5) * 60, -30 - Math.random() * 30, 1.8, 26, 0.38); }
      wfxRipple(d.x, d.y, 340, 0.8);
    } else if (st === 'recover' && was === 'nova_telegraph' && G) { // a ring of fire
      embSpray(d.x, d.y - 20, 260, 0, TAU, 420, 620, 0.85, 6, 0.9, [d.skin.fire[0], d.skin.fire[1], d.skin.glow], 0);
    }
    if (!G) continue;
    const fc = d.skin.fire, m = d._mouth;
    if (st === 'breath_telegraph' && m) { // sparks drawn into the jaws, and the glow gathering there
      embRate(260, dt, () => { const a = Math.random() * TAU, r = 60 + Math.random() * 110, x = m.x + Math.cos(a) * r, y = m.y + Math.sin(a) * r * 0.8, life = 0.38 + Math.random() * 0.2, k = 3;
        const s = k / (1 - Math.exp(-k * life)); embPut(x, y, (m.x - x) * s, (m.y - y) * s, life, 3 + Math.random() * 3, k, Math.random() < 0.5 ? fc[1] : d.skin.glow, 0, 2, -0.6, 1.2); });
      embRate(24, dt, () => embPut(m.x, m.y, 0, 0, 0.3, 18 + 30 * (d._rear || 0), 0, d.skin.glow, 0, 2, 0.6, 0.55));
    }
    if (d._brT > 0 && d._brOut == null) { // smoke boiling off the flame, sparks off its edges
      const F = wfxFlame(d);
      embRate(26, dt, () => { const u = 0.95 + Math.random() * 0.2, x = F.mx + (F.ex - F.mx) * u, y = F.my + (F.ey - F.my) * u, s = (Math.random() - 0.5) * 1.6 * (F.w0 + (F.w1 - F.w0) * u);
        wfxSmoke(x - Math.sin(d.facing) * s, y + Math.cos(d.facing) * s - 30, Math.cos(d.facing) * 50, -50 - Math.random() * 40, 1.4 + Math.random(), 18 + Math.random() * 12, 0.2); });
      if (wfxNear(d, 900)) shake = Math.max(shake, 5);
    }
    if ((st === 'chase' || st === 'recover') && m && !d.flying) // smoke curling from its nostrils
      embRate(d.enraged ? 9 : 5, dt, () => embPut(m.x - Math.cos(d.facing) * 4, m.y - 6, Math.cos(d.facing) * 10 + (Math.random() - 0.5) * 8, -22 - Math.random() * 12, 1.6, 6, 0.6, d.enraged ? '#3a2a24' : '#4a4440', -10, 1, 3.5, 0.35));
    if (!d.flying && st === 'chase') { // tread: dust at each footfall, and the ground shakes near it
      const step = Math.floor((d.walkPhase || 0) / Math.PI);
      if (d._step != null && step !== d._step) {
        const s = step % 2 ? 1 : -1, fx = d.x + Math.cos(d.facing + Math.PI / 2) * 24 * s, fy = d.y + Math.sin(d.facing + Math.PI / 2) * 10 * s + 4;
        wfxDust(fx, fy, 7, 40, 110, 12, 0.3);
        if (wfxNear(d, 520)) shake = Math.max(shake, 2.2);
      }
      d._step = step;
    }
    if (d.flying && st === 'fly_telegraph' && typeof wyrmFlight === 'function') { // low flight: the wings beat dust off the ground
      const p = wyrmFlight(d), lo = Math.max(0, 1 - p.alt / 110);
      if (lo > 0) embRate(90 * lo, dt, () => { const a = Math.random() * TAU; embPut(p.x + Math.cos(a) * 40, p.y + Math.sin(a) * 18, Math.cos(a) * 260, Math.sin(a) * 120, 0.9, 14, 2.8, WFX_DUST[biomeIdx] || WFX_DUST[0], -4, 1, 2.4, 0.35); });
    }
    if ((st === 'sky_strafe' || st === 'sky_fall') && d.flying) embRate(60, dt, () => wfxSmoke(d.x + (Math.random() - 0.5) * 60, d.y - Math.random() * 20, (Math.random() - 0.5) * 40, -30, 1.6, 24, 0.3));
  }
  if (G) for (const p of projectiles) if (p.kind === 'fire' && !p.friendly && embView(p.x, p.y, 80)) // fireballs trail smoke
    embRate(28, dt, () => wfxSmoke(p.x, p.y - 18, (Math.random() - 0.5) * 20, -20, 0.9, 10, 0.3));
  for (const c of corpses) if (c.wyrm) wfxDeath(c, dt, G);
}
// the wyrm's death: veins blaze, light breaks out of it, then it bursts
function wfxDeath(c, dt, G) {
  if (!c._boom && c.t >= 1.45) {
    c._boom = true;
    const sk = c.s.skin;
    shake = Math.max(shake, 20); if (typeof flash === 'function') flash(sk.glow, 0.25); if (typeof sfx === 'function') sfx('boom', c.x, c.y);
    wfxRipple(c.x, c.y - 30, 520, 1.1);
    if (typeof addRing === 'function') addRing(c.x, c.y, 300, sk.glow, 0.9, 10);
    if (G) {
      embSpray(c.x, c.y - 40, 520, 0, TAU, 120, 700, 1.6, 6, 1.4, [sk.fire[0], sk.fire[1], sk.glow, '#ffffff'], 60);
      embSpray(c.x, c.y - 40, 240, -Math.PI / 2, 1.4, 120, 420, 2.6, 6, 0.7, [sk.fire[0], sk.glow], -60);
      for (let k = 0; k < 36; k++) wfxSmoke(c.x + (Math.random() - 0.5) * 140, c.y - 20 - Math.random() * 60, (Math.random() - 0.5) * 120, -40 - Math.random() * 70, 2.6 + Math.random(), 30 + Math.random() * 20, 0.42);
    } else if (typeof spawnBurst === 'function') { spawnBurst(c.x, c.y - 40, sk.fire[1], 40, 'spark'); spawnBurst(c.x, c.y - 40, sk.glow, 30, 'ember'); }
  }
  if (G && !c._boom) embRate(120 * Math.min(1, c.t), dt, () => embPut(c.x + (Math.random() - 0.5) * 90, c.y - 20 - Math.random() * 50, (Math.random() - 0.5) * 40, -60 - Math.random() * 80, 1 + Math.random(), 4 + Math.random() * 3, 0.5, Math.random() < 0.5 ? c.s.skin.glow : c.s.skin.fire[1], -60));
}
drawCorpse = (function (orig) {
  return function (c) {
    orig.apply(this, arguments);
    if (!c.wyrm || c.t > 1.8) return;
    // beams of light breaking out of the body, growing until it bursts
    const k = Math.min(1, c.t / 1.45), fade = c.t < 1.45 ? 1 : Math.max(0, 1 - (c.t - 1.45) / 0.35), sk = c.s.skin;
    if (!c._beams) { c._beams = []; for (let i = 0; i < 9; i++) c._beams.push([Math.random() * TAU, 0.6 + Math.random() * 0.6, 0.05 + Math.random() * 0.06]); }
    ctx.save(); ctx.translate(c.x, c.y - 40); const go = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
    for (const [a0, len, w] of c._beams) {
      const a = a0 + c.t * 0.25, L = 40 + 260 * k * k * len, aw = w * (0.35 + 0.4 * k);
      const g = ctx.createLinearGradient(0, 0, Math.cos(a) * L, Math.sin(a) * L);
      g.addColorStop(0, sk.fire[1]); g.addColorStop(0.35, sk.glow); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.globalAlpha = 0.4 * k * fade;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a - aw) * L, Math.sin(a - aw) * L); ctx.lineTo(Math.cos(a + aw) * L, Math.sin(a + aw) * L); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1; drawGlow(0, 0, 30 + 40 * k, sk.fire[1], 0.35 * k * fade);
    ctx.globalCompositeOperation = go; ctx.restore();
  };
})(drawCorpse);
updateFx = (function (orig) { return function (dt) { orig(dt); try { if (state === 'play') wfxStep(dt); } catch (e) {} }; })(updateFx);

// ---------- which renderer is drawing: shown and switchable from the pause screen ----------
const GPU_PREF = 'swordDragonGpu', GAME_BUILD = 'v18'; // GAME_BUILD: shown on the renderer badges, so a player can tell a cached old copy from the new one
function gpuPref() { try { return typeof localStorage === 'undefined' || localStorage.getItem(GPU_PREF) !== 'off'; } catch (e) { return true; } }
function gpuWhy() {
  if (!gpu.ok) return 'no WebGL2 here' + (gpu.why ? ' (' + gpu.why + ')' : '');
  if (gpu.off) return 'switched off';
  if (gpu.dead) return gpu.why || 'GPU lost';
  if (!govLevel().gl) { // say what the governor measured when it stepped down, and how big the frame is
    const steps = gov && gov.log ? gov.log.filter(l => /^slow/.test(l.why)).slice(-3).map(l => GOV_LV[l.from].n + ' ' + l.why.slice(5) + 'ms') : [];
    return 'quality ' + govLevel().n + ' draws on the canvas' + (steps.length ? ' · stepped down: ' + steps.join(', ') : gov && gov.mode === 'auto' ? ' · remembered from an earlier session' : '') + ' · ' + canvas.width + '×' + canvas.height;
  }
  return '';
}
function gpuBtnSync() {
  const b = typeof $ === 'function' ? $('gpu-btn') : null; if (!b) return;
  const on = gpuOn(), why = gpuWhy();
  b.textContent = on ? '✦ RENDERER · GPU' : '✦ RENDERER · CANVAS';
  b.title = on ? 'Drawing with WebGL2: shader flame, embers, coloured light. Tap to compare with the canvas.' : 'Canvas: ' + why + '. Tap to switch.';
  b.setAttribute('aria-label', b.textContent);
  const bad = [emb.ok || !gpu.why || gpu.why.indexOf('embers') < 0 ? '' : 'embers failed', wfx.why ? 'flame failed' : ''].filter(Boolean).join(', ');
  const head = on ? '✦ DRAWN ON THE GPU' : '▢ DRAWN ON THE CANVAS', sub = on ? (gpu.split ? 'WebGL2, split for this browser · ' : 'WebGL2 · ') + govLevel().n + (bad ? ' · ' + bad : '') : why;
  for (const id of ['gpu-badge', 'gpu-tag']) { const e = $(id); if (!e) continue;
    e.className = on ? 'gpu-on' : 'gpu-off';
    e.innerHTML = '<b>' + head + '</b><span>' + sub + ' · ' + GAME_BUILD + '</span>'; }
}
function gpuToggle() {
  if (!gpu.ok) { gpuBtnSync(); return; }
  if (gpu.off || gpu.dead) { gpu.off = false; gpu.dead = false; gpu.why = ''; gpuLadder(true); try { localStorage.removeItem(GPU_PREF); } catch (e) {} }
  else { gpu.off = true; gpu.dead = true; gpuLadder(false); try { localStorage.setItem(GPU_PREF, 'off'); } catch (e) {} }
  if (typeof govSet === 'function' && gov && gov.mode === 'auto') govSet(0, 'renderer');
  if (typeof still !== 'undefined') still.on = false;
  gpuBtnSync(); if (typeof govBtnSync === 'function') govBtnSync();
  if (typeof uiTone === 'function') uiTone(gpu.off ? 420 : 660);
}
togglePause = (function (orig) { return function () { const r = orig.apply(this, arguments); try { gpuBtnSync(); } catch (e) {} return r; }; })(togglePause);
govBtnSync = (function (orig) { return function () { const r = orig.apply(this, arguments); try { gpuBtnSync(); } catch (e) {} return r; }; })(govBtnSync); // the rung can move the game onto the canvas
(function () {
  if (gpu.ok && !gpuPref()) { gpu.off = true; gpu.dead = true; gpuLadder(false); }
  if (typeof document === 'undefined' || !document.createElement) return;
  const g = $('gfx-btn'); if (!g || !g.parentNode || $('gpu-btn')) return;
  try {
    const b = document.createElement('button'); b.className = 'btn-restart'; b.id = 'gpu-btn'; b.onclick = gpuToggle;
    if (g.nextSibling) g.parentNode.insertBefore(b, g.nextSibling); else g.parentNode.appendChild(b);
    // a badge at the top of the pause screen, and a tag in the corner of the title, saying what draws the game
    const pm = $('pause-modal'), camp = $('pz-camp');
    if (pm && camp) { const n = document.createElement('div'); n.id = 'gpu-badge'; pm.insertBefore(n, camp); }
    if (document.body) { const t = document.createElement('div'); t.id = 'gpu-tag'; document.body.appendChild(t); }
    gpuBtnSync();
  } catch (e) {}
})();
