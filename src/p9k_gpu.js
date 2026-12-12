// ======================= THE GPU COMPOSITOR (WebGL2 post passes) =======================
// Lens split, heat haze, shock refraction, bloom and tilt-shift used to be five canvas passes,
// each copying the frame (or part of it) and drawing it back, and bloom's bright-pass needed
// ctx.filter, which iPhone Safari does not have (so there the glow was a flat wash). Here the
// finished frame is uploaded once to a WebGL2 texture, shrunk to 1/4 and 1/8 for the glow and the
// focus blur, and one shader does all five: it bends the lookup for refraction, haze and the lens
// split, adds the bright-pass bloom and blends the tilt bands, then the result is drawn back onto
// #game in one copy. Everything after bloomPass() (vignette, banners, voices, photo mode, replay,
// the Legend's frames) still reads the 2D canvas as before.
// Without WebGL2 (old browsers, the Node tests' stub) or after a lost context, the canvas passes
// run as they always did. The Governor gets a GPU ladder: HIGH, FINE and SWIFT keep every effect
// on the GPU at 2×, 1.5× and 1.25× density; LEAN and LOW are the canvas rungs, so a device whose
// GPU upload is the slow part still ends somewhere smooth. All local, no network, no files.
var gpu = { ok: false, dead: false, gl: null, cv: null, frames: 0, why: '' };
const GPU_FX = { bloom: 0.34, hazeMax: 4, ringMax: 4 };

