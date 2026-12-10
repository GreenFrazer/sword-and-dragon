// ======================= GAME STATE =======================
let state = 'title'; // title | play | upgrade | gameover | paused
let wave = 1, gold = 0, kills = 0, combo = 0, comboT = 0, bestCombo = 0;
let frenzyT = 0, frenzyCd = 0, frenzyTick = 0, frenzyCount = 0; const FRENZY_AT = 12;
let shake = 0, hitStop = 0, slowT = 0, zoomKick = 0, flashA = 0, flashC = '#fff';
let time = 0, bannerT = 0, bannerText = '', bannerSub = '', ultReadyShown = false, suppressUlt = false;
let waveQueue = [], spawnTimer = 0, clearTimer = null, bestWave = 1;
try { bestWave = parseInt(localStorage.getItem('swordDragonBestWave') || '1', 10) || 1; } catch (e) {}

let player, enemies, props, pickups, particles, floatTexts, hazards, trees;
let projectiles, meteors, rings, novas, glows, slashes, bolts, ghosts, scorches, ambient;
const cam = { x: 0, y: 0 };
const MAXP = 650;

const UPGRADES = [
  { id: 'dmg', max: 99, icon: '⚔️', title: 'Sharpened Steel', desc: '+15% Sword Damage & +1 Sword Tier' },
  { id: 'cleave', max: 4, icon: '🌪️', title: 'Titan Reach', desc: '+12% Sword Swing Range & Spin Radius' },
  { id: 'vamp', max: 5, icon: '🩸', title: 'Vampiric Edge', desc: 'Heal +2 HP on every sword hit' },
  { id: 'lightning', max: 3, icon: '⚡', title: 'Storm Blade', desc: 'Attacks chain a spark of lightning (+1 target and stronger sparks per level)' },
  { id: 'armor', max: 3, icon: '🛡️', title: 'Knight Plate', desc: '+30 Max HP, heal 30 HP & 8% damage reduction' },
  { id: 'swift', max: 3, icon: '👢', title: 'Windstrider Boots', desc: '+8% Move Speed & 12% faster Dash/Spin cooldown' },
  { id: 'crit', max: 4, icon: '🎯', title: "Assassin's Eye", desc: '+7% Critical Hit chance (crits deal double)' },
  { id: 'squad', max: 3, icon: '🤝', title: 'Squad Drills', desc: 'Companions gain +15% damage and +18% health' },
  { id: 'arcane', max: 3, icon: '☄️', title: 'Arcane Surge', desc: 'Meteor Storm charges 20% faster and drops 3 more meteors' }
];

function newPlayer() {
  return {
    x: WORLD_W / 2, y: WORLD_H / 2, vx: 0, vy: 0, hp: 150, maxHp: 150, speed: 245, facing: 0, walkPhase: 0,
    atkCooldown: 0, atkRate: 0.48, atkTimer: 0, atkDuration: 0.22, atkDir: 1, range: 92, damage: 28, swordTier: 1,
    armor: 0, vamp: 0, lightning: 0, crit: 0.1, ult: 0, ultGain: 1, upg: {}, hasShield: false,
    invuln: 0, dashCd: 0, dashMaxCd: 2.2, dashTime: 0, dashVx: 0, dashVy: 0, spinCd: 0, spinMaxCd: 3.4, spinTime: 0, hitFlash: 0
  };
}

function resetGame() {
  ['gameover-modal', 'upgrade-modal', 'merchant-modal', 'pause-modal'].forEach(id => $(id).style.display = 'none');
  activeBuffs = {}; renderBuffHud(); rises = 0; hurtLog = []; fall = null;
  bloodMoon = false; bloodMoons = 0; bmT = 0; wave = 1; gold = 0; kills = 0; combo = 0; comboT = 0; bestCombo = 0; frenzyT = frenzyCd = frenzyTick = frenzyCount = 0;
  shake = hitStop = slowT = zoomKick = flashA = slainT = impactT = impactCd = 0; clearTimer = null; ultReadyShown = false;
  player = initPlayerExtras(newPlayer());
  gear = { weapon: null, armor: null, trinket: null }; bossKills = 0; introT = 0; lightFlash = 0; rebuildGear();
  wood = 0; treesFelled = 0; camp = null; campStock = 0; enemies = []; props = []; pickups = []; particles = []; floatTexts = []; hazards = [];
  projectiles = []; meteors = []; rings = []; steeds = []; rarePools = []; rareKills = 0; questsDone = 0; novas = []; glows = []; slashes = []; bolts = []; ghosts = []; scorches = [];
  runId = newRunId(); runPaid = 0;
  biomeIdx = -1; companions = []; village = null; pendingRecruit = false; villageResult = null;
  rebuildParty();
  runOmen = meta.omenOn ? todaysOmen() : null; runPact = chosenPact();
  if (runOmen && runOmen.plHp) { player.maxHp = Math.round(player.maxHp * runOmen.plHp); player.hp = player.maxHp; }
  startWave(wave); // biomeIdx = -1 forces startWave to rebuild ground + ambient
  cam.x = player.x - W / 2; cam.y = player.y - H / 2; updateCamera(1, true);
}
function startGame() {
  if (state !== 'title') return;
  initAudio(); $('title-modal').style.display = 'none'; state = 'play'; resetGame(); applyProvisions(); sfx('wave');
}
function restartGame() { initAudio(); resetGame(); state = 'play'; applyProvisions(); sfx('wave'); }
// RISE AGAIN: get back up where you fell, mid-wave. It costs a share of your gold (dearer each time);
// if you can't meet the price you rise anyway, penniless and permanently weakened for the rest of the run.
var rises = 0;
function riseCost() { const share = Math.min(0.85, 0.4 + 0.15 * rises); return Math.max(60 + wave * 20, Math.ceil(gold * share)); }
function canPayRise() { return gold >= riseCost(); }
function riseAgain() {
  if (state !== 'gameover' || !player) return;
  initAudio();
  const paid = canPayRise();
  if (paid) gold -= riseCost();
  else { gold = 0; player.damage = Math.max(1, Math.round(player.damage * 0.85)); player.maxHp = Math.max(40, Math.round(player.maxHp * 0.85)); player.weak = (player.weak || 0) + 1; }
  rises++;
  $('gameover-modal').style.display = 'none';
  player.hp = Math.round(player.maxHp * 0.5); player.invuln = 3; player.mount = null; player.vx = player.vy = 0;
  projectiles = projectiles.filter(p => p.friendly);
  forEachEnemy(e => { const a = Math.atan2(e.y - player.y, e.x - player.x), d = Math.hypot(e.x - player.x, e.y - player.y); if (d < 260) { e.vx += Math.cos(a) * 700; e.vy += Math.sin(a) * 700; e.stun = Math.max(e.stun || 0, 1); } });
  state = 'play'; flash(paid ? '#ffd43b' : '#845ef7', 0.5); addRing(player.x, player.y, 220, paid ? '#ffd43b' : '#b197fc', 0.6, 8); sfx('upgrade');
  addFloatText(player.x, player.y - 80, paid ? 'YOU RISE AGAIN!' : 'YOU RISE… WEAKENED', paid ? '#ffd43b' : '#b197fc', 24);
  if (!paid) addFloatText(player.x, player.y - 104, '-15% damage & max HP for this run', '#d0bfff', 14);
  inscribeSaga(wave); updateHUD();
}
function renderRiseBtn() {
  const b = $('again-btn'); if (!b) return;
  b.innerHTML = canPayRise() ? `RISE AGAIN<small>${riseCost()} GOLD</small><span class="kb">ENTER</span>` : `RISE AGAIN<small>WEAKENED</small><span class="kb">ENTER</span>`;
  const n = $('go-rise-note'); if (n) n.textContent = canPayRise() ? `Back where you fell, at half health.` : `Short of ${riseCost()} gold: rise with −15% damage and max HP.`;
}

