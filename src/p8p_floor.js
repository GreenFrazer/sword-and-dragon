// ======================= THE LIVING FLOOR (the Pit's traps) =======================
// A trap engine built as a test bed for the hunt. Traps either ROAM (move in real time during the fight: a spike trap
// pops up, stabs, sinks and tunnels to a new spot; sinkholes open somewhere new each time; lava and boulders take a
// new lane each time) or STAY (an ANCHOR: stands where it first appeared all wave, like the old spike plates in
// `hazards` and the Flame Wheel). Everything on foot is hurt, foes included, so luring them in is the skill.
// Only the Pit spawns traps for now (floorPlan()); spawnTrap(kind, x, y) is the hook for the hunt to use later.
// Lava is the deadly one: a touch costs exactly half of max HP (nothing shrinks it), so below half it kills.
const FLOOR_JOIN = { burrow: 1, wheel: 2, sink: 4, lava: 5, boulder: 7 }, FLOOR_CAP = { lava: 2 };
const FLOOR_ORDER = ['burrow', 'wheel', 'sink', 'lava', 'boulder'];
const LAVA_HW = 40, LAVA_SPD = 520, LAVA_WARN = 2.2, LAVA_HOT = 1.2, LAVA_CRUST = 4, LAVA_BURN = 2.5;
const BOULDER_R = 30, BOULDER_SPD = 430, BOULDER_WARN = 1.4, SINK_R = 62, WHEEL_R = 22;
var floorTraps = [], floorKills = 0, floorBlame = null, lavaBlow = 0;
const TRAP_KINDS = {
  burrow: { name: 'Burrowing Spikes', icon: '🗡', roam: true, desc: 'Spikes burst up, sink, and tunnel somewhere new', lesson: 'Burrowing spikes never stay put. Watch for the ground bulging, and lure foes over it.' },
  wheel: { name: 'Flame Wheel', icon: '🔥', roam: false, desc: 'Two arms of fire sweep round a brazier', lesson: 'The Flame Wheel gutters before it turns the other way. Cross in that gap, or drag foes through its arms.' },
  sink: { name: 'Sinkhole', icon: '🕳', roam: true, desc: 'The floor cracks and falls away', lesson: 'When a ring of cracks spreads, step out. Foes that stand in a sinkhole never climb back.' },
  lava: { name: 'Lava Wash', icon: '🌋', roam: true, desc: 'Lava floods a lane: half your life, or all of it', lesson: 'When the ground glows orange, leave the lane. Lava takes half your life; below half it takes all of it.' },
  boulder: { name: 'Rolling Stone', icon: '🪨', roam: true, desc: 'A boulder crushes down a marked lane', lesson: 'Red chevrons mark a boulder\'s lane. Step aside and let it plough through the foes behind you.' }
};
for (const k in TRAP_KINDS) FALL_LESSON[k] = TRAP_KINDS[k].lesson;
FALL_LESSON.burn = 'Flames cling for a few seconds. Step off the fire, the wheel or the lava and keep moving until they die down.';
function floorDmg() { return Math.round(10 + wave * 1.5); }
function gDist(ax, ay, bx, by) { return Math.hypot(ax - bx, (ay - by) / 0.72); } // squashed ground distance
function floorCount(k, w) { const j = FLOOR_JOIN[k]; if (w < j) return 0; return Math.min(FLOOR_CAP[k] || 3, 1 + Math.floor((w - j) / 4)); }
function clearFloor() { floorTraps = []; }

// ---- spots ----
function floorSpotOk(x, y, away) {
  if (x < 140 || y < 160 || x > WORLD_W - 140 || y > WORLD_H - 140) return false;
  if (typeof pitHouse !== 'undefined' && pitHouse && Math.hypot(x - pitHouse.x, y - (pitHouse.y + 20)) < 170) return false;
  if (away && Math.hypot(x - player.x, y - player.y) < away) return false;
  for (const t of floorTraps) if (!t.roam && Math.hypot(t.x - x, t.y - y) < 200) return false;
  return true;
}
function floorSpot(rng, away) {
  let x = WORLD_W / 2, y = WORLD_H / 2;
  for (let i = 0; i < 40; i++) {
    x = 200 + rng() * (WORLD_W - 400); y = 220 + rng() * (WORLD_H - 420);
    if (floorSpotOk(x, y, away) && floorTraps.every(t => Math.hypot(t.x - x, t.y - y) > 200)) break;
  }
  return { x, y };
}
function nearHero(rmin, rmax) { // a live spot around the hero, used by the roamers
  let x = player.x, y = player.y;
  for (let i = 0; i < 30; i++) { const a = Math.random() * TAU, r = rmin + Math.random() * (rmax - rmin); x = player.x + Math.cos(a) * r; y = player.y + Math.sin(a) * r * 0.8; if (floorSpotOk(x, y, 0)) return { x, y }; }
  return { x: Math.max(160, Math.min(WORLD_W - 160, x)), y: Math.max(180, Math.min(WORLD_H - 160, y)) };
}
// a lane: a straight line across the world, parallel to and beside a point (never through it)
function clipLine(px, py, ux, uy) {
  let t0 = -1e9, t1 = 1e9; const lim = [[px, ux, 40, WORLD_W - 40], [py, uy, 60, WORLD_H - 40]];
  for (const [p, u, lo, hi] of lim) { if (Math.abs(u) < 1e-6) continue; let a = (lo - p) / u, b = (hi - p) / u; if (a > b) { const s = a; a = b; b = s; } t0 = Math.max(t0, a); t1 = Math.min(t1, b); }
  return { ax: px + ux * t0, ay: py + uy * t0, len: Math.max(0, t1 - t0) };
}
function pickLane(t, off0, off1) {
  const a = Math.random() * TAU, ux = Math.cos(a), uy = Math.sin(a), side = Math.random() < 0.5 ? -1 : 1, off = off0 + Math.random() * (off1 - off0);
  const cx = player.x - uy * off * side, cy = player.y + ux * off * side, c = clipLine(cx, cy, ux, uy);
  t.ax = c.ax; t.ay = c.ay; t.ux = ux; t.uy = uy; t.len = c.len;
}
function laneAt(t, x, y) { const dx = x - t.ax, dy = y - t.ay; return { s: dx * t.ux + dy * t.uy, d: Math.abs(dx * t.uy - dy * t.ux) }; }