function gpuMake() {
  let cv, gl;
  try {
    if (typeof document === 'undefined' || typeof WebGL2RenderingContext === 'undefined') { gpu.why = 'no webgl2'; return false; }
    cv = document.createElement('canvas');
    gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl || !(gl instanceof WebGL2RenderingContext)) { gpu.why = 'no context'; return false; }
  } catch (e) { gpu.why = 'context threw'; return false; }
  const VS = `#version 300 es
out vec2 vUv;
void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
  const HEAD = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
`;
  // 4 bilinear taps a texel apart: a 4×4 box from the source into a quarter-size target
  const DOWN = HEAD + `uniform sampler2D uS; uniform vec2 uTx; uniform float uBright;
void main() {
  vec3 c = (texture(uS, vUv + uTx * vec2(-1.0, -1.0)).rgb + texture(uS, vUv + uTx * vec2(1.0, -1.0)).rgb +
            texture(uS, vUv + uTx * vec2(-1.0, 1.0)).rgb + texture(uS, vUv + uTx * vec2(1.0, 1.0)).rgb) * 0.25;
  if (uBright > 0.5) { // the canvas bloom's filter: contrast(1.7) brightness(0.9) saturate(1.25)
    c = clamp((c - 0.5) * 1.7 + 0.5, 0.0, 1.0) * 0.9;
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = clamp(mix(vec3(l), c, 1.25), 0.0, 1.0);
  }
  o = vec4(c, 1.0);
}`;
  // 9-tap Gaussian folded into 5 bilinear reads
  const BLUR = HEAD + `uniform sampler2D uS; uniform vec2 uDir;
void main() {
  vec3 c = texture(uS, vUv).rgb * 0.2270270;
  c += (texture(uS, vUv + uDir * 1.3846154).rgb + texture(uS, vUv - uDir * 1.3846154).rgb) * 0.3162162;
  c += (texture(uS, vUv + uDir * 3.2307692).rgb + texture(uS, vUv - uDir * 3.2307692).rgb) * 0.0702703;
  o = vec4(c, 1.0);
}`;
  // The composite. Order matches the canvas chain: lens split, then haze, then refraction read the
  // frame in turn, so each lookup is undone from the last pass back; then bloom; then tilt.
  const FINAL = HEAD + `uniform sampler2D uF, uB, uT; uniform vec2 uR; uniform float uKd, uTime, uAb, uBloom;
uniform vec3 uTilt; uniform int uNH, uNR;
uniform vec4 uH[4]; uniform float uHs[4];
uniform vec4 uRa[4]; uniform vec4 uRb[4];
float ring(float e, float r, float w) { return clamp(w * 0.5 - abs(e - r) + 0.5, 0.0, 1.0); }
void main() {
  vec2 p = vec2(gl_FragCoord.x, uR.y - gl_FragCoord.y), q = p;
  vec3 add = vec3(0.0);
  for (int i = 0; i < 4; i++) { // shock rings: each magnifies its annulus of the frame about the blast
    if (i >= uNR) break;
    vec2 c = uRa[i].xy; float rad = uRa[i].z, k = uRa[i].w, rin = uRb[i].x, rout = uRb[i].y, f = uRb[i].z, sq = uRb[i].w;
    vec2 d = p - c; float e = length(vec2(d.x, d.y / sq));
    float m = smoothstep(rin - 1.5, rin + 1.0, e) * (1.0 - smoothstep(rout - 1.0, rout + 1.5, e));
    q = mix(q, c + d / k, m);
    float lw = max(1.5, 3.5 * f) * uKd, lw2 = max(1.0, 1.6 * f) * uKd;
    add += vec3(0.561, 0.827, 1.0) * 0.5 * f * ring(e, rad - 2.0 * uKd, lw);
    add += vec3(1.0, 0.698, 0.478) * 0.45 * f * ring(e, rad + 3.0 * uKd, lw);
    add += vec3(0.35 * f) * ring(e, rad, lw2);
  }
  for (int i = 0; i < 4; i++) { // heat haze: rows waver sideways over hot spots
    if (i >= uNH) break;
    vec2 c = uH[i].xy; float rx = uH[i].z, ry = rx * 0.8, a = uH[i].w;
    vec2 d = q - c; float ell = length(vec2(d.x / rx, d.y / ry));
    if (ell < 1.0) {
      float fall = 1.0 - min(1.0, abs(d.y) / ry), edge = sin(fall * 1.5707963) * (1.0 - smoothstep(0.82, 1.0, ell));
      float dx = (sin(q.y * 0.045 / uKd - uTime * 7.0 + uHs[i] * 0.02) * 0.7 + sin(q.y * 0.11 / uKd - uTime * 11.0) * 0.3) * a * edge * uKd;
      q.x -= dx;
    }
  }
  vec2 ctr = uR * 0.5, dq = q - ctr; // lens split: red from a larger copy, green and blue from a smaller one
  vec3 col;
  if (uAb > 0.0) {
    col.r = texture(uF, (ctr + dq / (1.0 + uAb)) / uR).r;
    col.gb = texture(uF, (ctr + dq / (1.0 - uAb)) / uR).gb;
  } else col = texture(uF, q / uR).rgb;
  col = min(col + add, 1.0);
  vec2 uv = p / uR;
  if (uBloom > 0.0) col = 1.0 - (1.0 - col) * (1.0 - uBloom * texture(uB, uv).rgb);
  if (uTilt.z > 0.0) { // tilt-shift: soft focus bands at the top and bottom, opaque at the edge
    float bh = uTilt.x, y = min(p.y, uR.y - p.y);
    if (y < bh) {
      float t = y / bh, al = t < 0.45 ? mix(uTilt.y, 0.55, t / 0.45) : mix(0.55, 0.0, (t - 0.45) / 0.55);
      vec3 tb = texture(uT, uv).rgb;
      if (uBloom > 0.0) tb = 1.0 - (1.0 - tb) * (1.0 - uBloom * texture(uB, uv).rgb);
      col = mix(col, tb, al);
    }
  }
  o = vec4(col, 1.0);
}`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const vs = sh(gl.VERTEX_SHADER, VS);
  const prog = fs => {
    const p = gl.createProgram(); gl.attachShader(p, vs); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), nm = a.name.replace(/\[0\]$/, ''); u[nm] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  };
  try {
    gpu.pDown = prog(DOWN); gpu.pBlur = prog(BLUR); gpu.pFinal = prog(FINAL);
  } catch (e) { gpu.why = 'shader: ' + (e && e.message || e); return false; }
  gpu.vao = gl.createVertexArray();
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gpu.gl = gl; gpu.cv = cv; gpu.tex = {}; gpu.fbo = {};
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gpuLose('context lost'); });
  return true;
}
function gpuLose(why) { gpu.dead = true; gpu.why = why; gpuLadder(false); }
// a texture (and its framebuffer) of a size, reallocated only when the size changes
function gpuTarget(name, w, h) {
  const gl = gpu.gl; let t = gpu.tex[name];
  if (!t) { t = gpu.tex[name] = { t: gl.createTexture(), w: 0, h: 0 }; gpu.fbo[name] = gl.createFramebuffer(); }
  if (t.w !== w || t.h !== h) {
    gl.bindTexture(gl.TEXTURE_2D, t.t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gpuTexParams();
    gl.bindFramebuffer(gl.FRAMEBUFFER, gpu.fbo[name]);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.t, 0);
    t.w = w; t.h = h;
  }
  return t;
}
function gpuTexParams() {
  const gl = gpu.gl;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}
