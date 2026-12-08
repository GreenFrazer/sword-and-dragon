// ======================= WEAPONS / FORGE / LOOT / ELITES / EVOLUTIONS / CAST =======================
const WEAPONS = {
  sword: { name: 'Longsword', icon: '⚔️', desc: 'Broad sweeping cleave ahead of you. A reliable all-rounder.', rate: 0.48, range: 92, dmg: 1.0, crit: 0.10, cone: 0, arc: 1.35, cost: 0 },
  // stronger steel is earned twice over: a heavy ember price AND a best wave you must first reach
  spear: { name: 'Spear', icon: '🔱', desc: 'Long piercing thrust in a line. Keeps foes at bay.', rate: 0.52, range: 150, dmg: 1.1, crit: 0.12, cone: 0.5, cost: 400, reqWave: 10 },
  daggers: { name: 'Twin Daggers', icon: '🔪', desc: 'Blinding speed and huge crit chance. Short reach.', rate: 0.25, range: 72, dmg: 0.5, crit: 0.28, cone: 0, arc: 1.15, cost: 650, reqWave: 15 },
  greatsword: { name: 'Greatsword', icon: '🗡️', desc: 'Slow, enormous arcs. Hits like a falling tower.', rate: 0.80, range: 120, dmg: 1.9, crit: 0.05, cone: 0, arc: 1.75, cost: 900, reqWave: 20 }
};
let selectedWeapon = 'sword', bossKills = 0, waveTotal = 1;
let meta = { hero: 'm', embers: 0, vit: 0, might: 0, fort: 0, wind: 0, unlocked: { sword: true }, prov: {} };
function loadMeta() {
  try { const m = JSON.parse(localStorage.getItem('swordDragonMeta') || 'null'); if (m) { meta = Object.assign(meta, m); meta.unlocked = Object.assign({ sword: true }, m.unlocked || {}); } } catch (e) {}
}
function saveMeta() { try { localStorage.setItem('swordDragonMeta', JSON.stringify(meta)); } catch (e) {} }
loadMeta();

// ---- Daily Omen: a date-seeded curse you may take for bonus embers, plus a daily-return streak ----
const OMENS = [
  { id: 'moon', name: 'Blood Moon', desc: 'Foes move 25% faster.', mul: 1.4, spd: 1.25 },
  { id: 'iron', name: 'Iron Hide', desc: 'Foes have 35% more health.', mul: 1.4, hp: 1.35 },
  { id: 'glass', name: 'Glass Heart', desc: 'You have 40% less health.', mul: 1.5, plHp: 0.6 },
  { id: 'wrath', name: "Wyrm's Wrath", desc: 'Dragons have 60% more health.', mul: 1.4, drg: 1.6 },
  { id: 'gloom', name: 'Gilded Curse', desc: 'Gold drops are halved.', mul: 1.3, gold: 0.5 }
];
var runOmen = null;
function dayNum() { return Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5); }
function todaysOmen() { return OMENS[(dayNum() * 7 + 3) % OMENS.length]; }
function dailyReady() { return meta.lastDay !== dayNum(); }
// A missed day is mended by a Frost Freeze (earned on every 7th day of a streak, FREEZE_MAX held): the streak only breaks
// when more days are missed than freezes are held. Freezes are spent when the next hunt is claimed.
var FREEZE_MAX = 2, dailyNote = { saved: 0, earned: false };
function missedDays() { return typeof meta.lastDay === 'number' ? dayNum() - meta.lastDay - 1 : 99; }
function streakNow() { const m = missedDays(); return (m <= 0 || m <= (meta.freezes || 0)) ? (meta.streak || 0) : 0; }
function dailyBonus() { return 30 + 10 * Math.min(7, streakNow()); }
function claimDaily() {
  dailyNote = { saved: 0, earned: false };
  if (!dailyReady()) return 0;
  const b = dailyBonus(), cur = streakNow(), m = Math.max(0, missedDays());
  if (cur > 0 && m > 0) { dailyNote.saved = m; meta.freezes = Math.max(0, (meta.freezes || 0) - m); }
  meta.streak = cur + 1; meta.lastDay = dayNum();
  if (meta.streak % 7 === 0 && (meta.freezes || 0) < FREEZE_MAX) { meta.freezes = (meta.freezes || 0) + 1; dailyNote.earned = true; }
  return b;
}
// logs left at the end of a run are burnt to charcoal for the Forge: 2 embers per log carried, 1 per log at the camp
function logEmbers() { return Math.max(0, (wood || 0) * 2 + (campStock || 0)); }
function runEmbers() {
  let e = Math.floor(wave * 8 + kills * 0.4 + bossKills * 40 + bloodMoons * 25 + rareKills * 30 + questsDone * 15 + tailCuts * 20 + logEmbers() + (typeof dreadEmb === 'number' ? dreadEmb : 0));
  if (runOmen) e = Math.floor(e * runOmen.mul);
  if (runPact) e = Math.floor(e * pactMul());
  const base = Math.max(0, e - runPaid); runPaid += base; // a resumed saga is never paid twice
  return { base, daily: claimDaily() };
}

