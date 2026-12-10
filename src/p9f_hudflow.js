
// ======================= HUD FLOW: one ordered column, nothing on top of anything =======================
// Every panel at the top of the field used to place itself (the nameplate, the village's charge, the quest
// tracker, the crowd's favour, the combo, the buffs, the party), each dodging one or two of the others, so on
// a busy wave they piled up on each other. Now one pass, after every HUD update, lays them out in order:
//   the furniture (hero card, gear slots, round buttons) → the nameplate (boss / rare) → the village's charge
//   → a split row: the quest on the left, the favour on the right → the combo and then the buffs down the
//   right, the party down the left.
// Each panel keeps its own look; only where it sits is decided here. `hfBottom` is the foot of the stack:
// banners (bnClear) and the deed toast (featTop) start below it, so nothing unfurls across a panel.
var hfBottom = 0;
const HF_GAP = 6;
function hfShown(el) {
  if (!el || !el.getBoundingClientRect || typeof getComputedStyle !== 'function') return false;
  const cs = getComputedStyle(el); if (!cs || cs.display === 'none' || cs.visibility === 'hidden') return false;
  const r = el.getBoundingClientRect(); return !!(r && r.width > 0 && r.height > 0);
}
function hfPut(el, o) { if (!el || !el.style) return; for (const k in o) if (el.style[k] !== o[k]) el.style[k] = o[k]; }
function hfH(el) { const r = el.getBoundingClientRect(); return r ? r.height : 0; }
// ---- one layout a frame ----
// Reading a box's size right after writing a style forces the browser to lay the page out there and then,
// and the HUD used to do that about forty times a frame (the hero card and round buttons were measured
// three times each). The furniture barely moves, so its boxes are measured once and kept until the window,
// the body's classes (grip, input, ribbon) or a half-second tick say otherwise. `layFurn()` is the one source.
var layF = null;
function layFurn() {
  const now = typeof performance !== 'undefined' ? performance.now() : 0, body = typeof document !== 'undefined' ? document.body : null;
  const sig = innerWidth + 'x' + innerHeight + '|' + (body ? body.className : '');
  if (layF && layF.sig === sig && now - layF.t < 500) return layF;
  let top = 0, hudR = 0, hudT = 8, btnL = innerWidth, any = false;
  for (const id of ['hud', 'gear-hud', 'pausebtn', 'music-btn', 'mute']) {
    const e = $(id); if (!e || !e.getBoundingClientRect) continue; const r = e.getBoundingClientRect(); if (!r || !r.height || !r.width) continue;
    any = true; top = Math.max(top, r.bottom);
    if (id === 'hud') hudT = r.top;
    if (id === 'hud' || id === 'gear-hud') hudR = Math.max(hudR, r.right); else btnL = Math.min(btnL, r.left);
  }
  const fo = $('hud-foes'); if (fo && fo.getBoundingClientRect) { const r = fo.getBoundingClientRect(); if (r && r.width && r.left > innerWidth / 2) btnL = Math.min(btnL, r.left); }
  layF = { sig, t: any ? now : -1e9, top, hudR, hudT, btnL }; // an unlaid page (start-up) is measured again next frame
  return layF;
}
function layDirty() { layF = null; }
function hudFlow() {
  if (typeof document === 'undefined' || !document.body || typeof innerWidth === 'undefined' || typeof getComputedStyle !== 'function') return;
  // under the War Ribbon these panels are hidden and the ribbon places the party and buffs: nothing to lay out
  if (document.body.classList && document.body.classList.contains('rib')) return;
  const W = innerWidth, phone = W < 720, pad = phone ? 10 : 14;
  const top = layFurn().top;
  let y = Math.round(top + HF_GAP);
  // the centre: the nameplate, then the village's charge (a thin line under it)
  for (const id of ['boss-hud', 'village-hud']) {
    const e = $(id); if (!hfShown(e)) continue;
    hfPut(e, { top: y + 'px' }); y += Math.round(hfH(e)) + HF_GAP;
  }
  // the split row: quest left, favour right; then each column carries on down its own side
  const half = Math.floor((W - pad * 3) / 2) + 'px';
  // on a wide screen the sides never reach the centre column, so they start right under the furniture
  const sideTop = phone ? y : Math.round(top + HF_GAP);
  let L = sideTop, R = sideTop, side = false;
  const q = $('quest-hud');
  if (hfShown(q)) { hfPut(q, { top: L + 'px', left: pad + 'px', width: phone ? half : '' }); L += Math.round(hfH(q)) + HF_GAP; side = true; }
  const f = $('fav-chip');
  if (hfShown(f)) {
    if (f.classList && !f.classList.contains('hf')) f.classList.add('hf');
    hfPut(f, { top: R + 'px', left: 'auto', right: pad + 'px', transform: 'none', width: phone ? half : '', minWidth: '0' });
    R += Math.round(hfH(f)) + HF_GAP; side = true;
  }
  const c = $('combo');
  if (hfShown(c)) { hfPut(c, { top: R + 'px', right: pad + 'px' }); R += Math.round(hfH(c)) + HF_GAP; side = true; }
  const b = $('buff-hud'); if (b) hfPut(b, { top: R + 'px' });
  const p = $('party'); if (p) hfPut(p, { top: L + 'px' });
  hfBottom = side && phone ? Math.max(L, R) - HF_GAP : y - HF_GAP;
}
updateHUD = (function (orig) {
  return function () { const r = orig.apply(this, arguments); try { hudFlow(); } catch (e) {} return r; };
})(updateHUD);

// banners unfurl below the whole stack, not just the nameplate
bnClear = (function (orig) {
  return function () { const y = orig.apply(this, arguments); return state === 'play' && hfBottom > 0 ? Math.max(y, hfBottom + 6) : y; };
})(bnClear);

// the deed toast slides in under the stack (replaces the earlier featTop: later declarations win)
function featTop() { return Math.round(Math.max(hfBottom, 64) + 8); }