function generateEnvironment() {
  trees = [];
  for (let i = 0; i < 28; i++) {
    const tx = rand(80, WORLD_W - 80), ty = rand(90, WORLD_H - 80);
    if (Math.hypot(tx - WORLD_W / 2, ty - WORLD_H / 2) < 230) continue;
    trees.push({ x: tx, y: ty, r: rand(26, 36), sway: rand(0, 6), hp: TREE_HP, fell: 0, regrow: 0, grow: 1, shake: 0, dir: 1 });
  }
}
var TREE_HP = 84;
// ---------- timber: chop trees into wood piles ----------
function treeAlive(t) { return t.fell <= 0 && t.regrow <= 0; }
function chopTree(t, dmg, fromX) {
  if (!treeAlive(t)) return;
  t.hp -= dmg; t.shake = 0.28; t.dir = (fromX != null && fromX > t.x) ? -1 : 1;
  const lc = Math.random() < 0.5 ? biome.leaf1 : biome.leaf2;
  spawnBurst(t.x + rand(-10, 10), t.y - 40, lc, 4, 'dot'); spawnBurst(t.x, t.y - 14, '#d9b27c', 3, 'spark');
  sfx('chop', t.x, t.y);
  if (t.hp <= 0) fellTree(t);
}
function fellTree(t) {
  t.hp = 0; t.fell = 0.55; t.regrow = 2; t.grow = 0.45; treesFelled++; questEvent('timber');
  sfx('timber', t.x, t.y); shake = Math.max(shake, 5);
  spawnBurst(t.x, t.y - 44, biome.leaf1, 14, 'dot'); spawnBurst(t.x, t.y - 44, biome.leaf2, 8, 'dot'); spawnSmoke(t.x, t.y, 2);
  const logs = 3 + (Math.random() < 0.5 ? 1 : 0);
  if (pickups.filter(p => p.type === 'wood').length < 24)
    pickups.push({ x: Math.max(40, Math.min(WORLD_W - 40, t.x + t.dir * 54)), y: t.y + 14, type: 'wood', bob: rand(0, 6), n: logs, age: 0 }); // lands where the tree falls, away from the player
}
function chopTreesInRadius(cx, cy, rad, dmg) {
  for (const t of trees) if (treeAlive(t) && Math.hypot(t.x - cx, t.y - cy) <= rad + t.r * 0.5) chopTree(t, dmg, cx);
}
function tickTrees(dt) {
  for (const t of trees) {
    if (t.shake > 0) t.shake = Math.max(0, t.shake - dt);
    if (t.fell > 0) t.fell = Math.max(0, t.fell - dt);
    else if (t.regrow <= 0 && t.grow < 1) t.grow = Math.min(1, t.grow + dt / 40);
  }
}
function regrowTrees() { // called once per wave
  for (const t of trees) if (t.regrow > 0 && --t.regrow <= 0) { t.regrow = 0; t.hp = TREE_HP; t.grow = 0.45; }
  seedForest();
}
// The Living Forest: villages, ponds, trials and the Pit's merchant all clear trees for good, and a hero with an axe
// can fell the rest, so every wave the standing trees seed saplings round them (and if the woods are gone, the wind
// carries seed in from the edge). The forest refills towards TREE_WANT and never past TREE_CAP.
var TREE_WANT = 28, TREE_CAP = 36, seedFlash = [];
function seedForest() {
  seedFlash = [];
  if (typeof trees === 'undefined' || !trees) return;
  const live = trees.filter(treeAlive), want = Math.min(TREE_CAP, TREE_WANT) - trees.length;
  if (want <= 0) return;
  const n = Math.min(want, 3 + (live.length < 6 ? 3 : 0));
  for (let k = 0; k < n; k++) {
    for (let tries = 0; tries < 30; tries++) {
      let x, y;
      if (live.length && tries < 22) { const par = live[Math.floor(Math.random() * live.length)], a = rand(0, 6.283), d = rand(70, 190); x = par.x + Math.cos(a) * d; y = par.y + Math.sin(a) * d * 0.8; }
      else { const edge = Math.random() < 0.5; x = edge ? (Math.random() < 0.5 ? rand(80, 220) : rand(WORLD_W - 220, WORLD_W - 80)) : rand(80, WORLD_W - 80); y = edge ? rand(90, WORLD_H - 80) : (Math.random() < 0.5 ? rand(90, 220) : rand(WORLD_H - 220, WORLD_H - 80)); }
      if (x < 80 || x > WORLD_W - 80 || y < 90 || y > WORLD_H - 80) continue;
      if (Math.hypot(x - WORLD_W / 2, y - WORLD_H / 2) < 230) continue;
      if (typeof player !== 'undefined' && player && Math.hypot(x - player.x, y - player.y) < 140) continue;
      if (trees.some(o => Math.hypot(o.x - x, o.y - y) < 64)) continue;
      if (typeof ponds !== 'undefined' && ponds && ponds.some(p => Math.hypot((x - p.x) / (p.rx + 40), (y - p.y) / (p.ry + 40)) <= 1)) continue;
      trees.push({ x, y, r: rand(26, 36), sway: rand(0, 6), hp: TREE_HP, fell: 0, regrow: 0, grow: 0.22, shake: 0, dir: 1 });
      seedFlash.push({ x, y }); if (typeof spawnBurst === "function") { spawnBurst(x, y - 10, biome.leaf1, 6, "dot"); spawnBurst(x, y, "#bfe8a0", 4, "spark"); } break;
    }
  }
}
function populateArenaProps() {
  props = []; hazards = [];
  for (let i = 0; i < 10; i++) {
    const px = rand(180, WORLD_W - 180), py = rand(180, WORLD_H - 180);
    if (Math.hypot(px - player.x, py - player.y) < 160) continue;
    props.push({ x: px, y: py, type: i % 3 === 0 ? 'tnt' : 'crate', r: 22 });
  }
  for (let i = 0; i < 4; i++) {
    const sx = rand(240, WORLD_W - 240), sy = rand(240, WORLD_H - 240);
    if (Math.hypot(sx - player.x, sy - player.y) < 180) continue;
    hazards.push({ x: sx, y: sy, r: 34, timer: Math.random() * 3 });
  }
}

// What a wave is. 'boss' every third wave, 'village' on w % 3 === 2, otherwise 'plain'; the Pit and the Trials (p8l, p8n..)
// replace waveKind() and specialQueue() with their own kinds (curKind is the kind of the wave being played).
var pitRun = 0, pitBiome = 0, curKind = 'plain';
function waveKind(w) { return w % 3 === 0 ? 'boss' : w % 3 === 2 ? 'village' : 'plain'; }
function specialQueue(kind, w) { return { queue: ['grunt', 'grunt'], banner: 'WAVE ' + w }; }
function trialHold() { return false; } // true while a Trial's objective keeps the wave from ending
function spawnGap() { return 1.3; }
function startWave(w) {
  const kind = waveKind(w); curKind = kind;
  const bi = kind === 'pit' ? pitBiome : Math.floor((w - 1) / 3) % BIOMES.length;
  if (bi !== biomeIdx) {
    biomeIdx = bi; biome = BIOMES[bi]; generateEnvironment(); buildGround(); initAmbient();
  }
  bannerSub = biome.name;
  regrowTrees();
  populateArenaProps(); clearBuilds();
  pickWeather();
  if (player.g && player.g.phoenix) player.phoenixUsed = false;
  village = null; villageResult = null; pendingRecruit = false;
  onNewWaveCompanions();
  clearTimer = null; waveQueue = [];
  if (kind === 'boss') {
    waveQueue.push('dragon');
    const adds = 3 + Math.floor(w / 3);
    for (let i = 0; i < adds; i++) waveQueue.push(i % 3 === 2 ? 'shield' : (w >= 6 && i % 2 ? 'archer' : 'grunt'));
    bannerText = 'BOSS — ' + DRAGON_SKINS[bi].name;
  } else if (kind === 'plain' || kind === 'village') {
    const count = 4 + w * 2;
    for (let i = 0; i < count; i++) {
      if (w >= 5 && i % 7 === 6) waveQueue.push('bomber');
      else if (w >= 3 && i % 5 === 4) waveQueue.push('archer');
      else if (w >= 2 && i % 3 === 2) waveQueue.push('shield');
      else if (w >= 2 && i % 4 === 3) waveQueue.push('brute');
      else waveQueue.push('grunt');
    }
    bannerText = 'WAVE ' + w;
    if (kind === 'village') {
      makeVillage(); bannerText = 'DEFEND THE VILLAGE!';
      for (let i = 0; i < 2; i++) waveQueue.push(i ? 'brute' : 'grunt');
      if (village.towns.length > 1) { // two towns to defend: a much bigger force so the wave can't end after one raid is beaten
        const extra = Math.ceil(waveQueue.length * 0.7);
        for (let i = 0; i < extra; i++) waveQueue.push(w >= 5 && i % 6 === 5 ? 'bomber' : (i % 3 === 2 ? 'shield' : (i % 4 === 3 ? 'brute' : 'grunt')));
        bannerText = 'DEFEND BOTH TOWNS!';
      }
    }
  }
  else { const sp = specialQueue(kind, w); waveQueue = sp.queue; bannerText = sp.banner; }
  queueRare(w); rarePools = [];
  bloodMoon = false;
  if (kind === 'plain' && w >= 4 && w % 3 === 1 && Math.random() < 0.8) { // BLOOD MOON: a plain wave turns into a dark, crimson-lit swarm for double gold
    bloodMoon = true; bloodMoons++; bmT = 0;
    const extra = Math.ceil(waveQueue.length * 0.4);
    for (let i = 0; i < extra; i++) waveQueue.push(i % 4 === 3 ? 'brute' : (i % 3 === 2 && w >= 3 ? 'archer' : 'grunt'));
    bannerText = 'BLOOD MOON'; bannerSub = 'The dark hungers · double gold';
    sfx('roar'); flash('#b0001a', 0.4); shake = Math.max(shake, 8);
  }
  pactWave(w);
  if (village) { camp = null; deliverCampStock(true); } else makeCamp();
  spawnTimer = 0.4; bannerT = 3; waveTotal = waveQueue.length;
  spawnHerald(w);
}
function maxAlive() { const two = village && village.towns.length > 1; return Math.min(two ? 15 : 12, 4 + Math.floor(wave / 2) + (village ? 1 : 0) + (two ? 3 : 0) + (bloodMoon ? 2 : 0)) + pactAlive(); }

