// ---------- The War Table: arrange the command wheel ----------
// From the pause screen (ARRANGE CONTROLS) or the title (CONTROLS → ARRANGE THE BUTTONS) the field becomes a war table: every medallion can be
// dragged anywhere and resized, or the hero can pick a grip:
//   sword  — the wheel round the bottom-right corner (the default)
//   shield — the same wheel mirrored into the bottom-left corner, minimap moved right (left-handed)
//   twin   — skills on the right thumb, the builds in a column on the left above the minimap
//   free   — the hero's own placement (any drag or resize switches to it)
// Free positions are kept as a distance from the nearest screen edges (so a turn of the phone keeps
// each medallion under the same thumb) plus a size. Stored in meta.hud ({g, c}), carried by save codes.
const WT_IDS = ['dash', 'parry', 'spin', 'cast', 'ult', 'fire', 'wall', 'tower'];
const WT_BASE = { dash: 84, parry: 56, spin: 62, cast: 62, ult: 72, fire: 48, wall: 48, tower: 48 };
const WT_GRIPS = ['sword', 'shield', 'twin', 'free'];
const WT_NAME = { sword: 'SWORD HAND', shield: 'SHIELD HAND', twin: 'TWIN GRIP', free: 'FREE HAND' };
const WT_HINT = {
  sword: 'Every move round the right thumb.',
  shield: 'The wheel mirrored for the left hand. The map moves right.',
  twin: 'Skills on the right thumb, builds on the left.',
  free: 'Your own field. Drag any medallion; use − / + to size it.'
};
const WT_SMIN = 0.7, WT_SMAX = 1.5;
var wtOn = false, wtSel = 'dash', wtDrag = null;

function wtHud() {
  if (!meta.hud || typeof meta.hud !== 'object') meta.hud = { g: 'sword', c: {} };
  if (!WT_GRIPS.includes(meta.hud.g)) meta.hud.g = 'sword';
  if (!meta.hud.c || typeof meta.hud.c !== 'object') meta.hud.c = {};
  return meta.hud;
}
function cleanHud(h) {
  const o = { g: 'sword', c: {} };
  if (!h || typeof h !== 'object') return o;
  if (WT_GRIPS.includes(h.g)) o.g = h.g;
  const n = (v, lo, hi) => { v = Number(v); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : null; };
  if (h.c && typeof h.c === 'object') for (const id of WT_IDS) {
    const p = h.c[id]; if (!p || typeof p !== 'object') continue;
    const x = n(p.x, 0, 4000), y = n(p.y, 0, 4000), s = n(p.s, WT_SMIN, WT_SMAX);
    if (x === null || y === null) continue;
    o.c[id] = { h: p.h === 'l' ? 'l' : 'r', v: p.v === 't' ? 't' : 'b', x, y, s: s === null ? 1 : s };
  }
  if (o.g === 'free' && !Object.keys(o.c).length) o.g = 'sword';
  return o;
}

function wtBody() { return typeof document !== 'undefined' && document.body && document.body.classList ? document.body.classList : null; }
function wtView() {
  const W = (typeof window !== 'undefined' && window.innerWidth) || 900, H = (typeof window !== 'undefined' && window.innerHeight) || 600;
  return { W, H };
}
// the anchor (#controls/#build) is a 0×0 point, possibly scaled by the media queries
function wtAnchor(id) {
  const a = $(['fire', 'wall', 'tower'].includes(id) ? 'build' : 'controls');
  if (!a || !a.getBoundingClientRect) return null;
  const r = a.getBoundingClientRect();
  let k = 1;
  try { const m = /matrix\(([^,]+)/.exec(getComputedStyle(a).transform || ''); if (m) k = parseFloat(m[1]) || 1; } catch (e) {}
  return { x: r.left, y: r.top, k };
}
function wtBtnStyle(id) { const b = $('btn-' + id); return b && b.style && b.style.setProperty ? b.style : null; }
function wtClearInline() {
  for (const id of WT_IDS) { const s = wtBtnStyle(id); if (s) { s.removeProperty('--x'); s.removeProperty('--y'); s.removeProperty('--d'); } }
}
// place one free medallion from its stored edge distances
function wtPlace(id) {
  const p = wtHud().c[id], s = wtBtnStyle(id), a = wtAnchor(id);
  if (!p || !s || !a) return;
  const { W, H } = wtView(), d = WT_BASE[id] * p.s * a.k, m = d / 2 + 4;
  let cx = p.h === 'l' ? p.x : W - p.x, cy = p.v === 't' ? p.y : H - p.y;
  cx = Math.max(m, Math.min(W - m, cx)); cy = Math.max(m, Math.min(H - m, cy));
  s.setProperty('--x', ((cx - a.x) / a.k).toFixed(1) + 'px');
  s.setProperty('--y', ((a.y - cy) / a.k).toFixed(1) + 'px');
  s.setProperty('--d', (WT_BASE[id] * p.s).toFixed(1) + 'px');
}
// remember a medallion's centre as distances from the nearest edges
function wtStore(id, cx, cy, sz) {
  const { W, H } = wtView(), c = wtHud().c, old = c[id];
  const h = cx < W / 2 ? 'l' : 'r', v = cy < H / 2 ? 't' : 'b';
  c[id] = { h, v, x: Math.round(h === 'l' ? cx : W - cx), y: Math.round(v === 't' ? cy : H - cy), s: sz || (old && old.s) || 1 };
}
function wtCentre(id) {
  const b = $('btn-' + id); if (!b || !b.getBoundingClientRect) return null;
  const r = b.getBoundingClientRect(); if (!r.width) return null;
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, d: r.width };
}
// turning a grip into the hero's own: freeze every medallion where it stands now
function wtFreeze() {
  const hud = wtHud(); if (hud.g === 'free') return;
  for (const id of WT_IDS) {
    const c = wtCentre(id); if (!c) continue;
    const a = wtAnchor(id), k = a ? a.k : 1;
    wtStore(id, c.x, c.y, Math.max(WT_SMIN, Math.min(WT_SMAX, c.d / (WT_BASE[id] * k))));
  }
  hud.g = 'free'; wtApply();
}

