// ======================= WARHORSE: the Stable, momentum and the Cavalry Charge =======================
// The horse is earned, not given. Waves 1-3 are fought on foot; slaying the first wyrm brings a
// warhorse to the hunt (wave 4) and each wyrm after it teaches the horse more (STABLE ranks, by wave):
//   I  Palfrey (4)       ride and CHARGE: gallop into a foe, crash, leap from the saddle.
//   II Courser (7)       TRAMPLE: at speed, light foes (grunts, archers, bombers) are ridden down
//                        without stopping; heavy foes still take the charge.
//   III Destrier (10)    RIDE THROUGH: the charge keeps you in the saddle, up to STABLE_RIDES a ride.
//   IV Barded (13)       BARDING: the first blow of each ride is soaked (half damage, still mounted);
//                        the whistle is quicker and works closer to foes.
//   V Thunderhoof (16)   THUNDER CHARGE: a full-momentum charge splits the ground ahead in a cone.
// MOMENTUM (player.mom 0..1) builds while galloping in a straight-ish line (MOM_T seconds to full) and
// bleeds on sharp turns and halts. The charge scales with it, so lining up a long run is the sport.
// Walk with no foe nearby and the hero whistles up the horse (a short cast bar over their head).
// Rein in (a deliberate halt, facing a tree within reach) and the hero hops down with the axe. While
// they have been chopping lately (player.axeT) AND a live tree is still close (GROVE_R), the whistle
// stays quiet, so walking between trees keeps them on foot; stepping out of the grove calls the horse.
// A brief lift of the thumb (under WHISTLE_GRACE) pauses the whistle rather than cancelling it.
const MOUNT_SAFE = 340, MOUNT_CAST = 1.0, MOUNT_SPD = 1.7, MOUNT_CD = 5, REIN_T = 0.7, REIN_ARC = 1.1, AXE_HOLD = 2.5, GROVE_R = 150, WHISTLE_GRACE = 0.35;
const MOM_T = 1.3, MOM_TURN = 2.2, TRAMPLE_MOM = 0.55, STABLE_RIDES = 3, THUNDER_MOM = 0.95, THUNDER_R = 300, THUNDER_ARC = 0.55;
const STABLE = [
  { w: 4,  name: 'Palfrey',     icon: '🐴', gift: 'Warhorse',      desc: 'Walk clear of foes to whistle. Gallop a long line into them to CHARGE.' },
  { w: 7,  name: 'Courser',     icon: '🐎', gift: 'Trample',       desc: 'At speed you ride down goblins, archers and bombers without stopping.' },
  { w: 10, name: 'Destrier',    icon: '🛡️', gift: 'Ride Through',  desc: 'A charge no longer throws you from the saddle: ' + 3 + ' charges a ride.' },
  { w: 13, name: 'Barded Charger', icon: '⚜️', gift: 'Barding',   desc: 'Armour soaks the first blow of each ride. The whistle is quicker and braver.' },
  { w: 16, name: 'Thunderhoof', icon: '⚡', gift: 'Thunder Charge', desc: 'A full-momentum charge splits the ground ahead and hits the wyrm twice as hard.' }
];
var stableSeen = 0, stablePend = 0, stableQuiet = false;
function stableRank(w) { const at = w == null ? wave : w; let r = 0; for (const s of STABLE) if (at >= s.w) r++; return r; }
function stableHas(r) { return stableRank() >= r; }
function mountSafe() { return stableHas(4) ? 220 : MOUNT_SAFE; }
function mountCastT() { return stableHas(4) ? 0.6 : MOUNT_CAST; }
function lightFoe(e) { return (e.type === 'grunt' || e.type === 'archer' || e.type === 'bomber') && !e.elite && !e.rare && !e.nemesis; }
var steeds = []; // riderless horses cantering away after a dismount

