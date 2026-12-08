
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
function hudFlow() {
  if (typeof document === 'undefined' || !document.body || typeof innerWidth === 'undefined' || typeof getComputedStyle !== 'function') return;
  const W = innerWidth, phone = W < 720, pad = phone ? 10 : 14;
  let top = 0;
  for (const id of ['hud', 'gear-hud', 'pausebtn', 'music-btn', 'mute']) { const e = $(id); if (hfShown(e)) top = Math.max(top, e.getBoundingClientRect().bottom); }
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