function spawnEnemy(type) {
  let ex = 100, ey = 90, raid = null, tw = null;
  if (village && village.towns.length > 1 && type !== 'dragon') { raid = raidN++ % village.towns.length; tw = village.towns[raid]; }
  for (let t = 0; t < 15; t++) {
    let edge = Math.floor(Math.random() * 4);
    if (tw && t < 10) { // each raid comes in from the edge nearest its own town
      const d = [tw.y, WORLD_H - tw.y, tw.x, WORLD_W - tw.x], m = Math.min(...d), c = d.map((v, i) => v < m + 220 ? i : -1).filter(i => i >= 0);
      edge = c[Math.floor(Math.random() * c.length)];
    }
    // a raid enters along the stretch of edge facing its own town, not anywhere along that edge
    const along = (lo, hi, c) => tw && t < 10 ? Math.max(lo, Math.min(hi, c + rand(-260, 260))) : rand(lo, hi);
    if (edge === 0) { ex = along(100, WORLD_W - 100, tw && tw.x); ey = 90; }
    else if (edge === 1) { ex = along(100, WORLD_W - 100, tw && tw.x); ey = WORLD_H - 90; }
    else if (edge === 2) { ex = 90; ey = along(100, WORLD_H - 100, tw && tw.y); }
    else { ex = WORLD_W - 90; ey = along(100, WORLD_H - 100, tw && tw.y); }
    if (Math.hypot(ex - player.x, ey - player.y) > 340) break;
  }
  const sc = 1 + (wave - 1) * 0.14, ds = 1 + (wave - 1) * 0.08;
  // under a blood moon everything is fiercer, and its brutes (the moon's champions) far more so
  const bmH = bloodMoon ? (type === 'brute' ? 2.2 : 1.35) : 1, bmD = bloodMoon ? (type === 'brute' ? 1.8 : 1.3) : 1;
  const base = { raid, x: ex, y: ey, vx: 0, vy: 0, facing: 0, walkPhase: 0, hasShield: false, windup: 0, atkCd: 0, hitFlash: 0, stun: 0 };
  let en;
  if (type === 'dragon') {
    const hp = Math.round(1900 * (1 + (wave / 3 - 1) * 0.85) * dragonPowerMul());
    en = { ...base, type, hp, maxHp: hp, speed: 125, r: 52, damage: Math.round(42 * ds), aiState: 'chase', aiTimer: 2.2, targetX: player.x, targetY: player.y,
      flying: false, wingPhase: 0, enraged: false, volley: 0, skin: DRAGON_SKINS[biomeIdx], tail: [] };
    for (let i = 0; i < 8; i++) en.tail.push({ x: ex - i * 15, y: ey });
    sfx('roar'); shake = 12; flash('#ff7a2a', 0.25);
  } else if (type === 'rare') {
    en = makeRare(base, sc, ds);
  } else if (type === 'shield') {
    const hp = Math.round(135 * sc);
    en = { ...base, type, hp, maxHp: hp, speed: 112, r: 22, damage: Math.round(24 * ds), hasShield: true, shieldHits: 0, maxShieldHits: 3 };
  } else if (type === 'brute') {
    const hp = Math.round(145 * sc);
    en = { ...base, type, hp, maxHp: hp, speed: 105, r: 25, damage: Math.round(28 * ds) };
  } else if (type === 'archer') {
    const hp = Math.round(70 * sc);
    en = { ...base, type, hp, maxHp: hp, speed: 125, r: 18, damage: Math.round(14 * ds), aim: 0, aimAng: 0, dir: Math.random() < 0.5 ? 1 : -1, atkCd: rand(0.5, 1.6) };
  } else if (type === 'bomber') {
    const hp = Math.round(55 * sc);
    en = { ...base, type, hp, maxHp: hp, speed: 185, r: 17, damage: Math.round(34 * ds), fuse: 0, exploded: false };
  } else {
    const hp = Math.round(85 * sc);
    en = { ...base, type: 'grunt', hp, maxHp: hp, speed: 138, r: 20, damage: Math.round(7 * ds) };
  }
  if (bmH !== 1 && type !== 'dragon' && type !== 'rare') { en.hp = en.maxHp = Math.round(en.hp * bmH); en.damage = Math.round(en.damage * bmD); if (type === 'brute') { en.r = Math.round(en.r * 1.15); en.bmChamp = true; addFloatText(ex, ey - 80, 'BLOOD CHAMPION', '#ff1a2e', 16); } }
  if (runOmen) { if (runOmen.spd) en.speed *= runOmen.spd; const hm = type === 'dragon' ? (runOmen.drg || 1) : (runOmen.hp || 1); if (hm !== 1) { en.hp = Math.round(en.hp * hm); en.maxHp = en.hp; } }
  pactFoe(en, type);
  if (type !== 'dragon' && type !== 'rare' && wave >= 3 && Math.random() < (bloodMoon ? 0.22 : Math.min(0.2, 0.04 + wave * 0.012)) * pactEliteMul()) makeElite(en);
  if (type === 'dragon') introT = 2.8;
  enemies.push(en);
  spawnBurst(ex, ey - 10, '#c9a227', 10, 'spark');
}
// Iterates a snapshot (killing a dragon kills the rest, so the list changes under the loop) and skips any foe
// that has left it. The snapshot arrays are reused per nesting depth (no garbage each call), and the
// "still there?" test is O(1) while the list is untouched; only after a change does it search (was O(n²) always).
var feeSnaps = [], feeDepth = 0;
function forEachEnemy(fn) {
  const snap = feeSnaps[feeDepth] || (feeSnaps[feeDepth] = []), list = enemies, n = list.length;
  for (let i = 0; i < n; i++) snap[i] = list[i];
  snap.length = n; feeDepth++;
  try {
    for (let i = 0; i < n; i++) {
      const e = snap[i];
      if (enemies === list && list.length === n && list[i] === e) fn(e);
      else if (enemies.indexOf(e) >= 0) fn(e);
    }
  } finally { feeDepth--; snap.length = 0; }
}

