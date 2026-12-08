// ======================= THE HALLS: the Pit's descent, the Codex, the merchant's counter =======================
// Built after the Trials so it can wrap the title menu, the Pit panel and both merchants.
//  - the phone's big sticky button follows the menu: on THE PIT it enters the pit (it used to begin a hunt)
//  - THE PIT panel is a descent card: today's best, streak, the curses to come (the date's seed, so true for
//    everyone) and four short rules instead of two paragraphs
//  - CONTROLS and the Chronicle are one entry, THE CODEX, with two tabs: MOVES (each move with its key or
//    button only on the input you use: no keyboard keys on a phone or tablet) and CONTROLS (the old panel)
//  - both merchants open with the counter: your hero as they stand (the run's own blade), HP with what a
//    draught would restore, the party, brews and logs, so you buy for what you need

// ---------- the phone CTA follows the selected entry ----------
function ctaMode() { const it = MENU[menuIdx]; return it && it.id === 'pit' ? 'pit' : 'hunt'; }
function ctaSync() {
  const go = $('tm-go'); if (!go || state !== 'title') return;
  const pit = ctaMode() === 'pit', s = typeof readSaga === 'function' ? readSaga() : null;
  go.textContent = pit ? '⚔ ENTER THE PIT' : s ? '▶ CONTINUE · WAVE ' + s.w : 'BEGIN THE HUNT';
  setClassOn(go, 'pit', pit);
}
(function () { // replace the old click handler (it always began or continued a hunt)
  const go = $('tm-go'); if (!go || !go.cloneNode || !go.parentNode || !go.parentNode.replaceChild) return;
  const n = go.cloneNode(true); go.parentNode.replaceChild(n, go);
  n.addEventListener('click', () => { initAudio(); if (ctaMode() === 'pit') enterPit(); else if (readSaga()) continueSaga(); else beginRun(); });
})();

// ---------- THE PIT: the descent card ----------
function pitCurseLadder(day, n) { // the same draw pitAddCurse() makes, wave by wave, for any day
  const got = [], out = [];
  for (let w = 3; out.length < n; w += 3) {
    const r = pitRng(pitHash(day, w, 'curse')), free = PIT_CURSES.filter(c => !got.includes(c.id)), pool = free.length ? free : PIT_CURSES;
    const c = pool[Math.floor(r() * pool.length)]; got.push(c.id); out.push({ w, c });
  }
  return out;
}
function pitPanelHtml() {
  const b = pitBestToday(), st = streakNow(), fz = meta.freezes || 0, day = dayNum();
  const trail = b ? (b.t || '').split('').map(c => PIT_GLYPH[c] || '').join('') : '';
  const lad = pitCurseLadder(day, 5).map(({ w, c }) => { const past = b && b.w > w; return `<li class="${past ? 'past' : ''}"><i>W${w}</i><b>${c.name}</b><span>${c.desc}</span>${past ? '<u>✔</u>' : ''}</li>`; }).join('');
  return `<div class="tm-ph">THE PIT · ${pitDate(day)}</div>
    <div class="pit-top"><div class="pt-best"><small>${b ? 'YOUR DEEPEST TODAY' : 'TODAY\'S DESCENT'}</small><b>${b ? 'WAVE ' + b.w : 'UNTOUCHED'}</b><em>${b ? b.k + ' slain · fall and go again, the best counts' : 'One arena. Wave on wave. How deep can you go?'}</em></div>
      <div class="pt-side"><span><b>🔥 ${st}</b><small>STREAK</small></span><span><b>❄ ${fz}/${FREEZE_MAX}</b><small>FREEZES</small></span></div></div>
    ${b ? `<div class="dly-trail" aria-label="Waves survived">${trail}</div>` : ''}
    <div class="pit-lad"><div class="pl-h"><span>THE CURSES TO COME</span><em>a new curse every third wave</em></div><ol>${lad}</ol></div>
    <div class="pit-rules"><span>🏚 No villages or blessings</span><span>🏪 The merchant's house moves each wave</span><span>🪵 Fell trees for gold and walls</span><span>🌍 The same pit for everyone today</span></div>
    <div class="pit-bonus">${pitDayRdy()} · next pit in ${pitCountdown()}</div>
    <div class="hire-seg pit-acts"><button class="hire-n on" id="pit-go">ENTER THE PIT</button>${b ? '<button class="hire-n" id="pit-share">SHARE RESULT</button>' : ''}</div>
    <div class="tm-pd" id="pit-msg" style="margin-top:8px;min-height:1.2em"></div>
    <div class="tm-pd pit-fine">❄ A freeze saves your streak on a missed day; earn one every 7th day.</div>`;
}

