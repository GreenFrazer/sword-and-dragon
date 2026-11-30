// ======================= THE HERO'S SHIELD & COMBO MOVES =======================
// Every hero carries a shield (level 1 buckler). It blocks a share of hits from the front, and Dash
// becomes a Shield Bash. The merchant tempers it up to SHIELD_MAX for the run and sells temporary
// shield power-ups (one per visit). Chaining the action buttons quickly unleashes combo moves.
const SHIELD_MAX = 5;
const SHIELD_NAMES = ['', 'Oak Buckler', 'Iron Kite', 'Steel Heater', 'Knight\'s Bulwark', 'Dragonscale Aegis'];
const SHIELD_COLS = ['#adb5bd', '#a0703c', '#8d99a6', '#ced4da', '#e9ecef', '#ffd43b'];
function shieldLvl() { return Math.max(0, Math.min(SHIELD_MAX, player.shieldLvl || 0)); }
function blockChance(l) { const s = l === undefined ? shieldLvl() : l; return Math.min(0.55, (s > 0 ? 0.06 + 0.06 * s : 0) + (hasBuff('ward') ? 0.15 : 0)); }
function shieldTemperCost() { return 90 + 70 * shieldLvl() + wave * 6; }

// called from damagePlayer: returns the share of the hit the shield soaks (0 = no block, 1 = all of it)
function shieldBlock(fromX, fromY) {
  if (!player || player.mount || shieldLvl() <= 0 || player.spinTime > 0) return 0;
  const ang = Math.atan2(fromY - player.y, fromX - player.x);
  if (Math.abs(normalizeAngle(ang - player.facing)) > 1.25) return 0; // only from the front
  if (Math.random() >= blockChance()) return 0;
  const soak = hasBuff('bulwark') ? 1 : 0.7;
  player.blockFx = 0.3; sfx('block'); shake = Math.max(shake, 4);
  spawnBurst(player.x + Math.cos(ang) * 26, player.y - 24 + Math.sin(ang) * 20, SHIELD_COLS[shieldLvl()], 12, 'spark');
  addFloatText(player.x, player.y - 50, soak >= 1 ? 'BLOCKED!' : 'BLOCK', '#dee2e6', 16);
  if (hasBuff('spiked')) { // the spiked rim bites back at whoever struck
    let t = null, bd = 140;
    for (const e of enemies) { if (e.flying) continue; const d = Math.hypot(e.x - fromX, e.y - fromY); if (d < bd) { bd = d; t = e; } }
    if (t) { damageEnemy(t, Math.round(atkDmg() * 0.8), Math.atan2(t.y - player.y, t.x - player.x), 260, true); spawnBurst(t.x, t.y - 20, '#ff8787', 8, 'spark'); }
  }
  return soak;
}

// Dash doubles as a Shield Bash: foes in your path are struck and staggered (level 3+ shatters their shields)
function shieldBash() {
  const l = shieldLvl(); if (l <= 0) return;
  if (!player.bashHit) player.bashHit = [];
  forEachEnemy(e => {
    if (e.flying || player.bashHit.includes(e)) return;
    if (Math.hypot(e.x - player.x, e.y - player.y) > e.r + 30) return;
    player.bashHit.push(e);
    if (e.hasShield && l >= 3) { e.hasShield = false; questEvent('shield'); addFloatText(e.x, e.y - 38, 'SHIELD SHATTERED!', '#ffd43b'); }
    e.stun = Math.max(e.stun || 0, 0.45 + 0.12 * l);
    damageEnemy(e, Math.round(atkDmg() * (0.45 + 0.12 * l)), Math.atan2(e.y - player.y, e.x - player.x), 380, true);
    if (player.bashHit.length === 1) { comboMove('SHIELD BASH', SHIELD_COLS[l]); addRing(e.x, e.y, 50, SHIELD_COLS[l], 0.3, 5); }
  });
}