function nearestFoeDist() {
  let d = Infinity;
  for (const e of enemies) { if (e.flying) continue; const k = Math.hypot(e.x - player.x, e.y - player.y) - e.r; if (k < d) d = k; }
  return d;
}
function mountSpeedMul() { return player.mount ? MOUNT_SPD : 1; }
function mountUp() {
  player.mount = 1; player.mountCast = 0; player.mountIn = 0; player.mountT = 0; player.mom = 0; player.rides = 0; player.bard = stableHas(4) ? 1 : 0; player.chargeLock = 0;
  addRing(player.x, player.y, 80, '#ffe8a3', 0.4, 4); spawnSmoke(player.x - Math.cos(player.facing) * 40, player.y, 6);
  sfx('neigh', player.x, player.y);
  if (!player.mountTip) { player.mountTip = 1; addFloatText(player.x, player.y - 96, 'WARHORSE! Build a gallop, then ride into foes', '#ffe8a3', 17); }
}
function dismount(why) {
  if (!player.mount) return;
  const sx = Math.cos(player.facing) >= 0 ? 1 : -1;
  steeds.push({ x: player.x, y: player.y, sx: why === 'charge' ? -sx : sx, vx: (why === 'charge' ? -sx : sx) * 260, vy: rand(-60, 60), life: 1.6, ph: player.walkPhase || 0, fem: meta.hero === 'f' });
  player.mount = 0; player.mountCast = 0; player.mom = 0; player.bard = 0; player.mountCd = why === 'charge' ? MOUNT_CD : MOUNT_CD * 0.6;
  if (why === 'tree') { player.mountCd = 0; player.axeT = AXE_HOLD; if (!player.treeTip) { player.treeTip = 1; addFloatText(player.x, player.y - 80, 'Down from the saddle: axe out!', '#d9b27c', 16); } }
  if (why === 'dazed') { addFloatText(player.x, player.y - 70, 'Dazed! Thrown from the saddle', '#ffa8a8', 16); sfx('neigh', player.x, player.y); }
  spawnSmoke(player.x, player.y, 5);
}
function cavalryCharge(tgt) {
  const mom = Math.max(0, Math.min(1, player.mom || 0)), full = mom >= THUNDER_MOM;
  const R = 150 + mom * 30, base = Math.round(atkDmg() * 2.4 * (0.6 + 0.9 * mom)), dir = Math.atan2(player.vy, player.vx);
  const thunder = full && stableHas(5);
  let hits = 0;
  forEachEnemy(e => {
    if (e.flying) return;
    if (Math.hypot(e.x - player.x, e.y - player.y) > R + e.r) return;
    hits++;
    if (e.type !== 'dragon') e.stun = Math.max(e.stun || 0, 0.8 + mom * 0.8);
    if (e.hasShield) { e.hasShield = false; questEvent('shield'); addFloatText(e.x, e.y - 40, 'SHIELD SHATTERED!', '#ffd43b'); }
    const crit = Math.random() < critCh(), a = Math.atan2(e.y - player.y, e.x - player.x);
    const wyrm = e.type === 'dragon' && thunder ? 2 : 1;
    // foes are flung away from the rider's line, the struck one hardest
    damageEnemy(e, Math.round(base * wyrm * (crit ? critMul() : 1) * (e === tgt ? 1.4 : 1)), (a + dir) / 2 + (Math.abs(a - dir) > Math.PI ? Math.PI : 0), (e === tgt ? 640 : 480) * (0.7 + mom * 0.5), true, crit);
  });
  if (thunder) hits += thunderCleave(dir, base);
  if (hits > 0) healPlayer(vampAmt() * 2);
  checkPropsInRadius(player.x, player.y, R, true, TNT_TOUCH);
  deflectProjectiles(player.x, player.y, R + 20);
  addRing(player.x, player.y, R, '#ffe8a3', 0.45, 10); addRing(player.x, player.y, R * 1.6, '#ffffff', 0.6, 3);
  glows.push({ x: player.x, y: player.y - 14, r: R * 1.3, life: 0.35, maxLife: 0.35, color: full ? '#fff3bf' : '#ffd76a' });
  for (let i = 0; i < 14; i++) { const a = dir + Math.PI + rand(-1.1, 1.1), s = rand(120, 320); if (particles.length < MAXP) particles.push({ x: player.x, y: player.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.6, life: 0.7, maxLife: 0.7, color: biome.path2, size: rand(5, 10), kind: 'smoke', g: 0 }); }
  shake = Math.max(shake, 10 + mom * 10); hitStop = Math.max(hitStop, 0.05 + mom * 0.06); zoomKick = Math.max(zoomKick, 0.04 + mom * 0.05); flash('#fff1c2', 0.12 + mom * 0.2);
  addFloatText(player.x, player.y - 84, thunder ? 'THUNDER CHARGE!' : full ? 'FULL GALLOP!' : mom < 0.35 ? 'Charge' : 'CAVALRY CHARGE!', thunder ? '#ffe066' : '#ffd43b', thunder ? 30 : Math.round(18 + mom * 8));
  sfx('charge', player.x, player.y); questEvent('charge');
  player.invuln = Math.max(player.invuln, 0.6);
  player.rides = (player.rides || 0) + 1;
  if (stableHas(3) && player.rides < STABLE_RIDES) {
    // Destrier: ride through the wreck, rear and turn for the next pass
    player.mom = 0; player.chargeLock = 0.45; player.vx *= 0.35; player.vy *= 0.35;
    addFloatText(player.x, player.y - 112, 'RIDE THROUGH · ' + (STABLE_RIDES - player.rides) + ' left', '#ffe8a3', 15);
    sfx('neigh', player.x, player.y);
    return;
  }
  // the hero leaps from the saddle into the fray: brief guard, carried momentum
  player.vx = Math.cos(dir) * 120; player.vy = Math.sin(dir) * 120;
  player.atkCooldown = 0; dismount('charge');
}
// Thunderhoof: the ground splits in a cone ahead of the charge
function thunderCleave(dir, base) {
  let n = 0;
  forEachEnemy(e => {
    if (e.flying) return;
    const dx = e.x - player.x, dy = e.y - player.y, d = Math.hypot(dx, dy);
    if (d > THUNDER_R + e.r || d < 1) return;
    if (Math.abs(normalizeAngle(Math.atan2(dy, dx) - dir)) > THUNDER_ARC) return;
    n++; damageEnemy(e, Math.round(base * 0.7), dir, 520, true, false);
    if (e.type !== 'dragon') e.stun = Math.max(e.stun || 0, 1.2);
  });
  for (let i = 1; i <= 6; i++) {
    const k = i / 6, x = player.x + Math.cos(dir) * THUNDER_R * k, y = player.y + Math.sin(dir) * THUNDER_R * k;
    setTimeout(() => { addRing(x, y, 40 + k * 40, '#ffe066', 0.3, 5); spawnSmoke(x, y, 3); }, i * 30);
  }
  scorches.push({ x: player.x + Math.cos(dir) * THUNDER_R * 0.5, y: player.y + Math.sin(dir) * THUNDER_R * 0.5, r: 60, life: 8 }); if (scorches.length > 30) scorches.shift();
  flash('#fff9db', 0.25); shake = Math.max(shake, 22);
  return n;
}
// Courser: ride down a light foe without stopping
function trample(e) {
  e._trT = time + 0.6;
  const dir = Math.atan2(player.vy, player.vx), side = normalizeAngle(Math.atan2(e.y - player.y, e.x - player.x) - dir) >= 0 ? 1 : -1;
  const crit = Math.random() < critCh();
  damageEnemy(e, Math.round(atkDmg() * 1.3 * (0.6 + player.mom * 0.6) * (crit ? critMul() : 1)), dir + side * 0.9, 520, false, crit);
  e.stun = Math.max(e.stun || 0, 0.6);
  player.mom = Math.max(0, player.mom - 0.12);
  spawnSmoke(e.x, e.y, 3); shake = Math.max(shake, 5); hitStop = Math.max(hitStop, 0.025);
  sfx('bash', e.x, e.y);
  if (!player.trampleTip) { player.trampleTip = 1; addFloatText(player.x, player.y - 96, 'TRAMPLE! Keep the gallop', '#ffe8a3', 16); }
}
// Barding soaks one blow a ride; returns the damage to take (and keeps the hero up), or -1 if unhorsed
function bardingSoak(amount) {
  if (!(player.bard > 0)) return -1;
  player.bard = 0; player.mom = Math.max(0, (player.mom || 0) - 0.4);
  addFloatText(player.x, player.y - 80, 'BARDING HOLDS!', '#ced4da', 17); addRing(player.x, player.y, 70, '#ced4da', 0.35, 5);
  sfx('bash', player.x, player.y);
  return Math.round(amount * 0.5);
}
// Called from stepSimulation before player movement.
// a live tree within reach, and (when `arc` is given) roughly ahead of the hero's facing
function nearTreeToChop(arc) {
  for (const t of trees) {
    if (!treeAlive(t) || Math.hypot(t.x - player.x, t.y - player.y) - 14 > player.range * 0.9) continue;
    if (arc && Math.abs(normalizeAngle(Math.atan2(t.y - player.y, t.x - player.x) - player.facing)) > arc) continue;
    return true;
  }
  return false;
}
function inGrove() {
  for (const t of trees) if (treeAlive(t) && Math.hypot(t.x - player.x, t.y - player.y) < GROVE_R) return true;
  return false;
}
function stepMount(dt, inp) {
  player.mountCd = Math.max(0, (player.mountCd || 0) - dt);
  player.axeT = Math.max(0, (player.axeT || 0) - dt);
  if (player.axeT > 0 && !player.mount && !inGrove()) player.axeT = 0; // left the trees: the axe goes away
  for (let i = steeds.length - 1; i >= 0; i--) {
    const s = steeds[i]; s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.ph += dt * 20;
    if (s.life <= 0) steeds.splice(i, 1);
  }
  if (player.mount) {
    player.mountIn = Math.min(1, player.mountIn + dt * 3.2); player.mountT += dt;
    const sp = Math.hypot(player.vx, player.vy);
    player.chargeLock = Math.max(0, (player.chargeLock || 0) - dt);
    // momentum: builds on a straight gallop, bleeds on sharp turns and halts
    const hd = sp > 30 ? Math.atan2(player.vy, player.vx) : player.momDir, turn = player.momDir == null || hd == null ? 0 : Math.abs(normalizeAngle(hd - player.momDir));
    if (hd != null) player.momDir = hd;
    const was = player.mom || 0;
    const bleed = Math.max(0, turn / Math.max(dt, 1e-3) - MOM_TURN) * 0.3 * dt; // sharp turns spill the gallop
    player.mom = Math.max(0, Math.min(1, (sp > player.speed * 1.1 ? was + dt / MOM_T : was - dt * 2.2) - bleed));
    if (was < THUNDER_MOM && player.mom >= THUNDER_MOM) { sfx('ready'); addRing(player.x, player.y, 60, '#fff3bf', 0.3, 4); }
    if ((sp > player.speed * 1.1 || player.dashTime > 0) && player.chargeLock <= 0) { // at a gallop: crash into the first foe
      for (const e of enemies) {
        if (e.flying) continue;
        if (Math.hypot(e.x - player.x, e.y - player.y) < e.r + 36) {
          if (stableHas(2) && player.mom >= TRAMPLE_MOM && lightFoe(e)) { if (!(e._trT > time)) trample(e); continue; }
          cavalryCharge(e); return;
        }
      }
    } else if (player.chargeLock > 0) { /* rearing after a ride-through */ } else if (nearestFoeDist() < player.range * 0.8) { dismount('hop'); return; } // reined in beside a foe: hop off and fight
    // reined in to a halt beside a tree: hop off to chop (riding past never does this)
    if (inp.mag < 0.15 && sp < player.speed * 0.6 && nearTreeToChop(REIN_ARC)) {
      player.reinT = (player.reinT || 0) + dt;
      if (player.reinT >= REIN_T) { player.reinT = 0; dismount('tree'); return; }
    } else player.reinT = 0;
    // hooves: clop on each footfall, kick up turf
    const step = Math.floor((player.walkPhase || 0) / Math.PI);
    if (sp > 60 && step !== player.hoofStep) {
      player.hoofStep = step; sfx('hoof');
      if (particles.length < MAXP - 4) for (let k = 0; k < 3; k++) particles.push({ x: player.x + rand(-26, 26), y: player.y + 2, vx: -player.vx * 0.12 + rand(-20, 20), vy: rand(-40, -10), life: 0.5, maxLife: 0.5, color: biome.path2, size: rand(3, 6), kind: 'smoke', g: 40 });
    }
    return;
  }
  stepStable();
  if (!stableHas(1)) { player.mountCast = 0; return; } // no horse until the first wyrm falls
  if (state === 'play' && inp.mag > 0.3 && player.mountCd <= 0 && !(player.axeT > 0) && player.dashTime <= 0 && player.spinTime <= 0 && nearestFoeDist() > mountSafe()) {
    if (!player.mountCast) sfx('whistle');
    player.mountCast = (player.mountCast || 0) + dt;
    player.whistleGap = 0;
    if (player.mountCast >= mountCastT()) mountUp();
  } else if (player.mountCast > 0 && inp.mag <= 0.3 && player.mountCd <= 0 && !(player.axeT > 0) && player.dashTime <= 0 && player.spinTime <= 0 && (player.whistleGap = (player.whistleGap || 0) + dt) < WHISTLE_GRACE && nearestFoeDist() > mountSafe()) {
    // thumb lifted for a moment: the whistle holds where it was
  } else { player.mountCast = 0; player.whistleGap = 0; }
}

