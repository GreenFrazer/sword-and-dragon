// ======================= BUILDING WITH TIMBER: BARRICADES & CAMPFIRES =======================
// Logs (from felled trees) can be spent in the field. WALL (B) drops a wooden barricade across the hero's facing:
// foes can't walk through it, so they hack at it or go round, and it stops arrows and fireballs. FIRE (C) lights a
// campfire: it heals the hero and companions nearby, lights the dark, scares ordinary foes away and burns any that
// get too close (dragons and rare beasts are not afraid). Both last until the wave ends.
var walls = [], fires = [], towers = [];
const WALL_COST = 3, FIRE_COST = 2, WALL_MAX = 4, FIRE_MAX = 2;
const WALL_HALF = 60, WALL_THICK = 11;            // half its length, half its thickness
const FIRE_STAND = 30, FIRE_LIFE = 22, FIRE_SCARE = 150, FIRE_BURN = 62, FIRE_HEAL_R = 115, FIRE_HEAL = 3; // FIRE_HEAL: HP per second
function wallHp() { return 90 + wave * 14; }
function fireScareR(f) { return FIRE_SCARE * (0.6 + 0.4 * Math.max(0, f.life / f.maxLife)); } // shrinks as it burns down
function fearless(e) { return e.type === 'dragon' || e.type === 'rare' || e.flying; }

function clearBuilds() { walls = []; fires = []; towers = []; }
function needLogs(n) {
  addFloatText(player.x, player.y - 60, `Need ${n} 🪵 (chop trees)`, '#d9b27c', 15); sfx('ui');
}
function buildWall() {
  if (state !== 'play') return false;
  if (wood < WALL_COST) { needLogs(WALL_COST); return false; }
  const f = player.facing, x = player.x + Math.cos(f) * 58, y = player.y + Math.sin(f) * 58;
  const w = { x: Math.max(70, Math.min(WORLD_W - 70, x)), y: Math.max(70, Math.min(WORLD_H - 70, y)), a: f + Math.PI / 2, hp: wallHp(), maxHp: wallHp(), hit: 0, rise: 0 };
  wood -= WALL_COST; walls.push(w);
  if (walls.length > WALL_MAX) { const old = walls.shift(); breakWall(old, true); }
  spawnBurst(w.x, w.y - 10, '#b08968', 16, 'dot'); spawnSmoke(w.x, w.y - 6, 4);
  addFloatText(w.x, w.y - 50, 'BARRICADE!', '#d9b27c', 16); sfx('chop'); shake = Math.max(shake, 4);
  return true;
}
function buildFire() {
  if (state !== 'play') return false;
  if (wood < FIRE_COST) { needLogs(FIRE_COST); return false; }
  const f = player.facing, x = player.x + Math.cos(f) * 34, y = player.y + Math.sin(f) * 34 + 6;
  const c = { x: Math.max(60, Math.min(WORLD_W - 60, x)), y: Math.max(60, Math.min(WORLD_H - 60, y)), life: FIRE_LIFE, maxLife: FIRE_LIFE, tick: 0 };
  wood -= FIRE_COST; fires.push(c);
  if (fires.length > FIRE_MAX) fires.shift();
  spawnBurst(c.x, c.y - 14, '#ffa94d', 18, 'ember'); glows.push({ x: c.x, y: c.y - 14, r: 120, life: 0.4, maxLife: 0.4, color: '#ff922b' });
  addFloatText(c.x, c.y - 50, 'CAMPFIRE!', '#ffa94d', 16); sfx('fire', c.x, c.y);
  return true;
}
function breakWall(w, quiet) {
  const i = walls.indexOf(w); if (i >= 0) walls.splice(i, 1);
  spawnBurst(w.x, w.y - 14, '#8d6e4f', quiet ? 8 : 22, 'dot'); spawnSmoke(w.x, w.y - 10, quiet ? 2 : 5);
  if (!quiet) { addFloatText(w.x, w.y - 50, 'BARRICADE BROKEN', '#c8a27a', 14); sfx('timber', w.x, w.y); }
}
function hurtWall(w, n) {
  w.hp -= n; w.hit = 0.15;
  if (Math.random() < 0.5 && particles.length < MAXP) spawnBurst(w.x + rand(-20, 20), w.y - 16, '#b08968', 4, 'dot');
  if (w.hp <= 0) breakWall(w);
}
// explosions (TNT, bombers) tear barricades apart and batter watchtowers
function blastWalls(x, y, r, dmg) {
  for (const w of [...walls]) if (Math.hypot(w.x - x, w.y - y) < r + WALL_HALF * 0.5) hurtWall(w, dmg);
  for (const t of [...towers]) if (Math.hypot(t.x - x, t.y - y) < r + TOWER_R) hurtTower(t, dmg);
}
// nearest point on a wall's centre line
function wallNear(w, px, py) {
  const tx = Math.cos(w.a), ty = Math.sin(w.a);
  const s = Math.max(-WALL_HALF, Math.min(WALL_HALF, (px - w.x) * tx + (py - w.y) * ty));
  return { x: w.x + tx * s, y: w.y + ty * s, s, tx, ty };
}
// keep a foe out of every barricade; with dt it slides along towards the nearer end (like round a house)
function pushOutOfWalls(ent, radius, dt) {
  ent.wallTouch = null;
  for (const w of walls) {
    const n = wallNear(w, ent.x, ent.y), dx = ent.x - n.x, dy = ent.y - n.y, d = Math.hypot(dx, dy), R = radius + WALL_THICK;
    if (d >= R) continue;
    ent.wallTouch = w;
    if (d > 0.001) { ent.x = n.x + dx / d * R; ent.y = n.y + dy / d * R; }
    else { ent.x = n.x - n.ty * R; ent.y = n.y + n.tx * R; }
    if (dt) {
      if (ent.wslW !== w) { ent.wslW = w; ent.wslS = n.s < 0 ? -1 : 1; }
      const step = Math.max(R - d, 150 * dt) * ent.wslS;
      ent.x += n.tx * step; ent.y += n.ty * step;
    }
  }
}
// barricades catch enemy arrows and fireballs
function wallBlocksShot(p) {
  for (const w of walls) {
    const n = wallNear(w, p.x, p.y);
    if (Math.hypot(p.x - n.x, p.y - n.y) < WALL_THICK + 6) {
      hurtWall(w, Math.round(p.dmg * 0.6)); spawnBurst(p.x, p.y - 16, '#d9b27c', 6, 'spark'); sfx('block', p.x, p.y);
      return true;
    }
  }
  return false;
}

