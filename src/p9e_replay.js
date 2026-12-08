
// ======================= LAST STAND REPLAY =======================
// The game keeps a rolling flipbook of the last RP_SECS seconds of the hunt (RP_FPS small frames copied from #game,
// with the banner canvas on top, into a reused pool: no per-frame allocation). It records through the Fall too, and
// stops when the game over screen opens. THE FALL tab then opens with #go-replay: the final moments looping on
// #rp-cv, the last RP_SLOW seconds in slow motion, a held last frame stamped with the killer, a tap to pause. SAVE CLIP
// plays it once into a MediaRecorder (mp4 on Safari, webm elsewhere) and shares or downloads the video with a dare.
// It all runs from the wrapped render(), so there is no second animation loop.
const RP_FPS = 12, RP_SECS = 8, RP_W = 320, RP_SLOW = 1.6, RP_SLOWK = 0.35, RP_HOLD = 1.4;
let rp = { pool: [], n: 0, head: 0, acc: 0, w: RP_W, h: 200, frozen: null, t: 0, paused: false, rec: null, recT: 0, last: 0, killer: '' };
function rpReset() { rp.n = 0; rp.head = 0; rp.acc = 0; rp.frozen = null; rp.t = 0; rp.paused = false; const g = $('go-replay'); if (g) g.style.display = 'none'; }
function rpRecording() { return state === 'play' || (state === 'gameover' && typeof fall !== 'undefined' && fall && !fall.shown); }
function rpGrab(dt) {
  if (!rpRecording() || (typeof photoOn !== 'undefined' && photoOn)) return;
  rp.acc += dt; if (rp.acc < 1 / RP_FPS) return; rp.acc = Math.min(rp.acc - 1 / RP_FPS, 1 / RP_FPS);
  const src = $('game'); if (!src || !src.width || typeof document === 'undefined' || !document.createElement) return;
  const h = Math.max(120, Math.min(260, Math.round(RP_W * src.height / Math.max(1, src.width))));
  if (h !== rp.h) { rp.h = h; rp.pool = []; rp.n = 0; rp.head = 0; }
  const max = RP_FPS * RP_SECS;
  let cv = rp.pool[rp.head];
  if (!cv) { cv = document.createElement('canvas'); cv.width = RP_W; cv.height = h; rp.pool[rp.head] = cv; }
  const c = cv.getContext && cv.getContext('2d'); if (!c) return;
  try {
    c.drawImage(src, 0, 0, RP_W, h);
    const bn = $('banner-cv'); if (bn && bn.width && bannerT > 0) c.drawImage(bn, 0, 0, RP_W, h);
  } catch (e) { return; }
  rp.head = (rp.head + 1) % max; rp.n = Math.min(max, rp.n + 1);
}
// oldest first
function rpFrames() { const max = RP_FPS * RP_SECS, out = []; for (let i = 0; i < rp.n; i++) out.push(rp.pool[(rp.head - rp.n + i + max * 2) % max]); return out; }
// the playback timeline: real time for most of it, slow for the last RP_SLOW seconds, then a hold
function rpLen(n) { const fast = Math.max(0, n - RP_SLOW * RP_FPS) / RP_FPS, slow = Math.min(n, RP_SLOW * RP_FPS) / RP_FPS / RP_SLOWK; return fast + slow + RP_HOLD; }
function rpIndex(t, n) {
  const fastN = Math.max(0, n - RP_SLOW * RP_FPS), fastT = fastN / RP_FPS;
  if (t < fastT) return { i: Math.floor(t * RP_FPS), slow: false, hold: false };
  const s = (t - fastT) * RP_SLOWK * RP_FPS + fastN;
  if (s < n) return { i: Math.floor(s), slow: true, hold: false };
  return { i: n - 1, slow: true, hold: true };
}
function rpEnsure() {
  let el = $('go-replay'); if (el) return el;
  const pane = $('go-pane-fall'); if (!pane || !pane.insertBefore || typeof document === 'undefined') return null;
  el = document.createElement('figure'); el.id = 'go-replay';
  el.innerHTML = `<div class="rp-k"><i></i>YOUR LAST STAND<span id="rp-tip">tap to pause</span><button class="rp-save" id="rp-save">🎬 SAVE CLIP</button></div><canvas id="rp-cv" width="640" height="400" aria-label="Replay of your last moments"></canvas>
    <div class="rp-dock"><span id="rp-msg"></span></div>`;
  pane.insertBefore(el, pane.firstChild);
  const cv = $('rp-cv'); if (cv) cv.onclick = () => { if (rp.rec) return; rp.paused = !rp.paused; uiTone(rp.paused ? 400 : 600); const tp = $('rp-tip'); if (tp) tp.textContent = rp.paused ? 'paused · tap to play' : 'tap to pause'; };
  const sv = $('rp-save'); if (sv) sv.onclick = () => rpRecord();
  return el;
}
function rpShow() {
  rp.frozen = rpFrames(); rp.t = 0; rp.paused = false;
  const el = rpEnsure(); if (!el) return;
  if (rp.frozen.length < RP_FPS * 1.5) { el.style.display = 'none'; return; }
  el.style.display = '';
  const L = typeof fall !== 'undefined' && fall && fall.last ? fall.last.n : '';
  rp.killer = L || 'the hunt';
  const cv = $('rp-cv'); if (cv) { cv.width = 640; cv.height = Math.round(640 * rp.h / RP_W); }
  const sv = $('rp-save'); if (sv) sv.style.display = rpCanRecord() ? '' : 'none';
  const m = $('rp-msg'); if (m) m.textContent = '';
  rp.last = 0;
}
function rpDraw(dt) {
  if (!rp.frozen || !rp.frozen.length || state !== 'gameover') return;
  const cv = $('rp-cv'), c = cv && cv.getContext ? cv.getContext('2d') : null; if (!c) return;
  const n = rp.frozen.length, len = rpLen(n);
  if (!rp.paused) rp.t += dt;
  if (rp.t >= len) { rp.t = 0; if (rp.rec) { rpStop(); } }
  const p = rpIndex(rp.t, n), f = rp.frozen[Math.max(0, Math.min(n - 1, p.i))], w = cv.width, h = cv.height;
  c.imageSmoothingEnabled = true; c.drawImage(f, 0, 0, w, h);
  // grade: the slow-motion tail drains to blood and ash
  if (p.slow) { const k = p.hold ? 1 : Math.min(1, (rp.t - (len - RP_HOLD - RP_SLOW / RP_SLOWK)) / (RP_SLOW / RP_SLOWK)); c.fillStyle = `rgba(60,0,0,${0.12 + k * 0.22})`; c.fillRect(0, 0, w, h); }
  const v = c.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, p.hold ? 'rgba(30,0,0,0.8)' : 'rgba(0,0,0,0.55)'); c.fillStyle = v; c.fillRect(0, 0, w, h);
  const bar = Math.round(h * 0.08); c.fillStyle = '#000'; c.fillRect(0, 0, w, bar); c.fillRect(0, h - bar, w, bar);
  c.textBaseline = 'middle'; c.font = `700 ${Math.round(bar * 0.42)}px Georgia, serif`;
  const blink = Math.floor(time * 2) % 2 === 0;
  c.fillStyle = blink ? '#ff3b3b' : '#7a1010'; c.beginPath(); c.arc(bar * 0.6, bar / 2, bar * 0.16, 0, TAU); c.fill();
  c.fillStyle = '#f3e3c0'; c.textAlign = 'left'; c.fillText(rp.rec ? 'REC  ·  LAST STAND' : 'REPLAY  ·  LAST STAND', bar * 0.95, bar / 2);
  c.textAlign = 'right'; c.fillStyle = '#cbbfae';
  const left = Math.max(0, (n - 1 - p.i) / RP_FPS);
  c.fillText(p.hold ? 'THE FALL' : p.slow ? 'SLOW MOTION' : `−${left.toFixed(1)}s`, w - bar * 0.5, bar / 2);
  c.textAlign = 'center'; c.fillStyle = '#ffd76a'; c.font = `italic ${Math.round(bar * 0.46)}px Georgia, serif`;
  c.fillText(`Sword & Dragon · Wave ${wave}`, w / 2, h - bar / 2);
  if (p.hold) {
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(0, h * 0.36, w, h * 0.28);
    c.fillStyle = '#ff6b6b'; c.font = `700 ${Math.round(h * 0.08)}px Georgia, serif`; c.fillText('F A L L E N', w / 2, h * 0.45);
    c.fillStyle = '#f3e3c0'; c.font = `italic ${Math.round(h * 0.05)}px Georgia, serif`; c.fillText(`by ${rp.killer}`, w / 2, h * 0.56);
  }
  // progress
  c.fillStyle = 'rgba(255,215,106,0.85)'; c.fillRect(0, h - 3, w * Math.min(1, rp.t / len), 3);
  if (rp.rec) { const m = $('rp-msg'); if (m) m.textContent = `● recording… ${Math.max(0, Math.ceil(len - rp.t))}s`; }
}
function rpMime() {
  if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
  for (const t of ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']) if (MediaRecorder.isTypeSupported(t)) return t;
  return '';
}
function rpCanRecord() { const cv = $('rp-cv'); return !!(cv && cv.captureStream && rpMime()); }
function rpRecord() {
  if (rp.rec || !rpCanRecord()) return;
  const cv = $('rp-cv'), mime = rpMime();
  let rec; try { rec = new MediaRecorder(cv.captureStream(30), { mimeType: mime, videoBitsPerSecond: 3e6 }); } catch (e) { const m = $('rp-msg'); if (m) m.textContent = 'This browser cannot record the clip.'; return; }
  const parts = []; rec.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
  rec.onstop = () => rpDeliver(new Blob(parts, { type: mime.split(';')[0] }), mime);
  rp.rec = rec; rp.t = 0; rp.paused = false; rec.start(250); initAudio(); sfx('block');
  const sv = $('rp-save'); if (sv) sv.disabled = true;
}
function rpStop() { const r = rp.rec; rp.rec = null; try { if (r && r.state !== 'inactive') r.stop(); } catch (e) {} const sv = $('rp-save'); if (sv) sv.disabled = false; }
async function rpDeliver(blob, mime) {
  const m = $('rp-msg'), ext = /mp4/.test(mime) ? 'mp4' : 'webm', name = `sword-and-dragon-last-stand-wave-${wave}.${ext}`;
  const dare = `My last stand in Sword & Dragon: wave ${wave}, slain by ${rp.killer}. Can you go further?`;
  const url = /^https?:/.test(location.protocol) ? location.origin + location.pathname : 'https://greenfrazer.github.io/sword-and-dragon/';
  try {
    if (typeof File === 'function' && navigator.canShare) {
      const f = new File([blob], name, { type: blob.type });
      if (navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: 'Sword & Dragon', text: dare + ' ' + url }); if (m) m.textContent = '✔ Clip shared'; return; }
    }
  } catch (e) { if (e && e.name === 'AbortError') { if (m) m.textContent = ''; return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  if (m) m.textContent = '✔ Clip saved';
}
render = (function (orig) {
  return function () {
    const r = orig.apply(this, arguments);
    const now = time, dt = Math.max(0, Math.min(0.1, now - (rp.last || now))); rp.last = now;
    rpGrab(dt); rpDraw(dt);
    return r;
  };
})(render);
resetGame = (function (orig) { return function () { rpStop(); rpReset(); return orig.apply(this, arguments); }; })(resetGame);
endFall = (function (orig) {
  return function () {
    const was = typeof fall !== 'undefined' && fall && !fall.shown;
    const r = orig.apply(this, arguments);
    if (was && state === 'gameover') { try { rpShow(); } catch (e) {} }
    return r;
  };
})(endFall);