// ---- spawning ----
function spawnTrap(k, x, y, o) {
  const t = Object.assign({ k, x, y, roam: TRAP_KINDS[k].roam, st: 'idle', t: 0, hit: new Map() }, o || {});
  if (k === 'wheel') { t.a = Math.random() * TAU; t.dir = Math.random() < 0.5 ? -1 : 1; t.st = 'lit'; t.t = 7 + Math.random() * 3; }
  if (k === 'burrow') { t.st = 'rise'; t.t = 0.9; }
  floorTraps.push(t); return t;
}
function floorPlan(w) { // the Pit's floor for wave w
  clearFloor(); if (!pitRun) return;
  const rng = pitRng(pitHash(pitRun, w, 'trap'));
  for (const k of FLOOR_ORDER) {
    const n = floorCount(k, w);
    for (let i = 0; i < n; i++) {
      const p = floorSpot(rng, k === 'wheel' ? 320 : 260), t = spawnTrap(k, p.x, p.y);
      if (k === 'burrow') { t.st = 'wait'; t.t = 0.6 + i * 0.9 + rng() * 0.8; }
      else if (k === 'sink') { t.t = 2 + i * 3 + rng() * 2; t.pick = i % 2; }
      else if (k === 'lava') { t.t = 4 + i * 6 + rng() * 2; }
      else if (k === 'boulder') { t.t = 3 + i * 3 + rng() * 2; }
    }
  }
  const joined = FLOOR_ORDER.find(k => FLOOR_JOIN[k] === w && w > 1);
  if (joined) { const d = TRAP_KINDS[joined]; bannerSub = (bannerSub && /^CURSE/.test(bannerSub) ? bannerSub + '  ·  ' : '') + 'THE FLOOR STIRS · ' + d.name + ' · ' + d.desc; sfx('quake'); shake = Math.max(shake, 8); }
}

// ---- hurting things ----
function floorFoeOk(e) { return !e.flying && !e.dead && e.type !== 'herald'; }
function heavyTrapFoe(e) { return e.type === 'dragon' || e.type === 'rare' || e.rare || e.nemesis; }
function setAlight(ent, secs) { // set a hero or ally on fire (refreshes, never shortens)
  if (ent === player) { if (!(player.burnT > 0)) { flash('#ff7a1a', 0.3); sfx('fire'); addFloatText(player.x, player.y - 70, 'BURNING!', '#ff922b', 20); } player.burnT = Math.max(player.burnT || 0, secs); }
  else ent.burnT = Math.max(ent.burnT || 0, secs);
}
function trapHurtPlayer(t, dmg, fx, fy) {
  if (state !== 'play') return false;
  const hp = player.hp; floorBlame = { k: t.k, n: TRAP_KINDS[t.k].name };
  try { damagePlayer(dmg, fx, fy, true); } finally { floorBlame = null; }
  return player.hp < hp || state !== 'play';
}
function trapHurtFoe(e, t, dmg, ang, kb) { e._trapT = time; return damageEnemy(e, dmg, ang, kb, true, false, t); }
function trapKillFoe(e, t) { e._trapT = time; e.barrier = 0; return damageEnemy(e, e.hp + 99999, 0, 0, true, false, t); }
function cool(t, ent, gap) { const last = t.hit.get(ent); if (last != null && time - last < gap) return false; t.hit.set(ent, time); return true; }
function eachComp(f) { if (typeof companions !== 'undefined') for (const c of companions) if (!c.down) f(c); }

