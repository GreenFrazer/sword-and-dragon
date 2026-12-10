// ======================= SHOCK REFRACTION =======================
// Every big ring (spin, meteor, dragon nova, slams, parry bursts) now bends the picture as it
// expands: the frame is copied once, and an annulus of it is re-drawn magnified about the blast,
// so the world swells like heat or glass, with a bright crest and a cool/warm colour fringe.
const REF_MIN_R = 100, REF_MAX = 4;
var refWaves = [];
// One MediaQueryList, read on change, instead of parsing the query on every frame.
var reducedMQ = null, reducedNow = false;
function refReduced() {
  if (reducedMQ === null) {
    reducedMQ = false;
    try { if (typeof matchMedia === 'function') { reducedMQ = matchMedia('(prefers-reduced-motion: reduce)'); reducedNow = !!reducedMQ.matches; const f = e => { reducedNow = !!e.matches; }; if (reducedMQ.addEventListener) reducedMQ.addEventListener('change', f); else if (reducedMQ.addListener) reducedMQ.addListener(f); } } catch (e) {}
  }
  return reducedNow;
}
// One full-size scratch canvas shared by every post pass (haze, refraction, lens split) instead
// of four: at DPR 2 each full-frame canvas is 12MB of GPU memory, which iPhone Safari counts.
var postCv = null, postCtx = null;
// With a rectangle (device pixels) only that part of the frame is copied: heat haze and refraction read a
// few hundred pixels round a blast, and a full-frame copy each was most of their cost. The rest of the
// scratch is stale, so a pass must only read inside the rectangle it asked for.
function postGrab(rx, ry, rw, rh) {
  if (!postCv) { postCv = document.createElement('canvas'); postCtx = postCv.getContext('2d'); }
  if (!postCtx) return null;
  if (postCv.width !== canvas.width || postCv.height !== canvas.height) { postCv.width = canvas.width; postCv.height = canvas.height; }
  postCtx.setTransform(1, 0, 0, 1, 0, 0); postCtx.globalAlpha = 1;
  if (rw === undefined) { postCtx.globalCompositeOperation = 'copy'; postCtx.drawImage(canvas, 0, 0); }
  else {
    const x = Math.max(0, Math.floor(rx)), y = Math.max(0, Math.floor(ry));
    const w = Math.min(canvas.width, Math.ceil(rx + rw)) - x, h = Math.min(canvas.height, Math.ceil(ry + rh)) - y;
    if (w <= 0 || h <= 0) return null;
    postCtx.globalCompositeOperation = 'source-over'; postCtx.clearRect(x, y, w, h); postCtx.drawImage(canvas, x, y, w, h, x, y, w, h);
  }
  postCtx.globalCompositeOperation = 'source-over';
  return postCv;
}
// the device-pixel box round every ellipse in a list ({x, y, rx, ry} in CSS px), padded
function postBox(list, pad) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const e of list) { x0 = Math.min(x0, e.x - e.rx); x1 = Math.max(x1, e.x + e.rx); y0 = Math.min(y0, e.y - e.ry); y1 = Math.max(y1, e.y + e.ry); }
  const k = canvas.width / W;
  return [(x0 - pad) * k, (y0 - pad) * k, (x1 - x0 + 2 * pad) * k, (y1 - y0 + 2 * pad) * k];
}
function addRefract(x, y, maxR, life, col) {
  if (refReduced() || state === 'title') return;
  if (refWaves.length >= REF_MAX) refWaves.shift();
  const str = Math.min(1.4, 0.55 + maxR / 420);
  refWaves.push({ x, y, maxR, life: Math.max(0.35, life), max: Math.max(0.35, life), str, col: col || '#ffffff' });
}
addRing = (function (orig) {
  return function (x, y, maxR, color, life, w) {
    orig(x, y, maxR, color, life, w);
    if (maxR >= REF_MIN_R && life >= 0.3) { try { addRefract(x, y, maxR, life, color); } catch (e) {} }
  };
})(addRing);
updateFx = (function (orig) {
  return function (dt) { orig(dt); for (const w of refWaves) w.life -= dt; refWaves = refWaves.filter(w => w.life > 0); };
})(updateFx);
startWave = (function (orig) { return function (w) { refWaves.length = 0; return orig(w); }; })(startWave);
function refractPass() {
  if (!refWaves.length || !canvas || !canvas.width || !canvas.height) return;
  const z = baseScale() * (1 + zoomKick), live = [];
  for (const wv of refWaves) {
    const p = 1 - wv.life / wv.max, rad = wv.maxR * (1 - Math.pow(1 - p, 3)) * z, fade = Math.pow(1 - p, 1.4) * wv.str;
    if (rad < 6 || fade < 0.02) continue;
    const s = worldToScreen(wv.x, wv.y - 8), band = Math.max(16, rad * 0.26), rin = Math.max(1, rad - band), rout = rad + band * 0.3, sq = 0.75;
    if (s.x + rout < 0 || s.x - rout > W || s.y + rout * sq < 0 || s.y - rout * sq > H) continue;
    live.push({ wv, fade, rad, s, rin, rout, sq, x: s.x, y: s.y, rx: rout, ry: rout * sq });
  }
  if (!live.length) return;
  // magnifying about the centre only reads pixels nearer the centre, so the rings' own box is enough
  const bx = postBox(live, 4), refCv = postGrab(bx[0], bx[1], bx[2], bx[3]); if (!refCv) return;
  ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  for (const L of live) {
    const { wv, fade, rad, s, rin, rout, sq } = L;
    const k = 1 + 0.085 * fade;
    ctx.save();
    ctx.beginPath(); ctx.ellipse(s.x, s.y, rout, rout * sq, 0, 0, TAU); ctx.ellipse(s.x, s.y, rin, rin * sq, 0, 0, TAU); ctx.clip('evenodd');
    ctx.translate(s.x, s.y); ctx.scale(k, k); ctx.translate(-s.x, -s.y); ctx.imageSmoothingEnabled = true;
    ctx.drawImage(refCv, 0, 0, W, H);
    ctx.restore();
    // crest: bright lip with a cool inner and warm outer fringe
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = Math.max(1.5, 3.5 * fade);
    ctx.globalAlpha = 0.5 * fade; ctx.strokeStyle = '#8fd3ff'; ctx.beginPath(); ctx.ellipse(s.x, s.y, rad - 2, (rad - 2) * sq, 0, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 0.45 * fade; ctx.strokeStyle = '#ffb27a'; ctx.beginPath(); ctx.ellipse(s.x, s.y, rad + 3, (rad + 3) * sq, 0, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 0.35 * fade; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1, 1.6 * fade); ctx.beginPath(); ctx.ellipse(s.x, s.y, rad, rad * sq, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
bloomPass = (function (orig) { return function () { try { refractPass(); } catch (e) {} return orig.apply(this, arguments); }; })(bloomPass);
