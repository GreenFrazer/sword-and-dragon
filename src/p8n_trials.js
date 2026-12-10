// ======================= TRIALS (objective waves inside the hunt) =======================
// Every sixth wave from wave 7 (7, 13, 19, ...) is a Trial instead of an ordinary wave, cycling
//   HOLD THE BRIDGE  - foes pour over a river; let no more than a few slip past the gate
//   EMBER RUN        - carry a dying brand from pyre to pyre before its fuse burns out
//   THE LAST BEACON  - chop logs, feed the beacon, then keep it burning against the horde
// They are never dragon waves, never run in the Pit, and get harder each time (more foes, a lower breach limit,
// a shorter fuse, more logs, a longer burn). Winning pays gold, loot and embers; losing only loses the prize.
var trial = null, trialWins = 0, trialsMet = 0, trialFeedT = 0;
const TRIAL_KINDS = ['bridge', 'ember', 'beacon'];
const TRIAL_NAMES = { bridge: 'HOLD THE BRIDGE', ember: 'EMBER RUN', beacon: 'THE LAST BEACON' };
const RIVER_CX = 1180, RIVER_HW = 60, BRIDGE_HH = 70, GATE_X = 380;

function trialIndex(w) { return (w >= 7 && w % 6 === 1) ? (w - 7) / 6 : -1; }
function trialKindFor(w) { const n = trialIndex(w); return n < 0 || pitRun ? null : TRIAL_KINDS[n % 3]; }
function isTrialKind(k) { return TRIAL_KINDS.indexOf(k) >= 0; }
function trialLive() { return !!trial && !trial.over; }

waveKind = (function (orig) { return function (w) { return trialKindFor(w) || orig.apply(this, arguments); }; })(waveKind);
trialHold = (function (orig) { return function () { return trialLive() && trial.kind !== 'bridge' || orig.apply(this, arguments); }; })(trialHold);
spawnGap = (function (orig) {
  return function () {
    if (!trial || !isTrialKind(curKind)) return orig.apply(this, arguments);
    return trial.kind === 'beacon' && trial.phase === 'fuel' ? Math.max(1.0, 1.9 - wave * 0.03) : Math.max(0.55, 1.15 - wave * 0.025);
  };
})(spawnGap);

function trialMix(count, w) {
  const q = [];
  for (let i = 0; i < count; i++) {
    if (w >= 5 && i % 7 === 6) q.push('bomber');
    else if (w >= 3 && i % 5 === 4) q.push('archer');
    else if (w >= 2 && i % 3 === 2) q.push('shield');
    else if (w >= 2 && i % 4 === 3) q.push('brute');
    else q.push('grunt');
  }
  return q;
}

// ---- setting a trial up ----
specialQueue = (function (orig) {
  return function (kind, w) {
    if (!isTrialKind(kind)) return orig.apply(this, arguments);
    const n = trialIndex(w); trialsMet++;
    trial = { kind, n, w, over: null, t: 0, msgT: 0 };
    if (kind === 'bridge') {
      trial.by = rand(520, 880); trial.breach = 0; trial.limit = Math.max(3, 7 - n); trial.total = 10 + w * 2;
      return { queue: trialMix(trial.total, w), banner: 'HOLD THE BRIDGE' };
    }
    if (kind === 'ember') {
      trial.count = Math.min(5, 3 + Math.floor((n + 1) / 2)); trial.fuseMax = Math.max(9, 17 - n); trial.fuse = trial.fuseMax;
      trial.tries = 3; trial.carry = false; trial.lit = 0; trial.pyres = []; trial.brand = null;
      return { queue: trialMix(12 + w, w), banner: 'EMBER RUN' };
    }
    trial.need = Math.min(WOOD_MAX, 8 + n); trial.fuel = 0; trial.phase = 'fuel'; trial.burn = 0; trial.burnMax = Math.min(60, 28 + 4 * n);
    trial.hp = 100; trial.fedT = 0; trial.bx = WORLD_W / 2; trial.by = WORLD_H / 2;
    return { queue: trialMix(10 + w, w), banner: 'THE LAST BEACON' };
  };
})(specialQueue);

