
// ======================= DREAD: the Wyrm takes your measure =======================
// Foes used to grow on a fixed line (+14% HP a wave) while the hero's power multiplied (blessings x gear x
// Forge x companions), so by wave ~15 a built hero took no damage at all. Dread is a run-long director:
// after each cleared wave it reads how hard that wave pushed the hero (damage taken against max HP and the
// lowest HP reached). A wave that barely scratched them raises Dread; a close call lowers it. Each level makes
// every foe tougher and fiercer, adds elites and a bigger crowd, and pays more gold and embers, so mastery is
// rewarded rather than punished. It is shown on the HUD (eye chip) and named on the wave banner.
// The hero's power multiplies, so Dread compounds: each level multiplies foe health and damage.
// (A first, linear tuning, +16%/+9% a level capped at XII, still left a measured build untouched at the cap.)
const DREAD_MAX = 16;
const DREAD_HP = 1.12, DREAD_DMG = 1.07;         // ordinary foes, multiplier per level (XVI: x6.1 health, x2.95 damage)
const DREAD_DRG_HP = 1.07, DREAD_DRG_DMG = 1.04; // dragons (they already scale with masteries)
const DREAD_ELITE = 0.025, DREAD_GOLD = 0.05, DREAD_EMB = 4;
const DREAD_NUM = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI'];
var dread = 0, dreadPeak = 0, dreadEmb = 0, dreadHurt = 0, dreadLow = 1, dreadDone = 0, dreadMove = 0, dreadKeep = null, dreadShown = -1;

function dreadName(l) { return l > 0 ? 'Dread ' + DREAD_NUM[Math.min(DREAD_MAX, l)] : 'Unmeasured'; }
function dreadHpMul(l) { return Math.pow(DREAD_HP, l); }
function dreadDmgMul(l) { return Math.pow(DREAD_DMG, l); }
function dreadCol(l) { return l >= 12 ? '#ff2d55' : l >= 9 ? '#ff4d4d' : l >= 6 ? '#ff7a2a' : l >= 3 ? '#ffb347' : '#e8d18a'; }
// How hard the wave just cleared pushed the hero: returns the change in Dread.
function dreadVerdict(hurt, low, w) {
  if (low < 0.2) return -2;
  if (low < 0.4 || hurt > 0.8) return -1;
  if (w < 3) return 0; // the first waves teach; Dread starts measuring after them
  if (hurt < 0.12) return 2;
  if (hurt < 0.3) return 1;
  return 0;
}
function dreadSettle() {
  if (dreadDone === wave || state === 'title') return;
  dreadDone = wave;
  const mx = Math.max(1, player.maxHp), d = dreadVerdict(dreadHurt / mx, dreadLow, wave);
  const old = dread; dread = Math.max(0, Math.min(dreadCeil(wave), dread + d)); dreadMove = dread - old;
  dreadPeak = Math.max(dreadPeak, dread); dreadEmb += dread * DREAD_EMB;
}
// a young hero's kit is thin: Dread may not outrun the run itself (wave 5: III, wave 10: VI, wave 27: XVI)
function dreadCeil(w) { return Math.max(0, Math.min(DREAD_MAX, Math.floor(w * 0.6))); }
function dreadResetWave() { dreadHurt = 0; dreadLow = player && player.maxHp ? player.hp / player.maxHp : 1; }
function dreadFoe(en, type) {
  if (!dread || !en) return;
  if (type === 'dragon') { en.hp = en.maxHp = Math.round(en.maxHp * Math.pow(DREAD_DRG_HP, dread)); en.damage = Math.round(en.damage * Math.pow(DREAD_DRG_DMG, dread)); return; }
  en.hp = en.maxHp = Math.round(en.maxHp * dreadHpMul(dread)); en.damage = Math.round(en.damage * dreadDmgMul(dread));
  if (en.barrier) en.barrier = Math.round(en.barrier * dreadHpMul(dread));
  if (!en.elite && !en.rare && !en.nemesis && type !== 'rare' && wave >= 3 && Math.random() < Math.min(0.4, DREAD_ELITE * dread)) makeElite(en);
}