function gpuUnit(i, name) { const gl = gpu.gl; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gpu.tex[name].t); }
function gpuDraw(P, target, w, h) {
  const gl = gpu.gl;
  gl.bindFramebuffer(gl.FRAMEBUFFER, target ? gpu.fbo[target] : null); gl.viewport(0, 0, w, h);
  gl.useProgram(P.p); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function gpuDown(src, dst, bright) {
  const gl = gpu.gl, P = gpu.pDown, s = gpu.tex[src], d = gpu.tex[dst];
  gl.useProgram(P.p); gpuUnit(0, src); gl.uniform1i(P.u.uS, 0); gl.uniform2f(P.u.uTx, 1 / s.w, 1 / s.h); gl.uniform1f(P.u.uBright, bright ? 1 : 0);
  gpuDraw(P, dst, d.w, d.h);
}
function gpuBlur(name, tmp) { // separable: name → tmp across, tmp → name down
  const gl = gpu.gl, P = gpu.pBlur, t = gpu.tex[name];
  gl.useProgram(P.p); gl.uniform1i(P.u.uS, 0);
  gpuUnit(0, name); gl.uniform2f(P.u.uDir, 1 / t.w, 0); gpuDraw(P, tmp, t.w, t.h);
  gpuUnit(0, tmp); gl.uniform2f(P.u.uDir, 0, 1 / t.h); gpuDraw(P, name, t.w, t.h);
}

// What each effect asks for this frame, worked out exactly as the canvas passes would (same gates,
// same sources, same sizes), in device pixels.
function gpuParams() {
  const kd = canvas.width / W, lv = govLevel(), title = state === 'title', red = refReduced();
  const out = { kd, ab: 0, haze: [], rings: [], bloom: lv.bloom ? GPU_FX.bloom : 0, tilt: null };
  if (lv.lens && !title && !red && !(meta && meta.lensSplit === false)) { const a = abAmount(); if (a >= 0.04) out.ab = 0.016 * a; }
  if (lv.haze && !title && !red && !(meta && meta.haze === false)) {
    for (const s of hazeSources()) out.haze.push({ x: s.x * kd, y: s.y * kd, r: s.r * kd, a: s.a, sx: s.x });
  }
  if (lv.refract && refWaves.length) {
    const z = baseScale() * (1 + zoomKick);
    for (const wv of refWaves) {
      const p = 1 - wv.life / wv.max, rad = wv.maxR * (1 - Math.pow(1 - p, 3)) * z, fade = Math.pow(1 - p, 1.4) * wv.str;
      if (rad < 6 || fade < 0.02) continue;
      const s = worldToScreen(wv.x, wv.y - 8), band = Math.max(16, rad * 0.26), rin = Math.max(1, rad - band), rout = rad + band * 0.3, sq = 0.75;
      if (s.x + rout < 0 || s.x - rout > W || s.y + rout * sq < 0 || s.y - rout * sq > H) continue;
      out.rings.push({ x: s.x * kd, y: s.y * kd, rad: rad * kd, k: 1 + 0.085 * fade, rin: rin * kd, rout: rout * kd, fade, sq });
      if (out.rings.length >= GPU_FX.ringMax) break;
    }
  }
  if (lv.tilt && !title && !(meta && meta.tilt === false)) { // tiltPass's own easing, kept in step
    const low = player.maxHp ? Math.max(0, Math.min(1, (0.45 - player.hp / player.maxHp) / 0.3)) : 0;
    tiltMix += ((state === 'play' || state === 'paused' ? 1 : 0.6) - tiltMix) * 0.1;
    const bh = Math.round(canvas.height * (0.17 + 0.07 * low) * tiltMix);
    if (bh >= 8) out.tilt = { bh, str: 0.9 + 0.1 * low };
  }
  return out;
}

function gpuFrame() {
  const gl = gpu.gl, cw = canvas.width, ch = canvas.height;
  if (gl.isContextLost()) { gpuLose('context lost'); return false; }
  gl.bindVertexArray(gpu.vao);
  const P = gpuParams();
  if (!P.ab && !P.haze.length && !P.rings.length && !P.bloom && !P.tilt) return true; // nothing to do: leave the frame as drawn
  if (gpu.cv.width !== cw || gpu.cv.height !== ch) { gpu.cv.width = cw; gpu.cv.height = ch; }
  // the frame, uploaded into one texture that is reused while the size holds
  let F = gpu.tex.frame;
  if (!F) F = gpu.tex.frame = { t: gl.createTexture(), w: 0, h: 0 };
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, F.t);
  if (F.w !== cw || F.h !== ch) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gpuTexParams(); F.w = cw; F.h = ch; }
  else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  const w4 = Math.max(2, cw >> 2), h4 = Math.max(2, ch >> 2), w8 = Math.max(2, cw >> 3), h8 = Math.max(2, ch >> 3);
  if (P.bloom) { gpuTarget('b4', w4, h4); gpuTarget('b4t', w4, h4); gpuDown('frame', 'b4', true); gpuBlur('b4', 'b4t'); }
  if (P.tilt) { gpuTarget('d4', w4, h4); gpuTarget('d8', w8, h8); gpuTarget('d8t', w8, h8); gpuDown('frame', 'd4', false); gpuDown('d4', 'd8', false); gpuBlur('d8', 'd8t'); gpuBlur('d8', 'd8t'); }
  const Q = gpu.pFinal, u = Q.u;
  gl.useProgram(Q.p);
  gpuUnit(0, 'frame'); gl.uniform1i(u.uF, 0);
  if (P.bloom) gpuUnit(1, 'b4'); else gpuUnit(1, 'frame');
  gl.uniform1i(u.uB, 1);
  if (P.tilt) gpuUnit(2, 'd8'); else gpuUnit(2, 'frame');
  gl.uniform1i(u.uT, 2);
  gl.uniform2f(u.uR, cw, ch); gl.uniform1f(u.uKd, P.kd); gl.uniform1f(u.uTime, typeof time === 'number' ? time : 0);
  gl.uniform1f(u.uAb, P.ab); gl.uniform1f(u.uBloom, P.bloom);
  gl.uniform3f(u.uTilt, P.tilt ? P.tilt.bh : 0, P.tilt ? P.tilt.str : 0, P.tilt ? 1 : 0);
  const H4 = new Float32Array(16), Hs = new Float32Array(4), Ra = new Float32Array(16), Rb = new Float32Array(16);
  const nh = Math.min(GPU_FX.hazeMax, P.haze.length), nr = P.rings.length;
  for (let i = 0; i < nh; i++) { const z = P.haze[i]; H4.set([z.x, z.y, z.r, z.a], i * 4); Hs[i] = z.sx; }
  for (let i = 0; i < nr; i++) { const r = P.rings[i]; Ra.set([r.x, r.y, r.rad, r.k], i * 4); Rb.set([r.rin, r.rout, r.fade, r.sq], i * 4); }
  gl.uniform1i(u.uNH, nh); gl.uniform1i(u.uNR, nr);
  gl.uniform4fv(u.uH, H4); gl.uniform1fv(u.uHs, Hs); gl.uniform4fv(u.uRa, Ra); gl.uniform4fv(u.uRb, Rb);
  gpuDraw(Q, null, cw, ch);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'copy';
  ctx.drawImage(gpu.cv, 0, 0); ctx.restore();
  gpu.frames++;
  return true;
}
function gpuOn() { return gpu.ok && !gpu.dead && !!govLevel().gl && !!canvas && canvas.width > 0 && canvas.height > 0; }