function trialPlace() { // after the arena exists: put the objective on the map and the hero at the start
  const t = trial; if (!t) return;
  const clear = (x, y, r) => { trees = trees.filter(o => Math.hypot(o.x - x, o.y - y) > r); props = props.filter(o => Math.hypot(o.x - x, o.y - y) > r); hazards = hazards.filter(o => Math.hypot(o.x - x, o.y - y) > r); };
  if (t.kind === 'bridge') {
    trees = trees.filter(o => Math.abs(o.x - RIVER_CX) > RIVER_HW + 40); props = props.filter(o => Math.abs(o.x - RIVER_CX) > RIVER_HW + 30);
    player.x = RIVER_CX - RIVER_HW - 90; player.y = t.by; bannerSub = 'Let no more than ' + t.limit + ' through the gate';
  } else if (t.kind === 'ember') {
    let x = player.x, y = player.y; const pts = [];
    for (let i = 0; i < t.count; i++) {
      for (let k = 0; k < 150; k++) {
        const a = rand(0, TAU), d = rand(340, 600), nx = x + Math.cos(a) * d, ny = y + Math.sin(a) * d;
        if (nx > 200 && nx < WORLD_W - 200 && ny > 200 && ny < WORLD_H - 180 && pts.every(p => Math.hypot(p.x - nx, p.y - ny) > 280)) { x = nx; y = ny; break; }
      }
      pts.push({ x, y, lit: false }); clear(x, y, 120);
    }
    t.pyres = pts; t.brand = { x: player.x + 60, y: player.y }; bannerSub = 'Carry the brand through ' + t.count + ' pyres';
  } else {
    let x = WORLD_W / 2, y = WORLD_H / 2;
    for (let k = 0; k < 60; k++) { x = rand(300, WORLD_W - 300); y = rand(300, WORLD_H - 260); if (Math.hypot(x - player.x, y - player.y) > 380) break; }
    t.bx = x; t.by = y; clear(x, y, 110); bannerSub = 'Chop logs to feed the beacon';
  }
}
startWave = (function (orig) {
  return function (w) {
    trial = null; trialFeedT = 0;
    const r = orig.apply(this, arguments);
    if (trial && isTrialKind(curKind)) { trialPlace(); sfx('roar'); }
    return r;
  };
})(startWave);
resetGame = (function (orig) { return function () { trial = null; trialWins = 0; trialsMet = 0; return orig.apply(this, arguments); }; })(resetGame);
runEmbers = (function (orig) { return function () { const r = orig.apply(this, arguments); r.base += 25 * trialWins; return r; }; })(runEmbers);

// ---- the bridge: a river nobody crosses except on the planks; foes spawn on the far bank ----
function riverBlock(ent, radius) {
  if (!trial || trial.kind !== 'bridge' || trial.over || ent.flying) return;
  const L = RIVER_CX - RIVER_HW, R = RIVER_CX + RIVER_HW;
  if (Math.abs(ent.y - trial.by) < BRIDGE_HH - radius * 0.3) return;
  if (ent.x > L - radius && ent.x < R + radius) ent.x = ent.x < RIVER_CX ? L - radius : R + radius;
}
pushOutOfHouses = (function (orig) { return function (ent, radius, dt) { orig.apply(this, arguments); if (trial) riverBlock(ent, radius); }; })(pushOutOfHouses);
spawnEnemy = (function (orig) {
  return function (type) {
    const n = enemies.length; orig.apply(this, arguments);
    if (!trial || trial.over || !isTrialKind(curKind) || enemies.length <= n || type === 'dragon') return;
    const e = enemies[enemies.length - 1];
    if (trial.kind === 'bridge') { e.x = rand(RIVER_CX + RIVER_HW + 150, WORLD_W - 90); e.y = rand(110, WORLD_H - 110); e.runner = type !== 'archer'; }
    else if (trial.kind === 'beacon' && trial.phase === 'burn' && type !== 'archer' && Math.random() < 0.45) e.seek = true;
  };
})(spawnEnemy);