resetGame = (function (orig) {
  return function () {
    const k = dreadKeep; dreadKeep = null;
    dread = k ? k.dr : 0; dreadPeak = k ? k.pk : 0; dreadEmb = k ? k.de : 0; dreadDone = 0; dreadMove = 0; dreadShown = -1;
    const r = orig.apply(this, arguments); dreadResetWave(); return r;
  };
})(resetGame);
startWave = (function (orig) {
  return function (w) {
    const r = orig.apply(this, arguments);
    dreadResetWave();
    if (dread > 0 || dreadMove < 0) {
      const line = dreadMove > 0 ? "The Wyrm's gaze sharpens" : dreadMove < 0 ? "The Wyrm's gaze eases" : "The Wyrm watches";
      // the biome name alone gives way to the Wyrm's line; a road, omen or other subtitle keeps its place
      bannerSub = !bannerSub || (biome && bannerSub === biome.name) ? line + ' · ' + dreadName(dread) : bannerSub + ' · ' + dreadName(dread);
    }
    dreadMove = 0;
    return r;
  };
})(startWave);
spawnEnemy = (function (orig) {
  return function (type) {
    const n = enemies.length, r = orig.apply(this, arguments);
    if (enemies.length > n) dreadFoe(enemies[enemies.length - 1], type);
    return r;
  };
})(spawnEnemy);
maxAlive = (function (orig) { return function () { return orig() + Math.floor(dread / 3); }; })(maxAlive);
goldMul = (function (orig) { return function () { return orig() * (1 + DREAD_GOLD * dread); }; })(goldMul);
damagePlayer = (function (orig) {
  return function () {
    const h = player.hp, r = orig.apply(this, arguments);
    if (player.hp < h) { dreadHurt += h - player.hp; dreadLow = Math.min(dreadLow, Math.max(0, player.hp) / Math.max(1, player.maxHp)); }
    return r;
  };
})(damagePlayer);
openUpgradeModal = (function (orig) { return function () { dreadSettle(); return orig.apply(this, arguments); }; })(openUpgradeModal);
sagaSnapshot = (function (orig) { return function (w) { const s = orig.apply(this, arguments); s.dr = dread; s.pk = dreadPeak; s.de = dreadEmb; return s; }; })(sagaSnapshot);
resumeSaga = (function (orig) {
  return function (s) {
    const n = (v, hi) => Math.max(0, Math.min(hi, Math.floor(+v || 0)));
    dreadKeep = { dr: n(s && s.dr, DREAD_MAX), pk: n(s && s.pk, DREAD_MAX), de: n(s && s.de, 1e6) };
    return orig.apply(this, arguments);
  };
})(resumeSaga);

// HUD: the eye chip beside gold / timber / sword level
updateHUD = (function (orig) {
  return function () {
    const r = orig.apply(this, arguments);
    if (dreadShown !== dread) {
      const chip = $('dread-chip');
      if (chip) {
        const was = dreadShown; dreadShown = dread;
        chip.style.display = dread > 0 ? '' : 'none';
        if (chip.style.setProperty) chip.style.setProperty('--dc', dreadCol(dread));
        const v = $('dread-text'); if (v) v.textContent = DREAD_NUM[dread] || '';
        chip.title = dread > 0 ? `${dreadName(dread)}: foes +${Math.round((dreadHpMul(dread) - 1) * 100)}% health, +${Math.round((dreadDmgMul(dread) - 1) * 100)}% damage, more elites; gold +${Math.round(DREAD_GOLD * dread * 100)}%, +${dread * DREAD_EMB} embers a wave` : '';
        if (was >= 0 && chip.classList) { chip.classList.remove('up', 'down'); void chip.offsetWidth; chip.classList.add(dread > was ? 'up' : 'down'); }
      }
    }
    return r;
  };
})(updateHUD);