function stepBuild(dt) {
  // --- barricades: foes are held back, hack at them, big beasts smash straight through ---
  for (const w of walls) { w.hit = Math.max(0, w.hit - dt); w.rise = Math.min(1, w.rise + dt * 5); }
  if (walls.length) forEachEnemy(e => {
    if (e.flying) return;
    if (e.type === 'dragon' || e.type === 'rare') { // too big to stop
      for (const w of [...walls]) { const n = wallNear(w, e.x, e.y); if (Math.hypot(e.x - n.x, e.y - n.y) < e.r + WALL_THICK) { hurtWall(w, 9999); shake = Math.max(shake, 6); } }
      if (e.type === 'dragon' && e.aiState === 'breath_fire') for (const w of [...walls]) {
        const d = Math.hypot(w.x - e.x, w.y - e.y), a = Math.atan2(w.y - e.y, w.x - e.x);
        if (d < 340 && Math.abs(normalizeAngle(a - e.facing)) < 0.5) hurtWall(w, 70 * dt);
      }
      return;
    }
    pushOutOfWalls(e, e.r * 0.7, dt);
    if (e.wallTouch && !(e.stun > 0)) {
      e.wallCd = (e.wallCd || 0) - dt;
      if (e.wallCd <= 0) { e.wallCd = e.type === 'brute' ? 0.8 : 1.1; hurtWall(e.wallTouch, Math.max(6, Math.round(e.damage * (e.type === 'brute' ? 1.6 : 1)))); sfx('chop', e.x, e.y); }
    }
  });
  stepTowers(dt);
  // --- campfires ---
  for (let i = fires.length - 1; i >= 0; i--) {
    const f = fires[i]; f.life -= dt;
    if (f.life <= 0) { spawnSmoke(f.x, f.y - 10, 5); fires.splice(i, 1); continue; }
    if (Math.random() < dt * 18 && particles.length < MAXP) particles.push({ x: f.x + rand(-8, 8), y: f.y - 18, vx: rand(-12, 12), vy: rand(-80, -40), life: 0.7, maxLife: 0.7, color: Math.random() < 0.5 ? '#ffa94d' : '#ffd43b', size: rand(2, 4), kind: 'ember', g: -10 });
    igniteTnt(f.x, f.y, 40); // a fire beside a barrel is a bad idea
    // standing right on the flames: you burn (the ground ellipse is squashed like the rest of the floor)
    const onFire = (x, y) => Math.hypot(x - f.x, (y - f.y) / 0.72) < FIRE_STAND;
    if (state === 'play' && onFire(player.x, player.y) && typeof setAlight === 'function') setAlight(player, 1.6);
    for (const c of companions) if (!c.down && onFire(c.x, c.y) && typeof setAlight === 'function') setAlight(c, 1.6);
    // warmth: heal the hero and companions resting by the fire (not while standing in it)
    if (state === 'play' && Math.hypot(player.x - f.x, player.y - f.y) < FIRE_HEAL_R && player.hp < player.maxHp && !onFire(player.x, player.y)) {
      healPlayer(FIRE_HEAL * dt);
      f.tick -= dt; if (f.tick <= 0) { f.tick = 1; addFloatText(player.x, player.y - 46, '+' + FIRE_HEAL, '#69db7c', 13); }
    }
    for (const c of companions) if (!c.down && c.hp < c.maxHp && Math.hypot(c.x - f.x, c.y - f.y) < FIRE_HEAL_R) c.hp = Math.min(c.maxHp, c.hp + FIRE_HEAL * dt);
    // fear and burning
    const R = fireScareR(f);
    forEachEnemy(e => {
      if (fearless(e)) return;
      const dx = e.x - f.x, dy = e.y - f.y, d = Math.hypot(dx, dy) || 0.01;
      if (d < R) {
        // ordinary foes back off faster than they can walk in, so they are held at the edge of the ring;
        // brutes, elites and blood champions are braver and only pushed a little
        const brave = e.type === 'brute' || e.elite || e.bmChamp, k = (R - d) / R;
        const push = brave ? k * 140 : (e.speed || 120) * 1.25 + k * 160;
        e.x += dx / d * push * dt; e.y += dy / d * push * dt;
        if (!(time - (e.fearT || -99) < 4)) { e.fearT = time; addFloatText(e.x, e.y - 46, 'AFRAID!', '#ffa94d', 12); }
      }
      if (d < FIRE_BURN + e.r) {
        e.burnCd = (e.burnCd || 0) - dt;
        if (e.burnCd <= 0) { e.burnCd = 0.5; damageEnemy(e, 8 + wave * 2, Math.atan2(dy, dx), 180, true); spawnBurst(e.x, e.y - 20, '#ff922b', 6, 'ember'); }
      }
    });
  }
}

