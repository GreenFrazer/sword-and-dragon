// ======================= THE HERO'S SHIELD & COMBO MOVES =======================
// Every hero carries a shield (level 1 buckler). It blocks a share of hits from the front, and Dash
// becomes a Shield Bash. The merchant tempers it up to SHIELD_MAX for the run and sells temporary
// shield power-ups (one per visit). Chaining the action buttons quickly unleashes combo moves.
const SHIELD_MAX = 5;
const SHIELD_NAMES = ['', 'Oak Buckler', 'Iron Kite', 'Steel Heater', 'Knight\'s Bulwark', 'Dragonscale Aegis'];
const SHIELD_COLS = ['#adb5bd', '#a0703c', '#8d99a6', '#ced4da', '#e9ecef', '#ffd43b'];
function shieldLvl() { return Math.max(0, Math.min(SHIELD_MAX, player.shieldLvl || 0)); }
// Twin daggers leave no hand free for a shield: the hero wears parrying vambraces instead. They parry from the
// front and the flanks (even mid-spin), a parry opens a Riposte (guaranteed crits), and Dash becomes a Shadow Step.
const BRACER_NAMES = ['', 'Leather Bracers', 'Studded Bracers', 'Steel Vambraces', 'Duellist\'s Vambraces', 'Dragonscale Vambraces'];
const RIPOSTE_T = 0.9;
function twinBlades() { return !!player && player.weapon === 'daggers'; }
function guardName(l) { return (twinBlades() ? BRACER_NAMES : SHIELD_NAMES)[l === undefined ? shieldLvl() : l]; }
function blockChance(l) {
  const s = l === undefined ? shieldLvl() : l;
  const base = (s > 0 ? 0.08 + 0.07 * s : 0) * (twinBlades() ? 0.85 : 1); // v2 was 6% + 6% a level, cap 55% (docs/POWER_LEDGER.md)
  return Math.min(0.65, base + (hasBuff('ward') ? 0.2 : 0));
}
function shieldTemperCost() { return 90 + 70 * shieldLvl() + wave * 6; }
var incomingProj = null; // the enemy projectile currently striking the hero (set by the projectile loop)

// called from damagePlayer: returns the share of the hit the shield soaks (0 = no block, 1 = all of it)
function shieldBlock(fromX, fromY) {
  if (!player || player.mount || shieldLvl() <= 0) return 0;
  const tb = twinBlades();
  if (player.spinTime > 0 && !tb) return 0; // a shield swung round in a spin guards nothing; whirling blades still parry
  const ang = Math.atan2(fromY - player.y, fromX - player.x);
  const arc = hasBuff('aegis') ? 9 : tb ? 1.9 : 1.25; // front only for a shield, front and flanks for parrying blades
  if (Math.abs(normalizeAngle(ang - player.facing)) > arc) return 0;
  if (Math.random() >= blockChance()) return 0;
  const soak = hasBuff('bulwark') ? 1 : 0.5; // a block halves the hit; Bulwark Oil stops it all
  const l = shieldLvl(), col = tb ? '#e9ecef' : SHIELD_COLS[l];
  player.blockFx = 0.3; sfx('block'); shake = Math.max(shake, 4);
  spawnBurst(player.x + Math.cos(ang) * 26, player.y - 24 + Math.sin(ang) * 20, col, 12, 'spark');
  addFloatText(player.x, player.y - 50, tb ? (soak >= 1 ? 'PERFECT PARRY!' : 'PARRY') : (soak >= 1 ? 'BLOCKED!' : 'BLOCK'), '#dee2e6', 16);
  if (tb) { // the parry opens the foe up: the next strikes are certain crits
    if (!(player.riposte > 0)) addFloatText(player.x, player.y - 72, 'RIPOSTE!', '#ffd43b', 15);
    player.riposte = RIPOSTE_T;
  }
  shieldRetribution();
  if (hasBuff('mend')) { healPlayer(Math.round(player.maxHp * 0.06)); spawnBurst(player.x, player.y - 30, '#69db7c', 6, 'spark'); }
  if (hasBuff('mirror') && incomingProj && !incomingProj.friendly) { // the polished face sends the shot straight back
    const p = incomingProj; let tgt = null, bd = 1e9;
    for (const e of enemies) if (!e.flying) { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < bd) { bd = d; tgt = e; } }
    const a = tgt ? Math.atan2(tgt.y - player.y, tgt.x - player.x) : ang;
    projectiles.push({ kind: p.kind, x: player.x + Math.cos(a) * 30, y: player.y + Math.sin(a) * 30, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520,
      dmg: Math.round(atkDmg() * 1.6), life: 1.6, r: p.r, friendly: true, ang: a });
    addFloatText(player.x, player.y - 90, 'MIRRORED!', '#a5d8ff', 14);
  }
  if (hasBuff('spiked')) { // the spiked rim bites back at whoever struck
    let t = null, bd = 140;
    for (const e of enemies) { if (e.flying) continue; const d = Math.hypot(e.x - fromX, e.y - fromY); if (d < bd) { bd = d; t = e; } }
    if (t) { damageEnemy(t, Math.round(atkDmg() * 1.2), Math.atan2(t.y - player.y, t.x - player.x), 260, true); spawnBurst(t.x, t.y - 20, '#ff8787', 8, 'spark'); }
  }
  return soak;
}