// ---------- the Stable: a new rank is announced once the wave's own banner has had its say ----------
function stepStable() {
  if (!stablePend || state !== 'play' || bannerT > 0.2 || introT > 0) return;
  const r = stablePend, s = STABLE[r - 1]; stablePend = 0;
  bannerText = (r === 1 ? 'A WARHORSE JOINS THE HUNT' : 'THE STABLE · ' + s.gift.toUpperCase());
  bannerSub = s.icon + ' ' + s.name + ' · ' + s.desc; bannerT = bannerMax = 4.2;
  sfx('neigh', player.x, player.y); sfx('ready');
  // the horse gallops across the field to the hero
  const sx = player.x > WORLD_W / 2 ? -1 : 1;
  steeds.push({ x: player.x - sx * 620, y: player.y + 30, sx, vx: sx * 520, vy: 0, life: 2.2, ph: 0, fem: meta.hero === 'f', arr: 1 });
}
startWave = (function (orig) {
  return function (w) {
    const r = orig.apply(this, arguments), now = stableRank(w);
    if (stableQuiet) { stableSeen = now; stableQuiet = false; }
    else if (now > stableSeen) { stableSeen = now; stablePend = now; }
    return r;
  };
})(startWave);
resetGame = (function (orig) { return function () { stableSeen = 0; stablePend = 0; return orig.apply(this, arguments); }; })(resetGame);
if (typeof resumeSaga === 'function') resumeSaga = (function (orig) { return function () { stableQuiet = true; const r = orig.apply(this, arguments); stableQuiet = false; return r; }; })(resumeSaga);
function stableHtml() {
  const r = stableRank();
  return '<div class="tm-pd" style="margin:12px 0 4px">THE STABLE · each wyrm slain teaches the warhorse more</div><div class="moves">' + STABLE.map((s, i) => {
    const got = r > i;
    return `<div class="mv" style="${got ? '' : 'opacity:.5'}"><b>${s.icon} ${s.gift}</b><span class="mk">${got ? 'RANK ' + (i + 1) + ' · ' + s.name : 'from wave ' + s.w}</span><em>${s.desc}</em></div>`;
  }).join('') + '</div>';
}
movesHtml = (function (orig) { return function () { return orig.apply(this, arguments) + stableHtml(); }; })(movesHtml);

