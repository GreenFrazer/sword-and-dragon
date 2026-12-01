
// ======================= THE CROSSROADS: choose your road to the next wave =======================
// The merchant's footer offers the King's Road (`#merchant-go`, no change) and two roads drawn from `WAYS`
// that fit the next wave (`ok(w)`). Taking one sets `pendingRoad`; the wrapped `startWave()` makes it `roadNow`
// for that wave and runs its `apply(w)` (reshaping `waveQueue`, healing, logs, a forced Rare Hunt or Blood Moon).
// Ongoing effects read `roadNow`: `goldMul()` (gold), `pactEliteMul()` (elite rate), the dragon's HP in
// `spawnEnemy()`, and loot from elites in `killEnemy()`. `pendingRoad` rides in the saga.
const WAYS = {
  gilded: { name: 'The Gilded Road', icon: '💰', col: '#c9a227', line: '+40% foes · +75% gold', lore: 'A treasure train under heavy guard.', ok: w => w % 3 !== 0, gold: 1.75, apply: w => roadFoes(0.4) },
  quiet: { name: 'The Quiet Path', icon: '🌿', col: '#5fa86a', line: '−35% foes · heal 30%', lore: 'Slip past the warbands under the trees.', ok: w => w % 3 !== 0, apply: w => { roadFoes(-0.35); healPlayer(Math.round(player.maxHp * 0.3)); } },
  hunt: { name: "The Hunter's Trail", icon: '🐾', col: '#8a5cc9', line: 'a Rare Hunt, for certain', lore: 'Fresh tracks, far too large for a wolf.', ok: w => w >= 2 && w % 3 !== 0, apply: w => { if (!waveQueue.includes('rare')) { waveQueue.splice(Math.floor(waveQueue.length * 0.35), 0, 'rare'); waveTotal++; } } },
  crimson: { name: 'The Crimson Road', icon: '🌑', col: '#b0001a', line: 'Blood Moon · double gold', lore: 'The moon rises red over this road.', ok: w => w >= 4 && w % 3 === 1, apply: w => roadBloodMoon() },
  proving: { name: 'The Proving Grounds', icon: '⚔️', col: '#d9480f', line: 'elites ×3 · every elite drops loot', lore: 'Champions come here to be tested.', ok: w => w >= 3 && w % 3 !== 0, elite: 3, loot: true },
  timber: { name: "Woodcutter's Way", icon: '🪓', col: '#8a6a3a', line: '+12 logs to build with', lore: 'Cut timber stacked by the roadside.', ok: w => true, apply: w => { wood = Math.min(WOOD_MAX, wood + 12); } },
  scar: { name: 'The Scorched Pass', icon: '🔥', col: '#e8590c', line: 'wyrm at 75% HP · +4 foes', lore: 'Another hunter wounded it here. Its brood remains.', ok: w => w % 3 === 0, dragonHp: 0.75, apply: w => roadAdd(4) },
  hoard: { name: 'The Hoard Trail', icon: '👑', col: '#ffd43b', line: 'wyrm +25% HP · triple gold', lore: 'Follow the scattered coins to its lair.', ok: w => w % 3 === 0, dragonHp: 1.25, gold: 3 }
};
var pendingRoad = null, roadNow = null, roadOffer = [];
function roadOf() { return roadNow && WAYS[roadNow] || null; }
function roadFoes(f) {
  const plain = t => t !== 'dragon' && t !== 'rare' && t !== 'nemesis';
  if (f > 0) { const pool = waveQueue.filter(plain), n = Math.round(pool.length * f); for (let i = 0; i < n && pool.length; i++) waveQueue.push(pool[Math.floor(Math.random() * pool.length)]); waveTotal += n; }
  else { let n = Math.round(waveQueue.filter(plain).length * -f); for (let i = waveQueue.length - 1; i >= 0 && n > 0; i--) if (plain(waveQueue[i])) { waveQueue.splice(i, 1); n--; waveTotal--; } }
}
function roadAdd(n) { for (let i = 0; i < n; i++) waveQueue.push(i % 2 ? 'grunt' : 'shield'); waveTotal += n; }
function roadBloodMoon() {
  if (bloodMoon) return;
  bloodMoon = true; bloodMoons++; bmT = 0;
  const extra = Math.ceil(waveQueue.length * 0.4);
  for (let i = 0; i < extra; i++) waveQueue.push(i % 4 === 3 ? 'brute' : (i % 3 === 2 ? 'archer' : 'grunt'));
  waveTotal += extra; bannerText = 'BLOOD MOON';
  sfx('roar'); flash('#b0001a', 0.4); shake = Math.max(shake, 8);
}
function rollRoads(w) {
  const pool = Object.keys(WAYS).filter(k => WAYS[k].ok(w));
  roadOffer = [];
  while (roadOffer.length < 2 && pool.length) roadOffer.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return roadOffer;
}
function renderRoads() {
  const next = wave + 1, cap = $('roads-cap'), box = $('roads'), go = $('merchant-go');
  if (cap) cap.textContent = `CHOOSE YOUR ROAD TO WAVE ${next}` + (next % 3 === 0 ? ' · THE DRAGON' : '');
  if (go) go.innerHTML = `<i class="rd-ic">🛡️</i><b>THE KING'S ROAD</b><em>no surprises</em>`;
  if (!box) return;
  box.innerHTML = roadOffer.map(k => { const r = WAYS[k]; return `<button class="rd" data-road="${k}" style="--rc:${r.col}"><i class="rd-ic">${r.icon}</i><b>${r.name.replace(/^The /, '').toUpperCase()}</b><em>${r.line}</em><small>${r.lore}</small></button>`; }).join('');
  if (box.querySelectorAll) box.querySelectorAll('.rd').forEach(b => { b.onclick = () => takeRoad(b.dataset.road); });
}
function takeRoad(k) {
  if (!WAYS[k] || roadOffer.indexOf(k) < 0) return;
  pendingRoad = k; closeMerchant();
}
openMerchant = (function (orig) { return function () { pendingRoad = null; rollRoads(wave + 1); orig(); renderRoads(); }; })(openMerchant);
startWave = (function (orig) {
  return function (w) {
    roadNow = pendingRoad && WAYS[pendingRoad] && WAYS[pendingRoad].ok(w) ? pendingRoad : null; pendingRoad = null;
    orig(w);
    const r = roadOf(); if (!r) return;
    try { if (r.apply) r.apply(w); } catch (e) {}
    bannerSub = `${r.icon} ${r.name} · ${r.line}` + (bloodMoon && roadNow !== 'crimson' ? ' · Blood Moon, double gold' : ''); bannerT = Math.max(bannerT, 3.4); bannerMax = Math.max(bannerMax, bannerT);
  };
})(startWave);
resetGame = (function (orig) { return function () { pendingRoad = null; roadNow = null; orig(); }; })(resetGame);
goldMul = (function (orig) { return function () { const r = roadOf(); return orig() * (r && r.gold || 1); }; })(goldMul);
pactEliteMul = (function (orig) { return function () { const r = roadOf(); return orig() * (r && r.elite || 1); }; })(pactEliteMul);
spawnEnemy = (function (orig) {
  return function (type) {
    orig(type);
    const r = roadOf(), e = enemies[enemies.length - 1];
    if (type === 'dragon' && r && r.dragonHp && e && e.type === 'dragon') { if (r.dragonHp > 1) e.maxHp = Math.round(e.maxHp * r.dragonHp); e.hp = Math.round(e.maxHp * Math.min(1, r.dragonHp)); }
  };
})(spawnEnemy);
killEnemy = (function (orig) {
  return function (e) {
    const loot = e && e.elite && !e._roadLoot && roadOf() && roadOf().loot;
    if (loot) e._roadLoot = true;
    orig(e);
    if (loot) spawnLoot(e.x + 16, e.y + 4, 0.3);
  };
})(killEnemy);
