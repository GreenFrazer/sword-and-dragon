// ======================= SKYFIRE (the dragon's last stand) =======================
// Once a dragon falls to a third of its health it stops fighting on the ground. It beats the hero back with its
// wings, climbs into a darkening sky and makes SKY_RUNS strafing runs: each run marks a burning lane straight
// through where the hero stands, then the wyrm screams across it low, raining fire and leaving the lane alight.
// Get out of the lane. After the last run it is spent: it marks the hero's spot, crashes down on it and lies
// GROUNDED, hurt by its own fall and open to a long punish. It happens once per dragon.
const SKY_FRAC = 0.33, SKY_RUNS = 3, SKY_SPEED = 1300, SKY_MARK = 1.05, SKY_HALF = 58, SKY_ALT = 150;
const SKY_RISE = 1.1, SKY_FALL = 1.35, SKY_FALL_R = 130, SKY_GROUNDED = 4;
BN_THEMES.unshift({ m: 'SKYFIRE', cloth: '#7a1e08', icon: 'flame' });

function skyState(d) { return d && typeof d.aiState === 'string' && d.aiState.indexOf('sky_') === 0; }
function skyClampX(x) { return Math.max(40, Math.min(WORLD_W - 40, x)); }
function skyClampY(y) { return Math.max(50, Math.min(WORLD_H - 40, y)); }

// a straight lane through the hero's spot, turned well away from the last one
function skyLane(d) {
  let a = Math.random() * Math.PI;
  if (d.skyLastA !== undefined && Math.abs(normalizeAngle(2 * (a - d.skyLastA))) < 1.2) a += Math.PI / 2;
  d.skyLastA = a;
  let ux = Math.cos(a), uy = Math.sin(a); const hx = skyClampX(player.x), hy = skyClampY(player.y);
  let t0 = -1e9, t1 = 1e9;
  for (const [h, u, lo, hi] of [[hx, ux, 60, WORLD_W - 60], [hy, uy, 60, WORLD_H - 60]]) {
    if (Math.abs(u) < 1e-6) continue;
    const ta = (lo - h) / u, tb = (hi - h) / u; t0 = Math.max(t0, Math.min(ta, tb)); t1 = Math.min(t1, Math.max(ta, tb));
  }
  if (Math.random() < 0.5) { ux = -ux; uy = -uy; const k = t0; t0 = -t1; t1 = -k; }
  return { hx, hy, ux, uy, t0, t1, s: t0 - 300, hit: new Set(), poolAt: t0 };
}
function lanePt(L, s) { return { x: L.hx + L.ux * s, y: L.hy + L.uy * s }; }

function startSky(d) {
  d.skyDone = true; d.aiState = 'sky_rise'; d.aiTimer = SKY_RISE; d.flying = true; d.skyRuns = 0; d.skyAlt = 0;
  sfx('roar', d.x, d.y); shake = Math.max(shake, 16); flash(d.skin.glow, 0.3); zoomKick = Math.max(zoomKick, 0.05);
  bannerText = 'SKYFIRE'; bannerSub = 'The wyrm takes to the sky: get out of the burning lanes'; bannerT = 3;
  // the wing buffet: everything close is blown back (no damage, but it breaks your footing)
  addRing(d.x, d.y, 260, '#ffe8cc', 0.6, 10);
  const pd = Math.hypot(player.x - d.x, player.y - d.y);
  if (pd < 260) { const a = Math.atan2(player.y - d.y, player.x - d.x); player._tkb = { vx: Math.cos(a) * 700, vy: Math.sin(a) * 700, t: 0.4 }; if (player.mount) dismount('dazed'); }
  forEachEnemy(o => { if (o !== d && !o.flying && o.type !== 'dragon' && Math.hypot(o.x - d.x, o.y - d.y) < 240) { const a = Math.atan2(o.y - d.y, o.x - d.x); o.vx += Math.cos(a) * 520; o.vy += Math.sin(a) * 520; } });
  for (let i = 0; i < 26 && particles.length < MAXP; i++) { const a = Math.random() * TAU, v = rand(200, 420); particles.push({ x: d.x, y: d.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, life: 0.7, maxLife: 0.7, color: biome.path2, size: rand(6, 11), kind: 'smoke', g: 0 }); }
}
function skyNextRun(d) {
  d.skyLane = skyLane(d); d.aiState = 'sky_mark'; d.aiTimer = SKY_MARK;
  const p = lanePt(d.skyLane, d.skyLane.s); d.x = skyClampX(p.x); d.y = skyClampY(p.y); d.facing = Math.atan2(d.skyLane.uy, d.skyLane.ux);
  sfx('roar', player.x, player.y);
}