const FORGE = [
  // v2 had max 5 (Second Wind 1), +12 HP and +5% damage a level: see docs/POWER_LEDGER.md. Levels 6..10 cost more
  // and level 10 (Second Wind 2) forges a MASTERWORK, a lasting power for every future hunt (forgeMasterwork()).
  { id: 'vit', name: 'Vitality', desc: '+15 starting max HP', max: 10, cost: l => 40 + 30 * l + (l >= 5 ? 40 * (l - 4) : 0), mw: 'Heartwood: out of the fray, regain 1.5% max HP a second' },
  { id: 'might', name: 'Might', desc: '+6% damage', max: 10, cost: l => 50 + 35 * l + (l >= 5 ? 45 * (l - 4) : 0), mw: "Forgemaster's Edge: every new hunt starts with Sharpened Steel II" },
  { id: 'fort', name: 'Fortune', desc: '+10% gold', max: 10, cost: l => 40 + 30 * l + (l >= 5 ? 40 * (l - 4) : 0), mw: 'Golden Touch: every elite drops treasure' },
  { id: 'wind', name: 'Second Wind', desc: 'Once per run, rise at 40% HP', max: 2, cost: l => l ? 400 : 150, mw: 'Phoenix Wind: rise at 70% HP and blast foes away' }
];

// ---------- player extras ----------
function zeroG() { return { dmg: 0, crit: 0, atkspd: 0, vamp: 0, hp: 0, dr: 0, spd: 0, regen: 0, cdr: 0, gold: 0, ult: 0, luck: 0, exec: false, phoenix: false, warp: false }; }
function initPlayerExtras(p) {
  const w = WEAPONS[selectedWeapon] || WEAPONS.sword;
  p.weapon = selectedWeapon; p.atkRate = w.rate; p.range = w.range; p.damage = Math.round(28 * w.dmg); p.crit = w.crit; p.cone = w.cone; p.arc = w.arc || 1.35;
  p.maxHp = 150 + 15 * meta.vit; p.hp = p.maxHp;
  p.cast = 3; p.castT = 0; p.g = zeroG(); p.gearHp = 0; p.barrier = 0; p.shieldT = 0; p.shieldLvl = 1; p.blockFx = 0; p.riposte = 0; p.lastMove = ''; p.lastMoveT = -99; p.combosDone = 0; p.windUsed = false; p.phoenixUsed = false; p.swings = 0; p.evo = {}; p.ward = 0;
  return p;
}
const gM = () => player.g || zeroG();
const wepReady = k => !WEAPONS[k].reqWave || bestWave >= WEAPONS[k].reqWave;
function atkDmg() { return Math.round(player.damage * (1 + gM().dmg + meta.might * 0.06) * (hasBuff('brew') ? 1.2 : 1) * (frenzyT > 0 ? 1.4 : 1)); }
function critCh() { return player.riposte > 0 ? 1 : Math.min(0.85, player.crit + gM().crit + (hasBuff('mark') ? 0.1 : 0)); }
function vampAmt() { return player.vamp + gM().vamp; }
function cdrMul() { return 1 - gM().cdr; }
function goldMul() { return (bloodMoon ? 2 : 1) * (runOmen && runOmen.gold || 1) * (1 + gM().gold + meta.fort * 0.1 + (hasBuff('charm') ? 0.4 : 0)); }

