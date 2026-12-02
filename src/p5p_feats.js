
// ======================= FEATS OF ARMS: small skill trials that pay gold or embers =======================
// Simple, repeatable challenges inside a run (parry five shots back, break shields, chain combos...). Each trial
// has ranks: finishing one pays at once and raises the next target. Ranks alternate their prize: gold for the
// first, embers (straight into the Forge purse) for the second, and so on, so a skilled hand earns both.
// The one-off Deeds in p8b_menu.js are lifetime goals; these restart with every hero.
const ARMS = [
  { id: 'sender',   icon: '🏹', name: 'Return to Sender',     unit: 'shots parried back',             need: 5, grow: 5 },
  { id: 'turned',   icon: '🛡️', name: 'Turned Aside',         unit: 'blows parried',                  need: 3, grow: 3 },
  { id: 'taste',    icon: '🎯', name: 'A Taste of Their Own', unit: 'foes slain by their own shots',  need: 3, grow: 3 },
  { id: 'reap',     icon: '🌀', name: 'Reaping Whirl',        unit: 'spins that slay 3 or more',      need: 2, grow: 2 },
  { id: 'chain',    icon: '⚡', name: 'Combo Artist',         unit: 'named combos (Whirlwind, Fan, Starcall)', need: 4, grow: 4 },
  { id: 'skewer',   icon: '🔮', name: 'Skewer',               unit: 'bolts through three foes',       need: 3, grow: 3 },
  { id: 'breaker',  icon: '🔨', name: 'Shieldbreaker',        unit: 'shields broken',                 need: 5, grow: 5 },
  { id: 'stampede', icon: '🐎', name: 'Stampede',             unit: 'cavalry charges',                need: 4, grow: 4 },
  { id: 'slam',     icon: '💢', name: 'Bowled Over',          unit: 'foes slammed into trees, walls or each other', need: 6, grow: 6 },
  { id: 'clean',    icon: '✨', name: 'Untouchable',          unit: 'waves cleared without a scratch', need: 1, grow: 1 }
];
const ARMS_NAMED = { 'Whirlwind Rush': 1, 'Arcane Fan': 1, 'Starcall': 1 };
var arms = {}, armsKeep = null, armsHurt = false, armsWave = -1, armsEmb = 0;

function armsNeed(a, r) { return a.need + a.grow * r; }
function armsRank(id) { return (arms[id] && arms[id].r) || 0; }
function armsProg(id) { return (arms[id] && arms[id].p) || 0; }
// what the next rank of a trial pays: gold on even ranks, embers on odd ones
function armsPrize(id, r) {
  if (r === undefined) r = armsRank(id);
  if (r % 2 === 0) return { kind: 'gold', n: Math.round((40 + (wave || 1) * 10) * (1 + r * 0.25) * (typeof goldMul === 'function' ? goldMul() : 1)) };
  return { kind: 'embers', n: 10 + 5 * r };
}
function armsPrizeText(p) { return '+' + p.n + (p.kind === 'gold' ? ' gold' : ' embers'); }
function armsReset() { arms = {}; for (const a of ARMS) arms[a.id] = { p: 0, r: 0 }; armsHurt = false; armsWave = -1; armsEmb = 0; }
armsReset();

function armsEvent(id, n) {
  if (state !== 'play' || !player || !(n > 0)) return;
  const a = ARMS.find(x => x.id === id); if (!a) return;
  const s = arms[id] || (arms[id] = { p: 0, r: 0 });
  s.p += n;
  let paid = false;
  while (s.p >= armsNeed(a, s.r)) {
    const prize = armsPrize(id, s.r);
    s.p -= armsNeed(a, s.r); s.r++; paid = true;
    if (prize.kind === 'gold') gold += prize.n;
    else { meta.embers = (meta.embers || 0) + prize.n; armsEmb += prize.n; try { saveMeta(); } catch (e) {} }
    if (typeof featQ !== 'undefined') featQ.push({ kick: 'FEAT OF ARMS · RANK ' + s.r, name: a.icon + ' ' + a.name, desc: armsNeed(a, s.r - 1) + ' ' + a.unit, pay: armsPrizeText(prize) });
    addFloatText(player.x, player.y - 120, a.name.toUpperCase() + '! ' + armsPrizeText(prize), prize.kind === 'gold' ? '#ffd43b' : '#ff9a3c', 18);
    addRing(player.x, player.y, 90, prize.kind === 'gold' ? '#ffd43b' : '#ff9a3c', 0.45, 5);
    spawnBurst(player.x, player.y - 40, prize.kind === 'gold' ? '#ffd43b' : '#ff9a3c', 18, 'spark');
    try { sfx(prize.kind === 'gold' ? 'coin' : 'ready'); } catch (e) {}
  }
  // a quiet tally once the hero is past halfway, so the goal is felt without cluttering every swing
  if (!paid && a.need > 1 && s.p * 2 >= armsNeed(a, s.r)) addFloatText(player.x + 40, player.y - 60, a.name + ' ' + s.p + '/' + armsNeed(a, s.r), '#c9b79c', 12);
}