updateDragon = (function (orig) { return function (d, dt) {
  if (!d.skyDone && !d.flying && d.hp > 0 && d.hp <= d.maxHp * SKY_FRAC && (d.aiState === 'chase' || d.aiState === 'recover')) { startSky(d); return; }
  if (!skyState(d)) return orig(d, dt);
  if (typeof stepFling === 'function') stepFling(dt);
  d.wingPhase += dt * 7; d.aiTimer -= dt;
  const st = d.aiState;
  if (st === 'sky_rise') {
    d.skyAlt = SKY_ALT * 1.6 * (1 - Math.max(0, d.aiTimer) / SKY_RISE);
    if (d.aiTimer <= 0) skyNextRun(d);
  } else if (st === 'sky_mark') {
    if (d.aiTimer <= 0) { d.aiState = 'sky_strafe'; sfx('roar', player.x, player.y); }
  } else if (st === 'sky_strafe') {
    const L = d.skyLane, s0 = L.s; L.s += SKY_SPEED * dt;
    const g = lanePt(L, L.s); d.x = skyClampX(g.x); d.y = skyClampY(g.y); d.skyAlt = SKY_ALT;
    const fs = L.s - 40; // the fire lands a little behind the head
    if (fs > L.t0 - 20 && fs < L.t1 + 20) {
      const f = lanePt(L, fs); sfx('fire', f.x, f.y); shake = Math.max(shake, 5);
      for (let k = 0; k < 6 && particles.length < MAXP; k++) { const a = Math.random() * TAU, v = rand(60, 260); particles.push({ x: f.x + rand(-20, 20), y: f.y + rand(-14, 14), vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 60, life: 0.55, maxLife: 0.55, color: Math.random() > 0.4 ? d.skin.fire[0] : d.skin.fire[1], size: rand(7, 12), kind: 'ember', g: 0 }); }
      while (L.poolAt <= fs && L.poolAt <= L.t1) { const p = lanePt(L, L.poolAt); dragonFirePool(d, p.x, p.y, 46, 3.4); L.poolAt += 88; }
      for (const o of props) if (o.type === 'tnt' && o.fuse === undefined && Math.abs((o.x - L.hx) * -L.uy + (o.y - L.hy) * L.ux) < SKY_HALF) { const a = (o.x - L.hx) * L.ux + (o.y - L.hy) * L.uy; if (a > s0 - 40 && a <= fs) igniteTnt(o.x, o.y, 0, 0.6); }
    }
    // the fire passes over whoever is in the lane
    const crossed = (x, y, r) => { const a = (x - L.hx) * L.ux + (y - L.hy) * L.uy, b = (x - L.hx) * -L.uy + (y - L.hy) * L.ux; return Math.abs(b) < SKY_HALF + r && a > s0 - 40 && a <= fs; };
    if (!L.hit.has(player) && crossed(player.x, player.y, 10)) { L.hit.add(player); damagePlayer(Math.round(d.damage * 1.2), d.x, d.y); }
    for (const c of companions) if (!c.down && !L.hit.has(c) && crossed(c.x, c.y, 10)) { L.hit.add(c); damageComp(c, d.damage, d.x, d.y); }
    if (L.s > L.t1 + 300) {
      d.skyRuns++;
      if (d.skyRuns < SKY_RUNS) skyNextRun(d);
      else { // spent: it marks the hero's spot and crashes down on it
        d.aiState = 'sky_fall'; d.aiTimer = SKY_FALL; d.skyFrom = { x: d.x, y: d.y };
        d.targetX = skyClampX(player.x); d.targetY = skyClampY(player.y);
        addFloatText(player.x, player.y - 70, 'IT FALLS: GET CLEAR!', '#ffa94d', 16);
      }
    }
  } else if (st === 'sky_fall') {
    const k = Math.min(1, 1 - Math.max(0, d.aiTimer) / SKY_FALL), m = k * k;
    d.x = d.skyFrom.x + (d.targetX - d.skyFrom.x) * m; d.y = d.skyFrom.y + (d.targetY - d.skyFrom.y) * m; d.skyAlt = SKY_ALT * 1.4 * (1 - m);
    d.facing = Math.atan2(d.targetY - d.skyFrom.y, d.targetX - d.skyFrom.x) || d.facing;
    if (d.aiTimer <= 0) {
      d.x = d.targetX; d.y = d.targetY; d.flying = false; d.skyAlt = 0;
      shake = 26; zoomKick = 0.09; slowT = Math.max(slowT, 0.5); flash('#ffffff', 0.4); sfx('boom', d.x, d.y); sfx('smash', d.x, d.y);
      explosionFx(d.x, d.y, SKY_FALL_R, d.skin.glow, true); addRing(d.x, d.y, SKY_FALL_R * 2.2, '#ffe8cc', 0.8, 12);
      if (Math.hypot(player.x - d.x, player.y - d.y) < SKY_FALL_R) damagePlayer(d.damage + 12, d.x, d.y);
      hurtAllies(d.x, d.y, SKY_FALL_R, d.damage + 12); igniteTnt(d.x, d.y, SKY_FALL_R, 0.35); blastWalls(d.x, d.y, SKY_FALL_R, 60);
      forEachEnemy(o => { if (o !== d && !o.flying && o.type !== 'dragon' && Math.hypot(o.x - d.x, o.y - d.y) < SKY_FALL_R + o.r) damageEnemy(o, d.damage * 2, Math.atan2(o.y - d.y, o.x - d.x), 500, true); });
      for (const [r, n] of [[0, 1], [95, 6]]) for (let i = 0; i < n; i++) { const a = i / n * TAU; dragonFirePool(d, d.x + Math.cos(a) * r, d.y + Math.sin(a) * r * 0.8, r ? 34 : 70, 3); }
      scorches.push({ x: d.x, y: d.y, r: 110, life: 14 });
      d.aiState = 'recover'; d.aiTimer = SKY_GROUNDED;
      addFloatText(d.x, d.y - 120, 'GROUNDED! STRIKE NOW!', '#69db7c', 24);
      const self = Math.round(d.maxHp * 0.06); d.hp -= self; addFloatText(d.x, d.y - 92, `-${self}`, '#ffd43b', 20); d.hitFlash = 0.3;
      if (d.hp <= 0) killEnemy(d);
    }
  }
}; })(updateDragon);