// ---------- gear / loot ----------
let gear = { weapon: null, armor: null, trinket: null };
const SLOTS = ['weapon', 'armor', 'trinket'];
const SLOT_ICON = { weapon: '🗡️', armor: '🛡️', trinket: '📿' };
const RARITY = [{ n: 'Common', c: '#dee2e6' }, { n: 'Magic', c: '#4dabf7' }, { n: 'Rare', c: '#ffd43b' }, { n: 'Legendary', c: '#ff922b' }];
const AFFIX = {
  dmg: { label: 'Damage', base: 0.1, pct: true }, crit: { label: 'Crit Chance', base: 0.0625, pct: true }, atkspd: { label: 'Attack Speed', base: 0.0875, pct: true }, vamp: { label: 'Life on Hit', base: 1.9, pct: false },
  hp: { label: 'Max Health', base: 22.5, pct: false }, dr: { label: 'Damage Reduction', base: 0.05, pct: true }, spd: { label: 'Move Speed', base: 0.0625, pct: true }, regen: { label: 'HP / sec', base: 1, pct: false },
  cdr: { label: 'Cooldown Reduction', base: 0.075, pct: true }, gold: { label: 'Gold Find', base: 0.125, pct: true }, ult: { label: 'Meteor Charge', base: 0.15, pct: true }, luck: { label: 'Loot Luck', base: 0.1, pct: true }
};
const SLOT_POOL = { weapon: ['dmg', 'crit', 'atkspd', 'vamp'], armor: ['hp', 'dr', 'spd', 'regen'], trinket: ['cdr', 'gold', 'ult', 'luck'] };
const LEGEND = { weapon: { id: 'exec', name: 'Executioner', desc: '+80% damage to foes below 35% HP' }, armor: { id: 'phoenix', name: 'Phoenix Heart', desc: 'Rise once per wave at 70% HP in a burst of flame' }, trinket: { id: 'warp', name: 'Hourglass', desc: 'Dashing slows time for 2 seconds' } };
const ITEM_NAMES = { weapon: ['Edge', 'Fang', 'Cleaver', 'Brand', 'Reaver'], armor: ['Plate', 'Mantle', 'Aegis', 'Hauberk', 'Bulwark'], trinket: ['Charm', 'Sigil', 'Amulet', 'Idol', 'Talisman'] };
const ITEM_PREFIX = ['Worn', 'Hardened', 'Gleaming', 'Runed', 'Dragonbone'];

function rollRarity(boost) {
  const luck = gM().luck, b = boost || 0;
  const pL = Math.min(0.07, 0.005 + wave * 0.002 + b * 0.05) * (1 + luck), pR = Math.min(0.25, 0.05 + wave * 0.005 + b * 0.18), pM = 0.26 + b * 0.15, u = Math.random();
  if (u < pL) return 3; if (u < pL + pR) return 2; if (u < pL + pR + pM) return 1; return 0;
}
function fmtAffix(a) { const d = AFFIX[a.k]; return d.pct ? `+${Math.round(a.v * 100)}% ${d.label}` : `+${a.v} ${d.label}`; }
function makeItem(boost) {
  const slot = SLOTS[Math.floor(Math.random() * 3)], rarity = rollRarity(boost);
  const pool = [...SLOT_POOL[slot]].sort(() => Math.random() - 0.5), n = Math.min(pool.length, rarity === 3 ? 3 : rarity + 1);
  const aff = []; let power = 0;
  for (let i = 0; i < n; i++) {
    const k = pool[i], A = AFFIX[k];
    let v = A.base * 0.6 * (1 + wave * 0.04) * rand(0.75, 1.2) * (1 + 0.12 * rarity);
    v = A.pct ? Math.max(0.01, Math.round(v * 100) / 100) : (k === 'hp' ? Math.max(1, Math.round(v)) : Math.max(0.1, Math.round(v * 10) / 10));
    aff.push({ k, v }); power += v / A.base;
  }
  const nm = ITEM_NAMES[slot][Math.floor(Math.random() * 5)];
  return { slot, rarity, aff, power, legend: rarity === 3 ? LEGEND[slot] : null, name: (rarity >= 1 ? ITEM_PREFIX[Math.min(4, Math.floor(wave / 3))] + ' ' : '') + nm };
}
function itemScore(it) { return it.rarity * 40 + it.power * 10 + (it.legend ? 30 : 0); }
function spawnLoot(x, y, boost) { pickups.push({ x, y, type: 'loot', item: makeItem(boost), bob: 0 }); }
function offerItem(it) {
  const cur = gear[it.slot], col = RARITY[it.rarity].c;
  if (!cur || itemScore(it) > itemScore(cur)) {
    gear[it.slot] = it; recalcGear();
    addFloatText(player.x, player.y - 64, `${it.name}`, col, 20);
    addFloatText(player.x, player.y - 84, it.aff.map(fmtAffix).join('  '), '#e9ecef', 12);
    if (it.legend) { addFloatText(player.x, player.y - 104, `★ ${it.legend.name}: ${it.legend.desc}`, '#ff922b', 14); flash('#ff922b', 0.3); sfx('legend'); }
    else sfx('loot');
    addRing(player.x, player.y, 70, col, 0.5, 6); spawnBurst(player.x, player.y - 24, col, 16, 'ember');
  } else {
    const g = Math.round((15 + wave * 3) * (it.rarity + 1)); gold += g;
    addFloatText(player.x, player.y - 60, `Sold ${it.name} +${g}G`, '#adb5bd', 13); sfx('coin');
  }
}
function recalcGear() {
  const g = zeroG();
  for (const s of SLOTS) { const it = gear[s]; if (!it) continue; for (const a of it.aff) g[a.k] += a.v; if (it.legend) g[it.legend.id] = true; }
  g.dr = Math.min(0.25, g.dr); g.cdr = Math.min(0.3, g.cdr); // v2 caps were 20% / 25%
  player.g = g;
  const delta = g.hp - player.gearHp; player.maxHp += delta;
  player.hp = Math.max(1, Math.min(player.maxHp, player.hp + Math.max(0, delta))); player.gearHp = g.hp;
  rebuildGear();
}
function rebuildGear() {
  SLOTS.forEach((s, i) => {
    const el = $('gs-' + i), it = gear[s];
    el.textContent = SLOT_ICON[s];
    el.style.borderColor = it ? RARITY[it.rarity].c : '#555';
    el.style.boxShadow = it && it.rarity >= 2 ? `0 0 10px ${RARITY[it.rarity].c}` : 'none';
    el.title = it ? `${RARITY[it.rarity].n} ${it.name}\n${it.aff.map(fmtAffix).join('\n')}${it.legend ? `\n★ ${it.legend.name}: ${it.legend.desc}` : ''}` : `Empty ${s} slot`;
  });
}

