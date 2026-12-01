
// ======================= BLESSING MASTERY =======================
// Every blessing grows stronger per rank and, at its last rank, crowns into a MASTERY that changes how
// the hero fights (Sharpened Steel, which has no last rank, masters at rank 5). A fully mastered hero is a
// near-unstoppable force (no blow takes more than a tenth of their life, overflowing heals become a ward),
// yet foes still bite and dragons scale with every mastery (dragonPowerMul), so the run stays a fight.
// Values before and after this change are kept in docs/POWER_LEDGER.md.
const MASTERY = {
  dmg:       { at: 5, icon: '🗡️', name: 'Kingsblade', desc: 'Swings finish off ordinary foes left below 15% HP' },
  cleave:    { name: 'Colossus', icon: '🗿', desc: 'Every swing staggers what it hits' },
  vamp:      { name: 'Blood Tide', icon: '🌊', desc: 'Healing past full HP becomes a blood ward (up to 30% max HP)' },
  lightning: { name: 'Thunderlord', icon: '🌩️', desc: 'Every 4th swing calls down a lightning strike' },
  armor:     { name: 'Unbreakable', icon: '🏰', desc: 'No single blow takes more than 10% of your max HP' },
  swift:     { name: 'Phantom Stride', icon: '👻', desc: 'Dash makes you untouchable for 0.6s and halves Spin\'s cooldown' },
  crit:      { name: 'Deathmark', icon: '💀', desc: 'Critical hits deal triple damage instead of double' },
  squad:     { name: 'Sworn Brotherhood', icon: '🫂', desc: 'Companions regenerate 2% HP a second and revive twice as fast' },
  arcane:    { name: 'Skyfall', icon: '🌠', desc: 'Meteor Storm charges by itself, and casting it makes you untouchable for 2s' }
};
const WARD_MAX = 0.3, BLOW_CAP = 0.1;
function masteryRank(id) { const m = MASTERY[id], u = UPGRADES.find(x => x.id === id); return m ? (m.at || (u ? u.max : 99)) : 99; }
function mastered(id) { return !!(player && player.upg && (player.upg[id] || 0) >= masteryRank(id)); }
function masteryCount() { let n = 0; for (const id in MASTERY) if (mastered(id)) n++; return n; }
function critMul() { return mastered('crit') ? 3 : 2; }

// called by applyUpgrade after the rank is added: crowns the blessing the moment it is mastered
function masteryGained(id) {
  const m = MASTERY[id]; if (!m || (player.upg[id] || 0) !== masteryRank(id)) return;
  player.mastPend = (player.mastPend || []).concat(id); // unfurled once play resumes and the wave banner has gone
  if (player) { addRing(player.x, player.y, 180, '#ffd43b', 0.7, 10); spawnBurst(player.x, player.y - 24, '#ffd43b', 28, 'ember'); }
  flash('#ffd43b', 0.35); sfx('legend');
  if (id === 'squad') for (const c of companions) { c.hp = c.down ? c.hp : c.maxHp; }
}

// Blood Tide: what a heal can't fit into HP tops up the ward instead
function wardOverflow(n) {
  if (!mastered('vamp') || n <= 0) return;
  const cap = Math.round(player.maxHp * wardMax());
  player.ward = Math.min(cap, (player.ward || 0) + n);
}
// damagePlayer: Unbreakable caps the blow, then the ward soaks what it can. Returns the HP still lost.
function masteryMitigate(dmg) {
  if (mastered('armor')) dmg = Math.min(dmg, Math.max(4, Math.round(player.maxHp * blowCap())));
  if (player.ward > 0) {
    const soak = Math.min(player.ward, dmg); player.ward -= soak; dmg -= soak;
    if (soak > 0) spawnBurst(player.x, player.y - 26, '#ff6b81', 8, 'spark');
  }
  return dmg;
}

