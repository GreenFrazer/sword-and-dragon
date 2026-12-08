// ---------- The Campaign Book: one menu system for every screen of the run ----------
// Every in-run screen (blessing, merchant, war tent, controls) is a page of the same book: a sticky
// header with the wave crest, a kicker naming where you are, the page title and your purse, and on the
// screens between waves a rail of steps (CLEARED → BLESSING → MERCHANT → WAVE N) so the flow is always
// legible. (The step rail was removed at the user's request; the crest still reads NEXT n.) Buttons fall into three tiers (primary ember, secondary iron, tertiary quiet link) and panels
// share one frame; the CSS lives at the end of the <style> in p0_head.html (classes bk-*).
const BK_PAGES = {
  'upgrade-modal': { step: 1, sel: '#up-title' },
  'merchant-modal': { step: 2, sel: '.mc-top h2', purse: '.mc-gold'},
  'pause-modal': { step: 0, sel: 'h2', kick: '#pz-where' },
  'keys-modal': { step: 0, title: 'KEYS & PAD' }
};
const BK_STEPS = ['CLEARED', 'BLESSING', 'MERCHANT'];
let bkBuilt = false, bkState = '', bkHeld = false;

function bkQ(root, sel) { try { return root && root.querySelector ? root.querySelector(sel) : null; } catch (e) { return null; } }
function bkLand() { try { return (biome && biome.name ? biome.name : '').toUpperCase(); } catch (e) { return ''; } }
function bkCoin() { return '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.5" fill="#ffd76a" stroke="#8a5a10" stroke-width="1.5"/><circle cx="10" cy="10" r="5" fill="none" stroke="#c9901a" stroke-width="1.2"/></svg>'; }

// build each page's header once, moving the screen's own title (and the merchant's purse) into it, so
// every id the game and the tests use stays where code expects it
function bkBuild() {
  if (bkBuilt || typeof document === 'undefined' || !document.createElement) return;
  bkBuilt = true;
  for (const id in BK_PAGES) {
    const m = $(id), p = BK_PAGES[id];
    if (!m || !m.insertBefore || !m.classList) continue;
    const bar = document.createElement('header');
    bar.className = 'bk-bar';
    bar.innerHTML = `<div class="bk-top"><span class="bk-crest"><small>WAVE</small><b>1</b></span><div class="bk-mid"><div class="bk-kick"></div></div><span class="bk-purse">${bkCoin()}<b>0</b><small>GOLD</small></span></div><i class="bk-rule"><em>✦</em></i>`;
    const mid = bkQ(bar, '.bk-mid');
    let h = p.sel ? bkQ(m, p.sel) : null;
    if (!h && p.title) { h = document.createElement('h2'); h.textContent = p.title; }
    if (h && mid) mid.appendChild(h);
    if (p.kick) { const k = bkQ(m, p.kick), kk = bkQ(bar, '.bk-kick'); if (k && kk && kk.parentNode) { kk.parentNode.replaceChild(k, kk); k.classList.add('bk-kick'); } }
    else if (p.kickText) { const kk = bkQ(bar, '.bk-kick'); if (kk) kk.textContent = p.kickText; }
    if (p.purse) { const g = bkQ(m, p.purse), pu = bkQ(bar, '.bk-purse'); if (g && pu && pu.parentNode) { pu.parentNode.replaceChild(g, pu); g.classList.add('bk-purse'); } }
    m.insertBefore(bar, m.firstChild);
    // once the page scrolls, the header tightens to one line so the wares get the room
    if (m.addEventListener) m.addEventListener('scroll', () => { const y = m.scrollTop, on = bar.classList.contains('tight'); if (!on && y > 48) bar.classList.add('tight'); else if (on && y < 8) bar.classList.remove('tight'); }, { passive: true });
    m.classList.add('bk-page');
  }
  // the quiet MAIN MENU links on the blessing and merchant pages become the tertiary tier
  for (const b of ['up-menu', 'mc-menu']) { const el = $(b); if (el && el.classList) el.classList.add('bk-ter'); }
}

// fill the header for the screen that is open: wave, where you are, purse, which step of the interlude
function bkFill(id) {
  const m = $(id), p = BK_PAGES[id];
  if (!m || !p || !m.querySelector) return;
  const between = p.step > 0, next = wave + 1;
  const crest = bkQ(m, '.bk-crest');
  if (crest) { crest.innerHTML = `<small>${between ? 'NEXT' : 'WAVE'}</small><b>${between ? next : wave}</b>`; crest.classList.toggle('drag', between && (next % 3 === 0)); }
  if (id !== 'pause-modal') {
    const k = bkQ(m, '.bk-kick');
    if (k && !p.kickText) k.textContent = (between ? 'WAVE ' + wave + ' WON' : 'WAVE ' + wave) + (bkLand() ? ' · ' + bkLand() : '');
  }
  const pu = bkQ(m, '.bk-purse b'); if (pu && id !== 'merchant-modal') pu.textContent = gold;
}