// ---------- elites ----------
const ELITE_AFFIX = { swift: { name: 'Swift', col: '#74c0fc' }, vampiric: { name: 'Vampiric', col: '#ff6b6b' }, explosive: { name: 'Volatile', col: '#ff922b' }, guarded: { name: 'Guarded', col: '#b197fc' } };
function makeElite(en) {
  const keys = Object.keys(ELITE_AFFIX), a = keys[Math.floor(Math.random() * keys.length)];
  en.elite = true; en.eAff = a; en.eName = ELITE_AFFIX[a].name + ' ' + en.type[0].toUpperCase() + en.type.slice(1);
  en.hp = en.maxHp = Math.round(en.maxHp * 2.4); en.damage = Math.round(en.damage * 1.3); en.r *= 1.12;
  if (a === 'swift') en.speed *= 1.5;
  if (a === 'guarded') { en.barrier = Math.round(en.maxHp * 0.7); }
  addFloatText(en.x, en.y - 90, `ELITE: ${en.eName}`, ELITE_AFFIX[a].col, 16);
}

// ---------- evolutions (Vampire Survivors style: complete a build, unlock a transformation) ----------
const EVOS = [
  { id: 'tempest', icon: '🌩️', title: 'EVOLUTION: Tempest', desc: 'Critical hits call down a lightning strike (150% damage) that blasts the area.', req: () => (player.upg.lightning || 0) >= 3 && (player.upg.crit || 0) >= 2 },
  { id: 'aegis', icon: '🩸', title: 'EVOLUTION: Crimson Aegis', desc: 'Kills heal 8% max HP and grant a 2.5s 50% damage-reduction barrier.', req: () => (player.upg.vamp || 0) >= 3 && (player.upg.armor || 0) >= 2 },
  { id: 'world', icon: '🌍', title: 'EVOLUTION: Worldsplitter', desc: 'Every 3rd swing unleashes a piercing shockwave (170% damage).', req: () => (player.upg.cleave || 0) >= 2 && (player.upg.dmg || 0) >= 3 },
  { id: 'comet', icon: '☄️', title: 'EVOLUTION: Starfall', desc: 'Meteor Storm drops double the meteors and charges 75% faster.', req: () => (player.upg.arcane || 0) >= 2 && (player.upg.swift || 0) >= 1 },
  { id: 'legion', icon: '⚜️', title: 'EVOLUTION: Legion', desc: 'Companions deal +75% damage and rise instantly once per wave.', req: () => companions.length > 0 && (player.upg.squad || 0) >= 2 }
];
function availableEvos() { return EVOS.filter(e => !player.evo[e.id] && e.req()); }
function lightningStrike(x, y) {
  bolts.push({ x1: x + rand(-20, 20), y1: y - 720, x2: x, y2: y - 6, life: 0.3, maxLife: 0.3, seed: Math.random() * 99 });
  glows.push({ x, y: y - 10, r: 170, life: 0.3, maxLife: 0.3, color: '#a5d8ff' }); addRing(x, y, 100, '#a5d8ff', 0.35, 8);
  spawnBurst(x, y - 10, '#a5d8ff', 16, 'spark'); sfx('thunder'); shake = Math.max(shake, 8);
  suppressUlt = true;
  forEachEnemy(o => { if (!o.flying && Math.hypot(o.x - x, o.y - y) < 100 + o.r) damageEnemy(o, Math.round(atkDmg() * 1.5), Math.atan2(o.y - y, o.x - x), 200, true); });
  suppressUlt = false;
}
function shockwave() {
  shootProjectile('quake', player.x + Math.cos(player.facing) * 24, player.y + Math.sin(player.facing) * 24, player.facing, 520, Math.round(atkDmg() * 1.7), 0.9, 30);
  const p = projectiles[projectiles.length - 1]; p.friendly = true; p.pierce = true; p.hit = []; p.col = '#ffd43b'; sfx('boom');
}

