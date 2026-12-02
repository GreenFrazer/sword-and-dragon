// ======================= THE WYRM'S TAIL =======================
// The dragon now fights with its whole body. It wheels heavily after the hero (see the chase in updateDragon), so a quick
// hero can slip behind it, but loitering there is punished: the wyrm winds its tail to one side (a glowing crescent marks
// the sweep on the ground) and whips it round in a wide arc, flinging the hero, allies and its own minions aside.
// Dash through it (the dash's grace frames) or step out of reach. Blows landed from behind crack the tail; enough of
// them sever it. The severed tail thrashes on the ground, the wyrm reels (a long punish window), drops a hoard and can
// never sweep again.
var tailCuts = 0, tailBits = [], tailWave = -1, tailHintShown = false;
const TAIL_REACH = 168;        // tip reach from the dragon's centre
const TAIL_REAR = 1.25;        // half-angle of the rear arc (radians either side of directly behind)
const TAIL_LOITER = 0.32;      // seconds the hero may linger behind before the wyrm sweeps
const TAIL_WIND = 0.72;        // wind-up (enraged: 0.55)
const TAIL_SWEEP_T = 0.34;     // the whip itself
const TAIL_COIL = 1.75;        // wound-up tail angle, to the far side of the hero
const TAIL_SEVER_FRAC = 0.14;  // damage from behind (share of max HP) that severs the tail
const TAIL_BIT_LIFE = 11;

function tailRel(d, x, y) { return normalizeAngle(Math.atan2(y - d.y, x - d.x) - d.facing - Math.PI); } // 0 = straight behind
function tailPose(d, relA, curl, jit) {
  const base = d.facing + Math.PI, n = d.tail.length;
  let x = d.x + Math.cos(base) * 28, y = d.y + Math.sin(base) * 12;
  for (let i = 0; i < n; i++) {
    const k = (i + 1) / n, a = base + relA + curl * k + (jit ? Math.sin(time * 38 + i) * jit * k : 0);
    x += Math.cos(a) * 15; y += Math.sin(a) * 15; d.tail[i].x = x; d.tail[i].y = y;
  }
}
function tailSweepEnd(d) { return d.enraged ? 2.7 : 2.05; }
function tailTip(d) { return d.tail[d.tail.length - 1]; }
function between(v, a, b) { return a <= b ? v >= a && v <= b : v >= b && v <= a; }