// ---- the five traps ----
function stepBurrow(t, dt) {
  t.t -= dt;
  if (t.st === 'wait') { if (t.t <= 0) { t.st = 'rise'; t.t = 0.9; } return; }
  if (t.st === 'rise') { if (Math.random() < dt * 14) spawnBurst(t.x + rand(-26, 26), t.y + rand(-14, 14), '#7a5a3a', 1, 'dot'); if (t.t <= 0) { t.st = 'stab'; t.t = 0.5; t.hit.clear(); sfx('block', t.x, t.y); spawnBurst(t.x, t.y - 6, '#cfc6b8', 10, 'dot'); } return; }
  if (t.st === 'stab') {
    const dmg = floorDmg();
    forEachEnemy(e => { if (floorFoeOk(e) && gDist(e.x, e.y, t.x, t.y) < 34 + e.r * 0.5 && cool(t, e, 9)) trapHurtFoe(e, t, 22 + wave * 2, Math.atan2(e.y - t.y, e.x - t.x), 60); });
    if (gDist(player.x, player.y, t.x, t.y) < 40 && !t.hit.has(player) && trapHurtPlayer(t, dmg, t.x, t.y - 30)) t.hit.set(player, time);
    eachComp(c => { if (gDist(c.x, c.y, t.x, t.y) < 38 && cool(t, c, 9)) damageComp(c, Math.round(dmg * 0.6), t.x, t.y - 30); });
    if (t.t <= 0) { t.st = 'sink'; t.t = 0.35; }
    return;
  }
  if (t.st === 'sink') { if (t.t <= 0) { const p = nearHero(200, 380); t.tx = p.x; t.ty = p.y; t.fx = t.x; t.fy = t.y; t.st = 'tunnel'; } return; }
  if (t.st === 'tunnel') { // a ridge of soil runs under the floor to the new spot
    const dx = t.tx - t.x, dy = t.ty - t.y, d = Math.hypot(dx, dy), s = 170 * dt;
    if (Math.random() < dt * 20) spawnBurst(t.x + rand(-6, 6), t.y, '#6b4f33', 1, 'dot');
    if (d <= s) { t.x = t.tx; t.y = t.ty; t.st = 'rise'; t.t = 0.9; } else { t.x += dx / d * s; t.y += dy / d * s; }
  }
}
function stepWheel(t, dt) {
  t.t -= dt; t.L = Math.min(230, 150 + 8 * Math.max(0, wave - 2));
  if (t.st === 'lit') {
    t.a += t.dir * 0.7 * dt; if (t.t <= 0) { t.st = 'gutter'; t.t = 1.2; sfx('fire', t.x, t.y); }
    const dmg = floorDmg();
    for (let arm = 0; arm < 2; arm++) {
      const a = t.a + arm * Math.PI;
      const ca = Math.cos(a), sa = Math.sin(a), onArm = (x, y, pad) => { const dx = x - t.x, dy = (y - t.y) / 0.72, s = Math.max(WHEEL_R + 4, Math.min(t.L, dx * ca + dy * sa)); return Math.hypot(dx - ca * s, dy - sa * s) < 20 + pad; };
      const tang = a + t.dir * Math.PI / 2;
      forEachEnemy(e => { if (floorFoeOk(e) && onArm(e.x, e.y, e.r * 0.5) && cool(t, e, 0.6)) trapHurtFoe(e, t, 18 + wave * 2, tang, 200); });
      if (onArm(player.x, player.y, 6) && !(t.hit.has(player) && time - t.hit.get(player) < 0.6)) { if (trapHurtPlayer(t, dmg, t.x + Math.cos(tang + Math.PI) * 30, t.y + Math.sin(tang + Math.PI) * 30)) { t.hit.set(player, time); setAlight(player, LAVA_BURN); } }
      eachComp(c => { if (onArm(c.x, c.y, 4) && cool(t, c, 0.6)) { damageComp(c, Math.round(dmg * 0.6), t.x, t.y); c.burnT = LAVA_BURN; } });
    }
  } else if (t.st === 'gutter') { // the safe gap: embers only, then it turns the other way
    if (t.t <= 0) { t.st = 'lit'; t.litAt = time; t.dir = -t.dir; t.t = 7 + Math.random() * 3; sfx('fire', t.x, t.y); }
  }
}
function stepSink(t, dt) {
  t.t -= dt;
  if (t.st === 'idle') {
    if (t.t > 0) return;
    let p = null;
    if (t.pick) { let best = 0; forEachEnemy(e => { if (!floorFoeOk(e) || heavyTrapFoe(e)) return; let n = 0; forEachEnemy(o => { if (Math.hypot(o.x - e.x, o.y - e.y) < 120) n++; }); if (n > best && floorSpotOk(e.x, e.y, 90)) { best = n; p = { x: e.x, y: e.y }; } }); }
    if (!p) p = nearHero(70, 170);
    t.pick = 1 - (t.pick || 0); t.x = p.x; t.y = p.y; t.st = 'crack'; t.t = 1.6; sfx('quake', t.x, t.y); return;
  }
  if (t.st === 'crack') { if (Math.random() < dt * 16) spawnBurst(t.x + rand(-50, 50), t.y + rand(-30, 30), '#5a4632', 1, 'dot'); if (t.t <= 0) { t.st = 'open'; t.t = 5; t.hit.clear(); sfx('boom', t.x, t.y); shake = Math.max(shake, 7); spawnSmoke(t.x, t.y, 8); } return; }
  if (t.st === 'open') {
    const R = SINK_R, lip = (ent, pad) => { const a = Math.atan2(ent.y - t.y, ent.x - t.x) || Math.random() * TAU; ent.x = t.x + Math.cos(a) * (R + pad); ent.y = t.y + Math.sin(a) * (R + pad) * 0.72; };
    forEachEnemy(e => {
      if (!floorFoeOk(e) || gDist(e.x, e.y, t.x, t.y) > R * 0.85) return;
      if (heavyTrapFoe(e)) { lip(e, e.r + 6); return; }
      const ex = e.x, ey = e.y; trapKillFoe(e, t);
      if (!enemies.includes(e)) { const c = corpses[corpses.length - 1]; if (c && c.x === ex && c.y === ey) corpses.pop(); fallers.push({ s: e, x: ex, y: ey, t: 0 }); }
    });
    if (gDist(player.x, player.y, t.x, t.y) < R * 0.8) { if (player.invuln <= 0 && !t.hit.has(player)) { t.hit.set(player, time); trapHurtPlayer(t, Math.round(player.maxHp * 0.18), t.x, t.y); } if (state === 'play') lip(player, 22); }
    eachComp(c => { if (gDist(c.x, c.y, t.x, t.y) < R * 0.8) { damageComp(c, Math.round(c.maxHp * 0.18), t.x, t.y); lip(c, 22); } });
    if (t.t <= 0) { t.st = 'fill'; t.t = 1; }
    return;
  }
  if (t.st === 'fill' && t.t <= 0) { t.st = 'idle'; t.t = 2 + Math.random() * 2.5; }
}
var fallers = []; // foes tumbling into a sinkhole (drawn shrinking into the dark)
function stepLava(t, dt) {
  t.t -= dt;
  if (t.st === 'idle') { if (t.t <= 0) { pickLane(t, LAVA_HW + 50, LAVA_HW + 190); t.st = 'warn'; t.t = LAVA_WARN; t.hit.clear(); sfx('quake', player.x, player.y); } return; }
  if (t.st === 'warn') {
    if (Math.random() < dt * 30) { const s = Math.random() * t.len; spawnBurst(t.ax + t.ux * s + rand(-30, 30) * t.uy, t.ay + t.uy * s - rand(-30, 30) * t.ux, '#ff8c2a', 1, 'ember'); }
    if (t.t <= 0) { t.st = 'wash'; t.f = 0; sfx('fire'); sfx('boom', t.ax, t.ay); shake = Math.max(shake, 6); }
    return;
  }
  if (t.st === 'wash') {
    t.f += LAVA_SPD * dt; const lo = t.f - LAVA_SPD * LAVA_HOT;
    if (Math.random() < dt * 50) { const s = Math.min(t.f, t.len); spawnBurst(t.ax + t.ux * s, t.ay + t.uy * s - 10, '#ffb347', 2, 'ember'); }
    const molten = (x, y, pad) => { const l = laneAt(t, x, y); return l.d < LAVA_HW + pad && l.s <= t.f && l.s >= lo && l.s >= 0 && l.s <= t.len; };
    forEachEnemy(e => {
      if (!floorFoeOk(e) || e.type === 'dragon' || t.hit.has(e) || !molten(e.x, e.y, e.r * 0.5)) return;
      t.hit.set(e, time);
      if (heavyTrapFoe(e)) trapHurtFoe(e, t, Math.ceil(e.maxHp / 2), Math.atan2(t.uy, t.ux), 120); else trapKillFoe(e, t);
      spawnBurst(e.x, e.y - 16, '#ff7a1a', 10, 'ember');
    });
    if (!t.hit.has(player) && molten(player.x, player.y, 8)) {
      const sh = player.shieldT; player.shieldT = 0; lavaBlow = Math.ceil(player.maxHp / 2);
      let hurt = false; try { hurt = trapHurtPlayer(t, lavaBlow, player.x - t.uy * 30, player.y + t.ux * 30); } finally { lavaBlow = 0; player.shieldT = sh; }
      if (hurt) { t.hit.set(player, time); player.burnT = LAVA_BURN; flash('#ff7a1a', 0.45); sfx('fire'); addFloatText(player.x, player.y - 70, 'BURNING!', '#ff922b', 20); }
    }
    eachComp(c => { if (!t.hit.has(c) && molten(c.x, c.y, 4)) { t.hit.set(c, time); damageComp(c, Math.ceil(c.maxHp / 2), c.x - t.uy * 30, c.y + t.ux * 30); c.burnT = LAVA_BURN; } });
    if (lo > t.len) { t.st = 'crust'; t.t = LAVA_CRUST; }
    return;
  }
  if (t.st === 'crust' && t.t <= 0) { t.st = 'idle'; t.t = (wave >= 10 ? 10 : 14) - LAVA_WARN - LAVA_CRUST - t.len / LAVA_SPD + Math.random() * 2; }
}
function stepBoulder(t, dt) {
  t.t -= dt;
  if (t.st === 'idle') { if (t.t <= 0) { pickLane(t, 40, 200); t.st = 'warn'; t.t = BOULDER_WARN; t.hit.clear(); sfx('quake', t.ax, t.ay); } return; }
  if (t.st === 'warn') { if (t.t <= 0) { t.st = 'roll'; t.f = 0; t.spin = 0; t.wallT = 0; sfx('timber', t.ax, t.ay); } return; }
  if (t.st === 'roll') {
    t.f += BOULDER_SPD * dt; t.spin += BOULDER_SPD * dt / BOULDER_R; t.wallT -= dt;
    const bx = t.ax + t.ux * t.f, by = t.ay + t.uy * t.f; t.bx = bx; t.by = by;
    if (Math.random() < dt * 30) spawnBurst(bx, by + 6, '#8a7a66', 1, 'dot');
    if (t.wallT <= 0) { t.wallT = 0.15; blastWalls(bx, by, BOULDER_R + 6, 60); }
    const away = (x, y) => { const sd = (x - t.ax) * t.uy - (y - t.ay) * t.ux >= 0 ? 1 : -1; return Math.atan2(t.uy - sd * t.ux * 0.9, t.ux + sd * t.uy * 0.9); };
    forEachEnemy(e => { if (floorFoeOk(e) && !t.hit.has(e) && gDist(e.x, e.y, bx, by) < BOULDER_R + e.r * 0.6) { t.hit.set(e, time); trapHurtFoe(e, t, 30 + wave * 3, away(e.x, e.y), e.type === 'dragon' ? 0 : 560); } });
    if (!t.hit.has(player) && gDist(player.x, player.y, bx, by) < BOULDER_R + 12) { if (trapHurtPlayer(t, Math.round(floorDmg() * 1.4), bx, by)) { t.hit.set(player, time); const a = away(player.x, player.y); player.vx += Math.cos(a) * 420; player.vy += Math.sin(a) * 420; shake = Math.max(shake, 12); } }
    eachComp(c => { if (!t.hit.has(c) && gDist(c.x, c.y, bx, by) < BOULDER_R + 10) { t.hit.set(c, time); damageComp(c, floorDmg(), bx, by); } });
    if (t.f > t.len) { t.st = 'idle'; t.t = 3.5 + Math.random() * 3; spawnBurst(bx, by, '#8a7a66', 14, 'dot'); sfx('boom', bx, by); }
  }
}
const TRAP_STEP = { burrow: stepBurrow, wheel: stepWheel, sink: stepSink, lava: stepLava, boulder: stepBoulder };
function stepFloor(dt) {
  for (const t of floorTraps.slice()) { TRAP_STEP[t.k](t, dt); if (state !== 'play') return; }
  if (player.burnT > 0) { player.burnT -= dt; player.burnTick = (player.burnTick || 0) - dt; if (player.burnTick <= 0 && state === 'play') { player.burnTick = 0.5; const sv = [player.vx, player.vy, shake, player.invuln], sh = player.shieldT; player.shieldT = 0; floorBlame = { k: 'burn', n: 'Fire' }; try { damagePlayer(Math.max(1, Math.round(player.maxHp * 0.02)), player.x, player.y, true); } finally { floorBlame = null; player.shieldT = sh; } if (state === 'play') { player.vx = sv[0]; player.vy = sv[1]; shake = sv[2]; player.invuln = sv[3]; } /* a burn is a sting, not a shove */ } if (Math.random() < dt * 24) spawnBurst(player.x + rand(-10, 10), player.y - rand(10, 40), Math.random() < 0.5 ? '#ff922b' : '#ffd43b', 1, 'ember'); if (Math.random() < dt * 6) spawnSmoke(player.x, player.y - 40, 1); }
  eachComp(c => { if (c.burnT > 0) { c.burnT -= dt; if (Math.random() < dt * 14) spawnBurst(c.x + rand(-8, 8), c.y - rand(10, 34), '#ff922b', 1, 'ember'); } });
  for (let i = fallers.length - 1; i >= 0; i--) { fallers[i].t += dt; if (fallers[i].t > 0.7) fallers.splice(i, 1); }
}

