// ======================= THE PIT (the daily game) =======================
// A different game from the hunt: one fixed arena, wave after wave, and how long can you last. Everything grows with
// the wave number (more foes, more health, more bite, faster spawns) and every third wave a curse is laid on the whole
// pit for good. There are no villages, quests, camps or blessing screens. Instead one merchant's house stands in the
// arena, a different place each wave and unbreakable: walk to its door for draughts, extra health, a few low-level
// blessings (rank 3 at most, six a run) and to sell logs. Trees can still be felled and walls still built.
// The curses and the arena are drawn from today's date, so every hunter faces the same pit; where the merchant
// stands and how a fight goes are your own. Best of the day is kept and shared. Nothing here touches the network.
// A pit run is not saved at a waystone, gives no nemesis, grave or ballad death, and the hunt's gear stays at home.
const PIT_GLYPH = { g: '🟩', c: '🟪', x: '💀' }, PIT_BLESS_MAX = 6, PIT_BLESS_RANK = 3, PIT_FORT_MAX = 6;
var pitArm = false, pitTrail = [], pitCurses = [], pitHouse = null, pitFort = 0, pitBless = 0, pitOffer = [], pitCurseW = 0, pitNewCurse = null, pitW = 0, dailyPactOff = false;
const PIT_CURSES = [
  { id: 'swift', name: 'Swift Dark', desc: 'Foes move 10% faster', spd: 1.1 },
  { id: 'iron', name: 'Ironhide', desc: 'Foes have 15% more health', hp: 1.15 },
  { id: 'wrath', name: 'Bloodwrath', desc: 'Foes hit 12% harder', dmg: 1.12 },
  { id: 'horde', name: 'The Horde', desc: 'Waves are 12% larger', count: 1.12 },
  { id: 'champ', name: 'Champions', desc: 'More elites rise', elite: 0.07 },
  { id: 'sap', name: 'Sappers', desc: 'More bombers', sap: 1 }
];