// the hero is being flung (tail sweep, wing buffet): a short, decaying shove
function stepFling(dt) {
  if (!(player._tkb && player._tkb.t > 0 && state === 'play')) return;
  const k = player._tkb; k.t -= dt; const m = Math.max(0, k.t / 0.4);
  player.x = Math.max(40, Math.min(WORLD_W - 40, player.x + k.vx * m * dt)); player.y = Math.max(50, Math.min(WORLD_H - 40, player.y + k.vy * m * dt));
  if (Math.random() < dt * 30 && particles.length < MAXP) particles.push({ x: player.x + rand(-8, 8), y: player.y + 2, vx: rand(-30, 30), vy: rand(-40, -10), life: 0.5, maxLife: 0.5, color: biome.path2, size: rand(4, 7), kind: 'smoke', g: 0 });
}
updateDragon = (function (orig) { return function (d, dt) {
  if (d.rearT === undefined) { if (d.tailCd === undefined) d.tailCd = 2; d.rearT = 0; d.tailDmg = d.tailDmg || 0; d.tailCut = !!d.tailCut; d.tailMark = d.tailMark || 0; }
  d.tailCd -= dt;
  stepFling(dt);
  const st = d.aiState;
  if (st === 'tail_wind') {
    d.wingPhase += dt * 4; d.aiTimer -= dt;
    const p = 1 - Math.max(0, d.aiTimer) / d.tailWindT, e = p * (2 - p);
    d.tailA = -d.tailSide * TAIL_COIL * e; tailPose(d, d.tailA, d.tailSide * 0.7 * e, 0.06 + 0.1 * p);
    // the wyrm half-turns its head to watch the hero over its shoulder, but keeps its back to them
    if (Math.random() < dt * 14 && particles.length < MAXP) { const t = tailTip(d); particles.push({ x: t.x, y: t.y, vx: rand(-40, 40), vy: rand(-50, -10), life: 0.5, maxLife: 0.5, color: biome.path2, size: rand(4, 8), kind: 'smoke', g: 0 }); }
    if (d.aiTimer <= 0) { d.aiState = 'tail_sweep'; d.aiTimer = TAIL_SWEEP_T; d.tailHit = new Set(); sfx('swing', d.x, d.y); sfx('roar', d.x, d.y); shake = Math.max(shake, 6); }
    return;
  }
  if (st === 'tail_sweep') {
    d.wingPhase += dt * 8; d.aiTimer -= dt;
    const p = 1 - Math.max(0, d.aiTimer) / TAIL_SWEEP_T, e = p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p);
    const a0 = d.tailA, a1 = -d.tailSide * TAIL_COIL + d.tailSide * (TAIL_COIL + tailSweepEnd(d)) * e;
    d.tailA = a1; tailPose(d, a1, -d.tailSide * 0.55 * Math.sin(p * Math.PI), 0);
    d.tailTrail = (d.tailTrail || []).concat([{ a: a1, t: time }]).filter(q => time - q.t < 0.14);
    const tip = tailTip(d);
    if (particles.length < MAXP - 4) for (let k = 0; k < 3; k++) particles.push({ x: tip.x + rand(-10, 10), y: tip.y + rand(-6, 6), vx: rand(-90, 90), vy: rand(-110, -20), life: 0.6, maxLife: 0.6, color: biome.path2, size: rand(5, 9), kind: 'smoke', g: 0 });
    const swept = (x, y, r) => { const dist = Math.hypot(x - d.x, y - d.y); return dist < TAIL_REACH + r && dist > 18 && between(tailRel(d, x, y), a0 - d.tailSide * 0.12, a1); };
    if (!d.tailHit.has(player) && swept(player.x, player.y, 18)) {
      d.tailHit.add(player);
      const hp0 = player.hp; damagePlayer(Math.round(d.damage * (d.enraged ? 1.0 : 0.85)), d.x, d.y);
      if (player.hp < hp0) {
        const ka = Math.atan2(player.y - d.y, player.x - d.x) + d.tailSide * 1.05;
        player._tkb = { vx: Math.cos(ka) * 820, vy: Math.sin(ka) * 820, t: 0.4 };
        hitStop = Math.max(hitStop, 0.09); shake = Math.max(shake, 16); zoomKick = Math.max(zoomKick, 0.05);
        sfx('smash', player.x, player.y); addRing(player.x, player.y, 80, '#ffe8cc', 0.35, 6);
        addFloatText(player.x, player.y - 56, 'TAIL WHIP!', '#ffa94d', 20);
      }
    }
    forEachEnemy(o => {
      if (o === d || o.flying || o.type === 'dragon' || d.tailHit.has(o) || !swept(o.x, o.y, o.r)) return;
      d.tailHit.add(o); damageEnemy(o, Math.round(d.damage * 1.2), Math.atan2(o.y - d.y, o.x - d.x) + d.tailSide * 1.05, 620, true);
    });
    for (const c of companions) if (!c.down && !d.tailHit.has(c) && swept(c.x, c.y, 16)) { d.tailHit.add(c); damageComp(c, Math.round(d.damage * 0.7), d.x, d.y); }
    if (!d.tailWall && p > 0.5) { d.tailWall = true; blastWalls(tip.x, tip.y, 60, 40); }
    if (d.aiTimer <= 0) {
      d.aiState = 'recover'; d.aiTimer = d.enraged ? 0.75 : 1.0; d.tailCd = d.enraged ? 2.6 : 3.4; d.rearT = 0; d.tailWall = false; d.tailTrail = null;
      // the tail flops back in line behind the body (the chain-follow takes over again)
    }
    return;
  }
  // rear awareness: the wyrm feels a hero loitering at its back and answers with its tail
  if (st === 'chase' && !d.tailCut && !d.flying) {
    const rel = tailRel(d, player.x, player.y), dist = Math.hypot(player.x - d.x, player.y - d.y);
    if (Math.abs(rel) < TAIL_REAR && dist < TAIL_REACH + 10) d.rearT += dt; else d.rearT = Math.max(0, d.rearT - dt * 2);
    if (d.rearT > TAIL_LOITER && d.tailCd <= 0) {
      d.aiState = 'tail_wind'; d.tailWindT = d.enraged ? 0.55 : TAIL_WIND; d.aiTimer = d.tailWindT;
      d.tailSide = rel >= 0 ? 1 : -1; d.tailA = 0; sfx('roar', d.x, d.y);
      addFloatText(d.x, d.y - 104, 'TAIL SWEEP!', '#ffa94d', 18);
      if (!tailHintShown) { tailHintShown = true; addFloatText(player.x, player.y - 70, 'DASH THROUGH IT, OR STEP OUT OF REACH', '#ffe8cc', 13); }
      return;
    }
  }
  orig(d, dt);
}; })(updateDragon);