function wtApply() {
  const hud = wtHud(), cl = wtBody();
  if (cl) for (const g of WT_GRIPS) cl.remove('grip-' + g);
  if (cl) cl.add('grip-' + hud.g);
  wtClearInline();
  if (hud.g === 'free') for (const id of WT_IDS) wtPlace(id);
  if (wtOn) wtPanel();
  wtHintFit();
}
// the keyboard hint bar (desktop) sits on whichever bottom side the medallions leave free; hidden if neither
function wtHintFit() {
  const h = $('hint'), cl = h && h.classList; if (!cl || !h.getBoundingClientRect) return;
  const hit = () => {
    const r = h.getBoundingClientRect(); if (!r.width) return false;
    return WT_IDS.some(id => {
      const b = $('btn-' + id); if (!b || !b.getBoundingClientRect) return false;
      const q = b.getBoundingClientRect(); if (!q.width) return false;
      return q.left < r.right + 6 && q.right > r.left - 6 && q.top < r.bottom + 6 && q.bottom > r.top - 6;
    });
  };
  cl.remove('hint-r'); cl.remove('hint-off');
  if (!hit()) return;
  cl.add('hint-r'); if (!hit()) return;
  cl.remove('hint-r'); cl.add('hint-off');
}

// ---------- the editor ----------
function wtPanel() {
  const hud = wtHud();
  const g = $('wt-grips');
  if (g && g.querySelectorAll) g.querySelectorAll('.wt-g').forEach(b => b.classList.toggle('on', b.dataset.g === hud.g));
  if ($('wt-hint')) $('wt-hint').textContent = WT_HINT[hud.g];
  const sel = $('btn-' + wtSel);
  if ($('wt-sel')) $('wt-sel').textContent = (sel && sel.getAttribute ? sel.getAttribute('aria-label') : wtSel).toUpperCase();
  for (const id of WT_IDS) setClass('btn-' + id, 'wt-pick', wtOn && id === wtSel);
  const p = hud.c[wtSel], c = wtCentre(wtSel), a = wtAnchor(wtSel);
  const sz = hud.g === 'free' && p ? p.s : (c && a ? c.d / (WT_BASE[wtSel] * a.k) : 1);
  if ($('wt-pct')) $('wt-pct').textContent = Math.round(sz * 100) + '%';
}
function openWarTable() {
  if (state !== 'paused' && state !== 'title') return;
  wtOn = true; wtHud();
  $('pause-modal').style.display = 'none';
  $('wt').style.display = 'block';
  const cl = wtBody(); if (cl) { cl.add('wt'); if (state === 'title') cl.add('wt-title'); }
  if (wtHud().g === 'free') wtApply();
  wtPanel(); uiTone && uiTone(520);
}
function closeWarTable() {
  if (!wtOn) return;
  wtOn = false; wtDrag = null;
  $('wt').style.display = 'none';
  const cl = wtBody(); if (cl) { cl.remove('wt'); cl.remove('wt-title'); }
  for (const id of WT_IDS) setClass('btn-' + id, 'wt-pick', false);
  saveMeta();
  if (state === 'paused') $('pause-modal').style.display = 'flex';
  if (state === 'title') renderMenu();
  wtHintFit();
}
function wtGrip(g) {
  if (!WT_GRIPS.includes(g)) return;
  const hud = wtHud();
  if (g === 'free') { if (Object.keys(hud.c).length) { hud.g = 'free'; wtApply(); } else wtFreeze(); }
  else { hud.g = g; wtApply(); }
  uiTone && uiTone(600);
}
function wtSize(dir) {
  wtFreeze();
  const p = wtHud().c[wtSel]; if (!p) return;
  p.s = Math.max(WT_SMIN, Math.min(WT_SMAX, Math.round((p.s + dir * 0.1) * 10) / 10));
  wtPlace(wtSel); wtPanel(); uiTone && uiTone(dir > 0 ? 660 : 440);
}
function wtReset() { meta.hud = { g: 'sword', c: {} }; wtSel = 'dash'; wtApply(); uiTone && uiTone(380); }