// ---------- THE CODEX: Controls and the Chronicle in one ----------
var codexTab = 'moves';
(function () {
  const li = MENU.findIndex(m => m.id === 'lore'); if (li >= 0) MENU.splice(li, 1);
  const k = MENU.find(m => m.id === 'keys'); if (k) { k.label = 'THE CODEX'; k.sub = 'Moves, combos, feats and controls'; }
})();
function keysOnTitle() { return state === 'title' && MENU[menuIdx] && MENU[menuIdx].id === 'keys' && codexTab === 'controls'; }
const CODEX_MOVES = [
  ['move', 'Move', 'Drag anywhere on the screen. Your blade strikes on its own: you choose where to stand.'],
  ['dash', 'Dash', 'A burst of speed through danger; your shield bashes whatever you hit.'],
  ['parry', 'Parry', 'Time it as an arrow, fireball or blow lands to strike it back. No cooldown.'],
  ['spin', 'Spin', 'A whirl that hits all round you and breaks shields. The answer to being surrounded.'],
  ['cast', 'Cast', 'Three charges of piercing bolts: each runs through three foes, then bursts.'],
  ['ult', 'Meteor', 'Charged by fighting. Calls a storm of meteors down on the field.'],
  ['wall', 'Wall', 'Spend 3 logs on a palisade across your facing.'],
  ['fire', 'Fire', 'Spend 2 logs on a campfire that heals you and scares foes.']
];
function codexKey(a) {
  const kb = keysShowKb(), pd = padShown(), out = [];
  if (a === 'move') { if (kb) out.push(keyMoveName()); if (pd) out.push('L-STICK'); return out; }
  if (kb) { try { out.push(keyName(a)); } catch (e) {} }
  if (pd) { try { const b = padCode(a); if (b >= 0) out.push(padLabel(b)); } catch (e) {} }
  return out.filter(x => x && x !== 'unbound');
}
function codexTabs() {
  const t = (id, n) => `<button class="${codexTab === id ? 'on' : ''}" data-t="${id}" role="tab">${n}</button>`;
  return `<div class="cx-tabs" role="tablist">${t('moves', 'MOVES')}${t('deeds', 'DEEDS')}${t('controls', 'CONTROLS')}</div>`;
}
// three pages, not one long scroll: the moves and their combos, the feats and deeds, and the controls
function codexMovesHtml() {
  const kb = keysShowKb(), touch = !kb && !padShown();
  let h = `<div class="tm-pd">${touch ? 'Every move is a medallion on the thumb wheel at the bottom right.' : 'Each move with the ' + (kb ? 'key' : 'button') + ' that fires it. Change them on the CONTROLS tab.'}</div><div class="cx-moves">`;
  h += CODEX_MOVES.map(([a, n, d]) => { const ks = codexKey(a); return `<div class="cx-m"><b>${n}</b>${ks.length ? ks.map(k => `<span class="tm-cap">${k}</span>`).join('') : ''}<em>${a === 'move' && !touch && kb ? 'Or drag on a touch screen. ' : ''}${d}</em></div>`; }).join('') + '</div>';
  let mv = movesHtml(); if (typeof armsHtml === 'function') mv = mv.replace(armsHtml(), ''); // feats live on the DEEDS tab
  if (typeof stableHtml === 'function') { const st = stableHtml(); if (st) mv = mv.replace(st, `<details class="cx-tips"><summary>THE WARHORSE</summary><div class="cx-fold">${st}</div></details>`); }
  if (!kb) mv = mv.replace(/\s*\[[^\]]*\]/g, '');
  // Parry is already a move above: the combos list starts at what chains
  if (typeof document !== 'undefined' && document.createElement) {
    try { const d = document.createElement('div'); d.innerHTML = mv; const m = d.querySelector && d.querySelector('.moves'); if (m && m.children && m.children[0] && /^Parry/.test(m.children[0].textContent || '')) { m.removeChild(m.children[0]); mv = d.innerHTML; } } catch (e) {}
  }
  h += '<div class="tm-ph cx-sub">COMBO MOVES</div><div class="tm-pd">Fire the moves in quick succession.</div>' + mv;
  h += '<details class="cx-tips"><summary>FIELD TIPS</summary><ul class="tm-tips">' + TIPS.map(t => `<li>${t}</li>`).join('') + '</ul></details>';
  return h;
}
function codexDeedsHtml() { return (typeof armsHtml === 'function' ? armsHtml() : '') + featsHtml(); }
renderMenu = (function (orig) {
  return function () {
    orig.apply(this, arguments);
    if (state !== 'title') return;
    ctaSync();
    const it = MENU[menuIdx], p = $('menu-panel'); if (!it || it.id !== 'keys' || !p) return;
    const back = '<button class="tm-back show" id="tm-back">◀ BACK TO MENU</button>';
    if (codexTab === 'moves') p.innerHTML = codexTabs() + codexMovesHtml() + back;
    else if (codexTab === 'deeds') p.innerHTML = codexTabs() + codexDeedsHtml() + back;
    else p.innerHTML = codexTabs() + String(p.innerHTML).replace('<div class="tm-ph">CONTROLS</div>', '');
    if (p.querySelectorAll) {
      p.querySelectorAll('.cx-tabs button').forEach(b => { b.onclick = e => { if (e && e.stopPropagation) e.stopPropagation(); initAudio(); codexTab = b.dataset.t; panelFocus = true; subIdx = codexTab === 'controls' ? -1 : 0; keysCap = null; uiTone(620); renderMenu(); }; });
      if (codexTab === 'controls') keysBind(p);
    }
    const bk = $('tm-back'); if (bk) bk.onclick = () => { panelFocus = false; keysCap = null; uiTone(400); renderMenu(); };
  };
})(renderMenu);
menuKey = (function (orig) {
  return function (e) {
    if (state === 'title' && !beginning && panelFocus && MENU[menuIdx] && MENU[menuIdx].id === 'keys' && codexTab !== 'controls' && (e.code === 'ArrowRight' || e.code === 'KeyD')) { codexTab = codexTab === 'moves' ? 'deeds' : 'controls'; subIdx = codexTab === 'controls' ? -1 : 0; uiTone(620); renderMenu(); return; }
    return orig.apply(this, arguments);
  };
})(menuKey);

