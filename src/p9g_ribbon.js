
// ======================= THE WAR RIBBON: every in-play notice in one strip, on every screen =======================
// The nameplate, the village's charge, the quest tracker, the crowd's favour, the trial chip, the combo, the
// unfurling canvas banners and the deed toast used to be boxes of their own; together they covered the top of
// the field. Now they are one ribbon (`#rib`), on phones under the hero card and on wide screens at the top
// centre between the hero card and the buttons:
//   line 1  the foe that matters (boss / rare / nemesis): its name over a hairline health bar
//   line 2  chips (`ribChips()`): trial, towns, quest, crowd, combo. On a phone each is short; when what it
//           says changes (a house falls, the quest moves, the crowd's mood turns) it opens itself to the full
//           line for a moment (`ribOpen`), and a tap opens it too. Wide screens show every chip in full.
//   line 2  also carries every announcement (`ribCry()`): a banner plays there in its theme colour, large for
//           its first moment (a headline) and then settling, never over the fight; a deed follows it.
// Pausing opens the whole dispatch in the war tent (`ribDispatchHtml()`, wrapped into `pzCampHtml()`): every
// line in full with its meter. There is nothing to switch on or off.
// The old panels still run (their text and bars are read from them) but are hidden by `body.rib`.
// `#rib` is a HUD_GHOST panel: it fades whenever the hero, a foe, a shot or a pickup is under it.
var ribEl = null, ribOpen = null, ribSig = {}, ribCryK = '', ribCryT0 = 0;
function ribOn() { return typeof document !== 'undefined' && !!document.body; }
function ribWide() { return typeof innerWidth !== 'undefined' && innerWidth >= 720; }
function ribSrc(id) {
  const e = $(id); if (!e) return null;
  // every source panel is shown and hidden by an inline display (setStyle), so read that: getComputedStyle
  // here forced a style pass after the frame's writes, five times a frame
  const d = e.style && e.style.display;
  if (d) return d !== 'none' ? e : null;
  if (typeof getComputedStyle !== 'function') return null;
  const cs = getComputedStyle(e); return cs && cs.display !== 'none' ? e : null;
}
// the ribbon's own height, reported by a ResizeObserver after layout instead of read back mid-frame
var ribH = -1, ribRO = null;
function ribWatch(el) {
  if (ribRO || typeof ResizeObserver !== 'function') return;
  try { ribRO = new ResizeObserver(es => { for (const en of es) { const b = en.borderBoxSize && en.borderBoxSize[0]; ribH = b ? b.blockSize : en.target.offsetHeight; } }); ribRO.observe(el); } catch (e) { ribRO = null; }
}
function ribW(el) { const w = el && el.style && el.style.width; const n = parseFloat(w); return isFinite(n) ? Math.max(0, Math.min(100, n)) : 0; }
function ribEsc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function ribTxt(id) { const e = $(id); return e ? String(e.textContent || '').trim() : ''; }
function ribEnsure() {
  if (ribEl || typeof document === 'undefined' || !document.createElement || !document.body) return ribEl;
  ribEl = document.createElement('div'); ribEl.id = 'rib'; ribEl.setAttribute('aria-live', 'polite');
  ribEl.innerHTML = '<div class="rb-boss" id="rb-boss"><b></b><em></em><i><u></u></i></div><div class="rb-row" id="rb-row"></div><div class="rb-cry" id="rb-cry"><b></b><span></span></div>';
  document.body.appendChild(ribEl);
  const row = ribEl.querySelector && ribEl.querySelector('#rb-row');
  if (row && row.addEventListener) row.addEventListener('pointerdown', e => {
    const c = e.target && e.target.closest ? e.target.closest('.rc') : null; if (!c) return;
    e.stopPropagation(); const k = c.getAttribute('data-k');
    ribOpen = ribOpen && ribOpen.k === k && time < ribOpen.until ? null : { k, until: time + 3.5 };
    try { uiTone && uiTone(560); } catch (er) {}
  });
  try { if (typeof HUD_GHOST !== 'undefined' && HUD_GHOST.indexOf('rib') < 0) HUD_GHOST.push('rib'); } catch (e) {}
  return ribEl;
}
// the boss line, or null
function ribBoss() {
  const bh = ribSrc('boss-hud'); if (!bh) return null;
  return { name: ribTxt('boss-name'), pct: ribW($('boss-bar-fill')), rare: (bh.className || '').indexOf('rare') >= 0 };
}
// every live chip: k, short text, full text, meter (−1 none), colour, and the signal whose change opens it
function ribChips() {
  const out = [];
  if (typeof trial !== 'undefined' && trial && typeof isTrialKind === 'function' && isTrialKind(curKind) && typeof trialChipText === 'function') {
    const t = trialChipText(); out.push({ k: 'r', s: t, l: t, p: -1, c: trial.over === 'fail' ? '#ffb0b0' : '#ffd76a', sig: (trial.over || '') + (trial.phase || '') + (trial.lit || 0) + (trial.breach || 0) + (trial.carry ? 1 : 0) });
  }
  if (ribSrc('village-hud') && village && village.towns && village.towns.length) {
    const multi = village.towns.length > 1, lost = !!village.lost;
    const tw = village.towns.map(t => (multi ? 'AB'[t.idx] + ' ' : '') + t.houses.filter(h => !h.dead).length + '/' + t.houses.length).join(' · ');
    const standing = village.towns.reduce((a, t) => a + t.houses.filter(h => !h.dead).length, 0);
    out.push({ k: 't', s: lost ? '🔥 FALLEN' : '🏠 ' + tw, l: lost ? (multi ? '🔥 Both towns have fallen' : '🔥 The village has fallen') : '🏠 ' + (multi ? 'Defend both towns · ' : 'Defend the village · ') + tw, p: ribW($('village-bar')), c: lost ? '#ff8a6a' : '#f5b041', sig: lost ? 'x' : standing });
  }
  if (ribSrc('quest-hud')) {
    const q = $('quest-hud'), done = (q.className || '').indexOf('done') >= 0, ti = ribTxt('qh-title').replace(/^[!?✔❗❓\s]+/u, ''), ob = ribTxt('qh-obj');
    out.push({ k: 'q', s: (done ? '✔ ' : '! ') + ti, l: (done ? '✔ ' : '! ') + ti + (ob ? ' · ' + ob : ''), p: ribW($('qh-fill')), c: done ? '#ffe066' : '#ffd76a', sig: ob + done });
  }
  if (ribSrc('fav-chip')) {
    const f = $('fav-chip'), b = f.querySelector && f.querySelector('b'), u = f.querySelector && f.querySelector('u');
    const tier = ((b && b.textContent) || '').replace(/^.*· /, '').trim();
    out.push({ k: 'f', s: '📣 ' + tier, l: '📣 The crowd: ' + tier + ' · full and they throw gifts', p: ribW(u), c: (f.style.getPropertyValue && f.style.getPropertyValue('--fc')) || '#ffd76a', sig: tier });
  }
  if (ribSrc('combo')) {
    const n = ribTxt('combo-text').replace(/\s*COMBO/i, ''), sub = ribTxt('combo-sub');
    out.push({ k: 'c', s: n, l: n + ' combo' + (sub ? ' · ' + sub : ''), p: -1, c: typeof frenzyT !== 'undefined' && frenzyT > 0 ? '#ff9f1c' : '#ffd43b', sig: null });
  }
  return out;
}
// what line 2 announces now: a banner first, then a deed
function ribCry() {
  if (typeof bannerT !== 'undefined' && bannerT > 0 && bannerText && !(typeof bkIntro === 'function' && bkIntro())) {
    const th = (typeof BN_THEMES !== 'undefined' && BN_THEMES.find(t => bannerText.indexOf(t.m) === 0)) || null;
    return { t: bannerText, s: bannerSub || '', c: th ? th.cloth : '#5a3a12', fade: Math.min(1, bannerT / 0.3) };
  }
  if (typeof featShow !== 'undefined' && featShow > 0) {
    const ft = $('feat-toast'), k = ft && ft.querySelector ? ft.querySelector('.ft-k') : null, n = ft && ft.querySelector ? ft.querySelector('.ft-n') : null;
    if (n) return { t: n.textContent, s: k ? k.textContent : '', c: '#6b4a10', fade: Math.min(1, featShow / 0.3) };
  }
  return null;
}
function ribFit(s, n) {
  if (s.length <= n) return s;
  const parts = s.split(' · '); let a = '';
  for (const p of parts) { const b = a ? a + ' · ' + p : p; if (b.length > n) break; a = b; }
  return a || s.slice(0, n - 1) + '…';
}
// where it sits: wide screens between the hero card and the round buttons, else under them
function ribPlace(el) {
  const F = layFurn(), top = F.top, hudR = F.hudR, hudT = F.hudT, btnL = F.btnL;
  let L = 10, R = 10, T = top + 5, beside = false;
  if (ribWide()) {
    const w = Math.min(640, btnL - hudR - 32);
    if (w >= 380) { const cx = (hudR + btnL) / 2; L = cx - w / 2; R = innerWidth - (cx + w / 2); T = Math.max(8, hudT); beside = true; }
    else { const w2 = Math.min(640, innerWidth - 28); L = (innerWidth - w2) / 2; R = L; }
  }
  const s = el.style, px = v => Math.round(v) + 'px';
  if (s.left !== px(L)) s.left = px(L); if (s.right !== px(R)) s.right = px(R); if (s.top !== px(T)) s.top = px(T);
  return { top, beside, T, w: innerWidth - L - R };
}
function ribUpdate() {
  const on = ribOn() && state === 'play';
  if (document.body && document.body.classList) document.body.classList.toggle('rib', ribOn());
  const el = ribEnsure(); if (!el || !el.style) return;
  if (!on) { if (el.style.display !== 'none') el.style.display = 'none'; return; }
  if (el.style.display !== 'flex') el.style.display = 'flex';
  const wide = ribWide(); if (el.classList) el.classList.toggle('wide', wide);
  const pl = ribPlace(el);
  // line 1: the foe that matters
  const bo = ribBoss(), bx = el.querySelector('#rb-boss');
  if (bx) {
    if (bo) {
      const k = bo.name + '|' + bo.rare;
      if (bx._k !== k) { bx.querySelector('b').textContent = bo.name; bx.className = 'rb-boss on' + (bo.rare ? ' rare' : ''); bx._k = k; }
      const u = bx.querySelector('u'), ws = bo.pct + '%'; if (u.style.width !== ws) u.style.width = ws;
      const em = bx.querySelector('em'), pt = Math.ceil(bo.pct) + '%'; if (em.textContent !== pt) em.textContent = pt;
    } else if (bx._k !== '') { bx.className = 'rb-boss'; bx._k = ''; }
  }
  // line 2: an announcement, or the chips
  const cry = ribCry(), row = el.querySelector('#rb-row'), cx = el.querySelector('#rb-cry');
  if (cry && cx) {
    const k = cry.t + '|' + cry.s + '|' + cry.c;
    if (ribCryK !== k) {
      cx.querySelector('b').textContent = cry.t; cx.querySelector('span').textContent = ribFit(cry.s, wide ? 110 : 60);
      cx.style.setProperty && cx.style.setProperty('--rc', cry.c);
      if (cx.classList) { cx.classList.remove('in'); void cx.offsetWidth; cx.classList.add('in'); }
      ribCryK = k; ribCryT0 = time;
    }
    cx.classList.toggle('big', time - ribCryT0 < 1.2);
    const op = String(cry.fade); if (cx.style.opacity !== op) cx.style.opacity = op; cx.classList.toggle('on', true); if (row) row.classList.toggle('off', true); // toggle with force leaves an unchanged class alone (add re-sets it)
  } else if (cx) { if (cx.classList.contains('on')) { cx.classList.remove('on', 'big'); ribCryK = ''; } if (row) row.classList.toggle('off', false); }
  if (row) {
    const chips = ribChips();
    // full lines when they all fit the strip (wide screens), else short chips that open themselves
    const rw = pl.w || 0, fz = wide ? 7.1 : 6.2;
    const roomy = wide && chips.reduce((a, c) => a + c.l.length * fz + 30, 0) <= rw;
    if (el.classList) el.classList.toggle('roomy', roomy);
    for (const c of chips) if (c.sig !== null) {
      if (ribSig[c.k] !== undefined && ribSig[c.k] !== c.sig && !roomy) ribOpen = { k: c.k, until: time + 2.8 };
      ribSig[c.k] = c.sig;
    }
    for (const k in ribSig) if (!chips.some(c => c.k === k)) delete ribSig[k];
    const open = ribOpen && time < ribOpen.until ? ribOpen.k : '';
    const key = chips.map(c => c.k + (roomy || c.k === open || c.k === 'r' ? c.l : c.s)).join('|') + '|' + open + roomy;
    if (row._k !== key) {
      row.innerHTML = chips.map(c => {
        const full = roomy || c.k === open || c.k === 'r';
        return `<button class="rc rc-${c.k}${c.k === open && !roomy ? ' open' : ''}${full ? ' full' : ''}" data-k="${c.k}" style="--cc:${c.c}"><span>${ribEsc(full ? c.l : c.s)}</span>${c.p >= 0 ? '<i><u></u></i>' : ''}</button>`;
      }).join('');
      row._k = key; row.classList.toggle('has-open', !!open && !roomy);
    }
    if (row.querySelectorAll) row.querySelectorAll('.rc').forEach((b, i) => { const u = b.querySelector('u'); if (u && chips[i]) { const ws = chips[i].p + '%'; if (u.style.width !== ws) u.style.width = ws; } });
  }
  // the side panels sit under the ribbon on a phone, under the furniture when it sits beside it
  ribWatch(el);
  const foot = Math.round(ribH >= 0 ? pl.T + ribH : el.getBoundingClientRect().bottom); // no observer (old browsers, tests): measure
  const sideTop = Math.round(pl.beside ? pl.top : Math.max(pl.top, foot)) + 8;
  hfBottom = Math.max(pl.top, foot);
  for (const id of ['party', 'buff-hud']) { const p = $(id); if (p && p.style && p.style.top !== sideTop + 'px') p.style.top = sideTop + 'px'; }
}
updateHUD = (function (orig) {
  return function () { const r = orig.apply(this, arguments); try { ribUpdate(); } catch (e) {} return r; };
})(updateHUD);
// banners play inside the ribbon: the canvas ribbon is never drawn over the fight
drawBanner = (function (orig) {
  return function () {
    if (ribOn() && state === 'play') { const t = bannerT; bannerT = 0; try { orig.apply(this, arguments); } finally { bannerT = t; } return; }
    return orig.apply(this, arguments);
  };
})(drawBanner);
// pausing opens the whole dispatch in the war tent: every line in full, with its meter
function ribDispatchHtml() {
  const rows = [], bo = ribBoss();
  if (bo) rows.push(`<div class="pd-r pd-boss" style="--cc:${bo.rare ? '#c9a0ff' : '#ff8a6a'}"><b>${ribEsc(bo.name)}</b><em>${Math.ceil(bo.pct)}%</em><i><u style="width:${bo.pct}%"></u></i></div>`);
  for (const c of ribChips()) if (c.k !== 'c') rows.push(`<div class="pd-r" style="--cc:${c.c}"><b>${ribEsc(c.l)}</b>${c.p > 0 ? `<em>${Math.round(c.p)}%</em><i><u style="width:${c.p}%"></u></i>` : ''}</div>`);
  return rows.length ? `<div class="pz-disp"><div class="pd-h">THE FIELD</div>${rows.join('')}</div>` : '';
}
if (typeof pzCampHtml === 'function') pzCampHtml = (function (orig) { return function () { return ribDispatchHtml() + orig.apply(this, arguments); }; })(pzCampHtml);