function wtDown(e) {
  if (!wtOn) return;
  const b = e.target && e.target.closest ? e.target.closest('.sk') : null;
  e.preventDefault(); e.stopPropagation();
  if (!b) return;
  const id = b.id.replace('btn-', ''); if (!WT_IDS.includes(id)) return;
  wtSel = id;
  const c = wtCentre(id); if (!c) return;
  wtDrag = { id, pid: e.pointerId, ox: e.clientX - c.x, oy: e.clientY - c.y, moved: false, sx: e.clientX, sy: e.clientY };
  try { b.setPointerCapture(e.pointerId); } catch (err) {}
  wtPanel();
}
function wtMove(e) {
  if (!wtDrag || e.pointerId !== wtDrag.pid) return;
  if (!wtDrag.moved && Math.hypot(e.clientX - wtDrag.sx, e.clientY - wtDrag.sy) < 6) return;
  if (!wtDrag.moved) { wtDrag.moved = true; wtFreeze(); setClass('btn-' + wtDrag.id, 'wt-lift', true); }
  // snap to an 8px grid so rows line up
  const x = Math.round((e.clientX - wtDrag.ox) / 8) * 8, y = Math.round((e.clientY - wtDrag.oy) / 8) * 8;
  wtStore(wtDrag.id, x, y); wtPlace(wtDrag.id);
}
function wtUp(e) {
  if (!wtDrag || e.pointerId !== wtDrag.pid) return;
  setClass('btn-' + wtDrag.id, 'wt-lift', false);
  if (wtDrag.moved) uiTone && uiTone(480);
  wtDrag = null; wtPanel();
}

(function wtWire() {
  for (const a of ['controls', 'build']) {
    const el = $(a); if (!el || !el.addEventListener) continue;
    // capture: while arranging, a press picks the medallion up instead of firing it
    el.addEventListener('pointerdown', wtDown, true);
  }
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('pointermove', wtMove);
    window.addEventListener('pointerup', wtUp);
    window.addEventListener('pointercancel', wtUp);
    window.addEventListener('resize', () => { if (wtHud().g === 'free') wtApply(); else wtHintFit(); });
    window.addEventListener('orientationchange', () => setTimeout(() => { if (wtHud().g === 'free') wtApply(); }, 250));
    window.addEventListener('keydown', e => {
      if (!wtOn) return;
      e.preventDefault(); e.stopImmediatePropagation(); // nothing behind the table hears the keyboard
      if (e.code === 'Escape' || e.code === 'Enter') closeWarTable();
    }, true);
  }
  const on = (id, fn) => { const el = $(id); if (el && el.addEventListener) el.addEventListener('click', fn); };
  on('wt-btn', () => openWarTable());
  on('wt-done', () => closeWarTable());
  on('wt-reset', () => wtReset());
  on('wt-minus', () => wtSize(-1));
  on('wt-plus', () => wtSize(1));
  const g = $('wt-grips');
  if (g && g.querySelectorAll) g.querySelectorAll('.wt-g').forEach(b => b.addEventListener('click', () => wtGrip(b.dataset.g)));
})();

// save codes carry the arrangement (cleaned, never trusted)
var _loadCodeWt = loadCode;
loadCode = function (str) {
  const ok = _loadCodeWt.apply(this, arguments);
  if (ok) { try { const o = JSON.parse(atob((str || '').trim())); meta.hud = cleanHud(o.m && o.m.hud); saveMeta(); wtApply(); } catch (e) {} }
  return ok;
};
meta.hud = cleanHud(meta.hud);
wtApply();