// ---- hooks into the game ----
stepSimulation = (function (orig) { return function (dt) { const r = orig.apply(this, arguments); if (state === 'play' && floorTraps.length) stepFloor(dt); else if (player && player.burnT > 0 && state === 'play') stepFloor(dt); return r; }; })(stepSimulation);
startWave = (function (orig) { return function (w) { fallers = []; if (player) player.burnT = 0; const r = orig.apply(this, arguments); floorPlan(w); return r; }; })(startWave);
resetGame = (function (orig) { return function () { clearFloor(); floorKills = 0; fallers = []; const r = orig.apply(this, arguments); player.burnT = 0; return r; }; })(resetGame);
masteryMitigate = (function (orig) { return function (dmg) { return lavaBlow ? lavaBlow : orig.apply(this, arguments); }; })(masteryMitigate);
blameHit = (function (orig) { return function () { return floorBlame ? { k: floorBlame.k, n: floorBlame.n, e: null } : orig.apply(this, arguments); }; })(blameHit);
killEnemy = (function (orig) {
  return function (e) {
    const had = enemies.indexOf(e) !== -1, r = orig.apply(this, arguments);
    if (had && e._trapT != null && time - e._trapT < 0.3) { floorKills++; addFloatText(e.x, e.y - 58, 'TO THE FLOOR', '#ffb347', 15); }
    return r;
  };
})(killEnemy);
pushOutOfHouses = (function (orig) {
  return function (ent, radius) {
    orig.apply(this, arguments);
    for (const t of floorTraps) if (t.k === 'wheel') { const dx = ent.x - t.x, dy = (ent.y - t.y) / 0.72, d = Math.hypot(dx, dy), m = WHEEL_R + (radius || 12); if (d < m && d > 0.001) { ent.x = t.x + dx / d * m; ent.y = t.y + dy / d * m * 0.72; } }
  };
})(pushOutOfHouses);
// the record and the share card count foes sent to the floor
pitRecord = (function (orig) { return function () { const r = orig.apply(this, arguments); if (r && meta.daily) { meta.daily.f = floorKills; saveMeta(); } return r; }; })(pitRecord);
pitResultText = (function (orig) {
  return function (r) {
    const s = orig.apply(this, arguments), rr = r || pitBestToday();
    if (!s || !rr || !(rr.f > 0)) return s;
    const ls = s.split('\n'); ls.splice(2, 0, '🪤 ' + rr.f + ' foe' + (rr.f > 1 ? 's' : '') + ' to the floor'); return ls.join('\n');
  };
})(pitResultText);
loadCode = (function (orig) {
  return function (str) {
    const ok = orig.apply(this, arguments); if (!ok) return ok;
    try { const o = JSON.parse(atob((str || '').trim())), dl = o && o.m && o.m.daily; if (dl && meta.daily && 'f' in dl) { meta.daily.f = Math.max(0, Math.min(99999, Math.floor(Number(dl.f)) || 0)); saveMeta(); } } catch (e) {}
    return ok;
  };
})(loadCode);
renderGameOver = (function (orig) {
  return function () {
    const r = orig.apply(this, arguments);
    if (pitRun && floorKills) { const el = $('gameover-stats'); if (el) el.textContent = (el.textContent ? el.textContent + ' • ' : '') + '🪤 ' + floorKills + ' to the floor'; }
    return r;
  };
})(renderGameOver);
// the descent card names the living floor
pitPanelHtml = (function (orig) {
  return function () {
    const s = orig.apply(this, arguments);
    const rows = FLOOR_ORDER.map(k => { const d = TRAP_KINDS[k]; return `<li><i>W${FLOOR_JOIN[k]}</i><b>${d.icon} ${d.name}</b><span>${d.desc}</span><u class="${d.roam ? 'rm' : 'st'}">${d.roam ? 'ROAMS' : 'STAYS'}</u></li>`; }).join('');
    const strip = `<div class="pit-floor"><div class="pl-h"><span>THE LIVING FLOOR</span><em>traps that roam, traps that stay</em></div><ol>${rows}</ol></div>`;
    const i = s.indexOf('<div class="pit-rules">'); return i < 0 ? s + strip : s.slice(0, i) + strip + s.slice(i);
  };
})(pitPanelHtml);