// ---------- drawing ----------
const HORSE = { coat: '#7a4a26', dark: '#4a2c16', mane: '#22150c', hoof: '#1a120c' };
// momentum under the hooves: a gold arc that fills, then a white-hot lance line ahead at full gallop
function drawMomentum(sx) {
  const m = player.mom || 0; if (m <= 0.02) return;
  const full = m >= THUNDER_MOM, pulse = full ? 0.75 + 0.25 * Math.sin(time * 18) : 1;
  ctx.save(); ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(0, 4, 50, 15, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = full ? `rgba(255,243,191,${pulse})` : `rgba(255,212,59,${0.5 + m * 0.5})`; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.ellipse(0, 4, 50, 15, 0, -Math.PI / 2, -Math.PI / 2 + TAU * m); ctx.stroke();
  if (m >= TRAMPLE_MOM && stableHas(2)) { ctx.fillStyle = '#ffe8a3'; ctx.beginPath(); ctx.arc(0, 4 - 15, 3, 0, TAU); ctx.fill(); }
  if (full) {
    const a = player.momDir || 0, L = stableHas(5) ? THUNDER_R * 0.6 : 110;
    const g = ctx.createLinearGradient(0, 0, Math.cos(a) * L, Math.sin(a) * L);
    g.addColorStop(0, 'rgba(255,243,191,0)'); g.addColorStop(0.5, `rgba(255,243,191,${0.35 * pulse})`); g.addColorStop(1, 'rgba(255,243,191,0)');
    ctx.strokeStyle = g; ctx.lineWidth = stableHas(5) ? 14 : 8;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * 30, Math.sin(a) * 30 + 2); ctx.lineTo(Math.cos(a) * L, Math.sin(a) * L + 2); ctx.stroke();
    if (particles.length < MAXP - 2 && Math.random() < 0.5) particles.push({ x: player.x - Math.cos(a) * 30 + rand(-10, 10), y: player.y + 2, vx: -Math.cos(a) * 80, vy: rand(-30, -5), life: 0.4, maxLife: 0.4, color: stableHas(5) ? '#ffe066' : '#fff3bf', size: rand(2, 4), kind: 'spark', g: 0 });
  }
  ctx.restore();
}
// side-view horse with hooves at the origin; sx = 1 faces right. ph = gallop phase, nm = 0..1 speed
function drawHorse(sx, ph, nm, fem, alpha) {
  ctx.save(); ctx.scale(sx, 1);
  if (alpha != null) ctx.globalAlpha *= alpha;
  const bob = -Math.abs(Math.sin(ph)) * 4 * nm, pitch = Math.sin(ph) * 0.05 * nm;
  const leg = (hx, hy, a, col, bend) => { // two-segment leg from hip
    const kx = hx + Math.sin(a) * 14, ky = hy + Math.cos(a) * 14;
    const fa = a + bend, fx = kx + Math.sin(fa) * 14, fy = Math.min(0, ky + Math.cos(fa) * 14);
    ctx.strokeStyle = col; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
    ctx.fillStyle = HORSE.hoof; ctx.fillRect(fx - 3.5, fy - 2, 7, 4);
  };
  const sw = 0.75 * nm, fA = Math.sin(ph) * sw, bA = Math.sin(ph + 2.2) * sw;
  // far legs (darker, slightly out of phase)
  leg(18, -30 + bob, -fA * 0.9 + 0.1, HORSE.dark, fA > 0 ? -0.9 * nm : 0.1);
  leg(-20, -30 + bob, -bA * 0.9, HORSE.dark, bA < 0 ? 0.8 * nm : -0.1);
  ctx.save(); ctx.translate(0, bob); ctx.rotate(pitch);
  // tail
  const tw = Math.sin(time * 9 + ph) * 4 + nm * 10;
  ctx.strokeStyle = HORSE.mane; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(-28, -40); ctx.quadraticCurveTo(-42 - nm * 8, -40 + tw * 0.3, -46 - nm * 14, -18 + tw * 0.4 - nm * 10); ctx.stroke();
  // body
  ctx.fillStyle = HORSE.coat; ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, -36, 32, 14, 0, 0, TAU); ctx.fill(); ctx.stroke();
  // neck and head
  ctx.beginPath(); ctx.moveTo(18, -46); ctx.quadraticCurveTo(30, -66, 38, -70); ctx.lineTo(48, -60); ctx.quadraticCurveTo(36, -50, 30, -30); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(36, -72); ctx.quadraticCurveTo(52, -70, 60, -56); ctx.quadraticCurveTo(58, -50, 52, -52); ctx.lineTo(42, -58); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = HORSE.mane; ctx.beginPath(); ctx.moveTo(34, -74); ctx.lineTo(38, -82); ctx.lineTo(41, -72); ctx.fill(); // ear
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(46, -64, 1.8, 0, TAU); ctx.fill(); // eye
  ctx.fillStyle = '#2b1a0e'; ctx.beginPath(); ctx.arc(57, -54, 1.6, 0, TAU); ctx.fill(); // nostril
  // mane, streaming with speed
  ctx.strokeStyle = HORSE.mane; ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) { const t = i / 4, mx = 36 - t * 18, my = -72 + t * 26, fl = 8 + nm * 8 + Math.sin(time * 14 + i) * 2; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx - fl, my + 2 + nm * 2); ctx.stroke(); }
  // bridle and reins
  ctx.strokeStyle = '#3b2412'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(40, -70); ctx.lineTo(52, -54); ctx.moveTo(52, -56); ctx.quadraticCurveTo(30, -50, 8, -52); ctx.stroke();
  // heraldic caparison over the back, scalloped hem fluttering
  const cap = fem ? '#d6336c' : '#1c7ed6', capD = fem ? '#a61e4d' : '#1864ab';
  ctx.fillStyle = cap; ctx.beginPath(); ctx.moveTo(-26, -46);
  ctx.quadraticCurveTo(0, -54, 20, -46); ctx.lineTo(22, -26);
  for (let i = 0; i <= 6; i++) { const x = 22 - i * 8, fl = Math.sin(time * 12 + i * 1.3) * nm * 2; ctx.quadraticCurveTo(x - 4, -20 + fl, x - 8, -26); }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = capD; ctx.fillRect(-24, -44, 44, 4);
  ctx.fillStyle = '#ffd43b'; ctx.beginPath(); ctx.moveTo(-4, -40); ctx.lineTo(4, -40); ctx.lineTo(0, -31); ctx.closePath(); ctx.fill(); // gold chevron crest
  // saddle
  ctx.fillStyle = '#5c3a21'; ctx.beginPath(); rrect(-12, -52, 22, 7, 3); ctx.fill();
  ctx.fillStyle = '#ffd43b'; ctx.fillRect(-1, -52, 3, 7);
  ctx.restore();
  // near legs
  leg(20, -30 + bob, fA + 0.05, HORSE.coat, fA < 0 ? -0.9 * nm : 0.1);
  leg(-18, -30 + bob, bA, HORSE.coat, bA > 0 ? 0.8 * nm : -0.1);
  ctx.restore();
}
// player (or a dash afterimage of them) in the saddle; falls back to the plain hero when on foot
function drawRider(ent) {
  if (!ent.mount) { drawHumanoid(ent, true); return; }
  const an = ent._an, sp = an ? an.sp : Math.hypot(ent.vx || 0, ent.vy || 0), nm = Math.min(1, sp / 380);
  const sx = Math.cos(an ? an.vf : ent.facing) >= 0 ? 1 : -1, k = ent.mountIn == null ? 1 : ent.mountIn, e = 1 - Math.pow(1 - k, 3);
  ctx.save(); ctx.translate(ent.x, ent.y);
  ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.beginPath(); ctx.ellipse(0, 4, 44, 12, 0, 0, TAU); ctx.fill();
  if (ent === player) drawMomentum(sx);
  ctx.save(); ctx.translate(-sx * (1 - e) * 120, 0); drawHorse(sx, ent.walkPhase || 0, Math.max(nm, 1 - e), meta.hero === 'f', e); ctx.restore();
  if (ent === player && player.bard > 0) { // barding: a steel chamfron plate on the horse's brow and a pip
    ctx.save(); ctx.scale(sx, 1); ctx.fillStyle = '#adb5bd'; ctx.strokeStyle = '#343a40'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(40, -72); ctx.lineTo(56, -60); ctx.lineTo(52, -54); ctx.lineTo(38, -64); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ced4da'; ctx.beginPath(); ctx.ellipse(0, -36, 30, 12, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.lineTo(0, -36); ctx.closePath(); ctx.globalAlpha *= 0.55; ctx.fill(); ctx.restore();
  }
  ctx.restore();
  // rider: hops from the ground into the saddle as the horse arrives
  const bob = -Math.abs(Math.sin(ent.walkPhase || 0)) * 4 * nm, hop = -Math.sin(Math.min(1, k * 1.2) * Math.PI) * 18;
  ctx.save(); ctx.translate(0, -32 * e + bob + (k < 1 ? hop : 0)); drawHumanoid(ent, true); ctx.restore();
}
function drawSteed(s) {
  ctx.save(); ctx.translate(s.x, s.y);
  const a = Math.min(1, s.life / 0.5);
  ctx.globalAlpha = a; ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 4, 42, 11, 0, 0, TAU); ctx.fill();
  drawHorse(s.sx, s.ph, 1, s.fem, 1);
  ctx.restore(); ctx.globalAlpha = 1;
}
// WoW-style cast bar over the hero while the warhorse is being called
function drawMountCast() {
  if (player.mount || !(player.mountCast > 0)) return;
  const p = Math.min(1, player.mountCast / MOUNT_CAST), x = player.x - 38, y = player.y - 92;
  ctx.fillStyle = 'rgba(10,8,6,0.8)'; ctx.beginPath(); rrect(x - 2, y - 2, 80, 12, 4); ctx.fill();
  const g = ctx.createLinearGradient(x, 0, x + 76, 0); g.addColorStop(0, '#b8860b'); g.addColorStop(1, '#ffe08a');
  ctx.fillStyle = g; ctx.beginPath(); rrect(x, y, 76 * p, 8, 3); ctx.fill();
  ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 1.2; ctx.beginPath(); rrect(x - 2, y - 2, 80, 12, 4); ctx.stroke();
  ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe8a3';
  ctx.fillText('🐴 Warhorse', player.x, y - 5);
}