// the sky darkens while it hunts from above
updateFx = (function (orig) { return function (dt) {
  orig(dt);
  if (enemies.some(skyState)) skyA = Math.max(skyA, Math.min(0.75, skyA + dt * 2));
}; })(updateFx);

// ---- ground marks: the burning lane, then the crash circle ----
function drawSkyGround() {
  for (const d of enemies) {
    if (!skyState(d)) continue;
    if ((d.aiState === 'sky_mark' || d.aiState === 'sky_strafe') && d.skyLane) {
      const L = d.skyLane, a = Math.atan2(L.uy, L.ux), mark = d.aiState === 'sky_mark' ? 1 - Math.max(0, d.aiTimer) / SKY_MARK : 1;
      ctx.save(); ctx.translate(L.hx, L.hy); ctx.rotate(a);
      const from = d.aiState === 'sky_strafe' ? Math.max(L.t0, L.s - 40) : L.t0; // the strip still ahead of the fire
      if (from < L.t1) {
        ctx.globalAlpha = 0.18 + 0.24 * mark; ctx.fillStyle = '#ff5a1f'; ctx.fillRect(from, -SKY_HALF, L.t1 - from, SKY_HALF * 2);
        ctx.globalAlpha = 0.55 + 0.35 * mark; ctx.strokeStyle = '#ffd8a8'; ctx.lineWidth = 3; ctx.setLineDash([14, 10]); ctx.lineDashOffset = -time * 120;
        ctx.beginPath(); ctx.moveTo(from, -SKY_HALF); ctx.lineTo(L.t1, -SKY_HALF); ctx.moveTo(from, SKY_HALF); ctx.lineTo(L.t1, SKY_HALF); ctx.stroke(); ctx.setLineDash([]);
        // chevrons racing the way it will fly
        ctx.globalAlpha = 0.35 + 0.4 * mark; ctx.fillStyle = '#fff4e6';
        const step = 120, off = (time * 260) % step;
        for (let x = from + off; x < L.t1 - 20; x += step) { ctx.beginPath(); ctx.moveTo(x, -22); ctx.lineTo(x + 26, 0); ctx.lineTo(x, 22); ctx.lineTo(x + 10, 0); ctx.closePath(); ctx.fill(); }
      }
      ctx.restore();
    } else if (d.aiState === 'sky_fall') {
      const k = 1 - Math.max(0, d.aiTimer) / SKY_FALL;
      ctx.save(); ctx.translate(d.targetX, d.targetY); ctx.scale(1, 0.8);
      ctx.globalAlpha = 0.3 + 0.3 * k; ctx.fillStyle = '#ff3b1f'; ctx.beginPath(); ctx.arc(0, 0, SKY_FALL_R, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.45 * k; ctx.fillStyle = '#ffc078'; ctx.beginPath(); ctx.arc(0, 0, SKY_FALL_R * k, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.9; ctx.strokeStyle = '#ffe8cc'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, SKY_FALL_R, 0, TAU); ctx.stroke();
      ctx.restore();
    }
  }
}
drawArtsGround = (function (orig) { return function () { orig(); drawSkyGround(); }; })(drawArtsGround);

// ---- the wyrm overhead: a great shadow on the ground, the body high above, a column of fire on the strafe ----
function drawSkyWyrms() {
  for (const d of enemies) {
    if (!skyState(d)) continue;
    let gx = d.x, gy = d.y, alt = d.skyAlt || 0, f = d.facing;
    if (d.aiState === 'sky_mark' && d.skyLane) { // circling far off beyond the lane's start, swinging in
      const L = d.skyLane, k = 1 - Math.max(0, d.aiTimer) / SKY_MARK, p = lanePt(L, L.s - 500 * (1 - k)); gx = p.x; gy = p.y; alt = SKY_ALT * (1.6 - 0.6 * k); f = Math.atan2(L.uy, L.ux);
    } else if (d.aiState === 'sky_strafe' && d.skyLane) { const p = lanePt(d.skyLane, d.skyLane.s); gx = p.x; gy = p.y; }
    const sc = 1 + alt / 700, low = 1 - Math.min(1, alt / 260);
    ctx.fillStyle = `rgba(0,0,0,${0.22 + 0.2 * low})`; ctx.beginPath(); ctx.ellipse(gx, gy + 6, 130 * sc, 42 * sc, 0, 0, TAU); ctx.fill();
    if (d.aiState === 'sky_strafe') { // the fire column from jaw to ground
      const hx = gx + Math.cos(f) * 50 * sc, hy = gy - alt - 40 * sc, fx = gx - Math.cos(f) * 40, fy = gy - Math.sin(f) * 40;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createLinearGradient(hx, hy, fx, fy); gr.addColorStop(0, d.skin.fire[1]); gr.addColorStop(1, d.skin.fire[0]);
      ctx.fillStyle = gr; ctx.globalAlpha = 0.55 + 0.2 * Math.sin(time * 40);
      ctx.beginPath(); ctx.moveTo(hx - 8, hy); ctx.lineTo(hx + 8, hy); ctx.lineTo(fx + 46, fy); ctx.lineTo(fx - 46, fy); ctx.closePath(); ctx.fill();
      ctx.restore();
      drawGlow(fx, fy, 120, d.skin.glow, 0.5);
    }
    const st = d.aiState; if (st === 'sky_strafe') d.aiState = 'breath_fire'; // open the jaw while it pours fire
    ctx.save(); ctx.translate(gx, gy - alt); ctx.scale(sc * 1.15, sc * 1.15);
    drawWyrm(d, { facing: f, fly: 1, flash: d.hitFlash > 0 });
    ctx.restore(); d.aiState = st;
  }
}
drawFlyingWyrms = (function (orig) { return function () { orig(); drawSkyWyrms(); }; })(drawFlyingWyrms);