// Dash doubles as a Shield Bash: foes in your path are struck and staggered (level 3+ shatters their shields).
// With twin daggers it is a Shadow Step: a quick slash through every foe passed, which can crit and opens a Riposte.
function shieldBash() {
  const l = shieldLvl(); if (l <= 0) return;
  if (!player.bashHit) player.bashHit = [];
  const tb = twinBlades();
  forEachEnemy(e => {
    if (e.flying || player.bashHit.includes(e)) return;
    if (Math.hypot(e.x - player.x, e.y - player.y) > e.r + 30) return;
    player.bashHit.push(e);
    sfxLater(e.hasShield && l >= 3 ? 'shatter' : (tb ? 'rend' : 'bash'), (player.bashHit.length - 1) * 0.045, e.x, e.y); // a pile-up lands blow by blow
    if (e.hasShield && l >= 3) { e.hasShield = false; questEvent('shield'); addFloatText(e.x, e.y - 38, tb ? 'STRAPS CUT!' : 'SHIELD SHATTERED!', '#ffd43b'); }
    const a = Math.atan2(e.y - player.y, e.x - player.x);
    if (tb) {
      e.stun = Math.max(e.stun || 0, 0.2 + 0.06 * l);
      const crit = Math.random() < critCh();
      damageEnemy(e, Math.round(atkDmg() * (0.5 + 0.1 * l) * (crit ? critMul() : 1)), a, 120, true, crit);
      spawnBurst(e.x, e.y - 22, '#e9ecef', 8, 'spark');
      if (player.bashHit.length === 1) { comboMove('SHADOW STEP', '#e9ecef'); player.riposte = Math.max(player.riposte || 0, RIPOSTE_T * 0.6); }
    } else {
      e.stun = Math.max(e.stun || 0, 0.45 + 0.12 * l);
      damageEnemy(e, Math.round(atkDmg() * (0.45 + 0.12 * l)), a, 380, true);
      if (player.bashHit.length === 1) { comboMove('SHIELD BASH', SHIELD_COLS[l]); addRing(e.x, e.y, 50, SHIELD_COLS[l], 0.3, 5); }
    }
    if (player.bashHit.length === 1 && hasBuff('quake')) { // Quaking Bash: the first impact shakes everything near it
      addRing(e.x, e.y, 130, '#ced4da', 0.4, 8); shake = Math.max(shake, 9); sfx('boom');
      forEachEnemy(o => {
        if (o === e || o.flying || Math.hypot(o.x - e.x, o.y - e.y) > 130 + o.r) return;
        o.stun = Math.max(o.stun || 0, 0.9);
        damageEnemy(o, Math.round(atkDmg() * 0.4), Math.atan2(o.y - e.y, o.x - e.x), 260, true);
      });
    }
  });
}

// ---------- combo moves: press the buttons in sequence ----------
const COMBOS = [
  { id: 'bash', name: 'Shield Bash', keys: 'DASH into foes', desc: 'Strikes and staggers everything in your path. Level 3 shields shatter enemy shields.' },
  { id: 'step', name: 'Shadow Step', keys: 'DASH (twin daggers)', desc: 'Slash through every foe you pass. A hit, or any parry, opens a Riposte: your next strikes are certain crits.' },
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
  return '<div class="moves">' + COMBOS.map(c => `<div class="mv"><b>${c.name}</b><span class="mk">${c.id === 'parry' ? 'PARRY [' + keyName('parry', '/') + '] as a shot or blow lands' : c.keys}</span><em>${c.desc}</em></div>`).join('') + '</div>';
}