// ---- seeded chance (the date, wave and a tag): same curses, same queues for every hunter ----
function pitHash(a, b, tag) { let h = (Math.imul(a | 0, 2654435761) ^ Math.imul(b | 0, 40503)) >>> 0; for (let i = 0; i < tag.length; i++) h = Math.imul(h ^ tag.charCodeAt(i), 16777619) >>> 0; return h >>> 0; }
function pitRng(seed) { let s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function pitSeeded(tag, w, fn, self, args) {
  if (!pitRun) return fn.apply(self, args);
  const real = Math.random; Math.random = pitRng(pitHash(pitRun, w, tag));
  try { return fn.apply(self, args); } finally { Math.random = real; }
}
function pitIso(tag, orig) { return function () { return pitSeeded(tag, pitW, orig, this, arguments); }; }
// generators that draw a state-dependent number of values get a stream of their own, so they never shift the queue draws
generateEnvironment = pitIso('env', generateEnvironment); populateArenaProps = pitIso('props', populateArenaProps); regrowTrees = pitIso('regrow', regrowTrees);
buildGround = pitIso('ground', buildGround); initAmbient = pitIso('ambient', initAmbient); onNewWaveCompanions = pitIso('folk', onNewWaveCompanions);

// ---- what each wave is ----
function isSpecialKind(k) { return k !== 'plain' && k !== 'village' && k !== 'boss'; }
waveKind = (function (orig) { return function (w) { return pitRun ? 'pit' : orig.apply(this, arguments); }; })(waveKind);
queueRare = (function (orig) { return function () { if (isSpecialKind(curKind)) return; return orig.apply(this, arguments); }; })(queueRare);
makeCamp = (function (orig) { return function () { if (isSpecialKind(curKind)) { camp = null; return; } return orig.apply(this, arguments); }; })(makeCamp);
spawnHerald = (function (orig) { return function () { if (isSpecialKind(curKind)) { herald = null; quest = null; return; } return orig.apply(this, arguments); }; })(spawnHerald);
function pitMods() {
  const m = { hp: 1, dmg: 1, spd: 1, count: 1, elite: 0, sap: 0 };
  for (const id of pitCurses) { const c = PIT_CURSES.find(x => x.id === id); if (!c) continue; m.hp *= c.hp || 1; m.dmg *= c.dmg || 1; m.spd *= c.spd || 1; m.count *= c.count || 1; m.elite += c.elite || 0; m.sap += c.sap || 0; }
  return m;
}
function pitAddCurse(w) { // every third wave one more curse, picked from the date's seed
  pitNewCurse = null; if (w < 3 || w % 3 !== 0 || pitCurseW === w) return; pitCurseW = w;
  const r = pitRng(pitHash(pitRun, w, 'curse')), free = PIT_CURSES.filter(c => !pitCurses.includes(c.id)), pool = free.length ? free : PIT_CURSES;
  const c = pool[Math.floor(r() * pool.length)]; pitCurses.push(c.id); pitNewCurse = c;
}
function pitQueue(w) {
  const m = pitMods(), count = Math.round((5 + w * 3) * m.count), q = [];
  for (let i = 0; i < count; i++) {
    if (w >= 4 && (i % 7 === 6 || (m.sap && i % 4 === 3))) q.push('bomber');
    else if (w >= 2 && i % 5 === 4) q.push('archer');
    else if (w >= 2 && i % 3 === 2) q.push('shield');
    else if (w >= 3 && i % 4 === 3) q.push('brute');
    else q.push('grunt');
  }
  if (w % 5 === 0) q.splice(Math.floor(q.length * 0.4), 0, 'rare'); // a named beast every fifth wave
  return { queue: q, banner: 'THE PIT · WAVE ' + w };
}
specialQueue = (function (orig) { return function (kind, w) { return kind === 'pit' ? pitQueue(w) : orig.apply(this, arguments); }; })(specialQueue);
maxAlive = (function (orig) { return function () { return pitRun ? Math.min(26, 8 + Math.floor(wave * 0.9)) : orig.apply(this, arguments); }; })(maxAlive);
spawnGap = (function (orig) { return function () { return pitRun ? Math.max(0.4, 1.2 - wave * 0.03) : orig.apply(this, arguments); }; })(spawnGap);
spawnEnemy = (function (orig) {
  return function (type) {
    const n = enemies.length, r = orig.apply(this, arguments);
    if (!pitRun || type === 'dragon' || enemies.length <= n) return r;
    const e = enemies[enemies.length - 1], m = pitMods(), k = 1 + 0.05 * (wave - 1);
    e.hp = e.maxHp = Math.round(e.maxHp * k * m.hp); e.damage = Math.round(e.damage * (1 + 0.03 * (wave - 1)) * m.dmg); e.speed *= Math.min(1.5, 1 + 0.008 * wave) * m.spd;
    if (type !== 'rare' && !e.elite && m.elite && Math.random() < m.elite) { try { makeElite(e); } catch (err) {} }
    return r;
  };
})(spawnEnemy);

// ---- starting a pit run ----
chosenPact = (function (orig) { return function () { return dailyPactOff ? 0 : orig.apply(this, arguments); }; })(chosenPact);
resetGame = (function (orig) {
  return function () {
    const armed = pitArm; pitArm = false;
    pitRun = armed ? dayNum() : 0; pitBiome = dayNum() % 4; pitTrail = []; pitCurses = []; pitHouse = null; pitFort = 0; pitBless = 0; pitOffer = []; pitCurseW = 0; pitNewCurse = null; pitW = 0; pitOpen = false;
    const om = meta.omenOn; if (armed) { meta.omenOn = false; dailyPactOff = true; }
    try { return orig.apply(this, arguments); } finally { meta.omenOn = om; dailyPactOff = false; }
  };
})(resetGame);
applyProvisions = (function (orig) { return function () { if (pitRun) return; return orig.apply(this, arguments); }; })(applyProvisions);
function enterPit() { if (state !== 'title' || beginning) return; pitArm = true; beginRun(); }
startWave = (function (orig) {
  return function (w) {
    if (pitRun) { pitW = w; pitAddCurse(w); }
    const r = pitSeeded('wave', w, orig, this, arguments);
    if (pitRun) {
      pitTrail[w - 1] = pitNewCurse ? 'c' : 'g'; for (let i = 0; i < w - 1; i++) if (!pitTrail[i]) pitTrail[i] = 'g';
      if (pitNewCurse) { bannerSub = 'CURSE · ' + pitNewCurse.name + ' · ' + pitNewCurse.desc; sfx('roar'); flash('#7a3cff', 0.25); }
      pitPlaceHouse(); pitRollOffer();
    }
    return r;
  };
})(startWave);
function pitNext() { wave++; state = 'play'; clearTimer = null; player.hp = Math.min(player.maxHp, player.hp + Math.round(player.maxHp * 0.12)); startWave(wave); sfx('wave'); }
openUpgradeModal = (function (orig) { return function () { if (pitRun) { pitNext(); return; } return orig.apply(this, arguments); }; })(openUpgradeModal);
inscribeSaga = (function (orig) { return function () { if (pitRun) return; return orig.apply(this, arguments); }; })(inscribeSaga);
// a pit death is not the hunt's: no nemesis, no grave, no ballad death or heir
nemesisOnDeath = (function (orig) { return function () { if (pitRun) return; return orig.apply(this, arguments); }; })(nemesisOnDeath);
balladFall = (function (orig) { return function () { if (pitRun) return; return orig.apply(this, arguments); }; })(balladFall);
graveRecord = (function (orig) { return function () { if (pitRun) return null; return orig.apply(this, arguments); }; })(typeof graveRecord === 'function' ? graveRecord : function () { return null; });
runEmbers = (function (orig) { return function () { const r = orig.apply(this, arguments); if (pitRun) r.base += 4 * wave + 10 * pitCurses.length; return r; }; })(runEmbers);

// ---- the merchant's house: unbreakable, a new place every wave ----
function pitPlaceHouse() {
  let x = WORLD_W / 2, y = WORLD_H / 2;
  for (let i = 0; i < 60; i++) { x = rand(260, WORLD_W - 260); y = rand(280, WORLD_H - 240); if (Math.hypot(x - player.x, y - player.y) > 420 && (!pitHouse || Math.hypot(x - pitHouse.x, y - pitHouse.y) > 300)) break; }
  trees = trees.filter(t => Math.hypot(t.x - x, t.y - y) > 130); props = props.filter(p => Math.hypot(p.x - x, p.y - y) > 150); hazards = hazards.filter(h => Math.hypot(h.x - x, h.y - y) > 150);
  pitHouse = { x, y, v: Math.floor(Math.random() * 3), hp: 1, maxHp: 1, dead: false, hitFlash: 0, fireT: 0, town: 0, armed: false };
}
function pitPush(ent, radius, dt) {
  const h = pitHouse; if (!h) return;
  const x0 = h.x - HOUSE_HW, x1 = h.x + HOUSE_HW, y0 = h.y + HOUSE_TOP, y1 = h.y + HOUSE_BOT;
  if (ent.x < x0 - radius || ent.x > x1 + radius || ent.y < y0 - radius || ent.y > y1 + radius) return;
  const cx = Math.max(x0, Math.min(x1, ent.x)), cy = Math.max(y0, Math.min(y1, ent.y)), dx = ent.x - cx, dy = ent.y - cy, d = Math.hypot(dx, dy);
  if (d >= radius) return;
  if (d > 0.001) { ent.x = cx + dx / d * radius; ent.y = cy + dy / d * radius; if (dt) { if (!ent.pslS) ent.pslS = Math.random() < 0.5 ? -1 : 1; const st = 150 * dt * ent.pslS; ent.x += -dy / d * st; ent.y += dx / d * st; } }
  else { ent.y = y1 + radius; }
}
pushOutOfHouses = (function (orig) { return function (ent, radius, dt) { orig.apply(this, arguments); if (pitRun) pitPush(ent, radius, dt); }; })(pushOutOfHouses);
// the merchant stands in front of his door, drawn like the herald, with his pack beside him
var pitMerchant = { type: 'merchant', ally: true, fem: false, x: 0, y: 0, facing: 0, walkPhase: 0, vx: 0, vy: 0, hitFlash: 0, invuln: 0, r: 16, windup: 0, hp: 1, maxHp: 1 };
function drawPitMerchant() {
  const h = pitHouse; if (!h) return; const m = pitMerchant; m.x = h.x + 52; m.y = h.y + 34; m.facing = Math.atan2(player.y - m.y, player.x - m.x);
  ctx.fillStyle = '#7b5a34'; ctx.beginPath(); ctx.ellipse(m.x + 26, m.y + 2, 12, 9, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#a9824a'; ctx.beginPath(); ctx.ellipse(m.x + 26, m.y - 2, 10, 8, 0, 0, TAU); ctx.fill();
  drawHumanoid(m, false);
}
worldDraw.push(function () { return pitRun && pitHouse ? [{ y: pitHouse.y + 40, f: drawPitMerchant }] : []; });
worldDraw.push(function () { return pitRun && pitHouse ? [{ y: pitHouse.y, f: drawPitHouse }] : []; });
function drawPitHouse() {
  const h = pitHouse; if (!h) return;
  drawHouse(h);
  const near = Math.hypot(player.x - h.x, player.y - (h.y + 8)) < 150, p = 0.5 + 0.5 * Math.sin(time * 4);
  ctx.save(); ctx.translate(h.x, h.y);
  drawGlow(0, -30, 90, '#ffd43b', 0.16 + 0.1 * p); // lantern light
  ctx.fillStyle = '#5c3a21'; ctx.fillRect(40, -70, 3, 40); ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(41, -30, 6 + p, 0, TAU); ctx.fill(); // lantern post
  ctx.font = '700 13px Georgia,serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const lab = 'MERCHANT', w2 = ctx.measureText(lab).width + 18;
  ctx.fillStyle = 'rgba(30,16,6,.85)'; ctx.fillRect(-w2 / 2, -112, w2, 20); ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 1; ctx.strokeRect(-w2 / 2, -112, w2, 20); ctx.fillStyle = '#ffe9b0'; ctx.fillText(lab, 0, -102);
  if (near) { ctx.strokeStyle = `rgba(255,215,106,${0.5 + 0.4 * p})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 22, 46 + 6 * p, 16 + 2 * p, 0, 0, TAU); ctx.stroke(); }
  ctx.restore();
}
drawMinimap = (function (orig) {
  return function () {
    orig.apply(this, arguments);
    if (!pitRun || !pitHouse || state === 'title') return;
    const sx = 150 / WORLD_W, sy = 117 / WORLD_H, p = 0.5 + 0.5 * Math.sin(time * 4);
    mctx.fillStyle = '#ffd76a'; mctx.fillRect(pitHouse.x * sx - 4, pitHouse.y * sy - 4, 8, 8); mctx.strokeStyle = `rgba(255,215,106,${0.4 + 0.5 * p})`; mctx.lineWidth = 1.5; mctx.strokeRect(pitHouse.x * sx - 6, pitHouse.y * sy - 6, 12, 12);
  };
})(drawMinimap);

// ---- the merchant's wares ----
function pitRollOffer() {
  const pool = UPGRADES.filter(u => u.id !== 'squad' && ((player.upg && player.upg[u.id]) || 0) < Math.min(u.max, PIT_BLESS_RANK));
  pool.sort(() => Math.random() - 0.5); pitOffer = pool.slice(0, 2).map(u => ({ id: u.id, bought: false }));
}
// everything the pit merchant sells works at half strength
const PIT_FORT_HP = 12;
function pitHalfUpgrade(id) {
  const before = {}; for (const k in player) if (typeof player[k] === 'number') before[k] = player[k];
  applyUpgrade(id);
  const rk = (player.upg && player.upg[id]) || 1;
  for (const k in before) {
    if (k === 'swordTier' || k === 'lightning' || typeof player[k] !== 'number' || player[k] === before[k]) continue;
    const half = before[k] + (player[k] - before[k]) / 2; player[k] = Number.isInteger(before[k]) && Number.isInteger(player[k]) ? Math.round(half) : half;
  }
  if (id === 'arcane') player.ultGain = before.ultGain * 1.05; // 5% faster charge, and one more meteor (arcaneMeteors)
  if (id === 'dmg' && rk % 2 === 0) player.swordTier = before.swordTier; // a sword tier on every other rank
  if (id === 'lightning' && rk % 2 === 0) player.lightning = before.lightning; // a spark target on every other rank
  if (player.hp > player.maxHp) player.hp = player.maxHp;
}
arcaneMeteors = (function (orig) { return function () { return pitRun ? 1 : orig.apply(this, arguments); }; })(arcaneMeteors);
const PIT_DESC = { arcane: 'Meteor Storm charges 5% faster and drops 1 more meteor', lightning: 'Attacks chain a spark of lightning (+1 target on every other level)', dmg: '+7.5% Sword Damage & +1 Sword Tier on every other rank' };
function pitHalfDesc(d) { return String(d).replace(/(\d+(?:\.\d+)?)%/g, (m, n) => { const v = +n / 2; return (Number.isInteger(v) ? v : v.toFixed(1)) + '%'; }); }
function pitHealPrice() { return 20 + 6 * wave; }
function pitFortPrice() { return 55 + 8 * wave + 17 * pitFort; }
function pitBlessPrice(id) { return 60 + 15 * ((player.upg && player.upg[id]) || 0) + 6 * wave; }
function pitLogPrice() { return 6 + Math.floor(wave / 2); }
function pitShopHtml() {
  const rows = [], row = (key, name, desc, price, ok) => `<button class="ps-row${ok ? '' : ' off'}" data-k="${key}"><span><b>${name}</b><small>${desc}</small></span><em>${price}</em></button>`;
  const hurt = player.hp < player.maxHp, hp = pitHealPrice(), fp = pitFortPrice();
  rows.push(row('heal', '🧪 Healing Draught', 'Restore a quarter of your health', hp + ' G', hurt && gold >= hp));
  rows.push(row('fort', '❤️ Fortify', '+' + PIT_FORT_HP + ' maximum health (' + pitFort + ' / ' + PIT_FORT_MAX + ' bought)', pitFort >= PIT_FORT_MAX ? 'SOLD OUT' : fp + ' G', pitFort < PIT_FORT_MAX && gold >= fp));
  pitOffer.forEach((o, i) => { const u = UPGRADES.find(x => x.id === o.id), pr = pitBlessPrice(o.id), rk = (player.upg && player.upg[o.id]) || 0; const ok = !o.bought && pitBless < PIT_BLESS_MAX && gold >= pr && rk < PIT_BLESS_RANK; rows.push(row('b' + i, u.icon + ' ' + u.title, (PIT_DESC[u.id] || pitHalfDesc(u.desc)) + ' (rank ' + (rk + 1) + ')', o.bought ? 'BOUGHT' : pitBless >= PIT_BLESS_MAX ? 'LIMIT' : pr + ' G', ok)); });
  rows.push(row('logs', '🪵 Sell Logs', wood > 0 ? 'Sell ' + wood + ' log' + (wood > 1 ? 's' : '') + ' at ' + pitLogPrice() + ' G each' : 'Fell trees for logs, then sell them here', wood > 0 ? '+' + wood * pitLogPrice() + ' G' : '—', wood > 0));
  return `<div class="ps-wrap"><h2>THE PIT MERCHANT</h2><div class="ps-gold">${Math.floor(gold)} GOLD</div><p class="ps-note">Blessings here stop at rank ${PIT_BLESS_RANK}, six a hunt (${pitBless} bought). A new place every wave.</p>${rows.join('')}<button class="ps-go" id="ps-go">BACK TO THE PIT</button></div>`;
}
function pitBuy(k) {
  if (k === 'heal') { const p = pitHealPrice(); if (player.hp < player.maxHp && gold >= p) { gold -= p; player.hp = Math.min(player.maxHp, player.hp + Math.round(player.maxHp * 0.25)); sfx('upgrade'); return true; } }
  else if (k === 'fort') { const p = pitFortPrice(); if (pitFort < PIT_FORT_MAX && gold >= p) { gold -= p; pitFort++; player.maxHp += PIT_FORT_HP; player.hp += PIT_FORT_HP; sfx('upgrade'); return true; } }
  else if (k === 'logs') { if (wood > 0) { gold += wood * pitLogPrice(); wood = 0; sfx('coin'); return true; } }
  else if (k[0] === 'b') { const o = pitOffer[+k.slice(1)]; if (o && !o.bought && pitBless < PIT_BLESS_MAX && ((player.upg && player.upg[o.id]) || 0) < PIT_BLESS_RANK) { const p = pitBlessPrice(o.id); if (gold >= p) { gold -= p; o.bought = true; pitBless++; pitHalfUpgrade(o.id); sfx('upgrade'); return true; } } }
  return false;
}
function renderPitShop() {
  const el = $('pit-shop'); if (!el) return; el.innerHTML = pitShopHtml();
  try { el.querySelectorAll('.ps-row').forEach(b => { b.onclick = () => { if (pitBuy(b.getAttribute('data-k'))) renderPitShop(); else sfx('block'); }; }); } catch (e) {}
  const go = $('ps-go'); if (go) go.onclick = closePitShop;
}
function openPitShop() { if (!pitRun || state !== 'play') return; state = 'pitshop'; renderPitShop(); $('pit-shop').style.display = 'flex'; $('pit-shop').scrollTop = 0; sfx('upgrade'); }
function closePitShop() { const el = $('pit-shop'); if (el) el.style.display = 'none'; if (state === 'pitshop') state = 'play'; if (pitHouse) pitHouse.armed = false; }
if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('keydown', e => { if (state === 'pitshop' && (e.code === 'Escape' || e.code === 'Enter')) { closePitShop(); e.preventDefault(); e.stopImmediatePropagation(); } }, true);
stepSimulation = (function (orig) {
  return function (dt) {
    const r = orig.apply(this, arguments);
    if (pitRun && pitHouse && state === 'play') {
      const d = Math.hypot(player.x - pitHouse.x, player.y - (pitHouse.y + 8)), dx = (player.x - pitHouse.x) / 58, dy = (player.y - (pitHouse.y + 24)) / 24;
      if (d > 170) pitHouse.armed = true; // walk away once, and the door opens again
      else if (dx * dx + dy * dy < 1 && pitHouse.armed !== false) { openPitShop(); } // only from the circle at the front door
    }
    return r;
  };
})(stepSimulation);

// ---- HUD chip ----
updateHUD = (function (orig) {
  return function () {
    orig.apply(this, arguments);
    const el = $('pit-chip'); if (el) el.style.display = 'none'; // the chip sat over the health bar: the Pit now rides on the land line
    const bt = $('biome-text');
    if (bt && pitRun && state !== 'title') bt.textContent = 'THE PIT \u00b7 ' + biome.name + (pitCurses.length ? ' \u00b7 \u2620 ' + pitCurses.length : '');
  };
})(updateHUD);

// ---- the record: best of the day, shared as a trail ----
function pitTrailStr(died) { let t = ''; for (let i = 0; i < Math.max(0, wave - 1); i++) t += pitTrail[i] || 'g'; return t + (died ? 'x' : (pitTrail[wave - 1] || 'g')); }
function pitBestToday() { return meta.daily && meta.daily.d === dayNum() ? meta.daily : null; }
function pitRecord(died) {
  if (!pitRun) return false;
  const cur = { d: pitRun, w: wave, k: kills, c: pitCurses.length, t: pitTrailStr(died !== false) }, b = meta.daily;
  const better = !b || b.d !== cur.d || cur.w > b.w || (cur.w === b.w && cur.k > b.k);
  if (better) { meta.daily = cur; saveMeta(); }
  return better;
}
const PIT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function pitDate(d) { const x = new Date(d * 864e5); return x.getUTCDate() + ' ' + PIT_MONTHS[x.getUTCMonth()]; }
function pitResultText(r) {
  r = r || pitBestToday(); if (!r) return '';
  let rows = [], t = r.t || ''; if (t.length > 63) t = t.slice(0, 62) + 'x';
  for (let i = 0; i < t.length; i += 9) rows.push(t.slice(i, i + 9).split('').map(c => PIT_GLYPH[c] || '🟩').join(''));
  return '🕳️ Sword & Dragon · The Pit ' + pitDate(r.d) + '\nWave ' + r.w + ' · ' + r.k + ' slain' + (r.c ? ' · ☠ ' + r.c + ' curse' + (r.c > 1 ? 's' : '') : '') + '\n' + rows.join('\n') + '\nSame pit for everyone. How deep can you go?';
}
function pitShareUrl(r) { return BASE_URL + '#duel=' + r.w + '.sword.' + r.k; }
async function sharePit() {
  const r = pitBestToday(); if (!r) return;
  const text = pitResultText(r), url = pitShareUrl(r);
  try { if (navigator.share) { await navigator.share({ text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text + '\n' + url); pitMsg('✔ Result copied. Paste it anywhere.'); } catch (e) { pitMsg('Copy this: ' + text.replace(/\n/g, ' ')); }
}
function pitMsg(m) { const el = $('pit-msg'); if (el) el.textContent = m; }
renderGoOffer = (function (orig) {
  return function (earned, bought) {
    if (!pitRun) return orig.apply(this, arguments);
    const box = $('go-offer'); if (!box) return;
    box.innerHTML = `<div class="go-emb">${earned ? `<span class="go-plus">+${earned}</span>` : ''}${SVG_EMBER}<b>${meta.embers}</b><i>EMBERS</i></div>`;
  };
})(renderGoOffer);
renderGameOver = (function (orig) {
  return function () {
    const r = orig.apply(this, arguments);
    if (pitRun) {
      const better = pitRecord(), el = $('gameover-stats');
      runCardText = pitResultText(meta.daily && meta.daily.d === pitRun ? meta.daily : null) || runCardText;
      if (el) el.textContent = (el.textContent ? el.textContent + ' • ' : '') + '🕳️ The Pit: ' + (better ? 'best of the day' : 'best stands at wave ' + (pitBestToday() || { w: wave }).w);
    }
    return r;
  };
})(renderGameOver);

// ---- save codes: streak, freezes and today's best travel with the legend ----
loadCode = (function (orig) {
  return function (str) {
    const ok = orig.apply(this, arguments); if (!ok) return ok;
    try {
      const o = JSON.parse(atob((str || '').trim())), m = o && o.m || {}, num = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));
      if ('streak' in m) meta.streak = num(m.streak, 9999);
      if ('lastDay' in m) meta.lastDay = Math.min(num(m.lastDay, 1e6), dayNum());
      if ('freezes' in m) meta.freezes = num(m.freezes, FREEZE_MAX);
      const dl = m.daily; if (dl && typeof dl === 'object' && typeof dl.t === 'string' && /^[gcrx]{0,200}$/.test(dl.t)) meta.daily = { d: num(dl.d, 1e6), w: num(dl.w, 9999), k: num(dl.k, 99999), c: num(dl.c, 999), t: dl.t };
      saveMeta();
    } catch (e) {}
    return ok;
  };
})(loadCode);

// ---- the title: THE PIT panel ----
function pitCountdown() {
  const next = (dayNum() + 1) * 864e5 + new Date().getTimezoneOffset() * 60000, ms = Math.max(0, next - Date.now()), h = Math.floor(ms / 36e5), m = Math.floor((ms % 36e5) / 6e4);
  return h + 'h ' + (m < 10 ? '0' : '') + m + 'm';
}
function pitDayRdy() { return dailyReady() ? '🌅 FIRST HUNT +' + dailyBonus() + ' EMBERS' : '✔ DAILY BONUS CLAIMED'; }
function pitPanelHtml() {
  const b = pitBestToday(), st = streakNow(), fz = meta.freezes || 0, trail = b ? (b.t || '').split('').map(c => PIT_GLYPH[c] || '').join('') : '';
  return `<div class="tm-ph">THE PIT · ${pitDate(dayNum())}</div>
    <div class="tm-pd">One arena, wave after wave, and how long can you last. Every wave brings more foes, more health and more bite, and every third wave a curse falls on the pit for good. Same pit for every hunter today.</div>
    <div class="omen dly"><div class="omen-h"><span>THE RULES OF THE PIT</span><em>${pitDayRdy()}</em></div>
      <div class="omen-b"><div><small>No villages, quests or blessing screens. One unbreakable merchant's house stands in the arena, in a new place each wave: walk to its door for draughts, extra health, a few low-level blessings and to sell logs. Fell trees for gold and build walls to hold the line.</small></div></div></div>
    <div class="tm-brief" style="margin-top:12px"><div class="tm-stat"><b>${b ? 'WAVE ' + b.w : '—'}</b><span>BEST TODAY</span></div><div class="tm-stat"><b>${b ? b.k : '—'}</b><span>SLAIN</span></div>
      <div class="tm-stat"><b>🔥 ${st}</b><span>DAY STREAK</span></div><div class="tm-stat"><b>❄ ${fz} / ${FREEZE_MAX}</b><span>FROST FREEZES</span></div></div>
    ${b ? `<div class="dly-trail" aria-label="Waves survived">${trail}</div>` : ''}
    <div class="tm-pd" style="margin-top:10px">Your best descent of the day counts; fall and enter again. A Frost Freeze mends one missed day so your streak holds (one is earned every 7th day). The next pit opens in ${pitCountdown()}.</div>
    <div class="hire-seg" style="margin-top:12px"><button class="hire-n on" id="pit-go">ENTER THE PIT</button>${b ? '<button class="hire-n" id="pit-share">SHARE RESULT</button>' : ''}</div>
    <div class="tm-pd" id="pit-msg" style="margin-top:8px;min-height:1.2em"></div>`;
}
if (!MENU.some(m => m.id === 'pit')) MENU.splice(MENU.findIndex(m => m.id === 'play') + 1, 0, { id: 'pit', label: 'THE PIT', sub: 'The daily descent: one arena, how long can you last?' }); // right under BEGIN THE HUNT (the old Armoury slot, now the Muster in the briefing); the Hunt Briefing also carries a card that opens it
renderMenu = (function (orig) {
  return function () {
    orig.apply(this, arguments);
    const it = MENU[menuIdx]; if (!it || state !== 'title') return;
    const p = $('menu-panel');
    if (it.id === 'pit') {
      p.innerHTML = pitPanelHtml() + '<button class="tm-back show" id="tm-back">◀ BACK TO MENU</button>';
      const g = $('pit-go'); if (g) g.onclick = () => { initAudio(); enterPit(); };
      const s = $('pit-share'); if (s) s.onclick = () => { uiTone(660); sharePit(); };
      const bk = $('tm-back'); if (bk) bk.onclick = () => { panelFocus = false; menuIdx = 0; uiTone(400); renderMenu(); };
    } else if (it.id === 'play') {
      try {
        const om = p.querySelector('.omen'), b = pitBestToday();
        if (om && om.insertAdjacentHTML) {
          om.insertAdjacentHTML('afterend', `<div class="omen dly"><div class="omen-h"><span>THE PIT</span><em>${b ? 'BEST TODAY · WAVE ' + b.w : 'NOT YET ENTERED'}${streakNow() ? ' · 🔥 ' + streakNow() : ''}</em></div><div class="omen-b"><div><small>Today's descent: one arena, wave on wave, how long can you last?</small></div><button id="pit-tease" class="hire-n">ENTER ▸</button></div></div>`);
          const t = $('pit-tease'); if (t) t.onclick = () => { menuIdx = MENU.findIndex(m => m.id === 'pit'); panelFocus = true; uiTone(660); renderMenu(); };
        }
      } catch (e) {}
    }
  };
})(renderMenu);
menuKey = (function (orig) {
  return function (e) {
    if (state === 'title' && !beginning && panelFocus && MENU[menuIdx] && MENU[menuIdx].id === 'pit' && (e.code === 'Enter' || e.code === 'Space')) { initAudio(); enterPit(); return; }
    return orig.apply(this, arguments);
  };
})(menuKey);

