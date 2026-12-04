// ======================= THE DAILY HUNT (a shared, seeded run) =======================
// One hunt a day that is the same for every hunter: the Longsword, today's Omen (taken for you), no Pact and no
// provisions. The things that shape a run are drawn from a seed (day + wave) instead of chance, so everyone meets the
// same wave makeup, rare hunts and heralds, merchants, blessings and roads. What happens inside a wave (where foes
// stand, who crits) is still yours alone, so it is the same road rather than the same fight. Your best of the day is
// kept (ride as often as you like); it can be shared as a Wordle-style trail of the waves you cleared.
// Nothing here touches the network: the seed is the date. Carried in meta.daily, and in the saga as dy/dt.
const DAILY_GLYPH = { g: '🟩', r: '🟥', d: '🐉', v: '🏘', x: '💀' };
var dailyRun = 0;           // the seed (day number) of the hunt being ridden, 0 for an ordinary run
var dailyArm = false;       // set by the title: the next resetGame() is a daily hunt
var dailyResume = null;     // a saga being resumed: { d, t }
var dailyTrail = [];        // one letter per wave started (g plain, r blood moon, d dragon, v village)

// ---- seeded chance ----
function dailyHash(a, b, tag) { let h = (Math.imul(a | 0, 2654435761) ^ Math.imul(b | 0, 40503)) >>> 0; for (let i = 0; i < tag.length; i++) h = Math.imul(h ^ tag.charCodeAt(i), 16777619) >>> 0; return h >>> 0; }
function dailyRng(seed) { let s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// run fn with Math.random drawn from the seed for (day, wave, tag); always restores the real one
function dailySeeded(tag, w, fn, self, args) {
  if (!dailyRun) return fn.apply(self, args);
  const real = Math.random; Math.random = dailyRng(dailyHash(dailyRun, w, tag));
  try { return fn.apply(self, args); } finally { Math.random = real; }
}
// The generators that draw a state-dependent number of values (rejection sampling round trees, houses and the rest) get
// a stream of their own, so how many values they use never shifts the wave makeup, blood moon, rare or herald draws.
var dailyW = 0;
function dailyIso(tag, orig) { return function () { return dailySeeded(tag, dailyW, orig, this, arguments); }; }
generateEnvironment = dailyIso('env', generateEnvironment); populateArenaProps = dailyIso('props', populateArenaProps);
regrowTrees = dailyIso('regrow', regrowTrees); makeVillage = dailyIso('village', makeVillage); makeCamp = dailyIso('camp', makeCamp);
buildGround = dailyIso('ground', buildGround); initAmbient = dailyIso('ambient', initAmbient); onNewWaveCompanions = dailyIso('folk', onNewWaveCompanions);
startWave = (function (orig) {
  return function (w) {
    dailyW = w; dailySeeded('wave', w, orig, this, arguments);
    if (dailyRun) {
      dailyTrail[w - 1] = bloodMoon ? 'r' : w % 3 === 0 ? 'd' : w % 3 === 2 ? 'v' : 'g';
      for (let i = 0; i < w - 1; i++) if (!dailyTrail[i]) dailyTrail[i] = 'g';
      if (w === 1) { try { addFloatText(player.x, player.y - 92, 'THE DAILY HUNT', '#ffd76a', 22); } catch (e) {} }
    }
  };
})(startWave);
rollShopOffer = (function (orig) { return function () { return dailySeeded('shop', wave, orig, this, arguments); }; })(rollShopOffer);
openUpgradeModal = (function (orig) { return function () { return dailySeeded('bless', wave, orig, this, arguments); }; })(openUpgradeModal);
rollRoads = (function (orig) { return function (w) { return dailySeeded('road', w, orig, this, arguments); }; })(rollRoads);

// ---- starting a daily run: the Longsword, today's Omen, no Pact, no provisions ----
var dailyPactOff = false;
chosenPact = (function (orig) { return function () { return dailyPactOff ? 0 : orig.apply(this, arguments); }; })(chosenPact);
resetGame = (function (orig) {
  return function () {
    const armed = dailyArm, res = dailyResume; dailyArm = false; dailyResume = null;
    dailyRun = armed ? dayNum() : res ? res.d : 0;
    dailyTrail = res && res.t ? res.t.split('') : [];
    const om = meta.omenOn, wp = selectedWeapon;
    if (armed) { meta.omenOn = true; selectedWeapon = 'sword'; dailyPactOff = true; }
    try { return orig.apply(this, arguments); } finally { meta.omenOn = om; selectedWeapon = wp; dailyPactOff = false; }
  };
})(resetGame);
applyProvisions = (function (orig) { return function () { if (dailyRun) return; return orig.apply(this, arguments); }; })(applyProvisions);
function rideDaily() { if (state !== 'title' || beginning) return; dailyArm = true; beginRun(); }

// ---- the record: best of the day ----
function dailyTrailStr(died) { let t = ''; for (let i = 0; i < Math.max(0, wave - 1); i++) t += dailyTrail[i] || 'g'; return t + (died ? 'x' : (dailyTrail[wave - 1] || 'g')); }
function dailyBestToday() { return meta.daily && meta.daily.d === dayNum() ? meta.daily : null; }
function dailyRecord() {
  if (!dailyRun) return false;
  const cur = { d: dailyRun, w: wave, k: kills, b: bossKills || 0, t: dailyTrailStr(true) }, b = meta.daily;
  const better = !b || b.d !== cur.d || cur.w > b.w || (cur.w === b.w && cur.k > b.k);
  if (better) { meta.daily = cur; saveMeta(); }
  return better;
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function dailyDate(d) { const x = new Date(d * 864e5); return x.getUTCDate() + ' ' + MONTHS[x.getUTCMonth()]; }
function dailyResultText(r) {
  r = r || dailyBestToday(); if (!r) return '';
  let rows = [], t = r.t || ''; if (t.length > 63) t = t.slice(0, 62) + 'x';
  for (let i = 0; i < t.length; i += 9) rows.push(t.slice(i, i + 9).split('').map(c => DAILY_GLYPH[c] || '🟩').join(''));
  return '⚔️ Sword & Dragon · Daily Hunt ' + dailyDate(r.d) + '\nWave ' + r.w + ' · ' + r.k + ' slain' + (r.b ? ' · 🐉 ' + r.b : '') + '\n' + rows.join('\n') + '\nSame hunt for everyone. Can you go further?';
}
function dailyShareUrl(r) { return BASE_URL + '#duel=' + r.w + '.sword.' + r.k; }
async function shareDaily() {
  const r = dailyBestToday(); if (!r) return;
  const text = dailyResultText(r), url = dailyShareUrl(r);
  try { if (navigator.share) { await navigator.share({ text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text + '\n' + url); dailyMsg('✔ Result copied. Paste it anywhere.'); } catch (e) { dailyMsg('Copy this: ' + text.replace(/\n/g, ' ')); }
}
function dailyMsg(m) { const el = $('daily-msg'); if (el) el.textContent = m; }
renderGameOver = (function (orig) {
  return function () {
    const r = orig.apply(this, arguments);
    if (dailyRun) {
      const better = dailyRecord(), el = $('gameover-stats');
      runCardText = dailyResultText(meta.daily && meta.daily.d === dailyRun ? meta.daily : null) || runCardText;
      if (el) el.textContent = (el.textContent ? el.textContent + ' • ' : '') + '🌅 Daily Hunt: ' + (better ? 'best of the day' : 'best stands at wave ' + (dailyBestToday() || { w: wave }).w);
    }
    return r;
  };
})(renderGameOver);

// ---- the saga carries the hunt ----
sagaSnapshot = (function (orig) { return function () { const s = orig.apply(this, arguments); s.dy = dailyRun || 0; s.dt = dailyRun ? dailyTrail.map(c => c || 'g').join('') : ''; return s; }; })(sagaSnapshot);
resumeSaga = (function (orig) {
  return function (s) {
    const d = Math.floor(Number(s && s.dy)) || 0, t = typeof (s && s.dt) === 'string' && /^[grdvx]{0,200}$/.test(s.dt) ? s.dt : '';
    dailyResume = d > 0 && d < 1e6 ? { d, t } : null;
    try { return orig.apply(this, arguments); } finally { dailyResume = null; }
  };
})(resumeSaga);

// ---- save codes: streak, freezes and today's best travel with the legend ----
loadCode = (function (orig) {
  return function (str) {
    const ok = orig.apply(this, arguments); if (!ok) return ok;
    try {
      const o = JSON.parse(atob((str || '').trim())), m = o && o.m || {}, num = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));
      if ('streak' in m) meta.streak = num(m.streak, 9999);
      if ('lastDay' in m) meta.lastDay = Math.min(num(m.lastDay, 1e6), dayNum());
      if ('freezes' in m) meta.freezes = num(m.freezes, FREEZE_MAX);
      const dl = m.daily; if (dl && typeof dl === 'object' && typeof dl.t === 'string' && /^[grdvx]{0,200}$/.test(dl.t)) meta.daily = { d: num(dl.d, 1e6), w: num(dl.w, 9999), k: num(dl.k, 99999), b: num(dl.b, 999), t: dl.t };
      saveMeta();
    } catch (e) {}
    return ok;
  };
})(loadCode);

// ---- the title: THE DAILY HUNT panel ----
function dailyCountdown() {
  const next = (dayNum() + 1) * 864e5 + new Date().getTimezoneOffset() * 60000, ms = Math.max(0, next - Date.now()), h = Math.floor(ms / 36e5), m = Math.floor((ms % 36e5) / 6e4);
  return h + 'h ' + (m < 10 ? '0' : '') + m + 'm';
}
function dailyPanelHtml() {
  const o = todaysOmen(), b = dailyBestToday(), st = streakNow(), fz = meta.freezes || 0;
  const trail = b ? (b.t || '').split('').map(c => DAILY_GLYPH[c] || '').join('') : '';
  return `<div class="tm-ph">THE DAILY HUNT · ${dailyDate(dayNum())}</div>
    <div class="tm-pd">One hunt, the same road for every hunter today: the waves, rare hunts, merchants, blessings and roads are drawn from today's seed. How you fight them is yours.</div>
    <div class="omen dly"><div class="omen-h"><span>TODAY'S RULES</span><em>${rdyTxt()}</em></div>
      <div class="omen-b"><div><b>Longsword · ${o.name}</b><small>${o.desc} No Pact, no provisions. Embers ×${o.mul}.</small></div></div></div>
    <div class="tm-brief" style="margin-top:12px"><div class="tm-stat"><b>${b ? 'WAVE ' + b.w : '—'}</b><span>BEST TODAY</span></div><div class="tm-stat"><b>${b ? b.k : '—'}</b><span>SLAIN</span></div>
      <div class="tm-stat"><b>🔥 ${st}</b><span>DAY STREAK</span></div><div class="tm-stat"><b>❄ ${fz} / ${FREEZE_MAX}</b><span>FROST FREEZES</span></div></div>
    ${b ? `<div class="dly-trail" aria-label="Waves cleared">${trail}</div>` : ''}
    <div class="tm-pd" style="margin-top:10px">A Frost Freeze mends one missed day so your streak holds; you earn one on every 7th day. Ride as often as you like: your best run of the day counts. New hunt in ${dailyCountdown()}.</div>
    <div class="hire-seg" style="margin-top:12px"><button class="hire-n on" id="daily-go">RIDE THE DAILY HUNT</button>${b ? '<button class="hire-n" id="daily-share">SHARE RESULT</button>' : ''}</div>
    <div class="tm-pd" id="daily-msg" style="margin-top:8px;min-height:1.2em"></div>`;
}
function rdyTxt() { return dailyReady() ? '🌅 FIRST HUNT +' + dailyBonus() + ' EMBERS' : '✔ DAILY BONUS CLAIMED'; }
if (!MENU.some(m => m.id === 'daily')) MENU.splice(Math.max(1, MENU.findIndex(m => m.id === 'armoury') + 1), 0, { id: 'daily', label: 'THE DAILY HUNT', sub: 'Same road for every hunter, best of the day' });
renderMenu = (function (orig) {
  return function () {
    orig.apply(this, arguments);
    const it = MENU[menuIdx]; if (!it || state !== 'title') return;
    const p = $('menu-panel');
    if (it.id === 'daily') {
      p.innerHTML = dailyPanelHtml() + '<button class="tm-back show" id="tm-back">◀ BACK TO MENU</button>';
      const g = $('daily-go'); if (g) g.onclick = () => { initAudio(); rideDaily(); };
      const s = $('daily-share'); if (s) s.onclick = () => { uiTone(660); shareDaily(); };
      const bk = $('tm-back'); if (bk) bk.onclick = () => { panelFocus = false; menuIdx = 0; uiTone(400); renderMenu(); };
    } else if (it.id === 'play') {
      try {
        const om = p.querySelector('.omen'), b = dailyBestToday();
        if (om && om.insertAdjacentHTML) {
          om.insertAdjacentHTML('afterend', `<div class="omen dly"><div class="omen-h"><span>THE DAILY HUNT</span><em>${b ? 'BEST TODAY · WAVE ' + b.w : 'NOT YET RIDDEN'}${streakNow() ? ' · 🔥 ' + streakNow() : ''}</em></div><div class="omen-b"><div><small>The same road for every hunter, today only.</small></div><button id="daily-tease" class="hire-n">RIDE ▸</button></div></div>`);
          const t = $('daily-tease'); if (t) t.onclick = () => { menuIdx = MENU.findIndex(m => m.id === 'daily'); panelFocus = true; uiTone(660); renderMenu(); };
        }
      } catch (e) {}
    }
  };
})(renderMenu);
menuKey = (function (orig) {
  return function (e) {
    if (state === 'title' && !beginning && panelFocus && MENU[menuIdx] && MENU[menuIdx].id === 'daily' && (e.code === 'Enter' || e.code === 'Space')) { initAudio(); rideDaily(); return; }
    return orig.apply(this, arguments);
  };
})(menuKey);
