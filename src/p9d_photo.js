
// ======================= PHOTO MODE =======================
// From the war tent (#photo-btn): the world stays frozen, every panel goes, and the camera is the player's. Drag to
// frame, pinch / wheel / ± to zoom, pick a grade (PH_GRADES, previewed as a CSS filter on #game and baked into the
// picture with the same colour matrices), toggle the gilded frame and caption, and CAPTURE: the frame is composed on
// its own canvas and shared as a PNG (share sheet on phones, a download elsewhere). Esc or ✕ goes back to the tent.
// #cam-btn beside it switches the Battle Camera (p9a_camera.js) between AUTO and FIXED (meta.camAuto).
var photoOn = false;
let photo = { cx: 0, cy: 0, z: 1, g: 0, frame: true, pts: {}, pinch: 0 };
const PH_GRADES = [
  { n: 'TRUE', f: [] },
  { n: 'ILLUMINATED', f: [['saturate', 1.35], ['contrast', 1.12], ['brightness', 1.04]], vig: 0.45 },
  { n: 'NOIR', f: [['grayscale', 1], ['contrast', 1.35], ['brightness', 0.95]], vig: 0.6 },
  { n: 'EMBER', f: [['sepia', 0.55], ['saturate', 1.7], ['contrast', 1.1]], vig: 0.5 },
  { n: 'FROST', f: [['saturate', 0.55], ['hue-rotate', 18], ['brightness', 1.1], ['contrast', 1.05]], vig: 0.3 },
  { n: 'TAPESTRY', f: [['sepia', 0.85], ['contrast', 0.9], ['brightness', 1.06]], vig: 0.55 }
];
const PH_ZMIN = 0.55, PH_ZMAX = 2.2;
function phCss(g) { return g.f.map(([k, v]) => k === 'hue-rotate' ? `hue-rotate(${v}deg)` : `${k}(${v})`).join(' ') || 'none'; }
// the CSS filter functions as 3x4 colour matrices (Filter Effects spec), composed so the capture matches the preview
function phMatrix(g) {
  let M = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
  const mul = (A) => { const R = []; for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) R[r * 4 + c] = A[r * 4] * M[c] + A[r * 4 + 1] * M[4 + c] + A[r * 4 + 2] * M[8 + c]; R[r * 4 + 3] = A[r * 4] * M[3] + A[r * 4 + 1] * M[7] + A[r * 4 + 2] * M[11] + A[r * 4 + 3]; } M = R; };
  for (const [k, v] of g.f) {
    if (k === 'saturate' || k === 'grayscale') { const s = k === 'saturate' ? v : 1 - v; mul([0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s, 0, 0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s, 0, 0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s, 0]); }
    else if (k === 'sepia') { const a = 1 - v; mul([0.393 + 0.607 * a, 0.769 - 0.769 * a, 0.189 - 0.189 * a, 0, 0.349 - 0.349 * a, 0.686 + 0.314 * a, 0.168 - 0.168 * a, 0, 0.272 - 0.272 * a, 0.534 - 0.534 * a, 0.131 + 0.869 * a, 0]); }
    else if (k === 'contrast') mul([v, 0, 0, 0.5 - 0.5 * v, 0, v, 0, 0.5 - 0.5 * v, 0, 0, v, 0.5 - 0.5 * v]);
    else if (k === 'brightness') mul([v, 0, 0, 0, 0, v, 0, 0, 0, 0, v, 0]);
    else if (k === 'hue-rotate') { const a = v * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); mul([0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928, 0, 0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283, 0, 0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072, 0]); }
  }
  return M;
}
function photoEnsure() {
  let ui = $('photo-ui'); if (ui) return ui;
  if (typeof document === 'undefined' || !document.body || !document.body.appendChild) return null;
  ui = document.createElement('div'); ui.id = 'photo-ui';
  ui.innerHTML = `<div class="ph-catch" id="ph-catch"></div><div class="ph-vig" id="ph-vig"></div><div class="ph-frame" id="ph-frame"><b></b><span id="ph-cap"></span></div><div class="ph-flash" id="ph-flash"></div>
    <div class="ph-top"><div class="ph-t"><b>📷 PHOTO MODE</b><span>Drag to frame · pinch or ± to zoom</span></div><button class="ph-x" id="ph-x" aria-label="Leave photo mode">✕</button></div>
    <div class="ph-bot"><div class="ph-gr" id="ph-gr"></div>
      <div class="ph-row"><button class="ph-b" id="ph-zo" aria-label="Zoom out">−</button><button class="ph-b" id="ph-zi" aria-label="Zoom in">+</button><button class="ph-b ph-fr" id="ph-fb">FRAME</button><button class="ph-snap" id="ph-snap" aria-label="Capture">◉</button></div></div>`;
  document.body.appendChild(ui);
  const c = $('ph-catch');
  c.addEventListener('pointerdown', e => { photo.pts[e.pointerId] = { x: e.clientX, y: e.clientY }; if (c.setPointerCapture) try { c.setPointerCapture(e.pointerId); } catch (_) {} photo.pinch = 0; });
  c.addEventListener('pointermove', e => {
    const p = photo.pts[e.pointerId]; if (!p) return;
    const ids = Object.keys(photo.pts);
    if (ids.length >= 2) {
      const [a, b] = ids.map(k => photo.pts[k]); const d0 = Math.hypot(a.x - b.x, a.y - b.y);
      p.x = e.clientX; p.y = e.clientY; const d1 = Math.hypot(a.x - b.x, a.y - b.y);
      if (d0 > 10) photoZoom(d1 / d0);
      return;
    }
    const z = baseScale(); photo.cx -= (e.clientX - p.x) / z; photo.cy -= (e.clientY - p.y) / z; p.x = e.clientX; p.y = e.clientY;
  });
  const up = e => { delete photo.pts[e.pointerId]; };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  c.addEventListener('wheel', e => { e.preventDefault(); photoZoom(e.deltaY < 0 ? 1.08 : 1 / 1.08); }, { passive: false });
  $('ph-x').onclick = () => photoExit();
  $('ph-zi').onclick = () => photoZoom(1.15); $('ph-zo').onclick = () => photoZoom(1 / 1.15);
  $('ph-fb').onclick = () => { photo.frame = !photo.frame; photoSync(); uiTone(photo.frame ? 640 : 420); };
  $('ph-snap').onclick = () => photoCapture();
  return ui;
}
function photoZoom(k) { photo.z = Math.max(PH_ZMIN, Math.min(PH_ZMAX, photo.z * k)); }
function photoCaption() {
  const who = typeof balladTitle === 'function' && balladTitle() ? balladTitle() : 'A hero of the line';
  return `${who} · Wave ${wave} · ${biome && biome.name ? biome.name : ''}`;
}
function photoSync() {
  const g = PH_GRADES[photo.g], cv = $('game');
  if (cv && cv.style) cv.style.filter = photoOn ? phCss(g) : '';
  const v = $('ph-vig'); if (v) v.style.opacity = photoOn ? String(g.vig || 0) : '0';
  const fr = $('ph-frame'); if (fr) fr.style.display = photo.frame ? '' : 'none';
  const fb = $('ph-fb'); if (fb && fb.classList && fb.classList.toggle) fb.classList.toggle('on', photo.frame);
  const cap = $('ph-cap'); if (cap) cap.textContent = photoCaption();
  const gr = $('ph-gr');
  if (gr) { gr.innerHTML = PH_GRADES.map((q, i) => `<button class="ph-g${i === photo.g ? ' on' : ''}" data-i="${i}">${q.n}</button>`).join(''); gr.querySelectorAll('button').forEach(b => { b.onclick = () => { photo.g = +b.dataset.i; uiTone(480 + photo.g * 60); photoSync(); }; }); }
}
function photoEnter() {
  if (state !== 'paused' || photoOn) return;
  const ui = photoEnsure(); if (!ui) return;
  photoOn = true; photo.cx = camCX(); photo.cy = camCY(); photo.z = camZ; photo.pts = {};
  $('pause-modal').style.display = 'none';
  if (document.body && document.body.classList) document.body.classList.add('photo');
  ui.style.display = 'block'; photoSync(); sfx('block');
}
function photoExit() {
  if (!photoOn) return;
  photoOn = false;
  if (document.body && document.body.classList) document.body.classList.remove('photo');
  const ui = $('photo-ui'); if (ui) ui.style.display = 'none';
  photoSync();
  camZ = photo.z; // the Battle Camera eases back from where the photographer left it
  if (state === 'paused') $('pause-modal').style.display = 'flex';
  uiTone(400);
}
// the hand-held camera: called by updateCamera() while photoOn
function photoCamera(dt) {
  photo.cx = Math.max(-200, Math.min(WORLD_W + 200, photo.cx)); photo.cy = Math.max(-200, Math.min(WORLD_H + 200, photo.cy));
  camZ += (photo.z - camZ) * (1 - Math.pow(0.001, dt));
  cam.x = photo.cx - W / baseScale() / 2; cam.y = photo.cy - H / baseScale() / 2;
}
// compose the picture: the frame as graded, the vignette, and the gilded frame with its caption
function photoCompose() {
  const src = $('game'); if (!src || !src.width || typeof document === 'undefined') return null;
  const k = Math.min(1, 2400 / src.width), w = Math.round(src.width * k), h = Math.round(src.height * k);
  const out = document.createElement('canvas'); out.width = w; out.height = h; const c = out.getContext('2d'); if (!c) return null;
  c.drawImage(src, 0, 0, w, h);
  const g = PH_GRADES[photo.g];
  if (g.f.length && c.getImageData) {
    const M = phMatrix(g), img = c.getImageData(0, 0, w, h), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255;
      d[i] = 255 * (M[0] * r + M[1] * gg + M[2] * b + M[3]); d[i + 1] = 255 * (M[4] * r + M[5] * gg + M[6] * b + M[7]); d[i + 2] = 255 * (M[8] * r + M[9] * gg + M[10] * b + M[11]);
    }
    c.putImageData(img, 0, 0);
  }
  if (g.vig) { const v = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.hypot(w, h) * 0.55); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${g.vig})`); c.fillStyle = v; c.fillRect(0, 0, w, h); }
  if (photo.frame) {
    const u = Math.max(2, Math.round(Math.min(w, h) / 200)), m = u * 6;
    c.strokeStyle = '#d9a441'; c.lineWidth = u * 1.6; c.strokeRect(m, m, w - 2 * m, h - 2 * m);
    c.strokeStyle = 'rgba(255,230,170,0.55)'; c.lineWidth = u * 0.6; c.strokeRect(m + u * 3, m + u * 3, w - 2 * m - u * 6, h - 2 * m - u * 6);
    for (const [x, y] of [[m, m], [w - m, m], [m, h - m], [w - m, h - m]]) { c.fillStyle = '#ffd76a'; c.beginPath(); c.moveTo(x, y - u * 4); c.lineTo(x + u * 4, y); c.lineTo(x, y + u * 4); c.lineTo(x - u * 4, y); c.closePath(); c.fill(); }
    let fs = Math.max(12, Math.round(h / 34)); const cap = photoCaption();
    // a tall phone shot is narrow: shrink the caption until the plate fits inside the frame
    c.font = `italic ${fs}px Georgia, serif`; { const cw0 = c.measureText(cap).width || 0, room = w - 2 * m - u * 12; if (cw0 + fs * 2.4 > room) fs = Math.max(10, Math.floor(fs * room / (cw0 + fs * 2.4))); }
    c.font = `600 ${fs}px Georgia, serif`; const tw = Math.max(c.measureText(cap).width, fs * 9) + fs * 2.4, th = fs * 2.7, cx = w / 2, cy = h - m - th * 0.62;
    const bg = c.createLinearGradient(0, cy - th / 2, 0, cy + th / 2); bg.addColorStop(0, 'rgba(30,14,8,0.92)'); bg.addColorStop(1, 'rgba(10,5,3,0.92)');
    c.fillStyle = bg; c.fillRect(cx - tw / 2, cy - th / 2, tw, th); c.strokeStyle = '#d9a441'; c.lineWidth = u; c.strokeRect(cx - tw / 2, cy - th / 2, tw, th);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#ffd76a'; c.font = `700 ${Math.round(fs * 0.62)}px Georgia, serif`; c.fillText('S W O R D   &   D R A G O N', cx, cy - fs * 0.52);
    c.fillStyle = '#f3e3c0'; c.font = `italic ${fs}px Georgia, serif`; c.fillText(cap, cx, cy + fs * 0.42);
  }
  return out;
}
function photoCapture() {
  const fl = $('ph-flash'); if (fl && fl.classList) { fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go'); }
  sfx('block'); uiTone(1200, 0.06, 0.05);
  let out; try { out = photoCompose(); } catch (e) { out = null; }
  if (!out || !out.toBlob) return;
  out.toBlob(async blob => {
    if (!blob) return;
    const name = `sword-and-dragon-wave-${wave}.png`;
    try {
      if (typeof File === 'function' && navigator.canShare) {
        const f = new File([blob], name, { type: 'image/png' });
        if (navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: 'Sword & Dragon', text: photoCaption() }); return; }
      }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }, 'image/png');
}
function camBtnSync() { const b = $('cam-btn'); if (b) b.textContent = camAuto() ? '🎥 CAMERA · AUTO' : '🎥 CAMERA · FIXED'; }
(function photoBind() {
  if (typeof document === 'undefined') return;
  const pb = $('photo-btn'); if (pb) pb.onclick = () => { initAudio(); photoEnter(); };
  const cb = $('cam-btn'); if (cb) cb.onclick = () => { meta.camAuto = !camAuto(); saveMeta(); camBtnSync(); uiTone(camAuto() ? 640 : 420); };
  camBtnSync();
})();
if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('keydown', e => {
  if (!photoOn) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); e.stopImmediatePropagation(); photoExit(); return; }
  if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); photoCapture(); }
  else if (e.code === 'Equal' || e.code === 'NumpadAdd') photoZoom(1.15);
  else if (e.code === 'Minus' || e.code === 'NumpadSubtract') photoZoom(1 / 1.15);
  else if (/^Arrow/.test(e.code)) { const s = 60 / baseScale(); if (e.code === 'ArrowLeft') photo.cx -= s; if (e.code === 'ArrowRight') photo.cx += s; if (e.code === 'ArrowUp') photo.cy -= s; if (e.code === 'ArrowDown') photo.cy += s; }
  e.stopImmediatePropagation();
}, true);
// leaving the pause any other way (resume, quit) always leaves photo mode
togglePause = (function (orig) { return function () { if (photoOn) photoExit(); return orig.apply(this, arguments); }; })(togglePause);