// blows landed from behind crack the tail, and enough of them sever it
damageEnemy = (function (orig) { return function (e, amount, angle) {
  if (!e || e.type !== 'dragon' || e.tailCut || e.flying || !e.tail || e.tail.length < 4) return orig.apply(this, arguments);
  const hp0 = e.hp, r = orig.apply(this, arguments), dealt = hp0 - e.hp;
  if (dealt > 0 && Math.abs(normalizeAngle(angle - e.facing)) < TAIL_REAR + 0.15) {
    e.tailDmg = (e.tailDmg || 0) + dealt;
    const need = e.maxHp * TAIL_SEVER_FRAC, t = tailTip(e), mid = e.tail[Math.floor(e.tail.length / 2)];
    spawnBurst(mid.x, mid.y - 20, '#ffe8cc', 5, 'spark');
    const mark = Math.floor(e.tailDmg / need * 3);
    if (mark > (e.tailMark || 0) && mark < 3) { e.tailMark = mark; addFloatText(mid.x, mid.y - 46, mark === 1 ? 'TAIL CRACKED' : 'TAIL SPLITTING!', '#ffd8a8', 15); sfx('crit', mid.x, mid.y); }
    if (e.tailDmg >= need && e.hp > 0 && enemies.includes(e)) severTail(e);
  }
  return r;
}; })(damageEnemy);

function severTail(d) {
  const cut = 2, cx = d.tail[cut].x, cy = d.tail[cut].y;
  tailBits.push({ pts: d.tail.slice(cut).map(s => ({ x: s.x, y: s.y })), t: 0, skin: d.skin, side: d.tailSide || 1 });
  d.tail = d.tail.slice(0, cut + 1); d.tailCut = true; d.speed *= 0.9;
  d.aiState = 'recover'; d.aiTimer = 2.8; d.flying = false; tailCuts++;
  d.hp -= Math.round(d.maxHp * 0.05);
  slowT = Math.max(slowT, 0.6); shake = Math.max(shake, 20); zoomKick = Math.max(zoomKick, 0.08); hitStop = Math.max(hitStop, 0.12);
  flash(d.skin.glow, 0.35); sfx('rend', cx, cy); sfx('roar', d.x, d.y); sfx('shatter', cx, cy);
  explosionFx(cx, cy, 70, d.skin.glow, false); addRing(cx, cy, 130, '#ffe8cc', 0.5, 8);
  spawnBurst(cx, cy - 20, '#a61e1e', 26, 'dot'); spawnBurst(cx, cy - 20, d.skin.glow, 18, 'ember');
  scorches.push({ x: cx, y: cy, r: 34, life: 14, blood: true });
  addFloatText(d.x, d.y - 120, 'TAIL SEVERED!', '#ffd43b', 30);
  addFloatText(d.x, d.y - 92, 'THE WYRM REELS', '#69db7c', 16);
  for (let i = 0; i < 4; i++) pickups.push({ x: cx + rand(-40, 40), y: cy + rand(-20, 30), type: 'gold', val: Math.round(20 + wave * 4), bob: i });
  spawnLoot(cx + rand(-20, 20), cy + 26, 0.6);
  if (typeof questEvent === 'function') questEvent('sever', d);
  if (d.hp <= 0) killEnemy(d);
}