// ---------- the merchant's counter: your hero, HP, party, brews and logs above the wares ----------
const COUNTER_ENT = { x: 0, y: 0, facing: 0.5, walkPhase: 0, vx: 0, vy: 0, hitFlash: 0, invuln: 0 };
let counterSwing = 1.2;
function counterHtml(cvId, draught) {
  const hp = Math.max(0, Math.round(player.hp)), mx = Math.max(1, Math.round(player.maxHp)), pct = Math.min(100, hp / mx * 100);
  const heal = draught ? Math.min(100 - pct, draught / mx * 100) : 0;
  const party = companions.map(c => `<span class="ct-ally${c.down ? ' down' : ''}" title="${c.name}">${c.down ? '🪦' : (CTYPES[c.type] ? CTYPES[c.type].icon : '⚔️')}<i style="width:${c.down ? 0 : Math.round(Math.max(0, c.hp) / Math.max(1, c.maxHp) * 100)}%"></i></span>`).join('');
  const buffs = Object.keys(BUFFS).filter(hasBuff).map(id => `<span class="ct-buff" title="${BUFFS[id].name}">${BUFFS[id].icon}<sub>${activeBuffs[id]}</sub></span>`).join('');
  const low = pct < 50;
  return `<div class="counter${low ? ' low' : ''}"><canvas id="${cvId}" width="120" height="132" aria-label="Your hero"></canvas><div class="ct-r">
    <div class="ct-hp"><i class="f" style="width:${pct}%"></i>${heal > 0.5 ? `<i class="g" style="left:${pct}%;width:${heal}%"></i>` : ''}<span>${hp} / ${mx} HP${heal > 0.5 ? ` <em>· a draught +${Math.round(draught)}</em>` : ''}</span></div>
    <div class="ct-row">${party || '<span class="ct-none">No allies</span>'}<span class="ct-gap"></span>${buffs}<span class="ct-wood">🪵 ${wood}</span></div></div></div>`;
}
function counterDraw(dt) {
  counterSwing -= dt; if (counterSwing < -3) counterSwing = 0.3;
  COUNTER_ENT.facing = 0.5 + Math.sin(time * 0.8) * 0.2;
  for (const [modal, id] of [['merchant-modal', 'mc-cv'], ['pit-shop', 'ps-cv']]) {
    const md = $(modal); if (!md || md.style.display !== 'flex') continue;
    const cv = $(id); if (!cv || !cv.getContext) continue;
    heroPortrait(cv, { ent: COUNTER_ENT, k: player.weapon, tier: player.swordTier, lightning: player.lightning, swing: counterSwing, s: 1.55, ox: 0.46, oy: 0.95, glow: '#ffb347', dark: false });
  }
}
// drawn first in render(), which then repaints the whole game canvas over the borrowed corner
render = (function (orig) { return function () { if (state !== 'play' && state !== 'title') { try { counterDraw(1 / 60); } catch (e) {} } return orig.apply(this, arguments); }; })(render);
renderShop = (function (orig) {
  return function () {
    const r = orig.apply(this, arguments);
    const top = document.querySelector ? document.querySelector('#merchant-modal .mc-top') : null;
    if (top && top.insertAdjacentHTML) {
      const old = $('mc-counter'); if (old && old.remove) old.remove();
      const draught = player.hp < player.maxHp && gold >= 30 + wave * 5 ? Math.min(player.maxHp - player.hp, Math.round(player.maxHp * 0.25)) : 0;
      top.insertAdjacentHTML('beforeend', `<div id="mc-counter">${counterHtml('mc-cv', draught)}</div>`);
    }
    return r;
  };
})(renderShop);
pitShopHtml = (function (orig) {
  return function () {
    const draught = player.hp < player.maxHp && gold >= pitHealPrice() ? Math.min(player.maxHp - player.hp, Math.round(player.maxHp * 0.25)) : 0;
    return String(orig.apply(this, arguments)).replace(/(<div class="ps-gold">[^<]*<\/div>)/, '$1' + counterHtml('ps-cv', draught));
  };
})(pitShopHtml);

// ---------- the game over screen: an epitaph, THE FALL / YOUR LEGEND tabs, one action bar ----------
// the hero lies before their stone at the top; the fall report and the ember offer sit on the first tab,
// the Legend card and the Ballad on the second; RISE AGAIN and NEW RUN never scroll away
var goTab = 'fall';
const FALLEN_ENT = { x: 0, y: 0, facing: 0.2, walkPhase: 0, vx: 0, vy: 0, hitFlash: 0, invuln: 0 };
function goSetTab(t) {
  goTab = t === 'legend' ? 'legend' : 'fall';
  const m = $('gameover-modal'); setClassOn(m, 't-legend', goTab === 'legend');
  const tb = $('go-tabs');
  if (tb && tb.querySelectorAll) tb.querySelectorAll('button').forEach(b => { setClassOn(b, 'on', b.dataset.t === goTab); if (goTab === 'legend' && b.dataset.t === 'legend') setClassOn(b, 'seen', true); });
  if (m && m.scrollTop !== undefined) m.scrollTop = 0;
}
(function () {
  const tb = $('go-tabs'); if (!tb || !tb.querySelectorAll) return;
  tb.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { initAudio(); uiTone(620); goSetTab(b.dataset.t); }));
})();
function goEpitaph() {
  const name = typeof balladTitle === 'function' && !pitRun ? balladTitle() : '';
  const w = WEAPONS[player.weapon] ? WEAPONS[player.weapon].name : '';
  return `${name ? '<b>' + name + '</b> · ' : ''}${kills} slain${w ? ' · ' + w : ''}`;
}
renderGameOver = (function (orig) {
  return function () {
    const r = orig.apply(this, arguments);
    const ep = $('go-epi'); if (ep) ep.innerHTML = goEpitaph();
    const tb = $('go-tabs'); if (tb && tb.querySelectorAll) tb.querySelectorAll('button').forEach(b => setClassOn(b, 'seen', false));
    goSetTab('fall');
    return r;
  };
})(renderGameOver);
function goStone(m, W, H) { // a weathered stone behind the fallen hero
  const x = W * 0.17, y = H * 0.9, w = W * 0.2, h = H * 0.7;
  m.fillStyle = '#4a4352'; m.strokeStyle = '#211c27'; m.lineWidth = 2;
  m.beginPath(); m.moveTo(x - w / 2, y); m.lineTo(x - w / 2, y - h + w / 2); m.arc(x, y - h + w / 2, w / 2, Math.PI, 0); m.lineTo(x + w / 2, y); m.closePath(); m.fill(); m.stroke();
  m.fillStyle = 'rgba(255,255,255,0.08)'; m.fillRect(x - w / 2 + 3, y - h + w / 2, 3, h - w / 2 - 4);
  m.strokeStyle = '#2a2430'; m.lineWidth = 2.4; m.beginPath(); m.moveTo(x, y - h * 0.78); m.lineTo(x, y - h * 0.42); m.moveTo(x - w * 0.22, y - h * 0.66); m.lineTo(x + w * 0.22, y - h * 0.66); m.stroke();
  m.fillStyle = '#2b2a22'; m.beginPath(); m.ellipse(W * 0.5, y + 2, W * 0.44, 7, 0, 0, TAU); m.fill();
}
counterDraw = (function (orig) {
  return function (dt) {
    orig.apply(this, arguments);
    const md = $('gameover-modal'); if (!md || md.style.display !== 'flex') return;
    const cv = $('go-cv'); if (!cv || !cv.getContext) return;
    FALLEN_ENT.walkPhase = 0; FALLEN_ENT.facing = 0.2;
    heroPortrait(cv, { ent: FALLEN_ENT, k: player.weapon, tier: player.swordTier, swing: 0, s: 1.3, ox: 0.94, oy: 0.76, rot: -Math.PI / 2, dim: 0.28, glow: '#c9583a', under: goStone });
  };
})(counterDraw);