// leaving the pit mid-wave keeps your best too; the pause screen says the pit is not saved
cashOutRun = (function (orig) { return function () { if (pitRun && state !== 'gameover') { try { pitRecord(false); } catch (e) {} } return orig.apply(this, arguments); }; })(cashOutRun);
togglePause = (function (orig) {
  return function () {
    const r = orig.apply(this, arguments);
    if (pitRun && state === 'paused') { const n = $('pause-note'); if (n) n.textContent = 'The Pit is not saved: leaving ends your descent and pays your embers.'; }
    return r;
  };
})(togglePause);

// ---- one life: no rising again in the Pit ----
riseAgain = (function (orig) { return function () { if (pitRun && state === 'gameover') { restartGame(); return; } return orig.apply(this, arguments); }; })(riseAgain);
restartGame = (function (orig) { return function () { if (pitRun && state === 'gameover') pitArm = true; return orig.apply(this, arguments); }; })(restartGame);
renderRiseBtn = (function (orig) {
  return function () {
    const r = orig.apply(this, arguments);
    if (pitRun) { const b = $('again-btn'), n = $('go-rise-note'); if (b) b.innerHTML = 'ENTER THE PIT AGAIN<span class="kb">ENTER</span>'; if (n) n.textContent = 'One life in the Pit: there is no rising again. Only your best wave of the day counts.'; }
    return r;
  };
})(renderRiseBtn);
renderGameOver = (function (orig) {
  return function () {
    const r = orig.apply(this, arguments);
    if (pitRun) {
      const best = pitBestToday(), t = $('go-title'), h = $('go-hook');
      if (t) t.textContent = 'FELL IN THE PIT · WAVE ' + wave;
      if (h) h.innerHTML = best ? (best.w <= wave ? `That is your best descent today (wave ${best.w}).` : `Your best today is <b>wave ${best.w}</b>.`) + ' Come back tomorrow for a new pit.' : 'One life, no second chance. Come back tomorrow for a new pit.';
      // one button to go again; no forge or temper offers: nothing is bought between pit descents
      const nw = $('go-new'); if (nw) nw.style.display = 'none';
      const fb = $('forge-btn'); if (fb) fb.style.display = 'none';
    } else { const nw = $('go-new'); if (nw) { nw.textContent = 'NEW RUN'; nw.style.display = ''; } const fb = $('forge-btn'); if (fb) fb.style.display = ''; }
    return r;
  };
})(renderGameOver);