// ---- the severed tail: thrashes, bleeds embers, then lies still and fades ----
function stepTailBits(dt) {
  if (tailWave !== wave) { tailWave = wave; tailBits = []; }
  for (const b of tailBits) {
    b.t += dt;
    if (b.t < 3 && particles.length < MAXP && Math.random() < dt * 20) { const p = b.pts[0]; particles.push({ x: p.x, y: p.y - 6, vx: rand(-30, 30), vy: rand(-70, -20), life: 0.6, maxLife: 0.6, color: Math.random() < 0.5 ? b.skin.glow : '#a61e1e', size: rand(3, 6), kind: 'ember', g: 0 }); }
  }
  tailBits = tailBits.filter(b => b.t < TAIL_BIT_LIFE);
}
updateFx = (function (orig) { return function (dt) { orig(dt); stepTailBits(dt); }; })(updateFx);
resetGame = (function (orig) { return function () { tailCuts = 0; tailBits = []; return orig.apply(this, arguments); }; })(resetGame);

function tailStump(sk, fl) {
  ctx.fillStyle = fl ? '#fff' : '#4a0c0c'; ctx.beginPath(); ctx.ellipse(1, 0, 4.5, 8, 0, 0, TAU); ctx.fill();
  if (fl) return;
  ctx.fillStyle = '#b02525'; ctx.beginPath(); ctx.ellipse(1.5, 0, 3, 5.8, 0, 0, TAU); ctx.fill();
  ctx.save(); ctx.globalAlpha *= 0.55 + 0.35 * Math.sin(time * 6); ctx.fillStyle = sk.glow;
  ctx.beginPath(); ctx.ellipse(2, 0, 1.6, 3.2, 0, 0, TAU); ctx.fill(); ctx.restore();
}
function drawTailBit(b) {
  const sk = b.skin, n = b.pts.length, thr = Math.max(0, 1 - b.t / 2.6), fade = Math.min(1, (TAIL_BIT_LIFE - b.t) / 1.5);
  const pts = b.pts.map((p, i) => { // thrash: a travelling wave down the severed length, dying away
    const k = i / (n - 1 || 1), w = Math.sin(b.t * 15 - i * 0.9) * 14 * thr * k + Math.sin(b.t * 6.5 + i) * 4 * thr;
    const q = b.pts[Math.min(n - 1, i + 1)], o = b.pts[Math.max(0, i - 1)], dx = q.x - o.x, dy = q.y - o.y, l = Math.hypot(dx, dy) || 1;
    return [p.x - dy / l * w, p.y + dx / l * w - 8 - Math.abs(Math.sin(b.t * 15 - i)) * 6 * thr * k];
  });
  ctx.save(); ctx.globalAlpha *= fade;
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; // shadow
  for (const p of pts) { ctx.beginPath(); ctx.ellipse(p[0], p[1] + 12, 11, 5, 0, 0, TAU); ctx.fill(); }
  const L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], c = pts[Math.min(n - 1, i + 1)], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1, w = 10 * (1 - i / n) + 2.5;
    L.push([pts[i][0] - dy / l * w, pts[i][1] + dx / l * w]); R.push([pts[i][0] + dy / l * w, pts[i][1] - dx / l * w]);
  }
  ctx.fillStyle = sk.body; ctx.strokeStyle = cShade(sk.body, -0.62); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(L[0][0], L[0][1]); for (let i = 1; i < n; i++) ctx.lineTo(L[i][0], L[i][1]);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = sk.belly;
  for (let i = 1; i < n - 1; i++) { const top = L[i][1] < R[i][1] ? L[i] : R[i], h = 7 * (1 - i / n) + 3; ctx.beginPath(); ctx.moveTo(top[0] - 3, top[1] + 1); ctx.lineTo(top[0], top[1] - h); ctx.lineTo(top[0] + 3, top[1] + 1); ctx.fill(); }
  const tip = pts[n - 1], pre = pts[n - 2] || pts[0];
  ctx.save(); ctx.translate(tip[0], tip[1]); ctx.rotate(Math.atan2(tip[1] - pre[1], tip[0] - pre[0]));
  ctx.fillStyle = sk.wing; ctx.strokeStyle = cShade(sk.wing, -0.62); ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(10, -11); ctx.lineTo(22, 0); ctx.lineTo(10, 11); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  const p0 = pts[0], p1 = pts[1] || p0; ctx.save(); ctx.translate(p0[0], p0[1]); ctx.rotate(Math.atan2(p0[1] - p1[1], p0[0] - p1[0]));
  tailStump(sk, false); ctx.restore();
  ctx.restore();
}