// ---- drawing ----
function laneQuad(t, s0, s1, hw) { const nx = -t.uy * hw, ny = t.ux * hw, x0 = t.ax + t.ux * s0, y0 = t.ay + t.uy * s0, x1 = t.ax + t.ux * s1, y1 = t.ay + t.uy * s1; ctx.beginPath(); ctx.moveTo(x0 + nx, y0 + ny); ctx.lineTo(x1 + nx, y1 + ny); ctx.lineTo(x1 - nx, y1 - ny); ctx.lineTo(x0 - nx, y0 - ny); ctx.closePath(); }
function drawBurrowGround(t) {
  if (t.st === 'tunnel') { // a soil ridge running under the floor
    const dx = t.tx - t.fx, dy = t.ty - t.fy, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, back = Math.min(70, Math.hypot(t.x - t.fx, t.y - t.fy));
    ctx.strokeStyle = 'rgba(70,48,28,0.55)'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(t.x - ux * back, t.y - uy * back); ctx.lineTo(t.x, t.y); ctx.stroke();
    ctx.fillStyle = '#6b4f33'; ctx.beginPath(); ctx.ellipse(t.x, t.y, 14, 9, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#8a6a48'; ctx.beginPath(); ctx.ellipse(t.x - 2, t.y - 3, 9, 5, 0, 0, TAU); ctx.fill();
    return;
  }
  if (t.st === 'wait') return;
  const k = t.st === 'rise' ? 1 - t.t / 0.9 : 1, R = 34 * (t.st === 'rise' ? 0.5 + 0.5 * k : 1);
  ctx.fillStyle = 'rgba(40,28,18,0.55)'; ctx.beginPath(); ctx.ellipse(t.x, t.y, R, R * 0.72, 0, 0, TAU); ctx.fill();
  if (t.st === 'rise') {
    ctx.strokeStyle = `rgba(255,90,60,${0.35 + 0.55 * (Math.floor(time * 12) % 2)})`; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(t.x, t.y, 34, 24.5, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(20,12,6,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.3; ctx.moveTo(t.x, t.y); ctx.lineTo(t.x + Math.cos(a) * R * 0.9, t.y + Math.sin(a) * R * 0.65); } ctx.stroke();
  }
}
function drawBurrowSpikes(t) {
  if (t.st !== 'stab' && t.st !== 'sink') return;
  const h = t.st === 'stab' ? Math.min(1, (0.5 - t.t) / 0.08) : Math.max(0, t.t / 0.35);
  for (let s = -1; s <= 1; s++) for (let r = -1; r <= 1; r++) {
    const x = t.x + s * 14 + r * 3, y = t.y + r * 10, L = (18 + ((s + r) & 1) * 6) * h;
    ctx.fillStyle = '#9aa3ab'; ctx.beginPath(); ctx.moveTo(x - 4.5, y); ctx.lineTo(x, y - L); ctx.lineTo(x + 4.5, y); ctx.fill();
    ctx.fillStyle = '#eef1f4'; ctx.beginPath(); ctx.moveTo(x - 1.5, y); ctx.lineTo(x, y - L); ctx.lineTo(x + 2, y); ctx.fill();
  }
}
function drawWheelGround(t) {
  const L = t.L || 150; ctx.strokeStyle = 'rgba(60,30,10,0.35)'; ctx.lineWidth = 2; ctx.setLineDash([6, 8]); ctx.beginPath(); ctx.ellipse(t.x, t.y, L, L * 0.72, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(30,18,10,0.3)'; ctx.beginPath(); ctx.ellipse(t.x, t.y, L, L * 0.72, 0, 0, TAU); ctx.fill();
}
function flameTongues(x, y, sc, k, seed) { // the campfire's flame: three solid tongues and a white-hot core, scaled
  const tongues = [[-7, 0.8, '#ff6b2b'], [6, 0.85, '#ff922b'], [0, 1.15, '#ffd43b']];
  for (const [ox, f, col] of tongues) {
    const fh = (24 + 6 * Math.sin(time * 17 + ox + seed)) * f * sc * k, fw = 9 * f * sc * (0.7 + 0.3 * k), cx = x + ox * sc;
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(cx - fw, y - 2 * sc);
    ctx.quadraticCurveTo(cx - fw * 0.8, y - fh * 0.6, cx + Math.sin(time * 9 + ox + seed) * 3 * sc, y - fh);
    ctx.quadraticCurveTo(cx + fw * 0.8, y - fh * 0.6, cx + fw, y - 2 * sc); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#fff3bf'; ctx.beginPath(); ctx.ellipse(x, y - 6 * sc, 4 * sc * k, 7 * sc * k, 0, 0, TAU); ctx.fill();
}
function drawWheelFire(t) {
  const L = t.L || 150, lit = t.st === 'lit', ign = lit ? Math.min(1, (time - (t.litAt == null ? -9 : t.litAt)) * 3) : 0;
  ctx.save();
  for (let arm = 0; arm < 2; arm++) {
    const a = t.a + arm * Math.PI, ex = Math.cos(a), ey = Math.sin(a) * 0.72;
    if (!lit) { ctx.globalCompositeOperation = 'lighter'; for (let i = 1; i < 6; i++) drawGlow(t.x + ex * L * i / 6, t.y + ey * L * i / 6 - 8, 10, '#ff6a1a', 0.25 + 0.15 * Math.sin(time * 20 + i)); ctx.globalCompositeOperation = 'source-over'; continue; }
    for (let i = 1; i <= 10; i++) { // a line of campfires: glow under, solid flames over
      const s = WHEEL_R + (L - WHEEL_R) * i / 10, px = t.x + ex * s, py = t.y + ey * s;
      ctx.globalAlpha = ign; drawGlow(px, py - 14, 38 + 5 * Math.sin(time * 13 + i), '#ff922b', 0.5);
    }
    for (let i = 10; i >= 1; i--) {
      const s = WHEEL_R + (L - WHEEL_R) * i / 10, px = t.x + ex * s, py = t.y + ey * s;
      ctx.globalAlpha = ign; flameTongues(px, py, 1.3, 1, i * 1.9 + arm * 3);
      if (Math.random() < 0.05 && particles.length < MAXP) particles.push({ x: px + rand(-8, 8), y: py - 18, vx: rand(-12, 12), vy: rand(-80, -40), life: 0.7, maxLife: 0.7, color: Math.random() < 0.5 ? '#ffa94d' : '#ffd43b', size: rand(2, 4), kind: 'ember', g: -10 });
    }
  }
  ctx.restore();
}
function drawWheel(t) { // the brazier pillar, depth-sorted
  ctx.save(); ctx.translate(t.x, t.y);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(0, 4, 28, 12, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#4b4b52'; ctx.fillRect(-16, -46, 32, 48); ctx.fillStyle = '#6a6a73'; ctx.fillRect(-16, -46, 10, 48);
  ctx.strokeStyle = '#2a2a2f'; ctx.lineWidth = 2; ctx.strokeRect(-16, -46, 32, 48); ctx.beginPath(); ctx.moveTo(-16, -22); ctx.lineTo(16, -22); ctx.stroke();
  ctx.fillStyle = '#3a2a22'; ctx.beginPath(); ctx.ellipse(0, -48, 24, 9, 0, 0, TAU); ctx.fill();
  const lit = t.st === 'lit';
  drawGlow(0, -54, lit ? 60 : 24, '#ff922b', lit ? 0.65 : 0.35);
  flameTongues(0, -48, lit ? 1.5 : 0.8, 1, 0);
  ctx.restore();
  drawWheelFire(t);
}
function drawSinkGround(t) {
  if (t.st === 'idle') return;
  const R = SINK_R;
  if (t.st === 'crack') {
    const k = 1 - t.t / 1.6; ctx.strokeStyle = 'rgba(20,12,6,0.8)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.beginPath();
    for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + 0.2; ctx.moveTo(t.x, t.y); ctx.lineTo(t.x + Math.cos(a) * R * k, t.y + Math.sin(a) * R * k * 0.72); ctx.lineTo(t.x + Math.cos(a + 0.25) * R * k * 1.05, t.y + Math.sin(a + 0.25) * R * k * 0.76); }
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,120,60,${0.4 + 0.5 * (Math.floor(time * 10) % 2)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(t.x, t.y, R, R * 0.72, 0, 0, TAU); ctx.stroke();
    return;
  }
  const k = t.st === 'fill' ? Math.max(0, t.t) : Math.min(1, (5 - t.t) / 0.15);
  ctx.fillStyle = '#4a3826'; ctx.beginPath(); ctx.ellipse(t.x, t.y, R * 1.1 * k, R * 0.8 * k, 0, 0, TAU); ctx.fill();
  const g = ctx.createRadialGradient(t.x, t.y + 6, 2, t.x, t.y, R * k + 1); g.addColorStop(0, '#000'); g.addColorStop(0.75, '#07050a'); g.addColorStop(1, '#2a1e14');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(t.x, t.y, R * k, R * 0.72 * k, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(140,110,80,0.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(t.x, t.y, R * k, R * 0.72 * k, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
}
function drawFallers() {
  for (const f of fallers) {
    const k = f.t / 0.7; ctx.save(); ctx.translate(f.x, f.y + 20 * k); ctx.scale(1 - k * 0.8, 1 - k * 0.8); ctx.globalAlpha = 1 - k;
    const s = Object.assign({}, f.s, { x: 0, y: 0, hitFlash: 0, windup: 0 }); try { drawHumanoid(s, false); } catch (e) {}
    ctx.restore();
  }
}
function drawLavaGround(t) {
  if (t.st === 'idle') return;
  if (t.st === 'warn') {
    const k = 1 - t.t / LAVA_WARN, p = 0.5 + 0.5 * Math.sin(time * (8 + 14 * k));
    ctx.fillStyle = `rgba(255,${110 - 40 * k | 0},30,${0.22 + 0.3 * k + 0.12 * p})`; laneQuad(t, 0, t.len, LAVA_HW); ctx.fill();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,90,20,${0.1 + 0.2 * k * p})`; laneQuad(t, 0, t.len, LAVA_HW * 0.55); ctx.fill(); ctx.restore();
    ctx.strokeStyle = `rgba(255,170,70,${0.65 + 0.35 * p})`; ctx.lineWidth = 3.5; ctx.setLineDash([14, 10]); ctx.lineDashOffset = -time * 60;
    laneQuad(t, 0, t.len, LAVA_HW); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(255,190,90,${0.3 + 0.6 * k})`; ctx.lineWidth = 2;
    ctx.beginPath(); for (let s = 20; s < t.len; s += 55) { const w = Math.sin(s * 0.13) * LAVA_HW * 0.5; ctx.moveTo(t.ax + t.ux * s - t.uy * w, t.ay + t.uy * s + t.ux * w); ctx.lineTo(t.ax + t.ux * (s + 30) + t.uy * w * 0.6, t.ay + t.uy * (s + 30) - t.ux * w * 0.6); } ctx.stroke(); ctx.restore();
    return;
  }
  if (t.st === 'wash') {
    const f = Math.min(t.f, t.len), lo = Math.max(0, t.f - LAVA_SPD * LAVA_HOT);
    if (lo > 0) { ctx.fillStyle = 'rgba(40,20,14,0.75)'; laneQuad(t, 0, Math.min(lo, t.len), LAVA_HW); ctx.fill(); }
    if (f > lo) {
      const g = ctx.createLinearGradient(t.ax + t.ux * lo, t.ay + t.uy * lo, t.ax + t.ux * f, t.ay + t.uy * f); g.addColorStop(0, '#8a1e08'); g.addColorStop(0.6, '#ff6a1a'); g.addColorStop(1, '#ffe08a');
      ctx.fillStyle = g; laneQuad(t, lo, f, LAVA_HW); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let s = lo; s < f; s += 34) drawGlow(t.ax + t.ux * s, t.ay + t.uy * s, 56, '#ff7a1a', 0.35); ctx.restore();
      if (t.f < t.len) { ctx.fillStyle = '#fff1c2'; ctx.beginPath(); ctx.ellipse(t.ax + t.ux * f, t.ay + t.uy * f, 12, LAVA_HW, Math.atan2(t.uy, t.ux), 0, TAU); ctx.fill(); }
    }
    return;
  }
  if (t.st === 'crust') { ctx.fillStyle = `rgba(40,20,14,${0.75 * t.t / LAVA_CRUST})`; laneQuad(t, 0, t.len, LAVA_HW); ctx.fill(); ctx.strokeStyle = `rgba(255,90,30,${0.35 * t.t / LAVA_CRUST})`; ctx.lineWidth = 1.5; laneQuad(t, 0, t.len, LAVA_HW * 0.4); ctx.stroke(); }
}
function drawBoulderGround(t) {
  if (t.st !== 'warn' && t.st !== 'roll') return;
  const p = 0.5 + 0.5 * Math.sin(time * 14), a = Math.atan2(t.uy, t.ux), s0 = t.st === 'roll' ? t.f : 0;
  ctx.fillStyle = `rgba(200,40,30,${t.st === 'warn' ? 0.12 + 0.1 * p : 0.08})`; laneQuad(t, s0, t.len, BOULDER_R + 6); ctx.fill();
  ctx.strokeStyle = `rgba(255,70,50,${0.45 + 0.45 * p})`; ctx.lineWidth = 3;
  for (let s = s0 + ((time * 160) % 60); s < t.len; s += 60) { const x = t.ax + t.ux * s, y = t.ay + t.uy * s; ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(-8, -12); ctx.lineTo(4, 0); ctx.lineTo(-8, 12); ctx.stroke(); ctx.restore(); }
}
function drawBoulder(t) {
  ctx.save(); ctx.translate(t.bx, t.by);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(0, 6, BOULDER_R, 12, 0, 0, TAU); ctx.fill();
  ctx.translate(0, -BOULDER_R + 4);
  const g = ctx.createRadialGradient(-10, -12, 4, 0, 0, BOULDER_R); g.addColorStop(0, '#b3a894'); g.addColorStop(0.6, '#7d7262'); g.addColorStop(1, '#4a4238');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, BOULDER_R, 0, TAU); ctx.fill();
  ctx.rotate(t.spin * (t.ux >= 0 ? 1 : -1)); ctx.strokeStyle = 'rgba(40,34,28,0.7)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-BOULDER_R * 0.7, -4); ctx.lineTo(-4, 2); ctx.lineTo(BOULDER_R * 0.6, -10); ctx.moveTo(-6, BOULDER_R * 0.6); ctx.lineTo(4, 10); ctx.stroke();
  ctx.restore();
}
function drawBurning(ent) { // the campfire's flames licking up the body
  const k = Math.min(1, ent.burnT / 0.6);
  ctx.save(); ctx.globalAlpha = k;
  drawGlow(ent.x, ent.y - 26, 56 + 6 * Math.sin(time * 13), '#ff922b', 0.55);
  const sp = [[-10, 2, 0.95, 1], [10, 0, 0.95, 2], [0, -14, 1.1, 3], [-7, -32, 0.8, 4], [8, -30, 0.8, 5]];
  for (const [ox, oy, sc, sd] of sp) flameTongues(ent.x + ox, ent.y + oy, sc, 1, sd);
  ctx.restore();
}
drawArtsGround = (function (orig) {
  return function () {
    orig.apply(this, arguments);
    for (const t of floorTraps) { try { if (t.k === 'burrow') drawBurrowGround(t); else if (t.k === 'wheel') drawWheelGround(t); else if (t.k === 'sink') drawSinkGround(t); else if (t.k === 'lava') drawLavaGround(t); else if (t.k === 'boulder') drawBoulderGround(t); } catch (e) {} }
    if (fallers.length) drawFallers();
  };
})(drawArtsGround);
worldDraw.push(function () {
  if (!floorTraps.length) return [];
  const out = [];
  for (const t of floorTraps) {
    if (t.k === 'wheel') out.push({ y: t.y, f: () => drawWheel(t) });
    else if (t.k === 'burrow' && (t.st === 'stab' || t.st === 'sink')) out.push({ y: t.y - 1, f: () => drawBurrowSpikes(t) });
    else if (t.k === 'boulder' && t.st === 'roll') out.push({ y: t.by, f: () => drawBoulder(t) });
  }
  return out;
});
drawRider = (function (orig) {
  return function (ent) { const r = orig.apply(this, arguments); if (ent && ent.burnT > 0 && state !== 'title') drawBurning(ent); return r; };
})(drawRider);
artsLights = (function (orig) {
  return function (add) {
    orig.apply(this, arguments);
    for (const t of floorTraps) {
      if (t.k === 'wheel') add(t.x, t.y, t.st === 'lit' ? (t.L || 150) * 1.4 : 90, t.st === 'lit' ? 0.9 : 0.4);
      else if (t.k === 'lava' && t.st === 'wash') { const lo = Math.max(0, t.f - LAVA_SPD * LAVA_HOT), hi = Math.min(t.f, t.len); for (let s = lo; s < hi; s += 120) add(t.ax + t.ux * s, t.ay + t.uy * s, 170, 0.9); }
      else if (t.k === 'lava' && t.st === 'warn') for (let s = 0; s < t.len; s += 160) add(t.ax + t.ux * s, t.ay + t.uy * s, 110, 0.35 * (1 - t.t / LAVA_WARN));
    }
    if (player && player.burnT > 0) add(player.x, player.y, 120, 0.7);
  };
})(artsLights);