// ---------- Cast (Hades-style limited-charge ranged attack) ----------
// A bolt passes through up to CAST_PIERCE foes, weaker after each, then bursts.
const CAST_PIERCE = 3, CAST_FALL = [1, 0.8, 0.6];
function boltBurst(p) {
  const c = p.col || '#b197fc';
  spawnBurst(p.x, p.y - 20, c, 14, 'spark'); addRing(p.x, p.y, 46, c, 0.25, 4);
  glows.push({ x: p.x, y: p.y - 20, r: 55, life: 0.22, maxLife: 0.22, color: c }); sfx('zap');
}
function triggerCast() {
  if (state !== 'play' || player.cast < 1) return;
  player.cast--; if (player.castT <= 0) player.castT = 4 * cdrMul();
  let t = null, bd = 1e9;
  for (const e of enemies) { if (e.flying) continue; const d = Math.hypot(e.x - player.x, e.y - player.y); if (d < bd) { bd = d; t = e; } }
  const ang = t ? Math.atan2(t.y - player.y, t.x - player.x) : player.facing; player.facing = ang;
  const fan = comboReady('spin', 'fan'); noteMove('cast'); if (fan) comboMove('Arcane Fan', '#d0bfff');
  for (const off of fan ? [-0.28, 0, 0.28] : [0]) {
    shootProjectile('bolt', player.x + Math.cos(ang + off) * 24, player.y + Math.sin(ang + off) * 24, ang + off, 780, Math.round(atkDmg() * 1.8), 1.1, 16);
    const p = projectiles[projectiles.length - 1]; p.friendly = true; p.pierce = true; p.hit = []; p.cap = CAST_PIERCE; p.col = '#b197fc';
  }
  sfx('cast'); shake = Math.max(shake, 4); spawnBurst(player.x + Math.cos(ang) * 28, player.y - 20, '#d0bfff', 10, 'spark');
}

// ---------- level-up cards (blessings + evolutions) ----------
const BLESS_CAT = { dmg: { n: 'OFFENCE', c: '#ff7a3c' }, cleave: { n: 'OFFENCE', c: '#ff7a3c' }, crit: { n: 'OFFENCE', c: '#ff7a3c' }, lightning: { n: 'OFFENCE', c: '#ff7a3c' },
  vamp: { n: 'DEFENCE', c: '#ff5d73' }, armor: { n: 'DEFENCE', c: '#ff5d73' },
  swift: { n: 'UTILITY', c: '#5fb8ff' }, squad: { n: 'UTILITY', c: '#5fb8ff' }, arcane: { n: 'ARCANE', c: '#b197fc' }, evo: { n: 'EVOLUTION', c: '#ffd43b' } };