// ---- MAIN MENU wherever a menu stands (merchant, blessings, the pit's shop) ----
function leaveToMenu() {
  ['gameover-modal', 'upgrade-modal', 'merchant-modal', 'pause-modal', 'pit-shop', 'relic-modal', 'keys-modal'].forEach(id => { const el = $(id); if (el) el.style.display = 'none'; });
  if (state !== 'gameover') cashOutRun();
  showTitle();
}
function addMenuBtn(parentId, id, cls) {
  const par = $(parentId); if (!par || $(id)) return;
  const b = document.createElement('button'); b.id = id; b.className = cls; b.textContent = 'MAIN MENU'; b.addEventListener('click', leaveToMenu); par.appendChild(b);
}
addMenuBtn('merchant-modal', 'mc-menu', 'mm-btn'); addMenuBtn('upgrade-modal', 'up-menu', 'mm-btn');
renderPitShop = (function (orig) {
  return function () { const r = orig.apply(this, arguments); const el = $('pit-shop'); if (el && el.appendChild) { const b = document.createElement('button'); b.className = 'mm-btn'; b.textContent = 'MAIN MENU'; b.addEventListener('click', leaveToMenu); el.appendChild(b); } return r; };
})(renderPitShop);

// ======================= THE STANDS (the pit is an arena, and it has a crowd) =======================
// A stone rail runs round the pit and the crowd packs the tiers behind it: baked once per day (seeded, so everyone's
// crowd is the same) into one canvas that covers the world and PIT_PAD past each edge (seen on wide screens and phones,
// whose camera scrolls past the edge). Front-row fans are kept in pitFans: when the crowd is stirred (`pitCheer`, raised by
// kills, rares, a new wave, a new curse and passing your best wave) their arms go up and sway, torches flare and a roar
// rolls round. Draws under the props and figures (wrapped onto drawPonds), so a hero near the rail walks in front of it.
const PIT_PAD = 230, PIT_RAIL = 80, PIT_ROWS = 14, PIT_TIER = 12; // rows are 12px apart, so three or four show in the strip inside the edge
var pitStands = null, pitStandsDay = -1, pitFans = [], pitTorches = [], pitCheer = 0, pitCheerLast = 0;
const PIT_COATS = ['#8c2f39', '#2f5d8c', '#c9a227', '#4a7a3a', '#6b4a8c', '#b5651d', '#3a3a46', '#a4a29a', '#7a1f1f', '#2c6e6a'];
const PIT_SKIN = ['#f1c9a0', '#d9a679', '#b27a4f', '#8a5a3a', '#e8b896'];
const PIT_HAIR = ['#2b1b10', '#5a3a1a', '#c9a86a', '#7a7a7a', '#a83a22'];
function pitBakeStands() {
  const c = document.createElement('canvas'); c.width = WORLD_W + PIT_PAD * 2; c.height = WORLD_H + PIT_PAD * 2;
  const g = c.getContext('2d'), rnd = pitRng(pitHash(pitRun, 7, 'stands')), R = PIT_RAIL / 2, W0 = WORLD_W, H0 = WORLD_H;
  pitFans = []; pitTorches = [];
  g.translate(PIT_PAD, PIT_PAD);
  // side 0 top, 1 bottom, 2 left, 3 right: `o` is the distance back from the rail (outwards), `s` the way along it
  const pos = (side, s, o) => side === 0 ? [s, R - o] : side === 1 ? [s, H0 - R + o] : side === 2 ? [R - o, s] : [W0 - R + o, s];
  const lens = [W0, W0, H0, H0];
  // stone terraces, outermost first
  for (let r = PIT_ROWS; r >= 0; r--) {
    const out = R + r * PIT_TIER + 6, sh = 20 + (PIT_ROWS - r) * 2.2;
    g.fillStyle = `rgb(${sh + 22},${sh + 15},${sh + 10})`; g.fillRect(-out, -out, W0 + out * 2, H0 + out * 2);
  }
  g.globalCompositeOperation = 'destination-out'; g.fillRect(R - 2, R - 2, W0 - R * 2 + 4, H0 - R * 2 + 4); g.globalCompositeOperation = 'source-over';
  // fans, back rows first; each faces the arena
  for (let r = PIT_ROWS - 1; r >= 0; r--) {
    const o = 9 + r * PIT_TIER, k = 1 - r * 0.025, dark = Math.min(0.55, r * 0.045);
    for (let side = 0; side < 4; side++) {
      for (let s = -R; s <= lens[side] + R; s += 14 + rnd() * 5) {
        if (rnd() < 0.06) continue;
        const [x, y] = pos(side, s + (r % 2) * 7, o + (rnd() - 0.5) * 4), col = PIT_COATS[Math.floor(rnd() * PIT_COATS.length)], skin = PIT_SKIN[Math.floor(rnd() * PIT_SKIN.length)], hair = PIT_HAIR[Math.floor(rnd() * PIT_HAIR.length)];
        const fx = side === 2 ? 1 : side === 3 ? -1 : 0, fy = side === 0 ? 1 : side === 1 ? -1 : 0; // the way they look: into the pit
        g.save(); g.translate(x, y); g.scale(k, k);
        g.fillStyle = col; g.beginPath(); g.ellipse(0, 6, 8, 7, 0, Math.PI, 0); g.fill(); g.fillRect(-8, 6, 16, 5); // shoulders
        g.fillStyle = skin; g.beginPath(); g.arc(0, -2, 5.6, 0, TAU); g.fill();
        if (fy < 0) { g.fillStyle = hair; g.beginPath(); g.arc(0, -2, 5.7, 0, TAU); g.fill(); } // seen from behind: all hair
        else {
          g.fillStyle = hair; g.beginPath(); g.arc(0, -3, 5.8, Math.PI * (fx > 0 ? 0.55 : fx < 0 ? 1.45 : 1.05) - 0.0, Math.PI * (fx > 0 ? 1.95 : fx < 0 ? 2.45 : 1.95)); g.fill(); // hair on the far side
          if (rnd() < 0.4) { g.fillStyle = col; g.beginPath(); g.arc(0, -4, 6, Math.PI, 0); g.fill(); } // cap
          g.fillStyle = '#1a1210'; const ex = fx * 2.6;
          if (fx === 0) { g.fillRect(-2.6, -1.5, 1.6, 1.8); g.fillRect(1, -1.5, 1.6, 1.8); } else g.fillRect(ex + (fx > 0 ? 0.6 : -2.2), -1.5, 1.6, 1.8);
        }
        if (dark) { g.fillStyle = `rgba(8,6,14,${dark})`; g.beginPath(); g.arc(0, -2, 6.4, 0, TAU); g.fill(); g.fillRect(-8, 3, 16, 8); }
        g.restore();
        if (r < 3) pitFans.push({ x, y, col, skin, p: rnd() * 6.28 });
      }
    }
  }
  // the rail
  const rail = (x0, y0, w, h) => { g.fillStyle = '#3a2616'; g.fillRect(x0, y0, w, h); g.fillStyle = 'rgba(255,200,120,0.3)'; g.fillRect(x0, y0, w, 2); };
  rail(-R, R - 6, W0 + R * 2, 8); rail(-R, H0 - R - 2, W0 + R * 2, 8); rail(R - 6, -R, 8, H0 + R * 2); rail(W0 - R - 2, -R, 8, H0 + R * 2);
  // bunting on all four sides: a sagging cord and pennants hung into the pit
  const flags = ['#c2255c', '#ffd43b', '#e8590c', '#1c7ed6', '#f8f9fa'], swag = 70;
  for (let side = 0; side < 4; side++) {
    const len = lens[side], horiz = side < 2, sgn = side === 0 || side === 2 ? 1 : -1;
    const at = (s, dep) => horiz ? [s, (side === 0 ? R - 5 : H0 - R + 5) + sgn * dep] : [(side === 2 ? R - 5 : W0 - R + 5) + sgn * dep, s];
    g.strokeStyle = '#2a1a0e'; g.lineWidth = 1.4; g.beginPath();
    for (let s = R; s <= len - R; s += 4) { const dep = 4 * Math.sin(Math.PI * ((s % swag) / swag)), q = at(s, dep); s === R ? g.moveTo(q[0], q[1]) : g.lineTo(q[0], q[1]); } g.stroke();
    for (let s = R + 8, i = 0; s <= len - R; s += 14, i++) {
      const dep = 4 * Math.sin(Math.PI * ((s % swag) / swag)), a = at(s - 5, dep), b = at(s + 5, dep), t = at(s, dep + 12 - 2 * Math.sin(i));
      g.fillStyle = flags[i % flags.length]; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(t[0], t[1]); g.fill();
    }
  }
  // torches on posts
  for (let s = 140; s < W0; s += 280) { pitTorches.push({ x: s, y: R - 4 }, { x: s, y: H0 - R + 4 }); }
  for (let s = 140; s < H0; s += 280) { pitTorches.push({ x: R - 4, y: s }, { x: W0 - R + 4, y: s }); }
  for (const t of pitTorches) { g.fillStyle = '#2a1a0e'; g.fillRect(t.x - 2.5, t.y - 14, 5, 22); g.fillStyle = '#6b6b6b'; g.fillRect(t.x - 5, t.y - 16, 10, 4); }
  return c;
}
function pitCheerUp(n) { pitCheer = Math.min(3, pitCheer + n); }
function drawPitStands() {
  if (!pitRun || state === 'title') return;
  if (!pitStands || pitStandsDay !== pitRun) { try { pitStands = pitBakeStands(); } catch (e) { pitStands = null; pitFans = []; pitTorches = []; } pitStandsDay = pitRun; }
  if (!pitStands) return;
  ctx.drawImage(pitStands, -PIT_PAD, -PIT_PAD);
  const z = baseScale(), cx0 = camCX() - W / z / 2 - 40, cx1 = camCX() + W / z / 2 + 40, cy0 = camCY() - H / z / 2 - 40, cy1 = camCY() + H / z / 2 + 40;
  const lift = Math.min(1, pitCheer * 0.9), t = time * (6 + pitCheer * 4);
  for (const f of pitFans) {
    if (f.x < cx0 || f.x > cx1 || f.y < cy0 || f.y > cy1) continue;
    const up = lift * (0.55 + 0.45 * Math.sin(t + f.p)); if (up < 0.12) continue;
    const sway = Math.sin(t * 1.3 + f.p) * 3, len = 6 + 12 * up;
    ctx.strokeStyle = f.skin; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(f.x - 7, f.y + 4); ctx.lineTo(f.x - 9 + sway, f.y + 4 - len); ctx.moveTo(f.x + 7, f.y + 4); ctx.lineTo(f.x + 9 - sway, f.y + 4 - len * 0.9); ctx.stroke();
    ctx.fillStyle = f.col; ctx.beginPath(); ctx.arc(f.x - 9 + sway, f.y + 4 - len, 2.2, 0, TAU); ctx.arc(f.x + 9 - sway, f.y + 4 - len * 0.9, 2.2, 0, TAU); ctx.fill();
  }
  for (const k of pitTorches) {
    if (k.x < cx0 || k.x > cx1 || k.y < cy0 || k.y > cy1) continue;
    const fl = 0.5 + 0.5 * Math.sin(time * 9 + k.x * 0.13 + k.y * 0.07), s = 1 + pitCheer * 0.35;
    drawGlow(k.x, k.y - 20, (70 + 14 * fl) * s, '#ff9a3c', 0.2 + 0.1 * fl + 0.06 * pitCheer);
    ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.ellipse(k.x, k.y - 22, 5 * s, (9 + 3 * fl) * s, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.ellipse(k.x, k.y - 20, 2.6 * s, (5 + 2 * fl) * s, 0, 0, TAU); ctx.fill();
  }
}
drawPonds = (function (orig) { return function () { if (pitRun) { try { drawPitStands(); } catch (e) {} } return orig.apply(this, arguments); }; })(drawPonds);
updateFx = (function (orig) { return function (dt) { if (pitRun && pitCheer > 0) pitCheer = Math.max(0, pitCheer - dt * 0.45); return orig.apply(this, arguments); }; })(updateFx);
killEnemy = (function (orig) { return function (e) { const r = orig.apply(this, arguments); if (pitRun && e) pitCheerUp(e.rare ? 1.2 : e.type === 'brute' || e.elite ? 0.4 : 0.14); return r; }; })(killEnemy);
// a roar when a wave begins, a louder one for a new curse, and the loudest for passing your own best of the day
startWave = (function (orig) {
  return function (w) {
    const r = orig.apply(this, arguments);
    if (pitRun) {
      pitCheerUp(1.2); if (pitNewCurse) pitCheerUp(1);
      const b = pitBestToday();
      if (b && w === b.w + 1) { pitCheerUp(3); bannerSub = 'NEW BEST · THE CROWD ROARS'; try { sfx('roar'); flash('#ffd76a', 0.2); } catch (e) {} }
    }
    return r;
  };
})(startWave);

// ======================= CROWD FAVOUR (the audience plays back) =======================
// A test bed for the main game: the audience is a system, not scenery. `pitFav` (0..100) fills with skill (kills, a running
// combo, parries, shield blocks, rares, elites) and is spilled by being hurt and by standing idle. It stirs the crowd (the
// floor of `pitCheer`) and at 100 the fans THROW THEIR GIFTS: coins and the odd draught arc in from the stands and land round
// the hero (`favourGifts()`). The engine is generic: `favourAdd(n)`, `favourBreak()`, `favourGifts(n, x, y)` and the `gifts[]`
// flights know nothing of the Pit's fans except where to launch from (`favourSeat()`), so the hunt can hang the same
// meter on any audience (villagers on the wall, camp folk) by feeding favourAdd() and supplying seats.
const FAV_MAX = 100, FAV_IDLE = 4, FAV_DECAY = 4, FAV_HURT = 0.7, FAV_AFTER = 35;
const FAV_TIERS = [{ at: 0, n: 'QUIET', c: '#a89c88' }, { at: 25, n: 'MURMURING', c: '#ffd76a' }, { at: 50, n: 'CHEERING', c: '#ffa94d' }, { at: 75, n: 'ROARING', c: '#ff6b6b' }];
var pitFav = 0, favIdle = 0, gifts = [], favThrown = 0, favRolls = 0;
function favTier() { let t = FAV_TIERS[0]; for (const x of FAV_TIERS) if (pitFav >= x.at) t = x; return t; }
function favourAdd(n) { if (!pitRun || state !== 'play') return; favIdle = 0; pitFav = Math.min(FAV_MAX, pitFav + n); if (pitFav >= FAV_MAX) favourGifts(); }
function favourBreak() { if (pitFav > 0) pitFav *= FAV_HURT; }
function favourSeat(x, y) { // a fan to throw from: the nearest front-row fan on the hero's side
  let best = null, bd = 1e9; for (let i = 0; i < pitFans.length; i += 3) { const f = pitFans[i], d = Math.hypot(f.x - x, f.y - y) + Math.random() * 260; if (d < bd) { bd = d; best = f; } }
  return best || { x: WORLD_W / 2, y: 20 };
}
function favourGifts(n, cx, cy) {
  cx = cx == null ? player.x : cx; cy = cy == null ? player.y : cy;
  n = n || Math.min(10, 5 + Math.floor(wave / 3)); favRolls++;
  const val = 10 + 2 * wave, hurt = player.hp < player.maxHp * 0.7;
  for (let i = 0; i < n; i++) {
    const s = favourSeat(cx, cy), a = Math.random() * TAU, d = 50 + Math.random() * 150;
    const tx = Math.max(60, Math.min(WORLD_W - 60, cx + Math.cos(a) * d)), ty = Math.max(70, Math.min(WORLD_H - 60, cy + Math.sin(a) * d * 0.8));
    gifts.push({ x0: s.x, y0: s.y, x1: tx, y1: ty, t: -i * 0.09, dur: 0.9 + Math.hypot(tx - s.x, ty - s.y) / 1400, kind: i === 0 && hurt ? 'potion' : 'coin', val, spin: Math.random() * 6 });
  }
  favThrown += n; pitFav = FAV_AFTER; pitCheerUp(3);
  addFloatText(player.x, player.y - 70, 'THE CROWD THROWS ITS GIFTS!', '#ffd76a'); try { sfx('roar'); flash('#ffd76a', 0.14); } catch (e) {}
}
function stepGifts(dt) {
  for (const g of gifts) {
    g.t += dt / g.dur; if (g.t < 1) continue;
    pickups.push(g.kind === 'potion' ? { x: g.x1, y: g.y1, type: 'potion', bob: 0 } : { x: g.x1, y: g.y1, type: 'gold', val: g.val, bob: rand(0, 6) });
    spawnBurst(g.x1, g.y1 - 6, g.kind === 'potion' ? '#ff8787' : '#ffd43b', 6, 'spark'); g.done = true;
  }
  gifts = gifts.filter(g => !g.done);
}
function drawGifts() {
  for (const g of gifts) {
    if (g.t < 0) continue; const u = Math.min(1, g.t), x = g.x0 + (g.x1 - g.x0) * u, y = g.y0 + (g.y1 - g.y0) * u - Math.sin(u * Math.PI) * (90 + Math.abs(g.y1 - g.y0) * 0.1);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(g.x0 + (g.x1 - g.x0) * u, g.y0 + (g.y1 - g.y0) * u + 4, 6, 3, 0, 0, TAU); ctx.fill();
    drawGlow(x, y, 16, g.kind === 'potion' ? '#ff6b6b' : '#ffd43b', 0.4);
    ctx.save(); ctx.translate(x, y); ctx.rotate(g.spin + u * 14);
    if (g.kind === 'potion') { ctx.fillStyle = '#fa5252'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, TAU); ctx.fill(); ctx.fillStyle = '#e9ecef'; ctx.fillRect(-2, -10, 4, 5); }
    else { ctx.scale(1, Math.abs(Math.cos(u * 18 + g.spin)) * 0.8 + 0.2); ctx.fillStyle = '#fcc419'; ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, TAU); ctx.fill(); ctx.strokeStyle = '#e67700'; ctx.lineWidth = 1.6; ctx.stroke(); }
    ctx.restore();
  }
}
worldDraw.push(function () { return pitRun && gifts.length ? [{ y: 99999, f: drawGifts }] : []; });
// what earns favour, and what spills it
killEnemy = (function (orig) { return function (e) { const r = orig.apply(this, arguments); if (pitRun && e) favourAdd(e.rare ? 25 : e.elite ? 8 : 3 + Math.min(8, combo * 0.5)); return r; }; })(killEnemy);
parryBlock = (function (orig) { return function () { const r = orig.apply(this, arguments); favourAdd(6); return r; }; })(parryBlock);
shieldBlock = (function (orig) { return function () { const r = orig.apply(this, arguments); favourAdd(3); return r; }; })(shieldBlock);
damagePlayer = (function (orig) { return function () { const h = player.hp, r = orig.apply(this, arguments); if (pitRun && player.hp < h) favourBreak(); return r; }; })(damagePlayer);
stepSimulation = (function (orig) {
  return function (dt) {
    const r = orig.apply(this, arguments);
    if (pitRun && state === 'play') {
      stepGifts(dt); favIdle += dt; if (favIdle > FAV_IDLE && pitFav > 0) pitFav = Math.max(0, pitFav - FAV_DECAY * dt);
      const floor = pitFav / FAV_MAX * 1.4; if (pitCheer < floor) pitCheer = Math.min(floor, pitCheer + dt * 2); // a warm crowd stays warm
    }
    return r;
  };
})(stepSimulation);
resetGame = (function (orig) { return function () { pitFav = 0; favIdle = 0; gifts = []; favThrown = 0; favRolls = 0; return orig.apply(this, arguments); }; })(resetGame);
// the meter: a ribbon under the top bar (built here so the whole feature is one file), fed from the HUD tick
function favEnsure() {
  if (typeof document === 'undefined' || !document.createElement) return null;
  let el = $('fav-chip'); if (el && el.firstChild !== undefined && el.id === 'fav-chip') return el;
  try {
    const st = document.createElement('style'); st.textContent = '#fav-chip{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 58px);transform:translateX(-50%);z-index:9;pointer-events:none;display:none;min-width:150px;padding:4px 12px 5px;text-align:center;background:linear-gradient(180deg,rgba(40,18,8,.88),rgba(18,8,4,.88));border:1px solid var(--fc,#ffd76a);box-shadow:0 0 14px rgba(0,0,0,.5)}#fav-chip b{display:block;font:700 10px Georgia,serif;letter-spacing:.24em;color:var(--fc,#ffd76a)}#fav-chip i{display:block;height:5px;margin-top:3px;background:rgba(255,255,255,.12)}#fav-chip i u{display:block;height:100%;width:0;background:linear-gradient(90deg,#ffd76a,var(--fc,#ff6b6b))}#fav-chip.pop{animation:favpop .5s}@keyframes favpop{50%{transform:translateX(-50%) scale(1.18)}}';
    document.head && document.head.appendChild(st);
    el = document.createElement('div'); el.id = 'fav-chip'; el.innerHTML = '<b></b><i><u></u></i>'; document.body.appendChild(el); return el;
  } catch (e) { return null; }
}
updateHUD = (function (orig) {
  return function () {
    orig.apply(this, arguments);
    const el = favEnsure(); if (!el) return;
    const on = pitRun && state !== 'title' && state !== 'gameover';
    el.style.display = on ? 'block' : 'none'; if (!on) return;
    const t = favTier(); el.style.setProperty && el.style.setProperty('--fc', t.c);
    const b = el.querySelector && el.querySelector('b'), u = el.querySelector && el.querySelector('u');
    if (b) b.textContent = 'CROWD · ' + t.n; if (u) u.style.width = Math.round(pitFav) + '%';
    if (t.n !== el._tier) { if (el._tier && el.classList) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } el._tier = t.n; }
  };
})(updateHUD);