// The Governor's ladder. The canvas ladder is kept exactly as it was for devices without WebGL2.
const GOV_CANVAS = GOV_LV.map(l => Object.assign({}, l));
const GOV_GPU = [
  { n: 'HIGH', dpr: 2, haze: 1, refract: 1, lens: 1, tilt: 1, bloom: 1, gl: 1 },
  { n: 'FINE', dpr: 1.5, haze: 1, refract: 1, lens: 1, tilt: 1, bloom: 1, gl: 1 },
  { n: 'SWIFT', dpr: 1.25, haze: 1, refract: 1, lens: 1, tilt: 1, bloom: 1, gl: 1 },
  { n: 'LEAN', dpr: 1.25, haze: 0, refract: 0, lens: 0, tilt: 0, bloom: 2 },
  { n: 'LOW', dpr: 1, haze: 0, refract: 0, lens: 0, tilt: 0, bloom: 0 },
];
function gpuLadder(on) {
  const src = on ? GOV_GPU : GOV_CANVAS, dprWas = typeof govDpr === 'function' ? govDpr() : 2;
  for (let i = 0; i < GOV_LV.length; i++) { for (const k in GOV_LV[i]) delete GOV_LV[i][k]; Object.assign(GOV_LV[i], src[i]); }
  try { if (govDpr() !== dprWas) resizeCanvas(); govBtnSync(); } catch (e) {}
}

bloomPass = (function (orig) {
  return function () {
    if (gpuOn()) {
      try { if (gpuFrame()) return; } catch (e) { gpuLose('frame threw: ' + (e && e.message || e)); }
    }
    return orig.apply(this, arguments);
  };
})(bloomPass);

(function () {
  try { gpu.ok = gpuMake(); } catch (e) { gpu.ok = false; gpu.why = 'threw'; }
  if (gpu.ok) gpuLadder(true);
})();
