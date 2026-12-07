
// ======================= HOUSE HERALDRY =======================
// Every line of heroes bears a coat of arms of the player's making: a field tincture, a charge and a metal. It is
// painted on the hero's cape (the charge shows on its back when walking away) and on the face of the shield, and the
// Muster carries a COAT OF ARMS button that opens the herald's table (#arms-ov). meta.arms = {f, c, m} (indices into
// ARMS_FIELDS / ARMS_CHARGES / ARMS_METALS) or null for the old plain cape. Carried by metaCode()/loadCode().
const ARMS_FIELDS = [
  { n: 'Gules', c: '#a61e1e' }, { n: 'Azure', c: '#1f4f9e' }, { n: 'Vert', c: '#2b7a3b' },
  { n: 'Purpure', c: '#5f3dc4' }, { n: 'Sable', c: '#2a2a33' }, { n: 'Tenné', c: '#b8571a' }
];
const ARMS_METALS = [{ n: 'Or', c: '#f2c94c' }, { n: 'Argent', c: '#e9ecef' }];
const ARMS_CHARGES = [
  { id: 'wyrm', n: 'Wyrm' }, { id: 'star', n: 'Mullet' }, { id: 'cross', n: 'Cross' }, { id: 'crescent', n: 'Crescent' },
  { id: 'flame', n: 'Flame' }, { id: 'tower', n: 'Tower' }, { id: 'sword', n: 'Sword' }, { id: 'sun', n: 'Sun' }
];
function armsOf() {
  const a = typeof meta !== 'undefined' && meta ? meta.arms : null;
  if (!a) return null;
  return { f: ARMS_FIELDS[a.f] || ARMS_FIELDS[0], c: (ARMS_CHARGES[a.c] || ARMS_CHARGES[0]).id, m: ARMS_METALS[a.m] || ARMS_METALS[0] };
}
function armsCape() { const a = armsOf(); return a ? a.f.c : null; }
function armsClean(a) {
  if (!a || typeof a !== 'object') return null;
  const i = (v, n) => Math.max(0, Math.min(n - 1, Math.floor(Number(v)) || 0));
  return { f: i(a.f, ARMS_FIELDS.length), c: i(a.c, ARMS_CHARGES.length), m: i(a.m, ARMS_METALS.length) };
}
// a charge centred on (0,0), s = half its height, on any 2D context
function drawCharge(c, k, s, col, edge) {
  c.save(); c.fillStyle = col; c.strokeStyle = edge || 'rgba(0,0,0,0.45)'; c.lineWidth = Math.max(0.6, s * 0.09); c.lineJoin = 'round';
  c.beginPath();
  if (k === 'star') { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? s * 0.42 : s; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); }
  else if (k === 'cross') { const t = s * 0.3; c.rect(-t, -s, t * 2, s * 2); c.rect(-s * 0.78, -s * 0.38, s * 1.56, t * 2); }
  else if (k === 'crescent') { c.arc(0, 0, s * 0.9, 0.25 * Math.PI, 1.75 * Math.PI, false); c.arc(s * 0.32, -s * 0.12, s * 0.7, 1.68 * Math.PI, 0.32 * Math.PI, true); c.closePath(); }
  else if (k === 'flame') { c.moveTo(0, -s); c.bezierCurveTo(s * 0.55, -s * 0.35, s * 0.85, s * 0.2, s * 0.55, s * 0.7); c.quadraticCurveTo(0, s * 1.05, -s * 0.55, s * 0.7); c.bezierCurveTo(-s * 0.9, s * 0.15, -s * 0.2, -s * 0.2, -s * 0.15, -s * 0.55); c.quadraticCurveTo(-s * 0.02, -s * 0.2, s * 0.08, -s * 0.2); c.quadraticCurveTo(s * 0.15, -s * 0.6, 0, -s); c.closePath(); }
  else if (k === 'tower') { const w = s * 0.62; c.moveTo(-w, s); c.lineTo(-w, -s * 0.55); for (let i = 0; i < 3; i++) { const x0 = -w + i * w * 0.84; c.lineTo(x0, -s); c.lineTo(x0 + w * 0.42, -s); c.lineTo(x0 + w * 0.42, -s * 0.55); c.lineTo(x0 + w * 0.84, -s * 0.55); } c.lineTo(w, -s); c.lineTo(w, s); c.closePath(); }
  else if (k === 'sword') { const t = s * 0.13; c.moveTo(0, -s); c.lineTo(t * 1.4, -s * 0.78); c.lineTo(t, s * 0.35); c.lineTo(s * 0.48, s * 0.35); c.lineTo(s * 0.48, s * 0.5); c.lineTo(t, s * 0.5); c.lineTo(t, s * 0.86); c.lineTo(t * 1.8, s); c.lineTo(-t * 1.8, s); c.lineTo(-t, s * 0.86); c.lineTo(-t, s * 0.5); c.lineTo(-s * 0.48, s * 0.5); c.lineTo(-s * 0.48, s * 0.35); c.lineTo(-t, s * 0.35); c.lineTo(-t * 1.4, -s * 0.78); c.closePath(); }
  else if (k === 'sun') { for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, r = i % 2 ? s * 0.62 : s; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); }
  else { // wyrm: a rampant dragon's head and neck in profile
    c.moveTo(-s * 0.55, s); c.quadraticCurveTo(-s * 0.7, s * 0.1, -s * 0.2, -s * 0.35); c.lineTo(-s * 0.35, -s * 0.95); c.lineTo(0, -s * 0.5);
    c.lineTo(s * 0.25, -s * 0.62); c.lineTo(s * 0.95, -s * 0.38); c.lineTo(s * 0.55, -s * 0.18); c.lineTo(s * 0.85, -s * 0.02); c.lineTo(s * 0.2, s * 0.02);
    c.quadraticCurveTo(-s * 0.1, s * 0.35, s * 0.15, s); c.closePath();
  }
  c.fill(); if (s > 4) c.stroke(); c.restore();
}
// the shield face: tempering still shows on the rim; the arms fill the field inside it
drawHeroShield = (function (orig) {
  return function (x, y, aim, flashing) {
    orig.apply(this, arguments);
    const a = armsOf(); if (!a || flashing) return;
    const l = shieldLvl(), r = (11 + l) * 0.74;
    ctx.save(); ctx.translate(x + Math.cos(aim) * 6, y + Math.sin(aim) * 4);
    ctx.fillStyle = figGrad('shield', a.f.c); ctx.beginPath();
    if (l >= 3) { ctx.moveTo(-r, -r * 0.9); ctx.lineTo(r, -r * 0.9); ctx.lineTo(r * 0.9, r * 0.2); ctx.quadraticCurveTo(0, r * 1.3, -r * 0.9, r * 0.2); ctx.closePath(); }
    else ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    drawCharge(ctx, a.c, r * 0.62, a.m.c, 'rgba(0,0,0,0.35)');
    ctx.restore();
  };
})(drawHeroShield);
// the charge on the back of the cape (called by drawHumanoid when the hero walks away from the camera)
function armsBack(sway) {
  const a = armsOf(); if (!a) return;
  ctx.save(); ctx.translate(sway * 0.4, -21); ctx.globalAlpha = 0.92; drawCharge(ctx, a.c, 6.2, a.m.c, 'rgba(0,0,0,0.3)'); ctx.restore();
}
// a heater shield blazoned with the arms (or a plain one), for the herald's table and the Muster button
function armsShieldPaint(cv, ar) {
  const c = cv && cv.getContext ? cv.getContext('2d') : null; if (!c) return;
  const w = cv.width, h = cv.height, a = ar === undefined ? armsOf() : ar, s = Math.min(w, h) * 0.46;
  c.clearRect(0, 0, w, h); c.save(); c.translate(w / 2, h / 2 - s * 0.05);
  const path = () => { c.beginPath(); c.moveTo(-s * 0.82, -s * 0.86); c.lineTo(s * 0.82, -s * 0.86); c.lineTo(s * 0.8, s * 0.05); c.quadraticCurveTo(s * 0.7, s * 0.72, 0, s * 1.02); c.quadraticCurveTo(-s * 0.7, s * 0.72, -s * 0.8, s * 0.05); c.closePath(); };
  path(); c.fillStyle = '#1a1210'; c.save(); c.translate(0, s * 0.05); c.fill(); c.restore();
  path(); const g = c.createLinearGradient(-s, -s, s, s), fc = a ? a.f.c : '#6b5a4a';
  g.addColorStop(0, cShade(fc, 0.35)); g.addColorStop(0.55, fc); g.addColorStop(1, cShade(fc, -0.45)); c.fillStyle = g; c.fill();
  c.lineWidth = Math.max(2, s * 0.09); c.strokeStyle = '#d9a441'; c.stroke();
  c.lineWidth = Math.max(1, s * 0.025); c.strokeStyle = 'rgba(255,240,200,0.55)'; c.save(); c.scale(0.86, 0.86); path(); c.stroke(); c.restore();
  if (a) drawCharge(c, a.c, s * 0.5, a.m.c, 'rgba(0,0,0,0.4)');
  else { c.fillStyle = 'rgba(255,235,200,0.5)'; c.font = `bold ${Math.round(s * 0.7)}px Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', 0, s * 0.02); }
  const sh = c.createLinearGradient(-s, -s, s * 0.3, s * 0.2); sh.addColorStop(0, 'rgba(255,255,255,0.22)'); sh.addColorStop(0.5, 'rgba(255,255,255,0)');
  path(); c.fillStyle = sh; c.fill(); c.restore();
}
function armsBlazon(a) { a = a || armsOf(); if (!a) return 'No arms yet: a plain cape'; const ch = ARMS_CHARGES.find(q => q.id === a.c); return `${a.f.n}, a ${ch.n} ${a.m.n}`; }
// ---------- the herald's table ----------
let armsDraft = null;
function armsEnsure() {
  let ov = $('arms-ov'); if (ov || typeof document === 'undefined' || !document.body || !document.body.appendChild) return ov;
  ov = document.createElement('div'); ov.id = 'arms-ov'; ov.className = 'modal';
  document.body.appendChild(ov); return ov;
}
function openArms() {
  const ov = armsEnsure(); if (!ov) return;
  armsDraft = Object.assign({ f: 0, c: 0, m: 0 }, meta.arms || { f: meta.hero === 'f' ? 3 : 0, c: 0, m: 0 });
  ov.style.display = 'flex'; armsRender(); sfx('block');
}
function closeArms(save) {
  const ov = $('arms-ov'); if (ov) ov.style.display = 'none';
  if (save) { meta.arms = armsClean(armsDraft); saveMeta(); sfx('legend'); }
  if (typeof renderMenu === 'function' && state === 'title') renderMenu();
}
function armsRender() {
  const ov = $('arms-ov'); if (!ov || !armsDraft) return;
  const d = armsDraft, full = { f: ARMS_FIELDS[d.f], c: ARMS_CHARGES[d.c].id, m: ARMS_METALS[d.m] };
  const sw = (list, key) => list.map((t, i) => `<button class="ar-sw${d[key] === i ? ' on' : ''}" data-k="${key}" data-i="${i}" style="--sw:${t.c}" aria-label="${t.n}"><i></i><span>${t.n}</span></button>`).join('');
  const ch = ARMS_CHARGES.map((q, i) => `<button class="ar-ch${d.c === i ? ' on' : ''}" data-k="c" data-i="${i}" aria-label="${q.n}"><canvas width="56" height="56" data-ch="${q.id}"></canvas><span>${q.n}</span></button>`).join('');
  ov.innerHTML = `<div class="ar-wrap"><div class="ar-kick">THE HERALD'S TABLE</div><h2>ARMS OF YOUR HOUSE</h2>
    <div class="ar-main"><div class="ar-prev"><canvas id="ar-cv" width="240" height="260"></canvas><div class="ar-bl">${armsBlazon(full)}</div><div class="ar-note">Borne on your cape and shield by every hero of the line</div></div>
    <div class="ar-pick"><div class="ar-h">FIELD</div><div class="ar-row">${sw(ARMS_FIELDS, 'f')}</div>
      <div class="ar-h">CHARGE</div><div class="ar-row ar-chs">${ch}</div>
      <div class="ar-h">METAL</div><div class="ar-row">${sw(ARMS_METALS, 'm')}</div></div></div>
    <div class="ar-dock"><button class="btn-restart" id="ar-ok">⚜ BEAR THESE ARMS</button><button class="mm-btn" id="ar-plain">A PLAIN CAPE</button><button class="mm-btn" id="ar-x">CANCEL</button></div></div>`;
  armsShieldPaint($('ar-cv'), full);
  ov.querySelectorAll('canvas[data-ch]').forEach(cv => { const c = cv.getContext('2d'); c.clearRect(0, 0, 56, 56); c.save(); c.translate(28, 28); drawCharge(c, cv.dataset.ch, 19, full.m.c, 'rgba(0,0,0,0.5)'); c.restore(); });
  ov.querySelectorAll('button[data-k]').forEach(b => { b.onclick = () => { armsDraft[b.dataset.k] = +b.dataset.i; uiTone(520 + (+b.dataset.i) * 40); armsRender(); }; });
  const ok = $('ar-ok'), pl = $('ar-plain'), x = $('ar-x');
  if (ok) ok.onclick = () => closeArms(true);
  if (pl) pl.onclick = () => { meta.arms = null; saveMeta(); closeArms(false); };
  if (x) x.onclick = () => closeArms(false);
}
if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('keydown', e => {
  const ov = typeof document !== 'undefined' ? $('arms-ov') : null; if (!ov || ov.style.display !== 'flex') return;
  if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closeArms(false); }
  else if (e.code === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); closeArms(true); }
  else e.stopImmediatePropagation();
}, true);
// the Muster gets the COAT OF ARMS button beside the hero switch
musterHtml = (function (orig) {
  return function () {
    const h = orig.apply(this, arguments);
    return h.replace('<span>HERO</span></div>', `<span>HERO</span></div><button class="ms-arms" id="ms-arms" aria-label="Coat of arms"><canvas id="ms-arms-cv" width="44" height="48"></canvas><b>${meta.arms ? 'YOUR ARMS' : 'TAKE ARMS'}</b><small>${armsBlazon()}</small></button>`);
  };
})(musterHtml);
bindMuster = (function (orig) {
  return function (p) {
    orig.apply(this, arguments);
    const b = $('ms-arms'); if (b) b.onclick = () => { initAudio(); openArms(); };
    armsShieldPaint($('ms-arms-cv'));
  };
})(bindMuster);
loadCode = (function (orig) {
  return function (str) {
    const ok = orig.apply(this, arguments);
    if (ok) { try { const o = JSON.parse(atob((str || '').trim())); meta.arms = armsClean(o && o.m && o.m.arms); saveMeta(); } catch (e) {} }
    return ok;
  };
})(loadCode);