// ---- each frame ----
function trialSay(txt, col) { addFloatText(player.x, player.y - 90, txt, col || '#ffe9b0', 20); }
function trialWin(msg) {
  const t = trial; t.over = 'win'; trialWins++; waveQueue.length = 0;
  const g = Math.round(60 + 25 * wave); gold += g;
  spawnLoot(player.x + 30, player.y + 20, 1.6); healPlayer(Math.round(player.maxHp * 0.3));
  bannerText = 'TRIAL WON'; bannerSub = msg + ' · +' + g + ' gold · loot'; bannerT = 3.2; bannerMax = 3.2;
  flash('#ffd76a', 0.35); sfx('roar'); shake = Math.max(shake, 8);
  for (let i = 0; i < 20; i++) spawnBurst(player.x + rand(-60, 60), player.y + rand(-60, 20), '#ffd76a', 3, 'spark');
}
function trialFail(msg) {
  const t = trial; t.over = 'fail'; waveQueue.length = 0;
  bannerText = 'TRIAL LOST'; bannerSub = msg; bannerT = 3.2; bannerMax = 3.2; flash('#400010', 0.3); sfx('gameover');
}
function trialNova(x, y, r) { forEachEnemy(e => { if (e.flying || e.type === 'dragon') return; const d = Math.hypot(e.x - x, e.y - y); if (d < r) { const a = Math.atan2(e.y - y, e.x - x); e.vx += Math.cos(a) * 520; e.vy += Math.sin(a) * 520; e.stun = Math.max(e.stun || 0, 0.5); } }); spawnBurst(x, y, '#ffb347', 26, 'spark'); }
function trialFeed(dt, per) { // keeps the foes coming for as long as the objective lasts
  if (waveQueue.length >= 3) return;
  trialFeedT -= dt; if (trialFeedT > 0) return; trialFeedT = 2.5;
  const add = trialMix(per, wave); for (const k of add) waveQueue.push(k); waveTotal += add.length;
}
function stepTrial(dt) {
  const t = trial; if (!t || !isTrialKind(curKind) || state !== 'play') return;
  t.t += dt; if (t.over) return;
  if (t.kind === 'bridge') {
    const L = RIVER_CX - RIVER_HW, R = RIVER_CX + RIVER_HW;
    for (const e of enemies.slice()) {
      if (e.flying || e.type === 'dragon') continue;
      if (e.x > R - 10 && e.x < R + 280 && Math.abs(e.y - t.by) > BRIDGE_HH - 24) e.y += Math.sign(t.by - e.y) * Math.min(Math.abs(t.by - e.y), e.speed * 0.85 * dt); // the foes crowd on to the planks
      if (e.runner && e.x < L && Math.hypot(e.x - player.x, e.y - player.y) > 130) { e.x -= e.speed * 0.9 * dt; e.y += Math.sign(t.by - e.y) * Math.min(Math.abs(t.by - e.y), 40 * dt); } // a runner races for the gate
      if (e.runner && e.x < GATE_X) {
        enemies.splice(enemies.indexOf(e), 1); t.breach++; shake = Math.max(shake, 7); flash('#8a0010', 0.22); sfx('hurt');
        addFloatText(GATE_X + 20, t.by - 40, `BREACH ${t.breach}/${t.limit}`, '#ff6b6b', 22);
      }
    }
    if (t.breach > t.limit) trialFail('The gate is overrun');
    else if (waveQueue.length === 0 && enemies.length === 0) trialWin(t.breach ? t.breach + ' slipped through' : 'Not one slipped through');
  } else if (t.kind === 'ember') {
    trialFeed(dt, 5);
    const br = t.brand;
    if (!t.carry) {
      if (br && Math.hypot(player.x - br.x, player.y - br.y) < 44) { t.carry = true; t.fuse = t.fuseMax; trialSay('THE BRAND BURNS — RUN!', '#ffb347'); sfx('coin'); }
    } else {
      t.fuse -= dt; br.x = player.x; br.y = player.y - 10;
      const p = t.pyres[t.lit];
      if (p && Math.hypot(player.x - p.x, player.y - p.y) < 58) {
        p.lit = true; t.lit++; t.fuse = t.fuseMax; gold += 20 + 5 * wave; trialNova(p.x, p.y, 240); sfx('roar'); shake = Math.max(shake, 6); flash('#ff9a3a', 0.2);
        trialSay(`PYRE ${t.lit}/${t.count} LIT`, '#ffd76a');
        if (t.lit >= t.count) { t.carry = false; t.brand = null; trialWin('The pyres blaze'); }
      } else if (t.fuse <= 0) {
        t.carry = false; t.tries--; const last = t.lit ? t.pyres[t.lit - 1] : { x: player.x, y: player.y };
        t.brand = { x: last.x + 40, y: last.y + 30 }; sfx('hurt'); trialSay(t.tries > 0 ? 'THE BRAND GUTTERS — RELIGHT IT' : 'THE EMBER DIES', '#ff6b6b');
        if (t.tries <= 0) trialFail('The ember died');
      }
    }
  } else {
    trialFeed(dt, 6);
    const dx = player.x - t.bx, dy = player.y - t.by;
    if (t.phase === 'fuel') {
      t.fedT -= dt;
      if (Math.hypot(dx, dy) < 100 && wood > 0 && t.fedT <= 0) {
        wood--; t.fuel++; t.fedT = 0.2; sfx('coin'); addFloatText(t.bx, t.by - 70, `${t.fuel}/${t.need} 🪵`, '#d9b27c', 18);
        if (t.fuel >= t.need) { t.phase = 'burn'; t.burn = t.burnMax; flash('#ff9a3a', 0.4); sfx('roar'); shake = Math.max(shake, 8); bannerText = 'THE BEACON BURNS'; bannerSub = 'Hold it for ' + Math.round(t.burnMax) + ' seconds'; bannerT = 2.6; bannerMax = 2.6; trialFeedT = 0; }
      }
    } else {
      t.burn -= dt; let touch = 0;
      for (const e of enemies) {
        if (e.seek && Math.hypot(e.x - player.x, e.y - player.y) > 130) { const a = Math.atan2(t.by - e.y, t.bx - e.x); e.x += Math.cos(a) * e.speed * 0.8 * dt; e.y += Math.sin(a) * e.speed * 0.8 * dt; }
        if (!e.flying && Math.hypot(e.x - t.bx, e.y - t.by) < 80) touch++;
      }
      t.hp = Math.min(100, t.hp + (touch ? -4 * touch : 3) * dt);
      if (t.hp <= 0) { t.hp = 0; trialFail('The beacon was snuffed out'); }
      else if (t.burn <= 0) trialWin('The beacon was held');
    }
  }
}
stepSimulation = (function (orig) { return function (dt) { const r = orig.apply(this, arguments); stepTrial(dt); return r; }; })(stepSimulation);
damagePlayer = (function (orig) {
  return function () { const hp = player.hp, r = orig.apply(this, arguments); if (trialLive() && trial.kind === 'ember' && trial.carry && player.hp < hp) trial.fuse -= 1.2; return r; };
})(damagePlayer);