function openUpgradeModal() {
  state = 'upgrade'; sfx('upgrade'); tickWaveTimers();
  const box = $('card-container'); box.innerHTML = '';
  const evo = availableEvos()[0];
  const pool = UPGRADES.filter(u => (player.upg[u.id] || 0) < u.max && (u.id !== 'squad' || companions.length > 0)).sort(() => Math.random() - 0.5).slice(0, evo ? 1 : 2);
  // only two blessings are offered, in a fresh order every time (an evolution, when ready, takes one of the two places)
  const cards = []; if (evo) cards.push(Object.assign({ evo: true }, evo)); pool.forEach(u => cards.push(u));
  if (Math.random() < 0.5) cards.reverse();
  let picked = false;
  cards.forEach((u, ci) => {
    const taken = player.upg[u.id] || 0, cat = u.evo ? BLESS_CAT.evo : (BLESS_CAT[u.id] || BLESS_CAT.swift);
    const card = document.createElement('div'); card.className = u.evo ? 'card evo' : 'card' + (MASTERY[u.id] && taken + 1 === masteryRank(u.id) ? ' mastery' : '');
    if (card.style.setProperty) card.style.setProperty('--cc', cat.c);
    card.style.animationDelay = (ci * 0.12) + 's';
    let lvl;
    if (u.evo) lvl = '<div class="bc-rank">★ EVOLUTION ★</div>';
    else if (u.max < 99 || (typeof masteryRank === 'function' && MASTERY[u.id] && taken < masteryRank(u.id))) { const cap = u.max < 99 ? u.max : masteryRank(u.id); lvl = '<div class="bc-pips">'; for (let i = 0; i < cap; i++) lvl += `<i class="${i < taken ? 'on' : i === taken ? 'next' : ''}"></i>`; lvl += '</div>'; }
    else lvl = `<div class="bc-rank">RANK ${taken + 1}</div>`;
    card.innerHTML = `<span class="bc-key">${ci + 1}</span><span class="bc-cat">${cat.n}</span><div class="bc-sig">${u.icon}</div><div class="card-title">${u.title}</div><div class="card-desc">${u.desc}</div>${u.evo ? '' : masteryCardHtml(u)}${lvl}`;
    card.onclick = () => {
      if (picked) return; picked = true;
      if (u.evo) { player.evo[u.id] = true; sfx('legend'); flash('#ffd43b', 0.4); } else { applyUpgrade(u.id); sfx('block'); }
      // the chosen card flares, the others fall away, then on to the merchant
      [...box.children].forEach(c => c.classList.add(c === card ? 'chosen' : 'spurned'));
      setTimeout(() => { $('upgrade-modal').style.display = 'none'; openMerchant(); }, 420);
    };
    box.appendChild(card);
  });
  const bl = Object.keys(player.upg).filter(k => player.upg[k] > 0).map(k => { const u = UPGRADES.find(x => x.id === k); return u ? `<span class="ub" title="${u.title}">${u.icon}<b>${player.upg[k]}</b></span>` : ''; }).join('')
    + Object.keys(player.evo).filter(k => player.evo[k]).map(k => { const e = EVOS.find(x => x.id === k); return e ? `<span class="ub" title="${e.title}">${e.icon}<b>★</b></span>` : ''; }).join('') + masteryBuildHtml();
  $('up-build').innerHTML = bl ? '<span>YOUR BUILD</span>' + bl : '';
  const title = villageResult === 'saved' ? 'VILLAGE SAVED!' : (villageResult === 'lost' ? 'THE VILLAGE BURNED' : 'WAVE CLEARED!');
  $('up-title').textContent = title;
  const rep = village && village.repairs ? ` You paid ${village.repairs} gold to rebuild the ruins.` : '';
  $('up-sub').textContent = villageResult === 'saved' ? `Grateful villagers reward you with ${village.bonus} gold.${rep}${pendingRecruit ? ' One of them offers to fight at your side!' : ''} Then choose a blessing, then visit the merchant.`
    : (villageResult === 'lost' ? `No one is left to thank you.${rep} Choose a blessing and press on.` : (evo ? 'Your build has reached its potential — an EVOLUTION awaits!' : 'Choose a blessing before the next battle'));
  const rb = $('recruit-box'); rb.innerHTML = '';
  if (pendingRecruit && companions.length < 3) {
    rb.style.display = 'block';
    rb.innerHTML = '<h3>RECRUIT A COMPANION</h3><div class="recruit-row"></div>';
    const row = rb.querySelector('.recruit-row');
    Object.keys(CTYPES).filter(k => !CTYPES[k].hireOnly).forEach(k => {
      const t = CTYPES[k], b = document.createElement('button'); b.className = 'recruit-btn';
      b.innerHTML = `<b>${t.icon} ${t.name}</b>${t.desc}`;
      b.onclick = () => { recruitCompanion(k); pendingRecruit = false; rb.style.display = 'none'; };
      row.appendChild(b);
    });
  } else rb.style.display = 'none';
  $('upgrade-modal').style.display = 'flex';
}