// ======================= SKILLS =======================
function triggerDash() {
  if (state !== 'play' || player.dashCd > 0) return;
  const inp = getInput();
  const dir = inp.mag > 0.15 ? Math.atan2(inp.iy, inp.ix) : player.facing;
  player.facing = dir; player.dashCd = player.dashMaxCd; player.dashTime = 0.18; player.bashHit = []; noteMove('dash');
  player.invuln = Math.max(player.invuln, 0.3); masteryDash();
  player.dashVx = Math.cos(dir) * 680; player.dashVy = Math.sin(dir) * 680;
  if (gM().warp) { player.warpT = 2; addRing(player.x, player.y, 120, '#ffd76a', 0.5, 4); } // Hourglass legendary: foes and their shots slow down
  addRing(player.x, player.y, 70, '#74c0fc', 0.3, 5);
  spawnBurst(player.x, player.y, '#74c0fc', 12); sfx('dash');
}
function triggerSpin() {
  if (state !== 'play' || player.spinCd > 0) return;
  if (player.mount) dismount('hop');
  player.spinCd = player.spinMaxCd; player.spinTime = 0.34; shake = 7;
  const rush = comboReady('dash', 'rush'); noteMove('spin');
  const R = player.range * 1.45 * (rush ? 1.35 : 1), base = Math.round(atkDmg() * 1.55 * (rush ? 1.6 : 1));
  if (rush) { comboMove('Whirlwind Rush', '#74c0fc'); forEachEnemy(e => { if (e.flying || e.type === 'dragon') return; const d = Math.hypot(e.x - player.x, e.y - player.y); if (d < R * 1.8 && d > 1) { e.vx -= (e.x - player.x) / d * 420; e.vy -= (e.y - player.y) / d * 420; } }); }
  let hits = 0;
  forEachEnemy(e => {
    if (e.flying) return;
    if (Math.hypot(e.x - player.x, e.y - player.y) <= R + e.r) {
      hits++;
      // the blade reaches each foe in turn as it sweeps round from where the hero faces (first turn takes ~0.17s)
      const sweep = ((normalizeAngle(Math.atan2(e.y - player.y, e.x - player.x) - player.facing) + TAU) % TAU) / TAU, dl = 0.035 + sweep * 0.17;
      sfxLater(e.hasShield ? 'shatter' : 'rend', dl, e.x, e.y);
      if (e.hasShield) {
        e.hasShield = false; e.stun = 1.1; questEvent('shield');
        addFloatText(e.x, e.y - 38, 'SHIELD SHATTERED!', '#ffd43b'); spawnBurst(e.x, e.y, '#adb5bd', 14);
      }
      const crit = Math.random() < critCh();
      damageEnemy(e, Math.round(base * (crit ? critMul() : 1)), Math.atan2(e.y - player.y, e.x - player.x), 340, true, crit);
    }
  });
  if (hits > 0) healPlayer(vampAmt());
  checkPropsInRadius(player.x, player.y, R, false, TNT_TOUCH);
  deflectProjectiles(player.x, player.y, R + 20);
  addRing(player.x, player.y, R, '#ffe066', 0.4, 9);
  glows.push({ x: player.x, y: player.y - 14, r: R * 1.1, life: 0.3, maxLife: 0.3, color: '#ffe066' });
  sfx('spin');
}
// Dragons toughen up against offence-heavy builds so a strong build still gets a real fight.
function dragonPowerMul() {
  const u = player.upg || {}, evos = Object.keys(player.evo || {}).length;
  return 1 + 0.08 * (u.dmg || 0) + 0.06 * (u.arcane || 0) + 0.04 * (u.crit || 0) + 0.35 * evos + 0.05 * (u.lightning || 0) + 0.12 * masteryCount() + (shieldLvl() >= SHIELD_MAX ? 0.12 : 0);
}
let stormId = 0;
function triggerUlt() {
  if (state !== 'play' || player.ult < 100) return;
  player.ult = 0; ultReadyShown = false;
  const star = comboReady('cast', 'star'); noteMove('ult'); if (star) comboMove('Starcall', '#b197fc');
  const n = Math.round((10 + arcaneMeteors() * (player.upg.arcane || 0)) * (player.evo && player.evo.comet ? 2 : 1) * (star ? 1.5 : 1)), dmg = Math.round(60 + atkDmg() * 1.4);
  const targets = enemies.filter(e => !e.flying); stormId++;
  for (let i = 0; i < n; i++) {
    let x, y;
    if (targets.length) { const t = targets[i % targets.length]; x = t.x + rand(-60, 60); y = t.y + rand(-40, 40); }
    else { x = player.x + rand(-300, 300); y = player.y + rand(-220, 220); }
    x = Math.max(60, Math.min(WORLD_W - 60, x)); y = Math.max(70, Math.min(WORLD_H - 60, y));
    const d = 0.55 + i * 0.11;
    meteors.push({ x, y, delay: d, total: d, dmg, r: 105, trail: 0, storm: stormId });
  }
  masteryUlt(); sfx('ult'); flash('#ffb347', 0.4); shake = 12; zoomKick = 0.06;
  addFloatText(player.x, player.y - 70, 'METEOR STORM!', '#ffb347', 22);
}
function gainUlt(n) {
  if (suppressUlt) return;
  player.ult = Math.min(100, player.ult + n * player.ultGain * (1 + gM().ult) * (player.evo && player.evo.comet ? 1.75 : 1) * (enemies.some(e => e.type === 'dragon') ? 0.5 : 1));
  if (player.ult >= 100 && !ultReadyShown) {
    ultReadyShown = true; sfx('ready'); addFloatText(player.x, player.y - 70, 'METEOR READY! [' + keyName('ult', '/') + ']', '#ffd43b', 18);
  }
}
function healPlayer(n) { n *= pactHealMul(); if (n > 0) { const room = player.maxHp - player.hp; player.hp = Math.min(player.maxHp, player.hp + n); if (n > room) wardOverflow(n - Math.max(0, room)); } }

// ======================= PROPS / EXPLOSIONS =======================
// tntReach: how close a strike must be to set off a TNT barrel (a hero's swing has to be right next to it;
// blasts and meteors pass nothing and use their full radius)
const TNT_TOUCH = 30;
function checkPropsInRadius(cx, cy, rad, noTrees, tntReach) {
  if (!noTrees) chopTreesInRadius(cx, cy, rad * 0.8, 36);
  for (let i = props.length - 1; i >= 0; i--) {
    const p = props[i], r = p.type === 'tnt' && tntReach !== undefined ? Math.min(rad, tntReach) : rad;
    if (p.fuse === undefined && Math.hypot(p.x - cx, p.y - cy) <= r + p.r) destroyProp(i);
  }
}
// TNT is touchy: anything that walks up to a barrel (hero, foe, companion, villager, worker) lights a short fuse
const LOG_PRICE = 4; // gold per log at the merchant
const TNT_PROX = 14, TNT_PROX_FUSE = 1.1, TNT_BLAST = 240; // TNT_BLAST: radius that hurts everyone, shown as the warning circle
const TNT_FUSE_MUL = 0.5; // every fuse burns at half its listed time: barrels go off fast
function lightFuse(o, t) { o.fuse = t * TNT_FUSE_MUL; o.fuse0 = Math.max(0.01, o.fuse); }
function tntDisturbed(p) {
  const near = (x, y, r) => Math.hypot(x - p.x, y - p.y) < p.r + r + TNT_PROX;
  if (state === 'play' && near(player.x, player.y, 18)) return true;
  for (const e of enemies) if (!e.flying && near(e.x, e.y, e.r || 16)) return true;
  for (const c of companions) if (!c.down && near(c.x, c.y, c.r || 16)) return true;
  if (village) for (const v of village.villagers) if (!v.dead && near(v.x, v.y, 12)) return true;
  if (camp && camp.workers) for (const w of camp.workers) if (!w.dead && near(w.x, w.y, 12)) return true;
  return false;
}
// fire lights a TNT barrel's fuse (dragon breath, fireballs, burning ground, a landing dragon)
function igniteTnt(x, y, r, fuse) {
  for (const o of props) if (o.type === 'tnt' && o.fuse === undefined && Math.hypot(o.x - x, o.y - y) <= r + o.r) {
    lightFuse(o, fuse === undefined ? 0.7 : fuse); addFloatText(o.x, o.y - 44, 'FUSE LIT!', '#ff922b', 14);
  }
}
function explosionFx(x, y, r, color, big) {
  addRing(x, y, r * 1.15, color, 0.45, 9);
  glows.push({ x, y: y - 10, r: r * 1.9, life: 0.45, maxLife: 0.45, color });
  spawnBurst(x, y - 8, color, big ? 34 : 22, 'spark'); spawnBurst(x, y - 8, '#ffd43b', 14, 'ember');
  spawnSmoke(x, y - 10, big ? 10 : 6);
  scorches.push({ x, y, r: r * 0.5, life: 14 }); if (scorches.length > 30) scorches.shift();
  shake = Math.max(shake, big ? 14 : 9); sfx('boom');
}
function destroyProp(idx) {
  const p = props[idx]; props.splice(idx, 1); questEvent('crate');
  if (p.type === 'tnt') {
    explosionFx(p.x, p.y, TNT_BLAST, '#ff922b', true); blastWalls(p.x, p.y, TNT_BLAST, 200); shake = Math.max(shake, 18); zoomKick = Math.max(zoomKick, 0.03);
    addFloatText(p.x, p.y - 30, 'BOOM!', '#ff922b', 20);
    forEachEnemy(e => {
      if (!e.flying && Math.hypot(e.x - p.x, e.y - p.y) <= TNT_BLAST + e.r) {
        e.hasShield = false; damageEnemy(e, 95, Math.atan2(e.y - p.y, e.x - p.x), 420, true);
      }
    });
    // the blast does not care whose side you are on
    const td = Math.round(30 + wave * 2.5);
    if (state === 'play' && Math.hypot(player.x - p.x, player.y - p.y) <= TNT_BLAST) damagePlayer(td, p.x, p.y, true);
    for (const c of companions) if (!c.down && Math.hypot(c.x - p.x, c.y - p.y) <= TNT_BLAST + c.r) damageComp(c, Math.round(td * 0.7), p.x, p.y);
    for (const o of props) if (o.type === 'tnt' && o.fuse === undefined && Math.hypot(o.x - p.x, o.y - p.y) < TNT_BLAST) lightFuse(o, 0.3);
  } else {
    spawnBurst(p.x, p.y - 10, '#b08968', 14, 'dot');
    const roll = Math.random();
    if (roll < 0.2) pickups.push({ x: p.x, y: p.y, type: 'potion', bob: 0 });
    else if (roll < 0.32) pickups.push({ x: p.x, y: p.y, type: 'shield', bob: 0 });
    else if (roll < 0.54) pickups.push({ x: p.x, y: p.y, type: 'sword', bob: 0 });
    else pickups.push({ x: p.x, y: p.y, type: 'gold', val: 15, bob: 0 });
  }
}

