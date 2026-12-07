
// ======================= THE WYRM'S HOARD =======================
// A reason to come back: once a hero has fallen or passed wave 1, embers gather in a hoard on the title while the
// player is away (HOARD_RATE an hour plus more for a deeper best wave, full after HOARD_FULL hours). The hoard bar
// (#tm-hoard, under the title) shows the chest, what has gathered and when it will be full; CLAIM pays it into
// meta.embers with coins flying to the ember purse. meta.hoardT is the time the hoard was last emptied (ms);
// a first sight of the hoard starts it HOARD_GIFT hours full so the player learns it at once. Never a network request.
const HOARD_FULL = 12, HOARD_GIFT = 2;
function hoardRate() { return 3 + Math.min(40, Math.max(1, bestWave)) * 0.35; } // embers an hour
function hoardOpen() { return typeof meta !== 'undefined' && (bestWave > 1 || (meta.line || 0) > 0); }
function hoardHours() {
  if (!meta.hoardT) return 0;
  return Math.max(0, Math.min(HOARD_FULL, (Date.now() - meta.hoardT) / 3.6e6));
}
function hoardAmt() { return Math.floor(hoardHours() * hoardRate()); }
function hoardCap() { return Math.floor(HOARD_FULL * hoardRate()); }
function hoardWhen() { // time left until full, as "5h 20m"
  const m = Math.ceil((HOARD_FULL - hoardHours()) * 60); if (m <= 0) return '';
  return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`;
}
function hoardEnsure() {
  let el = $('tm-hoard'); if (el) return el;
  if (typeof document === 'undefined' || !document.createElement) return null;
  const duel = $('tm-duel'); if (!duel || !duel.parentNode || !duel.parentNode.insertBefore) return null;
  el = document.createElement('div'); el.id = 'tm-hoard'; duel.parentNode.insertBefore(el, duel.nextSibling); return el;
}
let hoardShown = -1, hoardTick = 0;
function hoardRender(force) {
  const el = hoardEnsure(); if (!el) return;
  if (!hoardOpen()) { el.style.display = 'none'; return; }
  if (!meta.hoardT || meta.hoardT > Date.now()) { meta.hoardT = Date.now() - HOARD_GIFT * 3.6e6; saveMeta(); }
  const n = hoardAmt(), cap = hoardCap(), full = n >= cap, pc = Math.round(n / Math.max(1, cap) * 100);
  if (!force && n === hoardShown) return; hoardShown = n;
  el.style.display = '';
  el.className = (n > 0 ? 'has' : 'empty') + (full ? ' full' : '');
  el.innerHTML = `<div class="hd-chest"><canvas id="hd-cv" width="132" height="96" aria-hidden="true"></canvas></div>
    <div class="hd-txt"><div class="hd-k">THE WYRM'S HOARD${full ? ' · FULL' : ''}</div>
      <div class="hd-n">${n > 0 ? `<b>${n}</b> embers gathered while you were away` : 'Gathering while you are away'}</div>
      <div class="hd-bar"><i style="width:${pc}%"></i></div>
      <div class="hd-s">${full ? 'Full: claim it before it stops filling' : `${Math.round(hoardRate())} an hour · full in ${hoardWhen()} · deeper runs fill it faster`}</div></div>
    <button class="hd-go" id="hd-go"${n > 0 ? '' : ' disabled'}>${n > 0 ? 'CLAIM' : 'FILLING'}</button>`;
  hoardPaint($('hd-cv'), n / Math.max(1, cap));
  const b = $('hd-go'); if (b) b.onclick = (e) => { if (e && e.stopPropagation) e.stopPropagation(); initAudio(); claimHoard(); };
}
// a canvas-drawn iron-bound chest, lid open, embers heaped by how full it is
function hoardPaint(cv, f) {
  const c = cv && cv.getContext ? cv.getContext('2d') : null; if (!c) return;
  const w = cv.width, h = cv.height; c.clearRect(0, 0, w, h);
  const cx = w / 2, by = h * 0.86, bw = w * 0.62, bh = h * 0.38;
  // glow
  const g = c.createRadialGradient(cx, by - bh, 2, cx, by - bh, w * 0.55); g.addColorStop(0, `rgba(255,150,40,${0.25 + f * 0.5})`); g.addColorStop(1, 'rgba(255,120,30,0)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  // open lid behind
  c.save(); c.translate(cx, by - bh); c.fillStyle = '#4a2a16'; c.beginPath(); c.moveTo(-bw / 2, 0); c.lineTo(-bw / 2 + 6, -bh * 0.95); c.quadraticCurveTo(0, -bh * 1.35, bw / 2 - 6, -bh * 0.95); c.lineTo(bw / 2, 0); c.closePath(); c.fill();
  c.strokeStyle = '#2a170c'; c.lineWidth = 2; c.stroke(); c.fillStyle = '#7a5a2a'; c.fillRect(-bw / 2 + 4, -bh * 0.5, bw - 8, 4); c.restore();
  // heap of embers and coins
  const heap = 4 + f * bh * 1.05;
  c.save(); c.beginPath(); c.moveTo(cx - bw / 2 + 4, by - bh + 2); c.quadraticCurveTo(cx, by - bh - heap * 1.4, cx + bw / 2 - 4, by - bh + 2); c.closePath();
  const hg = c.createLinearGradient(0, by - bh - heap, 0, by - bh); hg.addColorStop(0, '#fff1a8'); hg.addColorStop(0.4, '#ffb347'); hg.addColorStop(1, '#c2410c'); c.fillStyle = hg; c.fill(); c.restore();
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 8 + f * 22; i++) { const x = cx + (rnd() - 0.5) * (bw - 16), y = by - bh - rnd() * heap * 0.8; c.fillStyle = rnd() < 0.5 ? '#ffd76a' : '#ff8a2b'; c.beginPath(); c.ellipse(x, y, 3.2, 2.2, rnd(), 0, TAU); c.fill(); c.strokeStyle = 'rgba(120,50,0,0.6)'; c.lineWidth = 0.8; c.stroke(); }
  // chest body
  const bg = c.createLinearGradient(0, by - bh, 0, by); bg.addColorStop(0, '#7a4524'); bg.addColorStop(1, '#3a1d0d');
  c.fillStyle = bg; c.fillRect(cx - bw / 2, by - bh, bw, bh); c.strokeStyle = '#1e0f06'; c.lineWidth = 2; c.strokeRect(cx - bw / 2, by - bh, bw, bh);
  c.fillStyle = '#9a7b4f'; for (const x of [-bw / 2 + 6, bw / 2 - 12]) c.fillRect(cx + x, by - bh, 6, bh);
  c.fillRect(cx - bw / 2, by - bh, bw, 4);
  c.fillStyle = '#ffd76a'; c.fillRect(cx - 6, by - bh * 0.62, 12, 12); c.fillStyle = '#3a1d0d'; c.fillRect(cx - 1.5, by - bh * 0.55, 3, 5);
}
function claimHoard() {
  const n = hoardAmt(); if (n <= 0) return;
  meta.embers += n; meta.hoardT = Date.now(); meta.hoardN = (meta.hoardN || 0) + n; saveMeta();
  sfx('legend'); hoardFly(n);
  hoardShown = -1; hoardRender(true);
  const et = $('embers-text'); if (et) et.textContent = meta.embers;
  if (typeof renderMenu === 'function') renderMenu();
}
// coins arc from the chest to the ember purse in the footer (CSS transitions, no animation loop)
function hoardFly(n) {
  if (typeof document === 'undefined' || !document.body || !document.body.appendChild) return;
  const from = $('hd-cv'), to = document.querySelector ? document.querySelector('.tm-bal') : null;
  if (!from || !to || !from.getBoundingClientRect) return;
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  const k = Math.min(14, 4 + Math.floor(n / 6));
  for (let i = 0; i < k; i++) {
    const s = document.createElement('i'); s.className = 'hd-coin';
    s.style.left = (a.left + a.width / 2 + (Math.random() - 0.5) * 30) + 'px'; s.style.top = (a.top + a.height * 0.4) + 'px';
    document.body.appendChild(s);
    const dx = b.left + 14 - parseFloat(s.style.left), dy = b.top + b.height / 2 - parseFloat(s.style.top);
    setTimeout(() => { s.style.transitionDelay = (i * 0.05) + 's'; s.style.transform = `translate(${dx}px, ${dy}px) scale(0.6)`; s.style.opacity = '0.2'; }, 30);
    setTimeout(() => { if (s.parentNode) s.parentNode.removeChild(s); }, 1400 + i * 50);
  }
  if (to.classList) { to.classList.remove('hd-pop'); void to.offsetWidth; setTimeout(() => to.classList.add('hd-pop'), 700); }
}
renderMenu = (function (orig) { return function () { const r = orig.apply(this, arguments); hoardRender(true); return r; }; })(renderMenu);
tbDraw = (function (orig) { return function (dt) { orig.apply(this, arguments); hoardTick += dt || 0; if (hoardTick > 20) { hoardTick = 0; hoardRender(false); } }; })(tbDraw);
loadCode = (function (orig) {
  return function (str) {
    const ok = orig.apply(this, arguments);
    if (ok) { try { const o = JSON.parse(atob((str || '').trim())); const t = Number(o && o.m && o.m.hoardT); meta.hoardT = Number.isFinite(t) && t > 0 && t <= Date.now() ? t : Date.now(); saveMeta(); } catch (e) {} }
    return ok;
  };
})(loadCode);