// shield shown in the hero's off hand (twin daggers wear vambraces instead: see drawBracer)
function heroShows(ent) { return ent === player && shieldLvl() > 0 && !twinBlades(); }
// a parrying vambrace on the forearm between elbow (x0,y0) and hand (x1,y1)
function drawBracer(x0, y0, x1, y1, flashing) {
  const l = shieldLvl(); if (l <= 0) return;
  const mx = x0 + (x1 - x0) * 0.6, my = y0 + (y1 - y0) * 0.6, a = Math.atan2(y1 - y0, x1 - x0);
  ctx.save(); ctx.translate(mx, my); ctx.rotate(a);
  if (player.blockFx > 0) drawGlow(0, 0, 34, '#fff3bf', player.blockFx * 2.5);
  if (player.riposte > 0) drawGlow(0, 0, 24, '#ffd43b', 0.6 * Math.min(1, player.riposte * 2));
  // a broad curved guard plate over the forearm, with a spiked fin on the outer edge that grows with level
  const hw = 9, hh = 7 + l; // half length along the arm, half width across it
  ctx.fillStyle = flashing ? '#fff' : (l >= 5 ? '#ffd43b' : SHIELD_COLS[l]); ctx.strokeStyle = l >= 5 ? '#e67700' : '#212529'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-hw, -hh * 0.8); ctx.quadraticCurveTo(0, -hh * 1.25, hw, -hh); ctx.lineTo(hw, hh); ctx.quadraticCurveTo(0, hh * 1.25, -hw, hh * 0.8); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = flashing ? '#fff' : (l >= 4 ? '#ffd43b' : '#868e96');
  ctx.beginPath(); ctx.moveTo(-hw * 0.6, -hh); ctx.lineTo(hw * 0.2, -hh - 4 - l); ctx.lineTo(hw * 0.8, -hh); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = l >= 5 ? '#c92a2a' : '#495057'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-hw * 0.4, -hh * 0.7); ctx.lineTo(-hw * 0.4, hh * 0.7); ctx.moveTo(hw * 0.4, -hh * 0.7); ctx.lineTo(hw * 0.4, hh * 0.7); ctx.stroke();
  ctx.fillStyle = '#6c4a2a'; ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, TAU); ctx.fill();
  ctx.restore();
}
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
  const l = shieldLvl(), items = [], tb = twinBlades(), gn = guardName, what = tb ? 'Vambraces' : 'Shield';
  const reach = tb ? 'frontal and flank hits (halved, and each parry opens a Riposte)' : 'frontal hits (halved)';
  items.push({ key: 'sht', icon: tb ? '🥋' : '🛡️', name: l >= SHIELD_MAX ? gn(l) + ' (max)' : `Temper ${what} → ${gn(l + 1)}`,
    desc: l >= SHIELD_MAX ? `Blocks ${Math.round(blockChance(l) * 100)}% of ${reach}. Mastered: ${retriName()} blasts every ${RETRI_EVERY}th block.` : `Block ${Math.round(blockChance(l) * 100)}% → ${Math.round(blockChance(l + 1) * 100)}% of ${reach}, harder ${tb ? 'Shadow Step' : 'Shield Bash'}${l + 1 === 3 ? (tb ? ', and it now cuts enemy shield straps' : ', and it now shatters enemy shields') : ''}${l + 1 === SHIELD_MAX ? `. MASTERY · ${retriName()}: every ${RETRI_EVERY}th block unleashes a stunning blast` : ''}`,
    tag: `Level ${l}/${SHIELD_MAX} · lasts the whole run`, cost: shieldTemperCost(), ok: () => shieldLvl() < SHIELD_MAX, no: 'Fully tempered',
    fn: () => { player.shieldLvl = Math.min(SHIELD_MAX, shieldLvl() + 1); } });
  for (const k of [shopOffer.sp, shopOffer.sp2]) {
    if (!k || !BUFFS[k]) continue;
    const b = BUFFS[k], n = (shopOffer.bw && shopOffer.bw[k]) || 2;
    items.push({ key: 'sp' + k, icon: b.icon, name: b.name, desc: b.desc, tag: (n > 1 ? '2 waves' : '1 wave') + (hasBuff(k) ? ` · ${activeBuffs[k]}w left now` : '') + ' · one per visit',
      cost: Math.round((b.cost + wave * b.per) * (n > 1 ? 1 : 0.6)), ok: () => !shopOffer.spBought, no: 'Bought this visit',
      fn: () => { activeBuffs[k] = Math.max(activeBuffs[k] || 0, n); shopOffer.spBought = true; renderBuffHud(); } });
  }
  return items;
}