// ---------- watchtowers (village waves) ----------
// TOWER (T) is offered beside a standing town: 6 logs raise a tower where a villager archer shoots the nearest foe in
// range. One per town, solid, and it can be hacked down, blown up or burnt; it lasts the wave.
const TOWER_COST = 6, TOWER_R = 24, TOWER_RANGE = 320, TOWER_NEAR = 240, TOWER_RATE = 1.1;
function towerHp() { return 260 + wave * 30; }
function towerTown() { // the standing town the hero is beside that has no tower yet
  if (!village || state !== 'play') return null;
  let best = null, bd = TOWER_NEAR;
  for (const t of village.towns) { if (t.lost || towers.some(o => o.town === t)) continue; const d = Math.hypot(t.x - player.x, t.y - player.y); if (d < bd) { bd = d; best = t; } }
  return best;
}
function buildTower() {
  if (state !== 'play') return false;
  const town = towerTown();
  if (!town) { addFloatText(player.x, player.y - 60, village ? 'Stand by a town without a tower' : 'Towers are built in villages', '#d9b27c', 14); sfx('ui'); return false; }
  if (wood < TOWER_COST) { needLogs(TOWER_COST); return false; }
  const t = { x: Math.max(60, Math.min(WORLD_W - 60, player.x)), y: Math.max(80, Math.min(WORLD_H - 60, player.y)), town, hp: towerHp(), maxHp: towerHp(), cd: 0.6, hit: 0, aim: -Math.PI / 2, rise: 0, draw: 0 };
  pushOutOfHouses(t, TOWER_R + 4);
  wood -= TOWER_COST; towers.push(t);
  pushOutOfTower(player, 18);
  spawnBurst(t.x, t.y - 20, '#b08968', 22, 'dot'); spawnSmoke(t.x, t.y - 10, 5);
  addFloatText(t.x, t.y - 110, 'WATCHTOWER!', '#d9b27c', 18); sfx('timber'); shake = Math.max(shake, 6);
  return true;
}
function hurtTower(t, n) {
  t.hp -= n; t.hit = 0.15;
  if (Math.random() < 0.5) spawnBurst(t.x + rand(-14, 14), t.y - rand(10, 60), '#b08968', 4, 'dot');
  if (t.hp <= 0) {
    const i = towers.indexOf(t); if (i >= 0) towers.splice(i, 1);
    spawnBurst(t.x, t.y - 40, '#8d6e4f', 30, 'dot'); spawnSmoke(t.x, t.y - 30, 8); shake = Math.max(shake, 8);
    addFloatText(t.x, t.y - 90, 'TOWER FELL!', '#ff8787', 16); sfx('timber', t.x, t.y);
  }
}
function pushOutOfTower(ent, radius) {
  let touch = null;
  for (const t of towers) {
    const dx = ent.x - t.x, dy = ent.y - t.y, d = Math.hypot(dx, dy), R = radius + TOWER_R;
    if (d >= R) continue;
    touch = t;
    if (d > 0.001) { ent.x = t.x + dx / d * R; ent.y = t.y + dy / d * R; } else ent.y = t.y + R;
  }
  return touch;
}
function stepTowers(dt) {
  if (!towers.length) return;
  if (state === 'play') pushOutOfTower(player, 16);
  for (const c of companions) if (!c.down) pushOutOfTower(c, c.r || 14);
  for (const t of [...towers]) {
    t.hit = Math.max(0, t.hit - dt); t.rise = Math.min(1, t.rise + dt * 3); t.draw = Math.max(0, t.draw - dt);
    if (t.town.lost) { hurtTower(t, 9999); continue; } // a fallen town's tower comes down with it
    // the archer: the nearest foe in range
    let tg = null, bd = TOWER_RANGE;
    for (const e of enemies) { if (e.flying) continue; const d = Math.hypot(e.x - t.x, e.y - t.y); if (d < bd) { bd = d; tg = e; } }
    if (tg) t.aim = Math.atan2(tg.y - (t.y - 70), tg.x - t.x);
    t.cd -= dt;
    if (tg && t.cd <= 0) {
      t.cd = TOWER_RATE; t.draw = 0.18;
      const sx = t.x, sy = t.y - 4, a = Math.atan2(tg.y - sy, tg.x - sx), sp = 620; // launched from the tower's foot line so it hits in the world plane
      projectiles.push({ kind: 'arrow', x: sx + Math.cos(a) * 26, y: sy + Math.sin(a) * 26, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg: 10 + wave * 3, life: TOWER_RANGE / sp + 0.15, r: 6, friendly: true, soft: true, ang: a, col: '#ffe8a3' });
      sfx('shoot', t.x, t.y);
    }
  }
  // foes treat the tower as an obstacle and hack at it; dragons and rare beasts batter it hard
  forEachEnemy(e => {
    if (e.flying) return;
    const big = e.type === 'dragon' || e.type === 'rare';
    const t = pushOutOfTower(e, e.r * (big ? 0.5 : 0.7)); if (!t) return;
    e.towerCd = (e.towerCd || 0) - dt;
    if (e.towerCd <= 0 && !(e.stun > 0)) { e.towerCd = big ? 0.6 : (e.type === 'brute' ? 0.8 : 1.1); hurtTower(t, big ? 120 : Math.max(6, Math.round(e.damage * (e.type === 'brute' ? 1.6 : 1)))); sfx('chop', e.x, e.y); }
  });
  for (const e of enemies) if (e.type === 'dragon' && e.aiState === 'breath_fire') for (const t of [...towers]) {
    const d = Math.hypot(t.x - e.x, t.y - e.y), a = Math.atan2(t.y - e.y, t.x - e.x);
    if (d < 340 && Math.abs(normalizeAngle(a - e.facing)) < 0.5) hurtTower(t, 60 * dt);
  }
}

