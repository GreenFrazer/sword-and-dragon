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
// on the GPU at 2×, 1.5× and 1.25× density; LEAN keeps the GPU (bloom, tilt, light, embers) at 1×,
// phone-sized on a big screen; LOW is the canvas rung, so a device whose GPU upload is the slow
// part still ends somewhere smooth. All local, no network, no files.
var gpuProf = null; // set to {up, cp, n} by the #bench page to time the upload and the copy back
var gpu = { ok: false, dead: false, gl: null, cv: null, frames: 0, why: '' };
const GPU_FX = { bloom: 0.34, hazeMax: 4, ringMax: 4 };

function gpuMake() {
  let cv, gl;
  try {
    if (typeof document === 'undefined' || typeof WebGL2RenderingContext === 'undefined') { gpu.why = 'no webgl2'; return false; }
    cv = document.createElement('canvas');
    gl = cv.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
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
  const DOWN = HEAD + `uniform sampler2D uS, uLt; uniform vec2 uTx; uniform float uBright; uniform vec4 uLn;
void main() {
  vec3 c = (texture(uS, vUv + uTx * vec2(-1.0, -1.0)).rgb + texture(uS, vUv + uTx * vec2(1.0, -1.0)).rgb +
            texture(uS, vUv + uTx * vec2(-1.0, 1.0)).rgb + texture(uS, vUv + uTx * vec2(1.0, 1.0)).rgb) * 0.25;
  if (uLn.w > 0.5) { vec4 lt = texture(uLt, vUv); c = c * (1.0 - lt.a) + uLn.rgb * lt.a + lt.rgb; } // lit, as the canvas has it by now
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
  const FINAL = HEAD + `uniform sampler2D uF, uB, uT, uLt, uLd; uniform vec4 uLn; uniform float uRelief; uniform vec2 uR; uniform float uKd, uTime, uAb, uBloom;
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
  if (uLn.w > 0.5) {
    vec4 lt = texture(uLt, q / uR); col = col * (1.0 - lt.a) + uLn.rgb * lt.a + lt.rgb; // the night and its lights
    if (uRelief > 0.0) { // relief: the picture's own shading read as a surface, so edges facing a flame catch it
      vec4 ld = texture(uLd, q / uR); float s = ld.z;
      if (s > 0.03) {
        vec2 dir = ld.xy * 2.0 - 1.0, e = vec2(1.0 * uKd, 0.0); vec3 Y = vec3(0.299, 0.587, 0.114);
        float gx = dot(texture(uF, (q + e.xy) / uR).rgb - texture(uF, (q - e.xy) / uR).rgb, Y);
        float gy = dot(texture(uF, (q + e.yx) / uR).rgb - texture(uF, (q - e.yx) / uR).rgb, Y);
        float r = clamp(-dot(vec2(gx, gy), dir) * 2.2, -1.0, 1.0) * s * uRelief;
        vec3 rc = vec3(1.0, 0.8, 0.58) + lt.rgb * 1.6;
        col += rc * max(r, 0.0) * 0.3; col *= 1.0 + min(r, 0.0) * 0.25;
      }
    }
  }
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
  // The light map: the night's darkness with every light carved out of it (each light multiplies
  // what is left of the dark by 1 - its strength, as the canvas pass's destination-out does), or,
  // in glow mode, the lights' own colours added up, so firelight is orange and a bolt is violet.
  const LIGHT = HEAD + `uniform float uTop, uSign, uX, uMode, uGlow; uniform int uN; uniform vec4 uL[64]; uniform vec4 uC[64]; uniform vec4 uDark;
void main() {
  vec2 p = vec2(gl_FragCoord.x - uX, uTop + uSign * gl_FragCoord.y);
  float keep = 1.0, ws = 0.0; vec3 g = vec3(0.0); vec2 ds = vec2(0.0);
  for (int i = 0; i < 64; i++) {
    if (i >= uN) break;
    vec2 d = p - uL[i].xy; float t = length(d) / uL[i].z;
    if (t < 1.0) {
      float f = t < 0.45 ? mix(1.0, 0.7, t / 0.45) : 0.7 * (1.0 - (t - 0.45) / 0.55);
      float a = min(1.0, uL[i].w) * f;
      keep *= 1.0 - a; g += uC[i].rgb * (uC[i].w * a * f * f * f * smoothstep(0.0, 0.18, t)); // hollow at the heart: the flame is bright already
      float rw = a * (0.35 + 0.65 * uC[i].w); ds -= d / max(length(d), 1.0) * rw; ws += rw; // toward the light, by its strength (coloured lights more)
    }
  }
  float A = uDark.w * keep; vec3 gg = g * uGlow; gg = gg / (1.0 + gg); // soft cap: the flame itself is not blown out
  if (uMode < 0.5) o = vec4(uDark.rgb * A, A);                 // the dark, premultiplied, for the canvas
  else if (uMode < 1.5) o = vec4(gg, max(gg.r, max(gg.g, gg.b))); // the glow, for the canvas
  else if (uMode < 2.5) o = vec4(gg, A);                        // both, into a texture for the composite
  else { vec2 dir = ws > 0.0 ? ds / ws : vec2(0.0); o = vec4(dir * 0.5 + 0.5, min(1.0, ws), 1.0); } // where the light comes from, and how much
}`;
  // The split composite (gpu.split): a layer laid over the canvas frame, which keeps its own lighting.
  // Premultiplied: the tilt band's blurred copy covers by its strength, the bloom and the firelight add
  // (with alpha at their brightest channel, so over the frame they act like the canvas bloom's screen).
  const OVER = HEAD + `uniform sampler2D uB, uT, uLt; uniform vec2 uR; uniform float uBloom, uGlow; uniform vec3 uTilt;
void main() {
  vec2 p = vec2(gl_FragCoord.x, uR.y - gl_FragCoord.y), uv = p / uR;
  vec3 c = vec3(0.0); float a = 0.0;
  if (uTilt.z > 0.0) {
    float bh = uTilt.x, y = min(p.y, uR.y - p.y);
    if (y < bh) { float t = y / bh; a = t < 0.45 ? mix(uTilt.y, 0.55, t / 0.45) : mix(0.55, 0.0, (t - 0.45) / 0.55); c = texture(uT, uv).rgb * a; }
  }
  if (uBloom > 0.0) c += uBloom * texture(uB, uv).rgb;
  if (uGlow > 0.0) c += texture(uLt, uv).rgb;
  c = min(c, 1.0);
  o = vec4(c, max(a, max(c.r, max(c.g, c.b))));
}`;
  try {
    gpu.pOver = prog(OVER);
    gpu.pDown = prog(DOWN); gpu.pBlur = prog(BLUR); gpu.pFinal = prog(FINAL); gpu.pLight = prog(LIGHT);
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
function gpuUnit(i, name) { const gl = gpu.gl; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, name && gpu.tex[name] ? gpu.tex[name].t : null); }
function gpuDraw(P, target, w, h) {
  const gl = gpu.gl;
  gl.bindFramebuffer(gl.FRAMEBUFFER, target ? gpu.fbo[target] : null); gl.viewport(0, 0, w, h);
  gl.useProgram(P.p); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function gpuDown(src, dst, bright, lit) {
  const gl = gpu.gl, P = gpu.pDown, s = gpu.tex[src], d = gpu.tex[dst];
  gl.useProgram(P.p); gpuUnit(0, src); gl.uniform1i(P.u.uS, 0); gl.uniform2f(P.u.uTx, 1 / s.w, 1 / s.h); gl.uniform1f(P.u.uBright, bright ? 1 : 0);
  if (lit) { gpuUnit(3, 'lt'); gl.uniform1i(P.u.uLt, 3); gl.uniform4f(P.u.uLn, lit[0], lit[1], lit[2], 1); } else { gpuUnit(3, src); gl.uniform1i(P.u.uLt, 3); gl.uniform4f(P.u.uLn, 0, 0, 0, 0); }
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
  const P = gpuParams(), D = gpu.dl; gpu.dl = null;
  if (!D && !P.ab && !P.haze.length && !P.rings.length && !P.bloom && !P.tilt && !gpuFireDue()) return true; // nothing to do: leave the frame as drawn
  if (gpu.cv.width !== cw || gpu.cv.height !== ch) { gpu.cv.width = cw; gpu.cv.height = ch; }
  const lit = D ? gpuLightTex(D) : null;
  // the frame, uploaded into one texture that is reused while the size holds
  let F = gpu.tex.frame;
  if (!F) F = gpu.tex.frame = { t: gl.createTexture(), w: 0, h: 0 };
  const pt0 = gpuProf ? performance.now() : 0;
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, F.t);
  const ut0 = performance.now();
  if (F.w !== cw || F.h !== ch) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gpuTexParams(); F.w = cw; F.h = ch; }
  else { gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gpuUpNote(performance.now() - ut0, cw * ch); }
  if (gpuProf) gpuProf.up += performance.now() - pt0;
  const w4 = Math.max(2, cw >> 2), h4 = Math.max(2, ch >> 2), w8 = Math.max(2, cw >> 3), h8 = Math.max(2, ch >> 3);
  if (P.bloom) { gpuTarget('b4', w4, h4); gpuTarget('b4t', w4, h4); gpuDown('frame', 'b4', true, lit); gpuBlur('b4', 'b4t'); }
  if (P.tilt) { gpuTarget('d4', w4, h4); gpuTarget('d8', w8, h8); gpuTarget('d8t', w8, h8); gpuDown('frame', 'd4', false, lit); gpuDown('d4', 'd8', false); gpuBlur('d8', 'd8t'); gpuBlur('d8', 'd8t'); }
  const Q = gpu.pFinal, u = Q.u;
  gl.useProgram(Q.p);
  gpuUnit(0, 'frame'); gl.uniform1i(u.uF, 0);
  if (P.bloom) gpuUnit(1, 'b4'); else gpuUnit(1, 'frame');
  gl.uniform1i(u.uB, 1);
  if (P.tilt) gpuUnit(2, 'd8'); else gpuUnit(2, 'frame');
  gl.uniform1i(u.uT, 2);
  if (lit) { gpuUnit(3, 'lt'); gl.uniform4f(u.uLn, lit[0], lit[1], lit[2], 1); } else { gpuUnit(3, 'frame'); gl.uniform4f(u.uLn, 0, 0, 0, 0); }
  gl.uniform1i(u.uLt, 3);
  const rel = D && D.relief > 0 ? D.relief : 0;
  gpuUnit(4, rel ? 'ld' : 'frame'); gl.uniform1i(u.uLd, 4); gl.uniform1f(u.uRelief, rel);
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
  gpu.late = !!gpu.sky && typeof wfxBreathing === 'function' && wfxBreathing(); // a breath at night goes on after the grade (gpuOverlay)
  if (!gpu.late) gpuFire(); // otherwise fire goes into the composite: one copy back a frame
  const pt1 = gpuProf ? performance.now() : 0;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'copy';
  ctx.drawImage(gpu.cv, 0, 0); ctx.restore();
  if (gpuProf) { gpuProf.cp += performance.now() - pt1; gpuProf.n++; }
  gpu.frames++;
  return true;
}
// ---- the split path ----
// Safari hands a drawn 2D canvas to WebGL by reading it back to the processor: about 9 ms per million
// pixels (Chrome: under 1), so the full path cost a Mac 17-41 ms a frame. The full path times its own
// upload over GPU_UP_N frames of play, and above GPU_SPLIT_MS per million pixels switches to the split
// path for the session: the canvas keeps the scene and its own darkness, only a quarter-size copy goes
// up for the bloom and the focus blur, and one layer comes back (bloom, tilt bands, coloured firelight,
// embers, the wyrm's flame). Haze, refraction, the lens split and relief light need the whole frame and
// are left out there. The copy back is cheap in Safari (about 1-2 ms).
const GPU_SPLIT_MS = 3, GPU_UP_N = 20, GPU_SPLIT_KEY = 'swordDragonSplit'; // the trial's verdict, per device
function gpuUpNote(ms, px) {
  if (gpu.splitSet || state !== 'play' || !(ms < 400)) return;
  gpu.upS = (gpu.upS || 0) + ms / (px / 1e6); gpu.upN = (gpu.upN || 0) + 1;
  if (gpu.upN < GPU_UP_N) return;
  gpu.upM = gpu.upS / gpu.upN; gpu.splitSet = true;
  if (gpu.upM > GPU_SPLIT_MS) gpu.trial = { ph: 0, n: 0, sum: [0, 0] }; // a slow upload: time both paths and keep the quicker
}
// The trial: GPU_TRIAL_N frames of play on the full path, then as many on the split path (after a few to
// settle); the split stays only if its frames are at least a tenth shorter.
const GPU_TRIAL_N = 45;
function gpuTrialFrame(ms) {
  const T = gpu.trial; if (!T || state !== 'play' || !(ms > 3 && ms < 120) || !gpuOn()) return;
  if (++T.n <= 5) return;
  T.sum[T.ph] += ms;
  if (T.n < GPU_TRIAL_N + 5) return;
  if (T.ph === 0) { T.ph = 1; T.n = 0; gpu.split = true; return; }
  const full = T.sum[0] / GPU_TRIAL_N, split = T.sum[1] / GPU_TRIAL_N;
  gpu.split = split < full * 0.9; gpu.trialMs = [full, split]; gpu.trial = null;
  try { localStorage.setItem(GPU_SPLIT_KEY, gpu.split ? '1' : '0'); } catch (e) {}
  try { gpuBtnSync(); } catch (e) {}
}
update = (function (orig) {
  let prev = 0;
  return function (now) {
    if (gpu.trial && prev && typeof now === 'number') { try { gpuTrialFrame(now - prev); } catch (e) { gpu.trial = null; } }
    if (typeof now === 'number') prev = now;
    return orig.apply(this, arguments);
  };
})(update);
function gpuFrameSplit() {
  const gl = gpu.gl, cw = canvas.width, ch = canvas.height;
  if (gl.isContextLost()) { gpuLose('context lost'); return false; }
  gl.bindVertexArray(gpu.vao);
  const P = gpuParams(), D = gpu.sl; gpu.sl = null;
  const glow = !!(D && D.glow > 0);
  if (!glow && !P.bloom && !P.tilt && !gpuFireDue()) return true;
  if (gpu.cv.width !== cw || gpu.cv.height !== ch) { gpu.cv.width = cw; gpu.cv.height = ch; }
  const w4 = Math.max(2, cw >> 2), h4 = Math.max(2, ch >> 2), w8 = Math.max(2, cw >> 3), h8 = Math.max(2, ch >> 3);
  if (P.bloom || P.tilt) {
    const pt0 = gpuProf ? performance.now() : 0;
    let S = gpu.small; if (!S) { S = gpu.small = document.createElement('canvas'); gpu.sctx = S.getContext('2d'); }
    if (S.width !== w4 || S.height !== h4) { S.width = w4; S.height = h4; }
    const sx = gpu.sctx; sx.globalCompositeOperation = 'copy'; sx.imageSmoothingEnabled = true; try { sx.imageSmoothingQuality = 'medium'; } catch (e) {}
    sx.drawImage(canvas, 0, 0, w4, h4);
    gpuTarget('q4', w4, h4); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gpu.tex.q4.t);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, S);
    if (gpuProf) gpuProf.up += performance.now() - pt0;
    if (P.bloom) { gpuTarget('b4', w4, h4); gpuTarget('b4t', w4, h4); gpuDown('q4', 'b4', true, null); gpuBlur('b4', 'b4t'); }
    if (P.tilt) { gpuTarget('d8', w8, h8); gpuTarget('d8t', w8, h8); gpuDown('q4', 'd8', false, null); gpuBlur('d8', 'd8t'); gpuBlur('d8', 'd8t'); }
  }
  if (glow) gpuLightTex(D);
  const Q = gpu.pOver, u = Q.u;
  gl.useProgram(Q.p);
  gpuUnit(0, P.bloom ? 'b4' : 'q4' in gpu.tex ? 'q4' : glow ? 'lt' : null); gl.uniform1i(u.uB, 0);
  gpuUnit(1, P.tilt ? 'd8' : P.bloom ? 'b4' : glow ? 'lt' : null); gl.uniform1i(u.uT, 1);
  gpuUnit(2, glow ? 'lt' : P.bloom ? 'b4' : P.tilt ? 'd8' : null); gl.uniform1i(u.uLt, 2);
  gl.uniform2f(u.uR, cw, ch); gl.uniform1f(u.uBloom, P.bloom ? P.bloom * 0.85 : 0); gl.uniform1f(u.uGlow, glow ? 1 : 0);
  gl.uniform3f(u.uTilt, P.tilt ? P.tilt.bh : 0, P.tilt ? P.tilt.str : 0, P.tilt ? 1 : 0);
  gl.disable(gl.BLEND);
  if (P.bloom || P.tilt || glow) gpuDraw(Q, null, cw, ch);
  else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cw, ch); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
  gpuFire();
  const pt1 = gpuProf ? performance.now() : 0;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(gpu.cv, 0, 0); ctx.restore();
  if (gpuProf) { gpuProf.cp += performance.now() - pt1; gpuProf.n++; }
  gpu.frames++;
  return true;
}
// ---- the light map (called from lightingPass() in p6_fx.js, inside the dusk wrapper's colours) ----
const GPU_LIGHTS = 64, GPU_GLOW = 0.5, GPU_RELIEF = 1;
var gpuHex = {};
function gpuRgb(c) {
  let v = gpuHex[c]; if (v) return v;
  let r = 1, g = 1, b = 1;
  if (typeof c === 'string' && c[0] === '#' && (c.length === 7 || c.length === 9)) { r = parseInt(c.slice(1, 3), 16) / 255; g = parseInt(c.slice(3, 5), 16) / 255; b = parseInt(c.slice(5, 7), 16) / 255; }
  else if (typeof c === 'string' && c[0] === '#' && c.length === 4) { r = parseInt(c[1] + c[1], 16) / 255; g = parseInt(c[2] + c[2], 16) / 255; b = parseInt(c[3] + c[3], 16) / 255; }
  return (gpuHex[c] = [r, g, b]);
}
var gpuLs = [];
function gpuLight(dark, nightCol) {
  if (!gpuOn()) return false;
  try {
    const gl = gpu.gl, cw = canvas.width, ch = canvas.height, k = 0.5, lw = Math.max(2, Math.round(W * k)), lh = Math.max(2, Math.round(H * k)), z = baseScale() * (1 + zoomKick);
    if (gl.isContextLost()) { gpuLose('context lost'); return false; }
    if (gpu.cv.width !== cw || gpu.cv.height !== ch) { gpu.cv.width = cw; gpu.cv.height = ch; }
    gpuLs.length = 0;
    gatherLights((x, y, r, i, col) => {
      const s = worldToScreen(x, y), rr = r * z * k, sx = s.x * k, sy = s.y * k;
      if (rr < 0.5 || i <= 0.005 || sx < -rr || sy < -rr || sx > lw + rr || sy > lh + rr) return;
      const c = gpuRgb(col || '#ffb070'), hi = Math.max(c[0], c[1], c[2]), sat = hi > 0 ? (hi - Math.min(c[0], c[1], c[2])) / hi : 0;
      gpuLs.push({ sx, sy, rr, i, c, g: sat * Math.max(0, Math.min(1, (r - 90) / 120)) }); // glow: coloured, sizeable lights only (fires, not fireflies or the lantern)
    });
    if (gpuLs.length > GPU_LIGHTS) gpuLs.sort((a, b) => b.rr * Math.min(1, b.i) - a.rr * Math.min(1, a.i)); // keep the biggest
    const n = Math.min(GPU_LIGHTS, gpuLs.length), L = gpu.lBuf || (gpu.lBuf = new Float32Array(GPU_LIGHTS * 4)), C = gpu.cBuf || (gpu.cBuf = new Float32Array(GPU_LIGHTS * 4));
    for (let j = 0; j < n; j++) { const q = gpuLs[j]; L[j * 4] = q.sx; L[j * 4 + 1] = q.sy; L[j * 4 + 2] = q.rr; L[j * 4 + 3] = q.i; C[j * 4] = q.c[0]; C[j * 4 + 1] = q.c[1]; C[j * 4 + 2] = q.c[2]; C[j * 4 + 3] = q.g; }
    const glow = GPU_GLOW * Math.min(1, dark / 0.45);
    let any = false; for (let j = 0; j < n; j++) if (gpuLs[j].g > 0.05) { any = true; break; }
    if (gpu.split) { // the canvas draws the dark; the coloured glow rides the split layer
      gpu.sl = any && glow > 0.02 ? { n, lw, lh, dark, col: [nightCol[0] / 255, nightCol[1] / 255, nightCol[2] / 255], glow, relief: 0 } : null;
      gpu.lights = n; return false;
    }
    // Usually the light map is only recorded here and laid on in the composite (bloomPass), so the
    // canvas reads the GPU back once a frame; the sky layer (fog, rain, grade, the herald's marker)
    // waits and is drawn over the composite, unlit, as the canvas has it. Under a blood moon the moon itself
    // is drawn after the lighting and must stay bright, so the light map is drawn at once instead.
    if (!bloodMoon && !gpu.noDefer) {
      gpu.dl = { n, lw, lh, dark, col: [nightCol[0] / 255, nightCol[1] / 255, nightCol[2] / 255], glow: any ? glow : 0, relief: n && govLevel().relief && !(meta && meta.relief === false) ? GPU_RELIEF * Math.min(1, dark / 0.4) : 0 };
      gpu.lights = n; return true;
    }
    const P = gpu.pLight, u = P.u;
    gl.bindVertexArray(gpu.vao); gl.useProgram(P.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, ch - lh, lw, lh);
    gl.uniform1f(u.uTop, ch); gl.uniform1f(u.uSign, -1); gl.uniform1i(u.uN, n); gl.uniform4fv(u.uL, L); gl.uniform4fv(u.uC, C);
    gl.uniform4f(u.uDark, nightCol[0] / 255, nightCol[1] / 255, nightCol[2] / 255, dark);
    // the dark and the glow side by side in one GL frame, so the canvas reads it back once
    const two = glow > 0.02 && any && lw * 2 <= cw;
    gl.uniform1f(u.uX, 0); gl.uniform1f(u.uMode, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (two) { gl.viewport(lw, ch - lh, lw, lh); gl.uniform1f(u.uX, lw); gl.uniform1f(u.uMode, 1); gl.uniform1f(u.uGlow, glow); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = true;
    ctx.drawImage(gpu.cv, 0, 0, lw, lh, 0, 0, W, H);
    if (two) { ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(gpu.cv, lw, 0, lw, lh, 0, 0, W, H); }
    ctx.restore();
    gpu.lights = n;
    return true;
  } catch (e) { gpuLose('light threw: ' + (e && e.message || e)); return false; }
}
// the recorded light map into a texture ('lt': glow in rgb, the dark's strength in alpha)
function gpuLightTex(D) {
  const gl = gpu.gl, P = gpu.pLight, u = P.u;
  gpuTarget('lt', D.lw, D.lh);
  gl.useProgram(P.p);
  gl.uniform1f(u.uTop, 0); gl.uniform1f(u.uSign, 1); gl.uniform1f(u.uX, 0); gl.uniform1i(u.uN, D.n); gl.uniform4fv(u.uL, gpu.lBuf); gl.uniform4fv(u.uC, gpu.cBuf);
  gl.uniform4f(u.uDark, D.col[0], D.col[1], D.col[2], D.dark); gl.uniform1f(u.uMode, 2); gl.uniform1f(u.uGlow, D.glow);
  gpuDraw(P, 'lt', D.lw, D.lh);
  if (D.relief > 0) { gpuTarget('ld', D.lw, D.lh); gl.uniform1f(u.uMode, 3); gpuDraw(P, 'ld', D.lw, D.lh); }
  return D.col;
}
function gpuOn() { return gpu.ok && !gpu.dead && !!govLevel().gl && !!canvas && canvas.width > 0 && canvas.height > 0; }

// The Governor's ladder. The canvas ladder is kept exactly as it was for devices without WebGL2.
const GOV_CANVAS = GOV_LV.map(l => Object.assign({}, l));
const GOV_GPU = [
  { n: 'HIGH', dpr: 2, haze: 1, refract: 1, lens: 1, tilt: 1, bloom: 1, gl: 1, relief: 1, parts: 1 },
  { n: 'FINE', dpr: 1.5, haze: 1, refract: 1, lens: 1, tilt: 1, bloom: 1, gl: 1, relief: 1, parts: 0.7 },
  { n: 'SWIFT', dpr: 1.25, haze: 1, refract: 1, lens: 1, tilt: 1, bloom: 1, gl: 1, relief: 0, parts: 0.45 },
  // LEAN stays on the GPU at phone-sized resolution: an iPhone's WebKit runs HIGH on about 1.3 million pixels, while
  // Safari on a big Mac window fell off every GPU rung above this (5.4 / 3.1 / 2.1 million) and dropped to the canvas.
  { n: 'LEAN', dpr: 1, haze: 0, refract: 0, lens: 0, tilt: 1, bloom: 1, gl: 1, relief: 0, parts: 0.35 },
  { n: 'LOW', dpr: 1, haze: 0, refract: 0, lens: 0, tilt: 0, bloom: 0 },
];
function gpuLadder(on) {
  const src = on ? GOV_GPU : GOV_CANVAS, dprWas = typeof govDpr === 'function' ? govDpr() : 2;
  for (let i = 0; i < GOV_LV.length; i++) { for (const k in GOV_LV[i]) delete GOV_LV[i][k]; Object.assign(GOV_LV[i], src[i]); }
  try { if (govDpr() !== dprWas) resizeCanvas(); govBtnSync(); } catch (e) {}
}

bloomPass = (function (orig) {
  return function () {
    let r;
    if (gpuOn()) {
      try { if (gpu.split ? gpuFrameSplit() : gpuFrame()) { gpuSkyLate(); gpuOverlay(); return; } } catch (e) { gpuLose('frame threw: ' + (e && e.message || e)); }
    }
    gpu.dl = null; r = orig.apply(this, arguments); gpuSkyLate(); return r;
  };
})(bloomPass);

// The sky layer (fog, rain, grade, embers, the herald's !/?) is drawn after the lighting on the
// canvas. With the light laid on in the composite it waits until then, so the night never dims it.
drawSkyLayer = (function (orig) {
  return function () { if (gpu.dl) { gpu.sky = orig; return; } return orig.apply(this, arguments); };
})(drawSkyLayer);
// Fire is light. The wyrm's flame (p9n_wyrm.js) and the embers (p9m_embers.js) are drawn into the composite
// before its one copy back (gpuFire), except while a wyrm breathes under a deferred sky layer (night): the
// night's blue multiply grade would turn the flame grey, so then they are drawn after it, into the cleared GL
// canvas as a premultiplied layer (light keeps alpha at its brightest channel) laid over #game. That second
// copy costs a few ms, so it is kept to the breath.
function gpuFireDue() { return (typeof wfxBreathing === 'function' && wfxBreathing()) || (typeof embAlive === 'function' && embAlive()); }
function gpuFire() { // the flame and the embers, over whatever the default framebuffer holds
  if (typeof wfxBreathing === 'function' && wfxBreathing()) { try { wfxDrawFlames(); } catch (e) { wfx.why = String(e); } }
  if (typeof embAlive === 'function' && embAlive()) { try { embDraw(); } catch (e) { emb.ok = false; } }
  gpu.gl.bindVertexArray(gpu.vao); gpu.gl.disable(gpu.gl.BLEND);
}
function gpuOverlay() {
  if (!gpu.late) return false; gpu.late = false;
  const fl = typeof wfxBreathing === 'function' && wfxBreathing(), em = typeof embAlive === 'function' && embAlive();
  if (!fl && !em) return false;
  const gl = gpu.gl, cw = canvas.width, ch = canvas.height;
  if (gpu.cv.width !== cw || gpu.cv.height !== ch) { gpu.cv.width = cw; gpu.cv.height = ch; }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cw, ch); gl.disable(gl.BLEND);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  if (fl) { try { wfxDrawFlames(); } catch (e) { wfx.why = String(e); } }
  if (em) { try { embDraw(); } catch (e) { emb.ok = false; } }
  gl.bindVertexArray(gpu.vao); gl.disable(gl.BLEND);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(gpu.cv, 0, 0); ctx.restore();
  gpu.over = (gpu.over || 0) + 1;
  return true;
}
function gpuSkyLate() { const g = gpu.sky; gpu.sky = null; if (g) { try { g(); } catch (e) {} } }

(function () {
  try { gpu.ok = gpuMake(); } catch (e) { gpu.ok = false; gpu.why = 'threw'; }
  if (gpu.ok) gpuLadder(true);
  if (gpu.ok) { // a verdict from an earlier session stands; a device the Governor left on the canvas gets one try of the GPU first
    let v = null; try { v = localStorage.getItem(GPU_SPLIT_KEY); } catch (e) {}
    if (v === '1' || v === '0') { gpu.split = v === '1'; gpu.splitSet = true; }
    else { try { govInit(); if (gov.mode === 'auto' && !GOV_LV[gov.lv].gl) { gov.lv = GOV_LV.length - 2; gov.ceil = 0; } } catch (e) {} }
  }
})();