// ======================= DAMAGE =======================
function damageEnemy(e, amount, angle, knockback, bypassShield, crit, src) {
  if (e.flying) return false;
  let dmg = amount;
  if (e.hasShield && !bypassShield) {
    const from = Math.atan2((src ? src.y : player.y) - e.y, (src ? src.x : player.x) - e.x);
    if (Math.abs(normalizeAngle(from - e.facing)) < 1.15) {
      e.shieldHits++; e.hitFlash = 0.14;
      e.vx += Math.cos(angle) * knockback * 0.45; e.vy += Math.sin(angle) * knockback * 0.45;
      spawnBurst(e.x + Math.cos(e.facing) * 16, e.y - 20 + Math.sin(e.facing) * 16, '#dee2e6', 8, 'spark'); sfx('block');
      if (e.shieldHits >= e.maxShieldHits) {
        e.hasShield = false; e.stun = 1.2; questEvent('shield'); addFloatText(e.x, e.y - 40, 'SHIELD BROKEN!', '#ffd43b'); shake = 6; gainUlt(4);
      } else {
        const chip = Math.max(6, Math.round(amount * 0.35)); e.hp -= chip;
        addFloatText(e.x, e.y - 32, `BLOCK (${chip})`, '#ced4da'); gainUlt(1);
      }
      if (e.hp <= 0) killEnemy(e);
      return true;
    }
    dmg = Math.round(amount * 1.35); addFloatText(e.x, e.y - 44, 'FLANK CRIT!', '#ffa94d');
  }
  if (e.type === 'dragon' && e.aiState === 'recover') dmg = Math.round(dmg * 1.45);
  if (player.g && player.g.exec && e.hp < e.maxHp * 0.35) dmg = Math.round(dmg * 1.8);
  if (e.barrier > 0) { const ab = Math.min(e.barrier, dmg); e.barrier -= ab; dmg -= ab; e.hitFlash = 0.1; spawnBurst(e.x, e.y - 30, '#d0bfff', 6, 'spark'); if (e.barrier <= 0) addFloatText(e.x, e.y - 50, 'BARRIER DOWN', '#d0bfff', 14); if (dmg <= 0) return true; }
  e.hp -= dmg; e.hitFlash = 0.16;
  const kb = e.type === 'dragon' ? 0.12 : (e.type === 'rare' ? 0.3 : (e.type === 'brute' ? 0.55 : 1));
  e.vx += Math.cos(angle) * knockback * kb; e.vy += Math.sin(angle) * knockback * kb;
  spawnBurst(e.x, e.y - 22, crit ? '#ffd43b' : '#ff4d4d', crit ? 14 : 8, 'spark');
  spawnBurst(e.x, e.y - 20, '#ff4d4d', 4, 'dot');
  if (crit) { addRing(e.x, e.y - 20, 40, '#ffd43b', 0.25, 4); sfx('crit'); critImpact(e.x, e.y); } else sfx('hit');
  addFloatText(e.x, e.y - 30, crit ? `-${dmg}!` : `-${dmg}`, crit ? '#ffd43b' : '#fff', crit ? 24 : 16);
  gainUlt(crit ? 4 : 2.2);
  if (e.hp <= 0) killEnemy(e);
  return true;
}

function igniteFrenzy() {
  frenzyT = 9; frenzyCount++; flash('#ff7a1a', 0.55); zoomKick = Math.max(zoomKick, 0.06); shake = Math.max(shake, 12);
  sfx('roar'); explosionFx(player.x, player.y, 150, '#ff7a1a', false);
  addFloatText(player.x, player.y - 100, 'WYRMFIRE FRENZY!', '#ff9f1c', 30);
  forEachEnemy(o => { if (!o.flying && o.type !== 'dragon' && Math.hypot(o.x - player.x, o.y - player.y) < 150 + o.r) damageEnemy(o, Math.round(atkDmg() * 1.5), Math.atan2(o.y - player.y, o.x - player.x), 320, true); });
}
function killEnemy(e) {
  const idx = enemies.indexOf(e); if (idx === -1) return;
  enemies.splice(idx, 1); addCorpse(e); questEvent('kill', e);
  kills++; combo++; comboT = 3.2; bestCombo = Math.max(bestCombo, combo);
  if (frenzyT > 0) frenzyT = Math.min(14, frenzyT + 0.6);
  else if (combo >= FRENZY_AT && frenzyCd <= 0) igniteFrenzy();
  if (combo % 5 === 0) { addFloatText(player.x, player.y - 80, `${combo} COMBO!`, '#ffa94d', 22); gainUlt(5); }
  spawnBurst(e.x, e.y - 18, '#ff8787', 18, 'spark'); spawnBurst(e.x, e.y - 14, '#ff8787', 6, 'dot');
  scorches.push({ x: e.x, y: e.y, r: 14, life: 8, blood: true }); if (scorches.length > 30) scorches.shift();
  shake = Math.max(shake, e.type === 'dragon' ? 20 : 4);
  gainUlt(e.type === 'dragon' ? 0 : 3);
  const mult = (1 + Math.min(combo, 20) * 0.05) * goldMul();
  const coin = Math.round((e.type === 'dragon' ? 100 : (e.type === 'brute' || e.type === 'shield' ? 20 : (e.type === 'archer' || e.type === 'bomber' ? 15 : 10))) * mult);
  pickups.push({ x: e.x, y: e.y, type: 'gold', val: coin, bob: 0 });
  if (Math.random() < 0.12 || e.type === 'dragon') pickups.push({ x: e.x + 22, y: e.y, type: 'potion', bob: 1 });
  if (e.type !== 'dragon' && Math.random() < (e.elite ? 0.35 : 0.1)) pickups.push({ x: e.x, y: e.y + 20, type: 'shield', bob: 2 });
  if (e.elite) {
    if (goldenTouch() || Math.random() < 0.4 * (1 + gM().luck)) spawnLoot(e.x - 20, e.y + 8, goldenTouch() ? 0.6 : 0.35); addFloatText(e.x, e.y - 70, e.eName + ' SLAIN', ELITE_AFFIX[e.eAff].col, 16);
    if (e.eAff === 'explosive' && !e.exploded) { e.exploded = true; explosionFx(e.x, e.y, 120, '#ff922b', false); if (Math.hypot(player.x - e.x, player.y - e.y) < 128) damagePlayer(e.damage, e.x, e.y); hurtAllies(e.x, e.y, 120, e.damage); }
  } else if (e.type !== 'dragon' && Math.random() < 0.015 * (1 + gM().luck)) spawnLoot(e.x - 16, e.y + 8, 0);
  if (e.rare) rareSlain(e);
  if (e.nemesis) nemesisSlain(e);
  if (player.evo && player.evo.aegis) { healPlayer(Math.round(player.maxHp * 0.08)); player.barrier = 2.5; }
  if (e.type === 'dragon') { bossKills++; spawnLoot(e.x, e.y + 14, 0.8); }
  if (e.type === 'bomber' && !e.exploded) {
    e.exploded = true; explosionFx(e.x, e.y, 110, '#ff922b', false); blastWalls(e.x, e.y, 110, 60);
    if (Math.hypot(player.x - e.x, player.y - e.y) < 118) damagePlayer(e.damage, e.x, e.y);
    hurtAllies(e.x, e.y, 112, e.damage);
    forEachEnemy(o => { if (!o.flying && Math.hypot(o.x - e.x, o.y - e.y) < 110 + o.r) damageEnemy(o, 45, Math.atan2(o.y - e.y, o.x - e.x), 260, true); });
  }
  if (e.type === 'dragon') {
    pickups.push({ x: e.x - 24, y: e.y, type: 'sword', bob: 0.5 });
    slowT = 1.3; startSlain(e); flash('#ffffff', 0.7); zoomKick = 0.1; sfx('death');
    for (let i = 0; i < 5; i++) { explosionFx(e.x + rand(-60, 60), e.y + rand(-40, 20), 120, e.skin.glow, true); }
    addFloatText(e.x, e.y - 90, 'DRAGON SLAIN!', '#ffd43b', 28);
    waveQueue.length = 0;
    forEachEnemy(o => { o.exploded = true; o.hp = 0; killEnemy(o); });
    projectiles.length = 0; novas.length = 0;
  }
}