// ---------- drawing ----------
function drawWall(w) {
  const k = Math.max(0, w.hp / w.maxHp), rise = w.rise, tx = Math.cos(w.a), ty = Math.sin(w.a);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); // shadow along the ground
  ctx.moveTo(w.x - tx * WALL_HALF - ty * 8, w.y - ty * WALL_HALF + tx * 8 + 6); ctx.lineTo(w.x + tx * WALL_HALF - ty * 8, w.y + ty * WALL_HALF + tx * 8 + 6);
  ctx.lineTo(w.x + tx * WALL_HALF + ty * 8, w.y + ty * WALL_HALF - tx * 8 + 6); ctx.lineTo(w.x - tx * WALL_HALF + ty * 8, w.y - ty * WALL_HALF - tx * 8 + 6); ctx.closePath(); ctx.fill();
  const n = 7, hgt = 34 * rise, fl = w.hit > 0;
  // back stakes first (those further up the screen), so the palisade overlaps itself sensibly
  const stakes = []; for (let i = 0; i < n; i++) { const s = -WALL_HALF + (i + 0.5) * (2 * WALL_HALF / n); stakes.push({ x: w.x + tx * s, y: w.y + ty * s, i }); }
  stakes.sort((a, b) => a.y - b.y);
  // cross beam
  ctx.strokeStyle = fl ? '#fff' : '#5c3d22'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(stakes[0].x, stakes[0].y - hgt * 0.45); for (const s of [...stakes].sort((a, b) => a.i - b.i)) ctx.lineTo(s.x, s.y - hgt * 0.45); ctx.stroke();
  for (const s of stakes) {
    if (k < 0.35 && s.i % 3 === 1) continue; // badly damaged: gaps in the palisade
    const h = hgt * (0.85 + 0.15 * ((s.i * 37) % 5) / 4) * (k < 0.6 && s.i % 2 ? 0.75 : 1);
    ctx.fillStyle = fl ? '#fff' : (s.i % 2 ? '#a0703c' : '#8a5a2b'); ctx.strokeStyle = '#3b2412'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(s.x - 6, s.y); ctx.lineTo(s.x - 6, s.y - h); ctx.lineTo(s.x, s.y - h - 9); ctx.lineTo(s.x + 6, s.y - h); ctx.lineTo(s.x + 6, s.y); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,230,190,0.25)'; ctx.fillRect(s.x - 5, s.y - h, 3, h);
  }
  if (k < 1) { // health bar
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(w.x - 26, w.y - 56, 52, 6);
    ctx.fillStyle = k > 0.5 ? '#d9b27c' : k > 0.25 ? '#ffa94d' : '#ff6b6b'; ctx.fillRect(w.x - 25, w.y - 55, 50 * k, 4);
  }
  ctx.restore();
}
function drawFireRing(f) { // ground layer: the reach of its warmth and fear
  const R = fireScareR(f), a = 0.45 + 0.15 * Math.sin(time * 3 + f.x);
  ctx.save(); ctx.setLineDash([6, 10]); ctx.lineDashOffset = time * 20;
  ctx.strokeStyle = `rgba(255,169,77,${a})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(f.x, f.y, R, 0, TAU); ctx.stroke();
  ctx.setLineDash([]); ctx.fillStyle = 'rgba(255,140,40,0.09)'; ctx.beginPath(); ctx.arc(f.x, f.y, R, 0, TAU); ctx.fill();
  ctx.restore();
}
function drawFire(f) {
  const k = Math.max(0.25, Math.min(1, f.life / f.maxLife)), x = f.x, y = f.y;
  ctx.save();
  drawGlow(x, y - 16, 70 * k + 8 * Math.sin(time * 13), '#ff922b', 0.55);
  // ring of stones and crossed logs
  ctx.fillStyle = '#6c6f73'; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * 20, y + Math.sin(a) * 9, 5, 3.5, 0, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = '#5c3d22'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 15, y + 4); ctx.lineTo(x + 13, y - 6); ctx.moveTo(x + 15, y + 4); ctx.lineTo(x - 13, y - 6); ctx.stroke();
  // flames: three flickering tongues, smaller as the fire burns down
  const tongues = [[-7, 0.8, '#ff6b2b'], [6, 0.85, '#ff922b'], [0, 1.15, '#ffd43b']];
  for (const [ox, s, col] of tongues) {
    const fh = (24 + 6 * Math.sin(time * 17 + ox)) * s * k, fw = 9 * s * (0.7 + 0.3 * k);
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x + ox - fw, y - 2);
    ctx.quadraticCurveTo(x + ox - fw * 0.8, y - fh * 0.6, x + ox + Math.sin(time * 9 + ox) * 3, y - fh);
    ctx.quadraticCurveTo(x + ox + fw * 0.8, y - fh * 0.6, x + ox + fw, y - 2); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#fff3bf'; ctx.beginPath(); ctx.ellipse(x, y - 6, 4 * k, 7 * k, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawTower(t) {
  const k = Math.max(0, t.hp / t.maxHp), H = 92 * t.rise, x = t.x, y = t.y, fl = t.hit > 0;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x + 6, y + 4, 30, 12, 0, 0, TAU); ctx.fill();
  const wood1 = fl ? '#fff' : '#8a5a2b', wood2 = fl ? '#fff' : '#a0703c', dark = '#3b2412';
  // four legs, splayed, with cross bracing
  ctx.strokeStyle = wood1; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 22, y); ctx.lineTo(x - 13, y - H); ctx.moveTo(x + 22, y); ctx.lineTo(x + 13, y - H); ctx.stroke();
  ctx.strokeStyle = wood2; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x - 20, y - H * 0.15); ctx.lineTo(x + 15, y - H * 0.55); ctx.moveTo(x + 20, y - H * 0.15); ctx.lineTo(x - 15, y - H * 0.55);
  ctx.moveTo(x - 16, y - H * 0.55); ctx.lineTo(x + 16, y - H * 0.55); ctx.stroke();
  if (t.rise >= 1) {
    // lookout platform with a rail, the archer, and a little roof
    const py = y - H;
    ctx.fillStyle = wood2; ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.fillRect(x - 24, py - 4, 48, 9); ctx.strokeRect(x - 24, py - 4, 48, 9);
    // archer (a villager in a green hood) with a bow towards the target
    const ax = x, ay = py - 12, aim = t.aim;
    ctx.fillStyle = '#2b8a3e'; ctx.beginPath(); ctx.arc(ax, ay - 8, 6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffdbac'; ctx.beginPath(); ctx.arc(ax + Math.cos(aim) * 2, ay - 8 + Math.sin(aim) * 1.5, 3.4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2f9e44'; ctx.fillRect(ax - 5, ay - 3, 10, 10);
    ctx.save(); ctx.translate(ax, ay); ctx.rotate(aim);
    ctx.strokeStyle = '#6c4a2a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(9, 0, 9, -1.2, 1.2); ctx.stroke();
    ctx.strokeStyle = '#e9ecef'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(9 + Math.cos(-1.2) * 9, Math.sin(-1.2) * 9); ctx.lineTo(t.draw > 0 ? 9 : 3, 0); ctx.lineTo(9 + Math.cos(1.2) * 9, Math.sin(1.2) * 9); ctx.stroke();
    ctx.restore();
    // rail in front of the archer's legs
    ctx.strokeStyle = wood1; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 24, py - 12); ctx.lineTo(x + 24, py - 12); ctx.stroke();
    ctx.lineWidth = 2; for (const o of [-22, -8, 8, 22]) { ctx.beginPath(); ctx.moveTo(x + o, py - 4); ctx.lineTo(x + o, py - 12); ctx.stroke(); }
    // roof
    ctx.fillStyle = fl ? '#fff' : '#9c3b2e'; ctx.strokeStyle = dark; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 30, py - 30); ctx.lineTo(x, py - 50); ctx.lineTo(x + 30, py - 30); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = wood1; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 22, py - 30); ctx.lineTo(x - 22, py - 4); ctx.moveTo(x + 22, py - 30); ctx.lineTo(x + 22, py - 4); ctx.stroke();
    // torch
    drawGlow(x + 26, py - 22, 16 + 3 * Math.sin(time * 14), '#ffa94d', 0.7);
    ctx.fillStyle = '#ffd43b'; ctx.beginPath(); ctx.arc(x + 26, py - 24, 3, 0, TAU); ctx.fill();
  }
  if (k < 1) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x - 28, y - H - 64, 56, 6);
    ctx.fillStyle = k > 0.5 ? '#d9b27c' : k > 0.25 ? '#ffa94d' : '#ff6b6b'; ctx.fillRect(x - 27, y - H - 63, 54 * k, 4);
  }
  ctx.restore();
}

// ---------- the build buttons (touch) and their HUD state ----------
function updateBuildHud() {
  setClassOn($('btn-wall'), 'off', wood < WALL_COST);
  setClassOn($('btn-fire'), 'off', wood < FIRE_COST);
  const canTower = !!towerTown();
  setStyle('btn-tower', 'display', canTower ? 'flex' : 'none');
  if (canTower) setClassOn($('btn-tower'), 'off', wood < TOWER_COST);
}