// ground marks: the crescent the sweep will cover, then the whip's swoosh
function drawTailGround() {
  for (const b of tailBits) drawTailBit(b);
  for (const d of enemies) {
    if (d.type !== 'dragon' || (d.aiState !== 'tail_wind' && d.aiState !== 'tail_sweep')) continue;
    const base = d.facing + Math.PI, s = d.tailSide, a0 = base - s * TAIL_COIL, a1 = base + s * tailSweepEnd(d), ccw = s < 0;
    ctx.save(); ctx.translate(d.x, d.y); ctx.scale(1, 0.92);
    if (d.aiState === 'tail_wind') {
      const p = 1 - Math.max(0, d.aiTimer) / d.tailWindT;
      ctx.globalAlpha = 0.22 + 0.24 * p; ctx.fillStyle = '#ff5a1f';
      ctx.beginPath(); ctx.arc(0, 0, TAIL_REACH, a0, a1, ccw); ctx.arc(0, 0, 34, a1, a0, !ccw); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 0.5 + 0.4 * p; ctx.strokeStyle = '#ffd8a8'; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -time * 60;
      ctx.beginPath(); ctx.arc(0, 0, TAIL_REACH, a0, a1, ccw); ctx.stroke(); ctx.setLineDash([]);
      // the filling edge shows how soon it comes
      ctx.globalAlpha = 0.45 * p; ctx.fillStyle = '#ffc078';
      ctx.beginPath(); ctx.arc(0, 0, 34 + (TAIL_REACH - 34) * p, a0, a1, ccw); ctx.arc(0, 0, 34, a1, a0, !ccw); ctx.closePath(); ctx.fill();
    } else if (d.tailTrail && d.tailTrail.length > 1 && (d.tailTrail[d.tailTrail.length - 1].a - d.tailTrail[0].a) * s > 0.02) {
      const tr = d.tailTrail, b0 = base + tr[0].a, b1 = base + tr[tr.length - 1].a;
      ctx.globalAlpha = 0.55; ctx.fillStyle = d.skin.glow;
      ctx.beginPath(); ctx.arc(0, 0, TAIL_REACH, b0, b1, ccw); ctx.arc(0, 0, TAIL_REACH * 0.45, b1, b0, !ccw); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 0.9; ctx.strokeStyle = '#fff4e6'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, TAIL_REACH - 4, b0, b1, ccw); ctx.stroke();
    }
    ctx.restore();
  }
}
drawArtsGround = (function (orig) { return function () { orig(); drawTailGround(); }; })(drawArtsGround);