// ---------- the blessing screen: your hero, the war sheet, and each blessing as a before → after ----------
// every blessing is a plain stat change (applyUpgrade in p2_logic.js), so its effect on THIS hero is worked
// out here without applying anything: the card lists the numbers it moves, and hovering or touching a card
// lights the same cells on the war sheet and tints the hero in the blessing's colour
const US_CELLS = [['dmg', '⚔', 'DMG'], ['hp', '❤', 'HP'], ['crit', '🎯', 'CRIT'], ['spd', '👢', 'SPD'], ['reach', '🌪', 'REACH'], ['guard', '🛡', 'GUARD']];
function usNow() {
  return { dmg: atkDmg(), hp: Math.round(player.maxHp), crit: Math.round(critCh() * 100), spd: Math.round(player.speed), reach: Math.round(player.range), guard: Math.round(player.armor * 100) };
}
function blessDelta(id) { // [label, before, after] rows and the war-sheet cells they move
  const n = usNow(), p = player, rows = [], cells = {};
  const row = (lab, a, b, unit, cell) => { rows.push([lab, a + (unit || ''), b + (unit || '')]); if (cell) cells[cell] = b; };
  if (id === 'dmg') { row('Damage', n.dmg, Math.round(n.dmg * Math.round(p.damage * 1.15) / Math.max(1, p.damage)), '', 'dmg'); row('Blade tier', p.swordTier, p.swordTier + 1); }
  else if (id === 'cleave') row('Reach', n.reach, Math.round(p.range * 1.12), '', 'reach');
  else if (id === 'vamp') row('Heal per hit', vampAmt(), vampAmt() + 2, ' HP');
  else if (id === 'lightning') row('Spark targets', p.lightning, p.lightning + 1);
  else if (id === 'armor') { row('Max HP', n.hp, n.hp + 30, '', 'hp'); row('Damage taken', '−' + n.guard, '−' + Math.round(Math.min(0.35, p.armor + 0.08) * 100), '%', 'guard'); }
  else if (id === 'swift') { row('Speed', n.spd, Math.round(p.speed * 1.08), '', 'spd'); row('Dash cooldown', p.dashMaxCd.toFixed(1), (p.dashMaxCd * 0.88).toFixed(1), 's'); }
  else if (id === 'crit') { const add = Math.min(0.6, p.crit + 0.07) - p.crit; row('Crit chance', n.crit, Math.min(85, Math.round((critCh() + add) * 100)), '%', 'crit'); }
  else if (id === 'squad') row('Allies', companions.length + ' fighting', companions.length ? '+15% dmg, +18% HP' : 'none yet');
  else if (id === 'arcane') row('Meteor charge', Math.round(p.ultGain * 100), Math.round(p.ultGain * 120), '%');
  return { rows, cells };
}
function usSheet(pv) {
  const n = usNow();
  return US_CELLS.map(([k, ic, lab]) => { const up = pv && pv[k] !== undefined && String(pv[k]) !== String(n[k]); const unit = k === 'crit' || k === 'guard' ? '%' : '';
    return `<span class="us-c${up ? ' up' : ''}" data-k="${k}"><small>${ic} ${lab}</small><b>${n[k]}${unit}</b>${up ? `<i>→ ${String(pv[k]).replace('−', '')}${unit}</i>` : ''}</span>`; }).join('');
}
let usColour = '';
function usPreview(cells, col) {
  const sh = $('us-sheet'); if (sh) sh.innerHTML = usSheet(cells);
  const us = $('us-box'); if (us) { setClassOn(us, 'pv', !!cells); if (us.style && us.style.setProperty) us.style.setProperty('--uc', col || '#ffb347'); }
  usColour = cells ? (col || '') : '';
}
openUpgradeModal = (function (orig) {
  return function () {
    const r = orig.apply(this, arguments);
    const st = $('up-stage'); if (!st) return r;
    if (pitRun || state !== 'upgrade') { st.innerHTML = ''; return r; }
    const pct = Math.max(0, Math.min(100, player.hp / Math.max(1, player.maxHp) * 100));
    st.innerHTML = `<div class="us" id="us-box"><canvas id="up-cv" width="120" height="132" aria-label="Your hero"></canvas><div class="us-r"><div class="us-sheet" id="us-sheet">${usSheet(null)}</div><div class="us-hp" title="Health"><i style="width:${pct}%"></i></div><div class="us-build">${$('up-build').innerHTML ? String($('up-build').innerHTML).replace(/<span>YOUR BUILD<\/span>/, '') : ''}</div></div></div>`;
    usColour = '';
    const box = $('card-container'); if (!box || !box.children) return r;
    [...box.children].forEach(card => {
      const t = card.querySelector ? card.querySelector('.card-title') : null, title = t ? t.textContent : '';
      const u = UPGRADES.find(x => x.title === title); if (!u) return;
      const d = blessDelta(u.id); if (!d.rows.length) return;
      if (card.insertAdjacentHTML) {
        const anchor = card.querySelector('.bc-pips, .bc-rank');
        const html = `<div class="bc-delta">${d.rows.map(([l, a, b]) => `<span>${l}<b><em>${a}</em> → <i>${b}</i></b></span>`).join('')}</div>`;
        if (anchor && anchor.insertAdjacentHTML) anchor.insertAdjacentHTML('beforebegin', html); else card.insertAdjacentHTML('beforeend', html);
      }
      const col = card.style && card.style.getPropertyValue ? card.style.getPropertyValue('--cc') : '';
      const on = () => usPreview(d.cells, col), off = () => usPreview(null);
      if (card.addEventListener) { card.addEventListener('pointerenter', on); card.addEventListener('pointerleave', off); card.addEventListener('focus', on); card.addEventListener('touchstart', on, { passive: true }); }
    });
    return r;
  };
})(openUpgradeModal);
counterDraw = (function (orig) {
  return function (dt) {
    orig.apply(this, arguments);
    const md = $('upgrade-modal'); if (!md || md.style.display !== 'flex') return;
    const cv = $('up-cv'); if (!cv || !cv.getContext) return;
    heroPortrait(cv, { ent: COUNTER_ENT, k: player.weapon, tier: player.swordTier, lightning: player.lightning, swing: counterSwing, s: 1.55, ox: 0.46, oy: 0.95, glow: (usColour && /^#[0-9a-f]{6}$/i.test(usColour.trim()) ? usColour.trim() : '#ffb347'), dark: false });
  };
})(counterDraw);

// ---------- the pause screen: the war tent ----------
// what you pause to check: your hero and their numbers, the party, and how the run stands; and before
// you leave, what leaving banks and whether the run survives it
function pzEmbers() { // what leaving now would pay, worked out without paying it (runEmbers() books runPaid and the daily)
  if (kills < 1) return 0;
  const rp = runPaid, cd = claimDaily; let r = { base: 0 };
  try { claimDaily = () => 0; r = runEmbers(); } catch (e) {} finally { runPaid = rp; claimDaily = cd; }
  return r.base + (dailyReady() && !pitRun ? dailyBonus() : 0);
}
function pzQuitText() {
  const e = pzEmbers(), s = typeof readSaga === 'function' ? readSaga() : null, mine = s && s.id === runId;
  const pay = e > 0 ? `<b>+${e} embers</b> banked now` : 'nothing banked yet (slay a foe first)';
  if (pitRun) return `Leaving: ${pay}. The Pit is not saved; your best today still counts.`;
  return mine ? `Save &amp; quit: ${pay}, and the saga waits at <b>wave ${s.w}</b>.` : `Main menu: ${pay}. No waystone yet, so <b>this run ends</b>; clear the wave to save it.`;
}
function pzCampHtml() {
  const foes = enemies.filter(e => !e.dead).length + waveQueue.length, nd = wave % 3 === 0 ? 0 : Math.ceil(wave / 3) * 3 - wave;
  return counterHtml('pz-cv', 0) + `<div class="us" id="pz-sheet"><div class="us-r"><div class="us-sheet">${usSheet(null)}</div></div></div>`
    + `<div class="pz-chips"><span class="${foes ? 'hot' : ''}"><b>${foes}</b><small>FOES LEFT</small></span><span><b>${kills}</b><small>SLAIN</small></span><span class="${nd === 0 && !pitRun ? 'hot' : ''}"><b>${pitRun ? '—' : nd === 0 ? 'NOW' : nd}</b><small>${pitRun ? 'NO DRAGON' : nd === 0 ? 'DRAGON WAVE' : 'TO DRAGON'}</small></span></div>`;
}
togglePause = (function (orig) {
  return function () {
    const r = orig.apply(this, arguments);
    if (state !== 'paused') return r;
    const wh = $('pz-where'); if (wh) wh.textContent = (pitRun ? 'THE PIT · ' : '') + 'WAVE ' + wave + ' · ' + String(landName()).toUpperCase();
    const c = $('pz-camp'); if (c) c.innerHTML = pzCampHtml();
    const q = $('pz-quit'); if (q) q.innerHTML = pzQuitText();
    return r;
  };
})(togglePause);
counterDraw = (function (orig) {
  return function (dt) {
    orig.apply(this, arguments);
    const md = $('pause-modal'); if (!md || md.style.display !== 'flex') return;
    const cv = $('pz-cv'); if (!cv || !cv.getContext) return;
    heroPortrait(cv, { ent: COUNTER_ENT, k: player.weapon, tier: player.swordTier, lightning: player.lightning, swing: counterSwing, s: 1.55, ox: 0.46, oy: 0.95, glow: '#9ad1ff', dark: false });
  };
})(counterDraw);

// ---------- the Forge: the anvil, the hunt you will start, and tempers you hold to strike ----------
// the panel used to be a price list; now it shows what the NEXT hunt starts with (the real numbers for the
// weapon you carry), each temper as now → next, how far each masterwork is in tempers and embers, the
// smith's pick, and a temper is struck by holding the button (a stray tap while scrolling spends nothing;
// keyboard, pad and Enter still temper at once)
const FG_HOLD = 0.55;
let fgPv = -1, fgBurst = 0, fgSwing = 1;
const fgRise = l => l >= 2 ? '70% + BLAST' : l ? '40% HP' : 'NONE';
function fgNow(over) { // the starting numbers of the next hunt; over = {id: level} to look ahead
  const L = id => over && over[id] != null ? over[id] : (meta[id] || 0), w = WEAPONS[selectedWeapon] || WEAPONS.sword;
  return { vit: 150 + 15 * L('vit'), might: Math.round(Math.round(28 * w.dmg) * (1 + L('might') * 0.06)), fort: '+' + L('fort') * 10 + '%', wind: fgRise(L('wind')), mw: FORGE.filter(f => L(f.id) >= f.max).length + ' / ' + FORGE.length };
}
const FG_CELLS = [['vit', '❤', 'MAX HP'], ['might', '⚔', 'DAMAGE'], ['fort', '🪙', 'GOLD'], ['wind', '↺', 'RISE'], ['mw', '★', 'MASTERWORKS']];
function fgSheet(i) {
  const f = FORGE[i], n = fgNow(), lv = f ? (meta[f.id] || 0) : 0, nx = f && lv < f.max ? fgNow({ [f.id]: lv + 1 }) : null;
  return FG_CELLS.map(([k, ic, lab]) => { const up = nx && String(nx[k]) !== String(n[k]);
    return `<span class="us-c${up ? ' up' : ''}"><small>${ic} ${lab}</small><b>${n[k]}</b>${up ? `<i>→ ${nx[k]}</i>` : ''}</span>`; }).join('');
}
function fgToGo(f) { let s = 0; for (let l = meta[f.id] || 0; l < f.max; l++) s += f.cost(l); return s; }
function fgReach() { // how many tempers the purse covers, cheapest first
  const lv = {}; FORGE.forEach(f => lv[f.id] = meta[f.id] || 0); let e = meta.embers, n = 0;
  for (;;) { let b = null; FORGE.forEach(f => { if (lv[f.id] < f.max && (!b || f.cost(lv[f.id]) < b.cost(lv[b.id]))) b = f; }); if (!b || b.cost(lv[b.id]) > e) return { n, next: b ? b.cost(lv[b.id]) - e : 0 }; e -= b.cost(lv[b.id]); lv[b.id]++; n++; }
}
function fgPick() { // the smith's pick: a first rise, else the least-tempered thing you can afford, else what to save for
  const open = FORGE.map((f, i) => ({ f, i, l: meta[f.id] || 0, c: f.cost(meta[f.id] || 0) })).filter(o => o.l < o.f.max);
  if (!open.length) return -1;
  const can = open.filter(o => o.c <= meta.embers), w = can.find(o => o.f.id === 'wind' && !o.l);
  if (w) return w.i;
  const pool = can.length ? can : open; pool.sort((a, b) => a.l / a.f.max - b.l / b.f.max || a.c - b.c); return pool[0].i;
}
function fgDelta(f, l) {
  if (l >= f.max) return `<span class="fg-d done">★ ${f.mw.split(':')[0].toUpperCase()} IS YOURS</span>`;
  const a = fgNow(), b = fgNow({ [f.id]: l + 1 }), lab = { vit: 'max HP', might: 'damage', fort: 'gold', wind: 'rise' }[f.id];
  return `<span class="fg-d">${ROMAN[l] || '0'} → <b>${ROMAN[l + 1]}</b> · ${lab} <em>${a[f.id]}</em> → <i>${b[f.id]}</i></span>`;
}
function forgeHtml() {
  const r = fgReach(), pick = fgPick(), sel = panelFocus && subIdx >= 0 && subIdx < FORGE.length ? subIdx : fgPv;
  const allDone = FORGE.every(f => (meta[f.id] || 0) >= f.max);
  const pn = ''; // the pick is badged on its own row
  const purse = allDone ? 'Every masterwork is forged. Embers now pack provisions.' : (r.n ? `Enough for <b>${r.n}</b> temper${r.n > 1 ? 's' : ''} today.` : `<b>${r.next}</b> more embers to your next temper.`) + pn;
  const rows = FORGE.map((f, i) => {
    const l = meta[f.id] || 0, mx = l >= f.max, cost = f.cost(l), can = !mx && meta.embers >= cost, left = f.max - l;
    const ladder = pips(l, f.max).replace(/<\/i>$/, '') + '</i>';
    return `<div class="tm-f fg-r${panelFocus && subIdx === i ? ' hi' : ''}${mx ? ' mx' : ''}${i === pick ? ' rec' : ''}" data-f="${i}">${i === pick ? `<span class="fg-rec">⚒ ${can ? "SMITH'S PICK" : 'SAVE FOR THIS'}</span>` : ''}${SVGF[f.id]}<div><div class="fn">${f.name.toUpperCase()}</div>${fgDelta(f, l)}
      <div class="fp fg-lad">${ladder}<b class="fg-star${mx ? ' on' : ''}">★</b></div>
      <div class="fmw${mx ? ' on' : ''}">${mx ? '★ ' + f.mw : `<u>${f.mw.split(':')[0]}</u> in ${left} temper${left > 1 ? 's' : ''} · ${fgToGo(f)} embers<span class="fmw-d">:${f.mw.slice(f.mw.indexOf(':') + 1)}</span>`}</div></div>
      <button class="tm-buy fg-hold" ${can ? '' : 'disabled'}>${mx ? 'MASTERED' : `<span class="fg-hl">${can ? 'HOLD TO TEMPER' : 'NEED'}</span><span class="fg-c">${cost}${SVG_EMBER}</span>`}</button></div>`;
  }).join('');
  const provs = PROVS.map((v, j) => {
    const i = FORGE.length + j, packed = !!(meta.prov && meta.prov[v.id]), can = !packed && meta.embers >= v.cost;
    return `<div class="tm-f tm-pv fg-p${panelFocus && subIdx === i ? ' hi' : ''}${packed ? ' packed' : ''}" data-f="${i}"><span class="pv-ico">${v.icon}</span><div><div class="fn">${v.name.toUpperCase()}</div><div class="fd">${v.desc}</div></div><button class="tm-buy fg-hold" ${can ? '' : 'disabled'}>${packed ? 'PACKED ✔' : `<span class="fg-hl">${can ? 'HOLD TO PACK' : 'NEED'}</span><span class="fg-c">${v.cost}${SVG_EMBER}</span>`}</button></div>`;
  }).join('');
  const packed = PROVS.filter(v => meta.prov && meta.prov[v.id]);
  return `<div class="tm-ph">THE FORGE <span class="tm-bal" style="margin-left:auto">${SVG_EMBER}${meta.embers}</span></div>
    <div class="fg-anvil"><canvas id="fg-cv" width="150" height="160" aria-label="Your hero at the anvil"></canvas><div class="us-r"><div class="fg-k">NEXT HUNT STARTS WITH</div><div class="us-sheet fg-sheet" id="fg-sheet">${fgSheet(sel)}</div><div class="fg-purse">${purse}</div></div></div>
    <div class="tm-forge">${rows}</div>
    <div class="tm-ph" style="margin-top:18px;font-size:15px">PROVISIONS</div><div class="tm-pd">For your next new hunt only.${packed.length ? ` <b style="color:var(--gold)">Packed: ${packed.map(v => v.icon).join(' ')}</b>` : ''}</div>
    <div class="tm-forge">${provs}</div>
    ${storageOK ? '' : '<div class="tm-pd" style="margin:16px 0 6px">⚠ This viewer blocks saving.</div>'}<div class="tm-xfer"><button class="tm-buy" id="tm-saves">💾 SAVE &amp; LOAD</button></div>
    <button class="tm-back show" id="tm-back">◀ BACK TO MENU</button>`;
}
function fgPreview(i) { fgPv = i; const sh = $('fg-sheet'); if (sh) sh.innerHTML = fgSheet(i); }
forgeAct = (function (orig) { // every temper or pack (hold, Enter, pad) flares the hero at the anvil
  return function (i) { const before = meta.embers; const r = orig.apply(this, arguments); if (meta.embers < before) { fgBurst = 1; fgSwing = 0.3; if (i < FORGE.length) fgPv = i; } return r; };
})(forgeAct);
function fgStrike(i) { forgeAct(i); }
function fgBind(p) {
  if (!p || !p.querySelectorAll) return;
  p.querySelectorAll('.tm-f').forEach(el => {
    const i = +el.dataset.f, b = el.querySelector('.fg-hold');
    el.onclick = e => { initAudio(); panelFocus = true; subIdx = i; if (i < FORGE.length) fgPreview(i); p.querySelectorAll('.tm-f').forEach(x => setClassOn(x, 'hi', x === el)); };
    el.onpointerenter = () => { if (i < FORGE.length) fgPreview(i); };
    if (!b || b.disabled) return;
    let t = null, held = false;
    const stop = () => { if (t) clearTimeout(t); t = null; setClassOn(b, 'heat', false); };
    b.onpointerdown = e => { initAudio(); held = false; setClassOn(b, 'heat', true); uiTone(300, 0.05, 0.05); if (i < FORGE.length) fgPreview(i); t = setTimeout(() => { t = null; held = true; setClassOn(b, 'heat', false); fgStrike(i); }, FG_HOLD * 1000); };
    b.onpointerup = b.onpointerleave = b.onpointercancel = stop;
    b.oncontextmenu = e => { if (e && e.preventDefault) e.preventDefault(); };
    // a press from the keyboard or a pad arrives as a click with no pointer: temper at once
    b.onclick = e => { if (e && e.stopPropagation) e.stopPropagation(); if (held) { held = false; return; } if (e && e.detail === 0) { subIdx = i; fgStrike(i); } else uiTone(220, 0.06, 0.05); };
  });
  const tsv = $('tm-saves'); if (tsv) tsv.onclick = () => { menuIdx = MENU.findIndex(m => m.id === 'saves'); panelFocus = true; uiTone(660); renderMenu(); };
  const bk = $('tm-back'); if (bk) bk.onclick = () => { panelFocus = false; menuIdx = 0; uiTone(400); renderMenu(); const ml2 = $('menu-list'); if (ml2 && ml2.scrollIntoView) ml2.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
}
renderMenu = (function (orig) {
  return function () {
    orig.apply(this, arguments);
    if (state !== 'title') return;
    const it = MENU[menuIdx], p = $('menu-panel'); if (!it || it.id !== 'forge' || !p) return;
    p.innerHTML = forgeHtml(); fgBind(p);
  };
})(renderMenu);
function forgeDraw(dt) {
  const cv = $('fg-cv'); if (!cv || !cv.getContext || state !== 'title') return;
  fgSwing -= dt; if (fgSwing < -2.8) fgSwing = 0.3; fgBurst = Math.max(0, fgBurst - dt * 1.1);
  COUNTER_ENT.facing = 0.55 + Math.sin(time * 0.6) * 0.15;
  const k = selectedWeapon;
  if (heroPortrait(cv, { ent: COUNTER_ENT, k, swing: fgSwing, s: 2, ox: 0.46, oy: 0.95, glow: '#ff7a1a', dark: false, burst: fgBurst })) {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.restore();
  }
}
tbDraw = (function (orig) { return function (dt) { orig.apply(this, arguments); forgeDraw(dt); }; })(tbDraw);

// ---------- SAVE & LOAD: a verdict first ----------
// the panel listed four neutral numbers; what a player needs to know is whether their progress is safe,
// so it opens with a verdict (safe / only in this browser / at risk), what is at stake, and one button
function saveVerdict() {
  const last = scrollLastT(), s = readSaga(), day = 86400000, bound = typeof sealH !== 'undefined' && !!sealH && sealInfo.auto;
  const stake = [meta.embers ? meta.embers + ' embers' : '', bestWave > 1 ? 'a wave ' + bestWave + ' record' : '', FORGE.some(f => meta[f.id]) ? 'your Forge tempers' : '', s ? 'a saga at wave ' + s.w : ''].filter(Boolean);
  const what = stake.length ? stake.length > 1 ? stake.slice(0, -1).join(', ') + ' and ' + stake[stake.length - 1] : stake[0] : '';
  if (!storageOK) return { k: 'bad', t: 'AT RISK', d: `This viewer can't keep saves. ${what ? 'Save a scroll before you close it or you lose ' + what + '.' : 'Save a scroll before you close it.'}`, b: true };
  if (bound) return { k: 'ok', t: 'SAFE · BOUND TO A FILE', d: `Every cleared wave is written to ${sealInfo.name || SEAL_NAME}${sealInfo.t ? ', last ' + agoText(sealInfo.t) : ''}.`, b: false };
  if (!what) return { k: 'ok', t: 'NOTHING TO LOSE YET', d: 'Progress saves itself in this browser. Once you have embers or a record, keep a scroll as a backup.', b: false };
  if (!last) return { k: 'warn', t: 'ONLY IN THIS BROWSER', d: `${what.charAt(0).toUpperCase() + what.slice(1)} live only here. Clearing site data, or a phone tidying up storage, would take them.`, b: true };
  if (Date.now() - last > 7 * day) return { k: 'warn', t: 'BACKUP IS ' + agoText(last).toUpperCase().replace(' AGO', ' OLD'), d: `Your last scroll predates whatever you have done since. A fresh one keeps ${what} safe.`, b: true };
  return { k: 'ok', t: 'BACKED UP ' + agoText(last).toUpperCase(), d: `Your scroll holds ${what}. Save again after a big run.`, b: false };
}
function saveVerdictHtml() {
  const v = saveVerdict();
  return `<div class="sv-v ${v.k}"><span class="sv-ic">${v.k === 'ok' ? '🛡' : v.k === 'bad' ? '⚠' : '⏳'}</span><div><b>${v.t}</b><small>${v.d}</small></div>${v.b ? '<button class="tm-buy saga-go" id="sv-now">💾 BACK IT UP NOW</button>' : ''}</div>`;
}
scrollPanelHtml = (function (orig) {
  return function () { return String(orig.apply(this, arguments)).replace(/<div class="tm-pd">[^]*?<\/div>/, saveVerdictHtml()); };
})(scrollPanelHtml);
bindScrollPanel = (function (orig) {
  return function () { const r = orig.apply(this, arguments); const b = $('sv-now'), sv = $('scr-save'); if (b && sv) b.onclick = () => sv.click(); return r; };
})(bindScrollPanel);

// ---------- THE WAYSTONE: the hero you left, and what waits ----------
// CONTINUE showed a stone and a stat row; now the saved hero stands by the stone with the weapon and blade
// they carried and the HP they had, and the panel says what the next wave holds
function sagaNextText(w) {
  const tk = typeof trialKindFor === 'function' ? trialKindFor(w) : null;
  if (w % 3 === 0) return '🐉 The Wyrm waits: a dragon wave';
  if (tk) return '⚑ A trial: ' + ({ bridge: 'hold the bridge', ember: 'carry the ember', beacon: 'light the beacon' }[tk] || tk);
  if (w % 3 === 2) return '🏘 A village to hold';
  return '⚔ Open field: foes and a camp to guard';
}
sagaPanelHtml = (function (orig) {
  return function () {
    const h = String(orig.apply(this, arguments)), s = readSaga(); if (!h || !s) return h;
    const p = s.p || {}, hp = Math.max(0, Math.round(p.hp || 0)), mx = Math.max(1, Math.round(p.maxHp || 150)), pct = Math.min(100, hp / mx * 100);
    const top = `<div class="ws-top"><canvas id="ws-cv" width="120" height="132" aria-label="Your saved hero"></canvas><div class="ws-r"><div class="ws-next">${sagaNextText(s.w)}</div>
      <div class="ct-hp ws-hp"><i class="f" style="width:${pct}%"></i><span>${hp} / ${mx} HP</span></div></div></div>`;
    return h.replace('<div class="saga-hd">', top + '<div class="saga-hd">');
  };
})(sagaPanelHtml);
const WS_ENT = { x: 0, y: 0, facing: 0.5, walkPhase: 0, vx: 0, vy: 0, hitFlash: 0, invuln: 0 };
let wsSwing = 0.8;
tbDraw = (function (orig) {
  return function (dt) {
    orig.apply(this, arguments);
    const cv = $('ws-cv'); if (!cv || !cv.getContext || state !== 'title') return;
    const s = readSaga(); if (!s) return;
    wsSwing -= dt; if (wsSwing < -3.2) wsSwing = 0.3;
    WS_ENT.facing = 0.45 + Math.sin(time * 0.5) * 0.15;
    if (heroPortrait(cv, { ent: WS_ENT, k: WEAPONS[s.wp] ? s.wp : selectedWeapon, tier: s.p && s.p.swordTier || 1, lightning: !!(s.p && s.p.lightning), swing: wsSwing, s: 1.55, ox: 0.46, oy: 0.95, glow: '#7fe0ff', dark: false })) {
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.restore();
    }
  };
})(tbDraw);
