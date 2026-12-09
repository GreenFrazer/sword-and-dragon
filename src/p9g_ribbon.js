
// ======================= THE WAR RIBBON: every in-play notice in one slim strip (phones) =======================
// On a phone the nameplate, the village's charge, the quest tracker, the crowd's favour, the combo, the big
// unfurling banners and the deed toast were each a box of their own, and together they covered the top
// third of the field. On a phone (`ribOn()`) they all become one ribbon under the hero card:
//   line 1  the foe that matters (boss / rare / nemesis): its name over a hairline health bar
//   line 2  chips: the towns (A 3/3 · B 2/2), the quest (its title and a meter), the crowd's mood (meter),
//           the combo (×n). Tap a chip and line 2 shows its detail for a few seconds.
//   line 2 also carries every announcement: a banner (RARE ELITE, BOSS, NIGHTFALL...) plays there in its
//           theme colour instead of unfurling over the fight, and a deed plays there after it.
// The old panels still run (their text and bars are read from them) but are hidden by `body.rib`.
// The ribbon is a HUD_GHOST panel: it fades whenever the hero, a foe, a shot or a pickup is under it.
// `meta.ribbon === false` turns it off. Desktop keeps the HUD Flow layout (p9f_hudflow.js).
var ribTip = null, ribEl = null, ribKey = '';
function ribOn() { return typeof innerWidth !== 'undefined' && innerWidth < 720 && !(typeof meta !== 'undefined' && meta && meta.ribbon === false); }
function ribSrc(id) {
  const e = $(id); if (!e || typeof getComputedStyle !== 'function') return null;
  const cs = getComputedStyle(e); return cs && cs.display !== 'none' ? e : null;
}
function ribW(el) { const w = el && el.style && el.style.width; const n = parseFloat(w); return isFinite(n) ? Math.max(0, Math.min(100, n)) : 0; }
function ribEsc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function ribEnsure() {
  if (ribEl || typeof document === 'undefined' || !document.createElement || !document.body) return ribEl;
  ribEl = document.createElement('div'); ribEl.id = 'rib'; ribEl.setAttribute('aria-live', 'polite');
  ribEl.innerHTML = '<div class="rb-boss" id="rb-boss"><b></b><i><u></u></i></div><div class="rb-row" id="rb-row"></div><div class="rb-cry" id="rb-cry"><b></b><span></span></div>';
  document.body.appendChild(ribEl);
  const row = ribEl.querySelector && ribEl.querySelector('#rb-row');
  if (row && row.addEventListener) row.addEventListener('pointerdown', e => {
    const c = e.target && e.target.closest ? e.target.closest('.rc') : null; if (!c) return;
    e.stopPropagation(); const k = c.getAttribute('data-k'); ribTip = { k, until: time + 3.2 }; try { uiTone && uiTone(560); } catch (er) {}
  });
  try { if (typeof HUD_GHOST !== 'undefined' && HUD_GHOST.indexOf('rib') < 0) HUD_GHOST.push('rib'); } catch (e) {}
  return ribEl;
}
function ribTowns() {
  if (!village || !village.towns || !village.towns.length) return '';
  if (village.lost) return '🔥 FALLEN';
  const multi = village.towns.length > 1;
  return '🏠 ' + village.towns.map(t => (multi ? 'AB'[t.idx] + ' ' : '') + t.houses.filter(h => !h.dead).length + '/' + t.houses.length).join(' · ');
}
// what line 2 announces now: a banner first, then a deed, then a tapped chip's detail
function ribCry() {
  if (typeof bannerT !== 'undefined' && bannerT > 0 && bannerText && !(typeof bkIntro === 'function' && bkIntro())) {
    const th = (typeof BN_THEMES !== 'undefined' && BN_THEMES.find(t => bannerText.indexOf(t.m) === 0)) || null;
    return { t: bannerText, s: bannerSub || '', c: th ? th.cloth : '#5a3a12', fade: Math.min(1, bannerT / 0.3) };
  }
  if (typeof featShow !== 'undefined' && featShow > 0) {
    const ft = $('feat-toast'), k = ft && ft.querySelector ? ft.querySelector('.ft-k') : null, n = ft && ft.querySelector ? ft.querySelector('.ft-n') : null;
    if (n) return { t: n.textContent, s: k ? k.textContent : '', c: '#6b4a10', fade: Math.min(1, featShow / 0.3) };
  }
  if (ribTip && time < ribTip.until) {
    const k = ribTip.k, f = Math.min(1, (ribTip.until - time) / 0.3);
    if (k === 'q') return { t: ($('qh-title') || {}).textContent || 'Quest', s: ($('qh-obj') || {}).textContent || '', c: '#4a3a14', fade: f };
    if (k === 't') return { t: village && village.towns && village.towns.length > 1 ? 'Defend both towns' : 'Defend the village', s: 'Standing houses in each town. Lose them all and the town falls.', c: '#5a3a12', fade: f };
    if (k === 'f') return { t: 'The crowd is ' + ((($('fav-chip') || {}).textContent) || '').trim().toLowerCase(), s: 'Kill, parry and block to fill it. Full, and they throw you gifts.', c: '#4a2a10', fade: f };
    if (k === 'c') return { t: (($('combo-text') || {}).textContent) || 'Combo', s: (($('combo-sub') || {}).textContent) || '', c: '#5a3a0a', fade: f };
  }
  return null;
}
function ribUpdate() {
  const on = ribOn() && state === 'play';
  if (typeof document !== 'undefined' && document.body && document.body.classList) document.body.classList.toggle('rib', ribOn());
  const el = ribEnsure(); if (!el || !el.style) return;
  if (!on) { if (el.style.display !== 'none') el.style.display = 'none'; return; }
  if (el.style.display !== 'flex') el.style.display = 'flex';
  // under the furniture
  let top = 0;
  for (const id of ['hud', 'gear-hud', 'pausebtn', 'music-btn', 'mute']) { const e = $(id); if (e && e.getBoundingClientRect) { const r = e.getBoundingClientRect(); if (r && r.height) top = Math.max(top, r.bottom); } }
  const tp = Math.round(top + 5) + 'px'; if (el.style.top !== tp) el.style.top = tp;
  // line 1: the foe that matters
  const bh = ribSrc('boss-hud'), bx = el.querySelector('#rb-boss');
  if (bx) {
    if (bh) {
      const nm = ($('boss-name') || {}).textContent || '', w = ribW($('boss-bar-fill')), rare = (bh.className || '').indexOf('rare') >= 0;
      const k = nm + '|' + rare;
      if (bx._k !== k) { bx.querySelector('b').textContent = nm; bx.className = 'rb-boss on' + (rare ? ' rare' : ''); bx._k = k; }
      const u = bx.querySelector('u'); const ws = w + '%'; if (u.style.width !== ws) u.style.width = ws;
    } else if (bx._k !== '') { bx.className = 'rb-boss'; bx._k = ''; }
  }
  // line 2: chips, or an announcement in their place
  const cry = ribCry(), row = el.querySelector('#rb-row'), cx = el.querySelector('#rb-cry');
  if (cry && cx) {
    const k = cry.t + '|' + cry.s + '|' + cry.c;
    if (cx._k !== k) {
      let s = cry.s; if (s.length > 64) s = s.split(' · ').reduce((a, p) => (a + (a ? ' · ' : '') + p).length <= 64 ? a + (a ? ' · ' : '') + p : a, '') || s.slice(0, 62) + '…';
      cx.querySelector('b').textContent = cry.t; cx.querySelector('span').textContent = s; cx.style.setProperty && cx.style.setProperty('--rc', cry.c);
      if (cx._k !== undefined && cx.classList) { cx.classList.remove('in'); void cx.offsetWidth; cx.classList.add('in'); }
      cx._k = k;
    }
    cx.style.opacity = String(cry.fade); if (!cx.classList.contains('on')) cx.classList.add('on'); if (row && !row.classList.contains('off')) row.classList.add('off');
  } else if (cx) { if (cx.classList.contains('on')) { cx.classList.remove('on'); cx._k = ''; } if (row && row.classList.contains('off')) row.classList.remove('off'); }
  if (row) {
    const chips = [];
    if (ribSrc('village-hud')) { const v = ribTowns(); if (v) chips.push(['t', v, ribW($('village-bar')), '#f59f00']); }
    if (ribSrc('quest-hud')) { const q = $('quest-hud'), done = (q.className || '').indexOf('done') >= 0; chips.push(['q', (done ? '✔ ' : '! ') + (($('qh-title') || {}).textContent || '').replace(/^[!?✔❗❓\s]+/u, ''), ribW($('qh-fill')), done ? '#ffe066' : '#ffd76a']); }
    if (ribSrc('fav-chip')) { const f = $('fav-chip'), b = f.querySelector && f.querySelector('b'), u = f.querySelector && f.querySelector('u'); chips.push(['f', '📣 ' + ((b && b.textContent) || '').replace(/^.*· /, ''), ribW(u), (f.style.getPropertyValue && f.style.getPropertyValue('--fc')) || '#ffd76a']); }
    if (ribSrc('combo')) { const c = $('combo'); chips.push(['c', ((($('combo-text') || {}).textContent) || '').replace(/\s*COMBO/i, ''), -1, (c.className || '').indexOf('frenzy') >= 0 ? '#ff9f1c' : '#ffd43b']); }
    const k = chips.map(c => c[0] + c[1]).join('|');
    if (row._k !== k) {
      row.innerHTML = chips.map(c => `<button class="rc rc-${c[0]}" data-k="${c[0]}" style="--cc:${c[3]}"><span>${ribEsc(c[1])}</span>${c[2] >= 0 ? '<i><u></u></i>' : ''}</button>`).join('');
      row._k = k;
    }
    if (row.querySelectorAll) row.querySelectorAll('.rc').forEach((b, i) => { const u = b.querySelector('u'); if (u && chips[i]) { const ws = chips[i][2] + '%'; if (u.style.width !== ws) u.style.width = ws; } });
  }
  // the side panels and the banner line sit under the ribbon
  const r = el.getBoundingClientRect(), foot = Math.round(r.bottom);
  hfBottom = foot;
  const p = $('party'), bf = $('buff-hud');
  if (p && p.style) p.style.top = (foot + 8) + 'px';
  if (bf && bf.style) bf.style.top = (foot + 8) + 'px';
}
updateHUD = (function (orig) {
  return function () { const r = orig.apply(this, arguments); try { ribUpdate(); } catch (e) {} return r; };
})(updateHUD);
// on a phone the banner plays inside the ribbon: the canvas ribbon is not drawn over the field
drawBanner = (function (orig) {
  return function () {
    if (ribOn() && state === 'play') { const t = bannerT; bannerT = 0; try { orig.apply(this, arguments); } finally { bannerT = t; } return; }
    return orig.apply(this, arguments);
  };
})(drawBanner);