// ---------- Parry: a timed guard that sends arrows and fireballs back ----------
// Ordinary swings no longer reflect shots on their own. PARRY raises the guard for a brief window: any foe's
// shot that reaches the hero in that window is struck back at the nearest foe, and a frontal blow is turned
// aside entirely. There is no cooldown: it works every time the button is pressed (pressing again re-raises it).
const PARRY_WIN = 0.3, PARRY_R = 74;
function triggerParry() {
  if (state !== 'play' || !player) return;
  // turn to meet the nearest incoming shot, so a parry on touch needs no aiming
  let near = null, nd = 260;
  for (const p of projectiles) { if (p.friendly) continue; const d = Math.hypot(p.x - player.x, p.y - player.y); if (d < nd) { nd = d; near = p; } }
  if (near) player.facing = Math.atan2(near.y - player.y, near.x - player.x);
  player.parryT = PARRY_WIN; player.parryHit = 0;
  noteMove('parry'); sfx('dash');
  addRing(player.x, player.y, PARRY_R * 0.8, '#a5d8ff', 0.22, 3);
}
function stepParry(dt) {
  if (!player || !(player.parryT > 0)) return;
  player.parryT = Math.max(0, player.parryT - dt);
  const n = deflectProjectiles(player.x, player.y, PARRY_R, true);
  if (n) parryLanded(n);
}
function parryLanded(n) {
  if (!player.parryHit) { // the first catch of this guard
    addFloatText(player.x, player.y - 72, 'PARRY!', '#a5d8ff', 18);
    shake = Math.max(shake, 5); zoomKick = Math.max(zoomKick, 0.02);
    if (twinBlades()) { player.riposte = RIPOSTE_T; addFloatText(player.x, player.y - 94, 'RIPOSTE!', '#ffd43b', 15); }
  }
  player.parryHit = (player.parryHit || 0) + n; player.blockFx = 0.3;
}
// called from damagePlayer: a raised guard turns aside a frontal blow completely
function parryBlock(fromX, fromY) {
  if (!player || !(player.parryT > 0)) return false;
  const ang = Math.atan2(fromY - player.y, fromX - player.x);
  if (Math.abs(normalizeAngle(ang - player.facing)) > 1.5) return false;
  spawnBurst(player.x + Math.cos(ang) * 26, player.y - 24 + Math.sin(ang) * 20, '#a5d8ff', 12, 'spark'); sfx('block');
  parryLanded(1);
  return true;
}
COMBOS.unshift({ id: 'parry', name: 'Parry', keys: 'PARRY [R] as a shot or blow lands', desc: 'A brief guard that strikes arrows and fireballs back at your foes and turns aside a frontal blow. No cooldown: it works whenever you press it.' });

// ---------- Guard your back ----------
// The auto-swing only cuts where the blade is drawn: an arc ahead of the hero (per weapon, `player.arc`;
// the spear keeps its narrow `cone`). Foes behind are not touched, and their blows land harder,
// so a hero who plants their feet in a crowd gets flanked: turn, step out, or Spin to clear all round.
const BACK_ARC = 2.0;      // radians from facing beyond which a blow counts as from behind (about 115°)
const BACKSTAB_MUL = 1.25; // extra damage taken from behind
var backTips = 0;          // coaching lines shown this session
function inBladeArc(e) {
  if (e.type === 'dragon' && typeof bodyPoint === 'function') e = bodyPoint(e, player.x, player.y); // aim at the part in reach
  const dx = e.x - player.x, dy = e.y - player.y, d = Math.hypot(dx, dy);
  const off = Math.abs(normalizeAngle(Math.atan2(dy, dx) - player.facing));
  if (player.cone) return off < player.cone + 0.25;
  if (d < 26) return true; // standing on the hero: the swing catches it whatever the side
  return off < (player.arc || 1.35) + Math.asin(Math.min(1, (e.r || 14) / d));
}
function backstab(amount, fromX, fromY) {
  if (!player || player.mount || player.spinTime > 0 || fromX === undefined || fromY === undefined) return amount;
  const dx = fromX - player.x, dy = fromY - player.y;
  if (dx * dx + dy * dy < 64) return amount;
  if (Math.abs(normalizeAngle(Math.atan2(dy, dx) - player.facing)) <= BACK_ARC) return amount;
  addFloatText(player.x, player.y - 58, 'FROM BEHIND', '#ff8787', 14);
  if (backTips < 2 && wave <= 8) { backTips++; addFloatText(player.x, player.y - 82, backTips === 1 ? 'Your back is open: step out or SPIN' : 'Spin strikes all round', '#ffd8a8', 17); }
  return Math.round(amount * BACKSTAB_MUL);
}