openUpgradeModal = (function (orig) {
  return function () { const r = orig.apply(this, arguments); try { bkBuild(); if (state === 'upgrade') bkFill('upgrade-modal'); } catch (e) {} return r; };
})(openUpgradeModal);
openMerchant = (function (orig) {
  return function () { const r = orig.apply(this, arguments); try { bkBuild(); bkFill('merchant-modal'); } catch (e) {} return r; };
})(openMerchant);
togglePause = (function (orig) {
  return function () { const r = orig.apply(this, arguments); try { bkBuild(); if (state === 'paused') { bkFill('pause-modal'); bkFill('keys-modal'); } } catch (e) {} return r; };
})(togglePause);

// the state on the body (st-play, st-paused, ...) lets CSS hide in-play overlays (the deed toast) under
// a page, and bk-intro holds the HUD nameplate while the Wyrm's title card is up
function bkBody() {
  const b = typeof document !== 'undefined' && document.body;
  if (!b || !b.classList || !b.classList.toggle) return;
  if (bkState !== state) { if (bkState) b.classList.remove('st-' + bkState); b.classList.add('st-' + state); bkState = state; }
  b.classList.toggle('bk-intro', bkIntro());
}
function bkIntro() { return typeof arrival !== 'undefined' && !!arrival && introT > 0 && state === 'play'; }

update = (function (orig) {
  return function (now) { try { bkBody(); } catch (e) {} return orig.apply(this, arguments); };
})(update);

// the boss banner waits for the Wyrm's title card instead of unfurling on top of it
stepSimulation = (function (orig) {
  return function (dt) {
    const hold = bkIntro() && bannerT > 0 ? bannerT : 0;
    const r = orig.apply(this, arguments);
    if (hold) { bannerT = hold; bkHeld = true; }
    else if (bkHeld && !bkIntro()) { bkHeld = false; if (bannerT > 0) bannerT = Math.max(bannerT, bannerMax || 3); }
    return r;
  };
})(stepSimulation);
drawBanner = (function (orig) {
  return function () { if (bkIntro()) { const t = bannerT; bannerT = 0; try { orig.apply(this, arguments); } finally { bannerT = t; } return; } return orig.apply(this, arguments); };
})(drawBanner);

// the banner also clears the boss/rare nameplate and anything stacked under it (it used to unfurl across them on phones)
bnClear = (function (orig) {
  return function () {
    let y = orig.apply(this, arguments);
    try {
      const bh = document.getElementById('boss-hud');
      if (bh && bh.getBoundingClientRect && hudCache['boss-huddisplay'] === 'flex') { const r = bh.getBoundingClientRect(); if (r && r.height) y = Math.max(y, r.bottom + 4); }
      // and whatever stacks under it at the top centre (favour ribbon, quest tracker)
      if (y > 0) ['fav-chip', 'quest-hud', 'fav-chip'].forEach(id => {
        const el = document.getElementById(id); if (!el || !el.getBoundingClientRect) return;
        const r = el.getBoundingClientRect(); if (!r || !r.height || !r.width || r.top > y + 12) return;
        const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) return;
        y = Math.max(y, r.bottom + 4);
      });
    } catch (e) {}
    return y;
  };
})(bnClear);

// the Pit merchant is a page of the same book: the wave crest, a kicker, the title and the purse in one
// header, each ware with its icon in a box like the hunt's merchant, and the primary ember button
pitShopHtml = (function (orig) {
  return function () {
    let h = String(orig.apply(this, arguments));
    h = h.replace(/<h2>THE PIT MERCHANT<\/h2><div class="ps-gold">([^<]*?) GOLD<\/div>/, (m, g) =>
      `<header class="bk-bar ps-bar"><div class="bk-top"><span class="bk-crest"><small>WAVE</small><b>${wave}</b></span><div class="bk-mid"><div class="bk-kick">THE PIT · WAVE ${wave}</div><h2>THE PIT MERCHANT</h2></div><span class="bk-purse">${bkCoin()}<b>${g}</b><small>GOLD</small></span></div><i class="bk-rule"><em>✦</em></i></header>`);
    h = h.replace(/<span><b>([^\s<]+) ([^<]+)<\/b>/g, '<i class="ps-ic">$1</i><span><b>$2</b>');
    h = h.replace('class="ps-go"', 'class="ps-go btn-restart"');
    h = h.replace(/<p class="ps-note">[^<]*<\/p>/, `<p class="ps-note">Blessings stop at rank ${PIT_BLESS_RANK} · ${pitBless} / ${PIT_BLESS_MAX} bought</p>`);
    return h;
  };
})(pitShopHtml);