// ---------- combo moves: press the buttons in sequence ----------
const COMBOS = [
  { id: 'bash', name: 'Shield Bash', keys: 'DASH into foes', desc: 'Strikes and staggers everything in your path. Level 3 shields shatter enemy shields.' },
  { id: 'rush', name: 'Whirlwind Rush', keys: 'DASH → SPIN', desc: 'A wider, harder spin that drags nearby foes into the blades.' },
  { id: 'fan', name: 'Arcane Fan', keys: 'SPIN → CAST', desc: 'Your bolt splits into three, fanned out.' },
  { id: 'star', name: 'Starcall', keys: 'CAST → METEOR', desc: 'Half again as many meteors rain down.' }
];
const COMBO_WINDOW = { rush: 0.7, fan: 0.9, star: 1.2 };
function noteMove(id) { player.lastMove = id; player.lastMoveT = time; }
function comboReady(prev, id) { return player.lastMove === prev && time - (player.lastMoveT || -99) <= COMBO_WINDOW[id]; }
function comboMove(name, col) {
  player.combosDone = (player.combosDone || 0) + 1;
  addFloatText(player.x, player.y - 112, name.toUpperCase() + '!', col || '#ffd43b', 24);
  flash(col || '#ffd43b', 0.18); sfx('ready'); zoomKick = Math.max(zoomKick, 0.03);
}
function movesHtml() {
  return '<div class="moves">' + COMBOS.map(c => `<div class="mv"><b>${c.name}</b><span class="mk">${c.keys}</span><em>${c.desc}</em></div>`).join('') + '</div>';
}

// shield shown in the hero's off hand (twin daggers keep it strapped out of sight)
function heroShows(ent) { return ent === player && shieldLvl() > 0 && player.weapon !== 'daggers'; }
function drawHeroShield(x, y, aim, flashing) {
  const l = shieldLvl(), r = 11 + l, col = SHIELD_COLS[l];
  ctx.save(); ctx.translate(x + Math.cos(aim) * 6, y + Math.sin(aim) * 4);
  if (player.blockFx > 0) drawGlow(0, 0, 30, '#fff3bf', player.blockFx * 2.5);
  ctx.fillStyle = flashing ? '#fff' : col; ctx.strokeStyle = l >= 5 ? '#e67700' : '#343a40'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  if (l >= 3) { ctx.moveTo(-r, -r * 0.9); ctx.lineTo(r, -r * 0.9); ctx.lineTo(r * 0.9, r * 0.2); ctx.quadraticCurveTo(0, r * 1.3, -r * 0.9, r * 0.2); ctx.closePath(); }
  else ctx.arc(0, 0, r, 0, TAU);
  ctx.fill(); ctx.stroke();
  if (l >= 2) { ctx.strokeStyle = l >= 5 ? '#c92a2a' : '#495057'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -r * 0.7); ctx.lineTo(0, r * 0.7); ctx.moveTo(-r * 0.6, -r * 0.2); ctx.lineTo(r * 0.6, -r * 0.2); ctx.stroke(); }
  ctx.fillStyle = l >= 4 ? '#ffd43b' : '#6c4a2a'; ctx.beginPath(); ctx.arc(0, l >= 3 ? -r * 0.15 : 0, 3.5, 0, TAU); ctx.fill();
  ctx.restore();
}

// ---------- merchant: the shield section ----------
function shieldShopItems() {
  const l = shieldLvl(), items = [];
  items.push({ key: 'sht', icon: '🛡️', name: l >= SHIELD_MAX ? SHIELD_NAMES[l] + ' (max)' : `Temper Shield → ${SHIELD_NAMES[l + 1]}`,
    desc: l >= SHIELD_MAX ? `Blocks ${Math.round(blockChance(l) * 100)}% of frontal hits. It can be made no stronger.` : `Block ${Math.round(blockChance(l) * 100)}% → ${Math.round(blockChance(l + 1) * 100)}% of frontal hits, harder Shield Bash${l + 1 === 3 ? ', and it now shatters enemy shields' : ''}`,
    tag: `Level ${l}/${SHIELD_MAX} · lasts the whole run`, cost: shieldTemperCost(), ok: () => shieldLvl() < SHIELD_MAX, no: 'Fully tempered',
    fn: () => { player.shieldLvl = Math.min(SHIELD_MAX, shieldLvl() + 1); } });
  const k = shopOffer.sp;
  if (k && BUFFS[k]) {
    const b = BUFFS[k], n = (shopOffer.bw && shopOffer.bw[k]) || 2;
    items.push({ key: 'sp' + k, icon: b.icon, name: b.name, desc: b.desc, tag: (n > 1 ? '2 waves' : '1 wave') + (hasBuff(k) ? ` · ${activeBuffs[k]}w left now` : '') + ' · one per visit',
      cost: Math.round((b.cost + wave * b.per) * (n > 1 ? 1 : 0.6)), ok: () => !shopOffer.spBought, no: 'Bought this visit',
      fn: () => { activeBuffs[k] = Math.max(activeBuffs[k] || 0, n); shopOffer.spBought = true; renderBuffHud(); } });
  }
  return items;
}