// ---- the map ----
function trialDrawRiver() {
  const t = trial; if (!t || t.kind !== 'bridge') return;
  const L = RIVER_CX - RIVER_HW, R = RIVER_CX + RIVER_HW, y0 = t.by - BRIDGE_HH, y1 = t.by + BRIDGE_HH, live = !t.over;
  if (live) {
    const g = ctx.createLinearGradient(L, 0, R, 0); g.addColorStop(0, '#173c5a'); g.addColorStop(0.5, '#2a6a92'); g.addColorStop(1, '#173c5a');
    ctx.fillStyle = g; ctx.fillRect(L, 0, R - L, WORLD_H);
    ctx.strokeStyle = 'rgba(210,235,255,.28)'; ctx.lineWidth = 2;
    for (let i = 0; i < 40; i++) { const yy = (i * 37 + time * 30) % WORLD_H, xx = L + 14 + ((i * 53) % (R - L - 28)); ctx.beginPath(); ctx.moveTo(xx, yy); ctx.quadraticCurveTo(xx + 10, yy + 4, xx + 22, yy); ctx.stroke(); }
    ctx.fillStyle = 'rgba(8,24,36,.5)'; ctx.fillRect(L - 5, 0, 5, WORLD_H); ctx.fillRect(R, 0, 5, WORLD_H);
  }
  ctx.fillStyle = '#7a5530'; ctx.fillRect(L - 14, y0, R - L + 28, y1 - y0);
  ctx.strokeStyle = '#3d2711'; ctx.lineWidth = 2;
  for (let x = L - 14; x < R + 14; x += 17) { ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke(); }
  ctx.fillStyle = '#4a2f16'; ctx.fillRect(L - 14, y0 - 6, R - L + 28, 8); ctx.fillRect(L - 14, y1 - 2, R - L + 28, 8);
  for (const x of [L - 10, RIVER_CX, R + 6]) { ctx.fillStyle = '#2d1c0c'; ctx.fillRect(x - 3, y0 - 14, 7, 12); ctx.fillRect(x - 3, y1 + 2, 7, 12); }
  if (live) { // the gate the foes race for
    const gx = GATE_X, p = 0.5 + 0.5 * Math.sin(time * 5);
    ctx.strokeStyle = `rgba(255,90,90,${0.35 + 0.25 * p})`; ctx.lineWidth = 3; ctx.setLineDash([14, 12]); ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, WORLD_H); ctx.stroke(); ctx.setLineDash([]);
    for (const s of [-1, 1]) { const ty = t.by + s * 70; ctx.fillStyle = '#4a2f16'; ctx.fillRect(gx - 4, ty - 40, 8, 44); drawGlow(gx, ty - 44, 60, '#ff9a3a', 0.25 + 0.1 * p); ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.arc(gx, ty - 46, 7 + p, 0, TAU); ctx.fill(); }
    ctx.font = '700 15px Georgia,serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd0d0'; ctx.fillText('THE GATE', gx, t.by - 96);
  }
}
function trialDrawPyre(p, i) {
  const t = trial, act = !p.lit && t.lit === i && t.carry, pp = 0.5 + 0.5 * Math.sin(time * 7 + i);
  ctx.save(); ctx.translate(p.x, p.y);
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0, 6, 30, 10, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#3b3b44'; ctx.beginPath(); ctx.moveTo(-22, 4); ctx.lineTo(-14, -26); ctx.lineTo(14, -26); ctx.lineTo(22, 4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#6a6a78'; ctx.lineWidth = 2; ctx.stroke();
  if (p.lit) { drawGlow(0, -40, 120, '#ff9a3a', 0.45); ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.moveTo(-14, -26); ctx.quadraticCurveTo(-16 - pp * 4, -56, 0, -76 - pp * 8); ctx.quadraticCurveTo(16 + pp * 4, -56, 14, -26); ctx.fill(); ctx.fillStyle = '#fff1b8'; ctx.beginPath(); ctx.moveTo(-7, -28); ctx.quadraticCurveTo(0, -56, 7, -28); ctx.fill(); }
  else if (act) { ctx.strokeStyle = `rgba(255,215,106,${0.5 + 0.4 * pp})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 4, 40 + 6 * pp, 14 + 2 * pp, 0, 0, TAU); ctx.stroke(); drawGlow(0, -30, 70, '#ffd76a', 0.2); }
  else { ctx.fillStyle = '#2a2a30'; ctx.fillRect(-10, -30, 20, 6); }
  ctx.restore();
}
function trialDrawBrand() {
  const t = trial, b = t && t.brand; if (!b || t.over) return;
  const p = 0.5 + 0.5 * Math.sin(time * 9), k = t.carry ? Math.max(0.25, t.fuse / t.fuseMax) : 1;
  ctx.save(); ctx.translate(b.x, b.y - (t.carry ? 30 : 0));
  drawGlow(0, 0, 70 * k + 20, '#ff7a1a', 0.35 + 0.15 * p);
  ctx.fillStyle = '#ff9a3a'; ctx.beginPath(); ctx.arc(0, 0, (6 + 3 * p) * (0.6 + 0.4 * k), 0, TAU); ctx.fill(); ctx.fillStyle = '#fff1b8'; ctx.beginPath(); ctx.arc(0, 0, 3 * k + 1, 0, TAU); ctx.fill();
  if (!t.carry) { ctx.font = '700 12px Georgia,serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe9b0'; ctx.fillText(t.tries < 3 || t.lit ? 'RELIGHT THE BRAND' : 'TAKE THE BRAND', 0, -24); }
  ctx.restore();
}
function trialDrawBeacon() {
  const t = trial; if (!t) return;
  const burning = t.phase === 'burn' && !t.over, p = 0.5 + 0.5 * Math.sin(time * 6), done = t.over === 'win';
  ctx.save(); ctx.translate(t.bx, t.by);
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0, 8, 42, 13, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#4b4650'; ctx.beginPath(); ctx.moveTo(-34, 8); ctx.lineTo(-18, -92); ctx.lineTo(18, -92); ctx.lineTo(34, 8); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#7d7886'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#37333c'; ctx.fillRect(-26, -104, 52, 14);
  const logs = Math.min(t.phase === 'fuel' ? t.fuel : t.need, t.need);
  for (let i = 0; i < logs; i++) { ctx.fillStyle = i % 2 ? '#8b5a2b' : '#6e4520'; ctx.fillRect(-20 + (i % 4) * 10 + (Math.floor(i / 4) % 2) * 3, -112 - Math.floor(i / 4) * 8, 10, 8); }
  if (burning || done) { drawGlow(0, -120, 200 + 20 * p, '#ff9a3a', 0.5); ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.moveTo(-24, -112); ctx.quadraticCurveTo(-30 - p * 6, -160, 0, -196 - p * 14); ctx.quadraticCurveTo(30 + p * 6, -160, 24, -112); ctx.fill(); ctx.fillStyle = '#fff1b8'; ctx.beginPath(); ctx.moveTo(-11, -114); ctx.quadraticCurveTo(0, -156, 11, -114); ctx.fill(); }
  if (burning) { ctx.strokeStyle = `rgba(255,215,106,${0.18 + 0.12 * p})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 4, 80, 0, TAU); ctx.stroke(); }
  if (t.phase === 'fuel' && !t.over) { const near = Math.hypot(player.x - t.bx, player.y - t.by) < 100; ctx.strokeStyle = `rgba(255,215,106,${near ? 0.8 : 0.3})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 6, 60 + 5 * p, 20, 0, 0, TAU); ctx.stroke(); }
  ctx.restore();
}
worldDraw.push(function () {
  const t = trial; if (!t || !isTrialKind(curKind) || state === 'title') return [];
  if (t.kind === 'bridge') return [{ y: -9999, f: trialDrawRiver }];
  if (t.kind === 'ember') { const o = t.pyres.map((p, i) => ({ y: p.y, f: () => trialDrawPyre(p, i) })); if (t.brand) o.push({ y: t.carry ? player.y + 1 : t.brand.y, f: trialDrawBrand }); return o; }
  return [{ y: t.by, f: trialDrawBeacon }];
});

// ---- HUD chip, minimap markers and the off-screen arrow ----
function trialTarget() {
  const t = trial; if (!t || t.over) return null;
  if (t.kind === 'ember') { if (!t.carry) return t.brand ? { x: t.brand.x, y: t.brand.y, ic: '🔥' } : null; const p = t.pyres[t.lit]; return p ? { x: p.x, y: p.y, ic: '🔥' } : null; }
  if (t.kind === 'beacon') return { x: t.bx, y: t.by, ic: '🗼' };
  return null;
}
function trialChipText() {
  const t = trial; if (!t) return '';
  if (t.over) return TRIAL_NAMES[t.kind] + (t.over === 'win' ? ' · WON' : ' · LOST');
  if (t.kind === 'bridge') return `HOLD THE BRIDGE · THROUGH ${t.breach}/${t.limit} · FOES ${waveQueue.length + enemies.length}`;
  if (t.kind === 'ember') return t.carry ? `EMBER RUN · PYRE ${t.lit + 1}/${t.count} · FUSE ${Math.max(0, t.fuse).toFixed(1)}s` : `EMBER RUN · TAKE THE BRAND · ${'🔥'.repeat(t.tries)}`;
  return t.phase === 'fuel' ? `LAST BEACON · LOGS ${t.fuel}/${t.need}` + (wood ? ` · CARRYING ${wood}` : ' · CHOP TREES 🪓') : `LAST BEACON · BURNING ${Math.ceil(t.burn)}s · ${Math.round(t.hp)}%`;
}
updateHUD = (function (orig) {
  return function () {
    orig.apply(this, arguments);
    const el = $('trial-chip'); if (!el) return;
    if (trial && isTrialKind(curKind) && state !== 'title') { // write only what changed: this runs every frame
      const tx = trialChipText(), col = trial.over === 'fail' ? '#ffb0b0' : (trial.kind === 'ember' && trial.carry && trial.fuse < 4 ? '#ffb347' : '');
      if (el.style.display !== 'block') el.style.display = 'block'; if (el.textContent !== tx) el.textContent = tx; if (el.style.color !== col) el.style.color = col;
    } else if (el.style.display !== 'none') el.style.display = 'none';
  };
})(updateHUD);
drawMinimap = (function (orig) {
  return function () {
    orig.apply(this, arguments);
    const t = trial; if (!t || state !== 'play' || !isTrialKind(curKind)) return;
    const sx = 150 / WORLD_W, sy = 117 / WORLD_H, p = 0.5 + 0.5 * Math.sin(time * 5);
    if (t.kind === 'bridge' && !t.over) { mctx.fillStyle = 'rgba(70,150,210,.75)'; mctx.fillRect((RIVER_CX - RIVER_HW) * sx, 0, RIVER_HW * 2 * sx, 117); mctx.fillStyle = '#c89a5a'; mctx.fillRect((RIVER_CX - RIVER_HW) * sx - 1, (t.by - BRIDGE_HH) * sy, RIVER_HW * 2 * sx + 2, BRIDGE_HH * 2 * sy); }
    if (t.kind === 'ember') for (let i = 0; i < t.pyres.length; i++) { const q = t.pyres[i]; mctx.fillStyle = q.lit ? '#ff9a3a' : (i === t.lit ? '#ffd76a' : '#6a6a78'); mctx.fillRect(q.x * sx - 3, q.y * sy - 3, 6, 6); }
    if (t.kind === 'beacon') { mctx.fillStyle = t.phase === 'burn' ? '#ff9a3a' : '#d9b27c'; mctx.fillRect(t.bx * sx - 4, t.by * sy - 4, 8, 8); }
    const g = trialTarget(); if (!g) return;
    mctx.strokeStyle = `rgba(255,215,106,${0.4 + 0.5 * p})`; mctx.lineWidth = 1.5; mctx.beginPath(); mctx.arc(g.x * sx, g.y * sy, 6 + 2 * p, 0, TAU); mctx.stroke();
    const s = worldToScreen(g.x, g.y - 30);
    if (!(s.x > 30 && s.x < W - 30 && s.y > 30 && s.y < H - 30)) {
      const a = Math.atan2(s.y - H / 2, s.x - W / 2), m = 50, x = Math.max(m, Math.min(W - m, s.x)), y = Math.max(m + 60, Math.min(H - m - 90, s.y));
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(1 + 0.12 * p, 1 + 0.12 * p);
      ctx.fillStyle = '#ffd76a'; ctx.strokeStyle = '#3a1a06'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-8, -13); ctx.lineTo(-3, 0); ctx.lineTo(-8, 13); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
      ctx.save(); ctx.font = '700 17px Georgia,serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const ix = x - Math.cos(a) * 28, iy = y - Math.sin(a) * 28;
      ctx.fillStyle = 'rgba(30,16,6,.9)'; ctx.beginPath(); ctx.arc(ix, iy, 14, 0, TAU); ctx.fill(); ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#ffe9b0'; ctx.fillText(g.ic, ix, iy + 1); ctx.restore();
    }
  };
})(drawMinimap);