// the sword's swing: Kingsblade, Colossus and Thunderlord (called for each foe a swing hits)
function masterySwing(e, firstHit) {
  if (!enemies.includes(e)) return;
  const big = e.type === 'dragon' || e.rare || e.type === 'rare';
  if (mastered('cleave') && !big) e.stun = Math.max(e.stun || 0, 0.3);
  if (mastered('lightning') && firstHit && player.swings % 4 === 0) lightningStrike(e.x, e.y);
  if (mastered('dmg') && !big && !e.elite && enemies.includes(e) && e.hp > 0 && e.hp < e.maxHp * 0.15) {
    addFloatText(e.x, e.y - 52, 'EXECUTED', '#ffd43b', 15);
    damageEnemy(e, e.hp + (e.barrier || 0) + 1, Math.atan2(e.y - player.y, e.x - player.x), 200, true);
  }
}
function masteryDash() {
  if (!mastered('swift')) return;
  player.invuln = Math.max(player.invuln, 0.6); player.spinCd *= 0.5;
  addRing(player.x, player.y, 90, '#e5dbff', 0.35, 4);
}
function masteryUlt() {
  if (!mastered('arcane')) return;
  player.invuln = Math.max(player.invuln, 2); addRing(player.x, player.y, 140, '#d0bfff', 0.6, 8);
}
function stepMastery(dt) {
  stepHeartwood(dt);
  if (player.mastPend && player.mastPend.length && state === 'play' && bannerT <= 0.2) {
    const m = MASTERY[player.mastPend.shift()]; bannerText = 'MASTERY: ' + m.name.toUpperCase(); bannerSub = m.desc; bannerT = bannerMax = 3.2; sfx('ready');
  }
  if (mastered('arcane') && player.ult < 100) gainUlt(dt * 2 / Math.max(0.01, player.ultGain * (1 + gM().ult)));
  if (mastered('squad')) for (const c of companions) if (!c.down && c.hp < c.maxHp) c.hp = Math.min(c.maxHp, c.hp + c.maxHp * 0.02 * dt);
  if (player.ward > 0 && player.ward > player.maxHp * wardMax()) player.ward = Math.round(player.maxHp * wardMax());
}
// card text: what the next rank brings, and the mastery waiting at the end of the line
function masteryCardHtml(u) {
  const m = MASTERY[u.id]; if (!m) return '';
  const taken = player.upg[u.id] || 0, at = masteryRank(u.id);
  if (taken >= at) return '';
  if (taken + 1 === at) return `<div class="bc-mast now">${m.icon} MASTERY · ${m.name}<small>${m.desc}</small></div>`;
  return `<div class="bc-mast">${m.icon} Rank ${at}: ${m.name}</div>`;
}
function masteryBuildHtml() {
  return Object.keys(MASTERY).filter(mastered).map(id => `<span class="ub mast" title="${MASTERY[id].name}: ${MASTERY[id].desc}">${MASTERY[id].icon}<b>👑</b></span>`).join('');
}

// ======================= SHIELD MASTERY & FORGE MASTERWORKS =======================
// A shield tempered to SHIELD_MAX crowns into Retribution (vambraces: Blade Storm): every RETRI_EVERY-th block
// erupts in a blast that hurts and staggers everything close. The Forge now runs to level 10, and level 10
// (Second Wind 2) forges a MASTERWORK that rides with every hunt after it.
const RETRI_EVERY = 4, RETRI_R = 150;
function retriName() { return twinBlades() ? 'Blade Storm' : 'Retribution'; }
function shieldMastered() { return !!player && shieldLvl() >= SHIELD_MAX; }
function shieldRetribution() {
  if (!shieldMastered()) return;
  player.blocks = (player.blocks || 0) + 1;
  if (player.blocks % RETRI_EVERY) return;
  const col = twinBlades() ? '#e9ecef' : '#ffd43b';
  addRing(player.x, player.y, RETRI_R, col, 0.5, 10); glows.push({ x: player.x, y: player.y - 16, r: RETRI_R, life: 0.3, maxLife: 0.3, color: col });
  addFloatText(player.x, player.y - 74, retriName().toUpperCase() + '!', col, 20); sfx('boom'); shake = Math.max(shake, 9);
  forEachEnemy(e => {
    if (e.flying) return;
    const d = Math.hypot(e.x - player.x, e.y - player.y); if (d > RETRI_R + e.r) return;
    if (e.type !== 'dragon' && !e.rare) e.stun = Math.max(e.stun || 0, 0.9);
    damageEnemy(e, Math.round(atkDmg() * 1.5), Math.atan2(e.y - player.y, e.x - player.x), 420, true);
  });
}
const forgeMastered = id => { const f = FORGE.find(x => x.id === id); return !!f && (meta[id] || 0) >= f.max; };
function goldenTouch() { return forgeMastered('fort'); }
// Phoenix Heart and Phoenix Wind: the hero rises in a blast that throws back and staggers everything near
function risingBlast(col) {
  addRing(player.x, player.y, 230, col, 0.6, 10); flash(col, 0.4);
  forEachEnemy(e => {
    if (e.flying) return;
    const d = Math.hypot(e.x - player.x, e.y - player.y); if (d > 230 + e.r) return;
    if (e.type !== 'dragon') { e.stun = Math.max(e.stun || 0, 1.2); const a = Math.atan2(e.y - player.y, e.x - player.x); e.vx += Math.cos(a) * 600; e.vy += Math.sin(a) * 600; }
    damageEnemy(e, Math.round(atkDmg() * 1.2), Math.atan2(e.y - player.y, e.x - player.x), 300, true);
  });
}
// a new hunt (not a resumed saga): masterworks that grant something at the start
function forgeMasterworksAtStart() {
  if (forgeMastered('might') && !(player.upg.dmg > 0)) { applyUpgrade('dmg'); applyUpgrade('dmg'); addFloatText(player.x, player.y - 112, "FORGEMASTER'S EDGE · Sharpened Steel II", '#ffb347', 15); }
}
// Heartwood: out of the fray (no foe within 280) the hero mends steadily
function stepHeartwood(dt) {
  if (!forgeMastered('vit') || player.hp >= player.maxHp) return;
  for (const e of enemies) if (!e.flying && Math.hypot(e.x - player.x, e.y - player.y) < 280) return;
  player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.015 * dt);
}