// ---------- hooks ----------
// parried shots: a timed parry strikes them back (spin reflections are not parries)
deflectProjectiles = (function (orig) {
  return function (cx, cy, rad, parried) {
    const foes = projectiles.filter(p => !p.friendly);
    const n = orig.apply(this, arguments);
    for (const p of foes) if (p.friendly) p.refl = true; // either way the shot is now the hero's: it counts for 'taste'
    if (parried && n) armsEvent('sender', n);
    return n;
  };
})(deflectProjectiles);
parryBlock = (function (orig) {
  return function () { const r = orig.apply(this, arguments); if (r) armsEvent('turned', 1); return r; };
})(parryBlock);
// a foe slain by a shot it (or a friend) loosed
damageEnemy = (function (orig) {
  return function (e, amount, angle, knockback, bypassShield, crit, src) {
    const there = src && src.refl && enemies.indexOf(e) !== -1;
    const r = orig.apply(this, arguments);
    if (there && enemies.indexOf(e) === -1) armsEvent('taste', 1);
    return r;
  };
})(damageEnemy);
triggerSpin = (function (orig) {
  return function () {
    const k = kills, cd = player && player.spinCd;
    const r = orig.apply(this, arguments);
    if (player && cd <= 0 && kills - k >= 3) armsEvent('reap', 1);
    return r;
  };
})(triggerSpin);
comboMove = (function (orig) {
  return function (name) { const r = orig.apply(this, arguments); if (ARMS_NAMED[name]) armsEvent('chain', 1); return r; };
})(comboMove);
boltBurst = (function (orig) {
  return function (p) { const r = orig.apply(this, arguments); if (p && p.cap && p.hit && p.hit.length >= p.cap) armsEvent('skewer', 1); return r; };
})(boltBurst);
questEvent = (function (orig) {
  return function (kind) {
    const r = orig.apply(this, arguments);
    if (kind === 'shield') armsEvent('breaker', 1);
    else if (kind === 'charge') armsEvent('stampede', 1);
    return r;
  };
})(questEvent);
damagePlayer = (function (orig) {
  return function () { const h = player.hp, r = orig.apply(this, arguments); if (player.hp < h) armsHurt = true; return r; };
})(damagePlayer);
startWave = (function (orig) { return function () { armsHurt = false; return orig.apply(this, arguments); }; })(startWave);
openUpgradeModal = (function (orig) {
  return function () {
    if (armsWave !== wave) { armsWave = wave; if (wave >= 2 && !armsHurt && player && player.hp > 0) armsEvent('clean', 1); }
    return orig.apply(this, arguments);
  };
})(openUpgradeModal);
resetGame = (function (orig) {
  return function () {
    const k = armsKeep; armsKeep = null; armsReset();
    if (k) for (const a of ARMS) if (k[a.id]) arms[a.id] = { p: k[a.id].p, r: k[a.id].r };
    return orig.apply(this, arguments);
  };
})(resetGame);

// ---------- the list: Chronicle and pause screen ----------
function armsHtml() {
  return '<div class="tm-pd" style="margin:12px 0 4px">FEATS OF ARMS · prizes alternate gold and embers, each rank asks more</div><div class="moves">' + ARMS.map(a => {
    const r = armsRank(a.id), need = armsNeed(a, r), pz = armsPrize(a.id, r);
    return `<div class="mv"><b>${a.icon} ${a.name}</b><span class="mk">${r ? 'RANK ' + r + ' · ' : ''}${armsProg(a.id)}/${need}</span><em>${need} ${a.unit} — <span style="color:${pz.kind === 'gold' ? '#ffd43b' : '#ff9a3c'}">${armsPrizeText(pz)}</span></em></div>`;
  }).join('') + '</div>';
}
movesHtml = (function (orig) { return function () { return orig.apply(this, arguments) + armsHtml(); }; })(movesHtml);

// ---------- the Waystone keeps the trials (embers are already in the Forge purse, so nothing is paid twice) ----------
sagaSnapshot = (function (orig) {
  return function () { const s = orig.apply(this, arguments); s.fa = {}; for (const a of ARMS) s.fa[a.id] = [armsProg(a.id), armsRank(a.id)]; return s; };
})(sagaSnapshot);
resumeSaga = (function (orig) {
  return function (s) {
    const n = v => Math.max(0, Math.min(9999, Math.floor(+v || 0)));
    armsKeep = null;
    if (s && s.fa && typeof s.fa === 'object') { armsKeep = {}; for (const a of ARMS) { const v = s.fa[a.id]; if (Array.isArray(v)) armsKeep[a.id] = { p: n(v[0]), r: n(v[1]) }; } }
    return orig.apply(this, arguments);
  };
})(resumeSaga);