function damagePlayer(amount, fromX, fromY, unblockable) {
  if (player.invuln > 0 || state !== 'play') return;
  if (player.shieldT > 0) {
    player.invuln = 0.35; sfx('block');
    const ang = Math.atan2(fromY - player.y, fromX - player.x);
    spawnBurst(player.x + Math.cos(ang) * 34, player.y - 24 + Math.sin(ang) * 34, '#ffe066', 10, 'spark');
    addFloatText(player.x, player.y - 46, 'BLOCKED', '#ffe066', 16); return;
  }
  if (!unblockable && parryBlock(fromX, fromY)) { player.invuln = 0.35; return; }
  if (!unblockable) { const soak = shieldBlock(fromX, fromY); if (soak >= 1) { player.invuln = 0.35; return; } if (soak > 0) amount = Math.round(amount * (1 - soak)); }
  if (!unblockable) amount = backstab(amount, fromX, fromY);
  if (player.mount) { const b = bardingSoak(amount); if (b >= 0) amount = b; else dismount('dazed'); }
  questEvent('hurt');
  let dmg = Math.max(4, Math.round(amount * Math.max(0.15, 1 - player.armor - gM().dr - (hasBuff('salve') ? 0.15 : 0)) * (player.barrier > 0 ? 0.5 : 1)));
  dmg = masteryMitigate(dmg);
  if (dmg <= 0) { player.invuln = 0.35; addFloatText(player.x, player.y - 46, 'WARDED', '#ff8fa3', 16); return; }
  player.hp -= dmg; noteHurt(dmg, fromX, fromY, unblockable); player.invuln = 0.65; player.hitFlash = 0.2; shake = 10; flash('#ff2a2a', 0.28);
  combo = Math.floor(combo / 2);
  const ang = Math.atan2(player.y - fromY, player.x - fromX);
  player.vx += Math.cos(ang) * 260; player.vy += Math.sin(ang) * 260;
  spawnBurst(player.x, player.y - 24, '#ff2a2a', 14, 'spark'); sfx('hurt');
  addFloatText(player.x, player.y - 46, `-${dmg}`, '#ff6b6b', 20);
  if (player.hp <= 0 && player.g && player.g.phoenix && !player.phoenixUsed && !pactNoRise()) {
    player.phoenixUsed = true; player.hp = Math.round(player.maxHp * 0.7); player.invuln = 2.5; risingBlast('#ff922b');
    addFloatText(player.x, player.y - 80, 'PHOENIX HEART!', '#ff922b', 24); flash('#ff922b', 0.6); explosionFx(player.x, player.y, 150, '#ff922b', true); return;
  }
  if (player.hp <= 0 && meta.wind && !player.windUsed && !pactNoRise()) {
    player.windUsed = true; player.hp = Math.round(player.maxHp * (meta.wind >= 2 ? 0.7 : 0.4)); player.invuln = 2; if (meta.wind >= 2) risingBlast('#69db7c');
    addFloatText(player.x, player.y - 80, 'SECOND WIND!', '#69db7c', 24); flash('#69db7c', 0.5); addRing(player.x, player.y, 160, '#69db7c', 0.6, 8); return;
  }
  if (player.hp <= 0) {
    player.hp = 0; state = 'gameover'; sfx('death'); sagaRunOver();
    const re = runEmbers(), earned = re.base + re.daily; meta.embers += earned; saveMeta(); $('go-code').value = metaCode(); $('go-copy').textContent = 'COPY SAVE CODE'; goSaveUI(); 
    const prevBest = bestWave;
    if (wave > bestWave) { bestWave = wave; try { localStorage.setItem('swordDragonBestWave', String(bestWave)); } catch (e) {} }
    // the share card already shows wave, kills, combo, gold and embers; this line carries only the extras
    $('gameover-stats').textContent = [bloodMoons ? `🌑 ${bloodMoons} blood moon${bloodMoons > 1 ? 's' : ''}` : '', frenzyCount ? `🔥 ${frenzyCount} frenz${frenzyCount > 1 ? 'ies' : 'y'}` : '', runOmen ? `${runOmen.name} ×${runOmen.mul}` : '', runPact ? `🐉 Pact ${ROMAN[runPact]} ×${pactMul().toFixed(2)}` : '', logEmbers() ? `🪵 logs burnt for the Forge +${logEmbers()}` : '', re.daily ? `🌅 daily hunt +${re.daily} · ${meta.streak}-day streak${dailyNote.saved ? ' · ❄ freeze mended ' + dailyNote.saved + ' missed day' + (dailyNote.saved > 1 ? 's' : '') : ''}${dailyNote.earned ? ' · ❄ new freeze' : ''}` : ''].filter(Boolean).join(' • ');
    startFall(); if (typeof drawRunCard === 'function') drawRunCard(earned);
    if (typeof renderGameOver === 'function') renderGameOver(earned, prevBest);
    renderRiseBtn();
  }
}
function cashOutRun() {
  if (!player || state === 'gameover' || kills < 1) return;
  const re = runEmbers(), earned = re.base + re.daily;
  meta.embers += earned; saveMeta(); sagaNotePaid();
  if (wave > bestWave) { bestWave = wave; try { localStorage.setItem('swordDragonBestWave', String(bestWave)); } catch (e) {} }
}
// wraps an angle into (-PI, PI] in one step, so a huge or non-finite value can never spin a loop
function normalizeAngle(a) {
  if (!isFinite(a)) return 0;
  if (a > Math.PI || a < -Math.PI) { a = ((a + Math.PI) % TAU + TAU) % TAU - Math.PI; if (a === -Math.PI) a = Math.PI; }
  return a;
}

// ======================= EFFECT HELPERS =======================
function flash(c, a) { flashC = c; flashA = Math.max(flashA, a); }
function addRing(x, y, maxR, color, life, w) { rings.push({ x, y, maxR, color, life, maxLife: life, w: w || 6 }); }
function spawnBurst(x, y, color, count, kind) {
  for (let i = 0; i < count; i++) {
    if (particles.length > MAXP) return;
    const a = Math.random() * TAU, sp = 60 + Math.random() * 220;
    const k = kind || (Math.random() < 0.45 ? 'spark' : 'dot');
    const life = k === 'spark' ? rand(0.2, 0.42) : rand(0.35, 0.6);
    particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (k === 'ember' ? 60 : 0), life, maxLife: life, color, size: rand(3, 6.5), kind: k, g: k === 'dot' ? 280 : (k === 'ember' ? -30 : 0) });
  }
}
function spawnSmoke(x, y, n) {
  for (let i = 0; i < n; i++) {
    if (particles.length > MAXP) return;
    const life = rand(0.7, 1.2);
    particles.push({ x: x + rand(-14, 14), y: y + rand(-8, 8), vx: rand(-25, 25), vy: rand(-55, -20), life, maxLife: life, color: '#3b3b3b', size: rand(10, 18), kind: 'smoke', g: 0 });
  }
}
function addFloatText(x, y, text, color, size) { floatTexts.push({ x, y, text, color, size: size || 16, life: 0.95 }); }
function addBolt(x1, y1, x2, y2) { bolts.push({ x1, y1, x2, y2, life: 0.2, maxLife: 0.2, seed: Math.random() * 99 }); sfx('zap'); }

// ======================= PROJECTILES =======================
function shootProjectile(kind, x, y, ang, speed, dmg, life, r) {
  projectiles.push({ kind, x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, dmg, life, r, friendly: false, ang });
}
function deflectProjectiles(cx, cy, rad, parried) {
  let n = 0;
  for (const p of projectiles) {
    if (p.friendly || Math.hypot(p.x - cx, p.y - cy) > rad) continue;
    let tgt = null, bd = 1e9;
    for (const e of enemies) if (!e.flying) { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < bd) { bd = d; tgt = e; } }
    const a = tgt ? Math.atan2(tgt.y - p.y, tgt.x - p.x) : p.ang + Math.PI;
    const sp = Math.hypot(p.vx, p.vy) * 1.3;
    p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.ang = a; p.friendly = true; p.life = 2;
    p.dmg = Math.round(atkDmg() * 1.2); // include Might, brews and gear like other attacks
    spawnBurst(p.x, p.y - 20, '#ffffff', 8, 'spark'); sfx('block'); gainUlt(3);
    if (parried) p.dmg = Math.round(p.dmg * 1.25); // a timed parry strikes harder than a spin's sweep
    addFloatText(p.x, p.y - 40, 'REFLECT!', '#74c0fc', 14); n++;
  }
  return n;
}

// ======================= UPGRADES & SHOP =======================
var activeBuffs = {};
const hasBuff = id => !!(activeBuffs[id] > 0);
// timed brews and charms: modest edges for long, hard runs (the merchant offers a random two, one purchase per visit)
const BUFFS = {
  brew:  { icon: '🍺', name: "Berserker Brew", desc: '+20% damage', waves: 2, cost: 60, per: 8 },
  tonic: { icon: '💨', name: 'Fleetfoot Tonic', desc: '+15% move speed', waves: 2, cost: 40, per: 6 },
  salve: { icon: '🛡️', name: 'Ironhide Salve', desc: '-15% damage taken', waves: 2, cost: 55, per: 7 },
  charm: { icon: '🍀', name: 'Lucky Charm', desc: '+40% gold from kills', waves: 2, cost: 35, per: 5 },
  mark:  { icon: '🎯', name: "Hunter's Mark", desc: '+10% crit chance', waves: 2, cost: 50, per: 7 },
  // temporary shield power-ups (sold in the shield section, never among the brews)
  ward:    { icon: '🔰', name: 'Warding Rune', desc: '+20% shield block chance', waves: 2, cost: 45, per: 6, shield: true },
  bulwark: { icon: '🧱', name: 'Bulwark Oil', desc: 'Shield blocks stop the whole hit', waves: 2, cost: 55, per: 7, shield: true },
  spiked:  { icon: '📌', name: 'Spiked Rim', desc: 'Every block strikes back for 120% damage', waves: 2, cost: 50, per: 6, shield: true },
  aegis:   { icon: '☀️', name: 'Sunward Aegis', desc: 'Block hits from every side, not just the front', waves: 2, cost: 55, per: 7, shield: true },
  mirror:  { icon: '🪞', name: 'Mirror Polish', desc: 'Blocked arrows and fireballs fly back at your foes', waves: 2, cost: 50, per: 6, shield: true },
  mend:    { icon: '💚', name: 'Mending Boss', desc: 'Every block heals 6% of your max HP', waves: 2, cost: 50, per: 6, shield: true },
  quake:   { icon: '💥', name: 'Quaking Bash', desc: 'Your Dash hit sends a shockwave that stuns foes around it', waves: 2, cost: 45, per: 6, shield: true }
};
const HIRES = {
  squire: { name: 'Hired Sellsword', cost: 90, per: 12, w: 1 },
  ranger: { name: 'Hired Archer', cost: 80, per: 10, w: 1 },
  elf: { name: 'Hired Elf Archer', cost: 135, per: 16, w: 0.6 },
  elfblade: { name: 'Hired Elf Swordsman', cost: 135, per: 16, w: 0.6 },
  cleric: { name: 'Hired Healer', cost: 85, per: 10, w: 0.9 }
};
const HIRE_WAVES = 3; // maximum contract length
var hireSel = {}; // chosen contract length per hire type (1..HIRE_WAVES)
// what this merchant visit offers: a random handful of hirelings (some on a fixed contract) and a random two brews/charms
var shopOffer = { hires: [], buffs: [], bw: {}, buffBought: false };
function pickWeighted(keys, wt) { let t = 0; for (const k of keys) t += wt(k); let r = Math.random() * t; for (const k of keys) { r -= wt(k); if (r <= 0) return k; } return keys[keys.length - 1]; }
function rollShopOffer() {
  const pool = Object.keys(HIRES), hires = [], n = wave >= 6 ? 3 : 2;
  while (hires.length < n && pool.length) {
    const k = pickWeighted(pool, k => HIRES[k].w); pool.splice(pool.indexOf(k), 1);
    hires.push({ k, fixed: Math.random() < 0.45 ? 1 + Math.floor(Math.random() * HIRE_WAVES) : 0 });
  }
  const bk = Object.keys(BUFFS).filter(k => !BUFFS[k].shield).sort(() => Math.random() - 0.5), sk = Object.keys(BUFFS).filter(k => BUFFS[k].shield);
  const bw = {}; for (const k in BUFFS) bw[k] = Math.random() < 0.5 ? 1 : 2; // each brew on sale lasts one or two waves
  sk.sort(() => Math.random() - 0.5); // two shield power-ups on offer, one may be bought per visit
  shopOffer = { hires, buffs: bk.slice(0, 2), bw, buffBought: false, sp: sk[0], sp2: sk[1], spBought: false };
  hireSel = {};
}
const hireWavesFor = k => { const o = shopOffer.hires.find(h => h.k === k); return o && o.fixed ? o.fixed : Math.max(1, Math.min(HIRE_WAVES, hireSel[k] || HIRE_WAVES)); };
const hireCost = k => Math.round((HIRES[k].cost + wave * HIRES[k].per) * hireWavesFor(k) / HIRE_WAVES);
function tickWaveTimers() {
  for (const id in activeBuffs) {
    if (activeBuffs[id] > 0 && --activeBuffs[id] <= 0) { delete activeBuffs[id]; addFloatText(player.x, player.y - 70, `${BUFFS[id].name} faded`, '#adb5bd', 16); }
  }
  let gone = false;
  companions = companions.filter(c => {
    if (!c.hired) return true;
    if (--c.wavesLeft > 0) return true;
    spawnBurst(c.x, c.y - 20, '#ffd43b', 14, 'ember'); addFloatText(c.x, c.y - 60, `${c.name} departs`, '#ffd43b', 16); gone = true; return false;
  });
  if (gone) { companions.forEach((c, i) => c.slot = i); rebuildParty(); }
  renderBuffHud();
}
var shopFlash = '', shopVaultOpen = false;
// the merchant leans over the counter and recommends one ware you can afford, chosen by what you need most
function shopCounsel(avail) {
  const has = k => avail.find(it => it.key === k), hp = player.hp / player.maxHp;
  const rules = [
    [() => hp < 0.5 && has('s1'), "You're bleeding on my rug, friend. Drink."],
    [() => companions.some(c => c.down) && has('s2'), "Your friends can't fight from the grave."],
    [() => avail.find(it => it.hire), 'A blade at your side is worth two in my cart.'],
    [() => has('sht'), 'Steel that turns a blow is coin well spent.'],
    [() => avail.find(it => it.key[0] === 'b'), 'A sip before the storm? It may save your hide.'],
    [() => avail.find(it => it.key.startsWith('sp')), 'Hold this charm close when they come for you.'],
    [() => hp < 1 && has('s1'), 'Patch yourself up before the road.']
  ];
  // a rule must hand back the ware itself (an object with a key), never a bare true
  for (const [f, say] of rules) { const it = f(); if (it && typeof it === 'object' && it.key) return { it, say }; }
  return null;
}
// the merchant buys logs: rows show what you get (earn), not a price
function timberShopItems() {
  return [
    { key: 'w1', icon: '🪵', name: 'Sell all timber', desc: `All ${wood} log${wood === 1 ? '' : 's'} at ${LOG_PRICE}G each (villages need logs for repairs!)`, tag: '', cost: 0, earn: wood * LOG_PRICE, ok: () => wood > 0, no: 'No logs', fn: () => { gold += wood * LOG_PRICE; wood = 0; } },
    { key: 'w2', icon: '🪓', name: 'Sell half', desc: `Sell ${Math.floor(wood / 2)}, keep ${wood - Math.floor(wood / 2)} for repairs`, tag: '', cost: 0, earn: Math.floor(wood / 2) * LOG_PRICE, ok: () => wood >= 2, no: 'Need 2+ logs', fn: () => { const n = Math.floor(wood / 2); gold += n * LOG_PRICE; wood -= n; } }
  ];
}
function renderShop() {
  const box = $('shop-box'), scrollY = $('merchant-modal').scrollTop; $('shop-gold').textContent = gold; box.innerHTML = '';
  const hireItems = shopOffer.hires.map(o => { const k = o.k, h = HIRES[k], t = CTYPES[k], n = hireWavesFor(k);
    return { key: 'h' + k, hire: k, fixed: o.fixed, icon: t.icon, name: h.name, desc: t.desc, tag: o.fixed ? `Contract: ${n} wave${n > 1 ? 's' : ''} only` : '', cost: hireCost(k), ok: () => companions.length < 3, no: 'Party full',
      fn: () => { recruitCompanion(k, { hired: true, name: h.name.replace('Hired ', ''), wavesLeft: n }); shopOffer.hires = shopOffer.hires.filter(x => x !== o); } }; });
  const sections = [
    ['⚔️ Hire help', hireItems.length ? `Party ${companions.length}/3` : 'No one else for hire', hireItems],
    ['🧪 Brews & charms', shopOffer.buffBought ? 'Bought this visit' : 'One per visit', shopOffer.buffs.map(k => { const b = BUFFS[k], n = (shopOffer.bw && shopOffer.bw[k]) || 2;
      return { key: 'b' + k, icon: b.icon, name: b.name, desc: b.desc, tag: (n > 1 ? '2 waves' : '1 wave') + (hasBuff(k) ? ` · ${activeBuffs[k]}w left now` : ''), cost: Math.round((b.cost + wave * b.per) * (n > 1 ? 1 : 0.6)), ok: () => !shopOffer.buffBought, no: 'One per visit',
        fn: () => { activeBuffs[k] = Math.max(activeBuffs[k] || 0, n); shopOffer.buffBought = true; renderBuffHud(); } }; })],
    [twinBlades() ? '🥋 Your vambraces' : '🛡️ Your shield', `${guardName()} · blocks ${Math.round(blockChance() * 100)}%`, shieldShopItems()],
    ['🪵 Timber', `${wood} logs carried · each kept one is worth 2 embers at run's end`, timberShopItems()],
    ['🩹 Supplies', 'Instant', [
      { key: 's1', icon: '🧪', name: 'Healing Draught', desc: 'Heal 25% HP', cost: 30 + wave * 5, ok: () => player.hp < player.maxHp, no: 'Already healthy', fn: () => healPlayer(Math.round(player.maxHp * 0.25)) },
      { key: 's2', icon: '🩹', name: 'Field Medic', desc: 'Heal & revive all companions', cost: 250, ok: () => companions.some(c => c.down || c.hp < c.maxHp), no: 'No one needs it', fn: () => { for (const c of companions) { c.down = false; c.hp = c.maxHp; c.invuln = 1; } } }
    ]]
  ];
  // a flexible hire the purse can't cover at the chosen length drops to the longest contract it can
  hireItems.forEach(it => { if (it.fixed || gold >= it.cost) return; const was = hireSel[it.hire];
    for (let n = hireWavesFor(it.hire) - 1; n >= 1; n--) { hireSel[it.hire] = n; if (hireCost(it.hire) <= gold) { it.cost = hireCost(it.hire); it.tag = ''; return; } }
    hireSel[it.hire] = was; });
  // only wares you can take right now are laid out; the rest go into the locked chest at the bottom
  const all = [], vault = [];
  sections.forEach(s => s[2].forEach(it => { it.sec = s; const blocked = !it.ok(); it.why = blocked ? it.no : gold < it.cost ? `${it.cost - gold} gold short` : ''; (it.why ? vault : all).push(it); }));
  const pick = shopCounsel(all);
  const buyFn = it => ev => { if (ev) ev.stopPropagation(); if (gold < it.cost || !it.ok()) return; gold -= it.cost; it.fn(); sfx('coin'); shopFlash = it.key; renderShop(); };
  const wareHtml = it => `<span class="si-ico">${it.icon}</span><span class="si-txt"><b>${it.name}</b><em>${it.desc}</em>${it.tag ? `<u>${it.tag}</u>` : ''}</span><span class="si-price${it.earn !== undefined ? ' earn' : ''}">${it.earn !== undefined ? `+${it.earn}<small>YOU GET</small>` : `${it.cost}<small>GOLD</small>`}</span>`;
  const hireSeg = (card, it) => {
    if (!it.hire || it.fixed) return;
    const seg = document.createElement('div'); seg.className = 'hire-seg';
    for (let n = 1; n <= HIRE_WAVES; n++) {
      const was = hireSel[it.hire]; hireSel[it.hire] = n; const c = hireCost(it.hire); hireSel[it.hire] = was;
      const s = document.createElement('button'); s.className = 'hire-n' + (n === hireWavesFor(it.hire) ? ' on' : '') + (c > gold ? ' dim' : ''); s.disabled = c > gold;
      s.textContent = n + (n > 1 ? ' waves' : ' wave');
      s.onclick = ev => { if (ev) ev.stopPropagation(); if (c > gold) return; hireSel[it.hire] = n; shopFlash = ''; renderShop(); };
      seg.appendChild(s);
    }
    card.appendChild(seg);
  };
  if (pick) {
    const it = pick.it, card = document.createElement('div'); card._key = it.key;
    card.className = 'shop-item shop-pick' + (shopFlash === it.key ? ' bought' : '');
    const b = document.createElement('button'); b.className = 'shop-buy'; b.onclick = buyFn(it);
    b.innerHTML = `<span class="pk-rib">✦ Merchant's counsel ✦</span><span class="pk-q">“${pick.say}”</span><span class="pk-row">${wareHtml(it)}</span>`;
    card.appendChild(b); hireSeg(card, it); box.appendChild(card);
  }
  if (!all.length) {
    const e = document.createElement('div'); e.className = 'shop-empty';
    e.innerHTML = `<b>“Coin talks, friend — and yours is whispering.”</b><span>Nothing here fits your purse. Fell trees and hunt elites, then come back richer.</span>`;
    box.appendChild(e);
  }
  sections.forEach(([title, note, items]) => {
    const here = items.filter(it => !it.why && (!pick || it !== pick.it));
    if (!here.length) return;
    const h = document.createElement('div'); h.className = 'shop-sec'; h.innerHTML = `<span>${title}</span><i>${note}</i>`; box.appendChild(h);
    here.forEach(it => {
      const card = document.createElement('div'); card._key = it.key; card.className = 'shop-item' + (shopFlash === it.key ? ' bought' : '');
      const b = document.createElement('button'); b.className = 'shop-buy'; b.innerHTML = wareHtml(it); b.onclick = buyFn(it);
      card.appendChild(b); hireSeg(card, it); box.appendChild(card);
    });
  });
  if (vault.length) {
    // nearest goals first: what you're closest to affording, then the ones blocked for other reasons
    vault.sort((x, y) => (x.ok() ? x.cost - gold : 1e9) - (y.ok() ? y.cost - gold : 1e9));
    const near = vault.find(it => it.ok());
    const v = document.createElement('div'); v.className = 'shop-vault' + (shopVaultOpen ? ' open' : '');
    const t = document.createElement('button'); t.className = 'sv-head';
    t.innerHTML = `<span class="sv-lock">🔒</span><span class="sv-t"><b>Beyond your purse</b><em>${vault.length} ware${vault.length > 1 ? 's' : ''} locked away${near ? ` · nearest: ${near.name}, ${near.cost - gold} gold short` : ''}</em></span><span class="sv-chev">${shopVaultOpen ? '▴' : '▾'}</span>`;
    t.onclick = ev => { if (ev) ev.stopPropagation(); shopVaultOpen = !shopVaultOpen; renderShop(); };
    v.appendChild(t);
    if (shopVaultOpen) vault.forEach(it => {
      const row = document.createElement('div'); row._key = it.key; row.className = 'sv-row';
      const b = document.createElement('button'); b.className = 'sv-ware'; b.onclick = buyFn(it);
      const pct = it.ok() && it.cost > 0 ? Math.min(100, Math.round(gold / it.cost * 100)) : 0;
      b.innerHTML = `<span class="sv-ico">${it.icon}</span><span class="sv-n"><b>${it.name}</b>${it.ok() ? `<i class="sv-bar"><i style="width:${pct}%"></i></i>` : ''}</span><span class="sv-why${it.ok() ? ' poor' : ''}">${it.why}</span>`;
      row.appendChild(b); v.appendChild(row);
    });
    box.appendChild(v);
  }
  $('merchant-modal').scrollTop = scrollY;
}
function openMerchant() { shopFlash = ''; shopVaultOpen = false; rollShopOffer(); renderShop(); $('merchant-modal').scrollTop = 0; $('merchant-modal').style.display = 'flex'; }
function closeMerchant() {
  if ($('merchant-modal').style.display === 'none') return;
  $('merchant-modal').style.display = 'none'; wave++; state = 'play'; inscribeSaga(wave); startWave(wave); sfx('wave');
}
$('merchant-go').addEventListener('click', closeMerchant);
function arcaneMeteors() { return 3; } // extra meteors per Arcane Surge rank (the Pit's merchant sells a gentler one)
function applyUpgrade(id) {
  player.upg[id] = (player.upg[id] || 0) + 1;
  // per-rank values before the Mastery change are recorded in docs/POWER_LEDGER.md
  if (id === 'dmg') { player.damage = Math.round(player.damage * 1.15); player.swordTier++; }
  if (id === 'cleave') player.range = Math.round(player.range * 1.12);
  if (id === 'vamp') player.vamp += 2;
  if (id === 'lightning') player.lightning++;
  if (id === 'armor') { player.maxHp += 30; player.hp = Math.min(player.maxHp, player.hp + 30); player.armor = Math.min(0.35, player.armor + 0.08); }
  if (id === 'swift') { player.speed = Math.round(player.speed * 1.08); player.dashMaxCd *= 0.88; player.spinMaxCd *= 0.88; }
  if (id === 'crit') player.crit = Math.min(0.6, player.crit + 0.07);
  if (id === 'arcane') player.ultGain *= 1.2;
  if (id === 'squad') for (const c of companions) { const old = c.maxHp; c.maxHp = compMaxHp(c); if (!c.down) c.hp += c.maxHp - old; }
  masteryGained(id);
}
function togglePause() {
  if (state === 'play') { state = 'paused'; $('pause-modal').style.display = 'flex'; }
  else if (state === 'paused') { state = 'play'; $('pause-modal').style.display = 'none'; }
}
