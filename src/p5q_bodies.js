// ======================= SOLID BODIES =======================
// Nothing on the field is a ghost any more. The hero, the allies and every foe have a body with a weight, and bodies
// push on each other instead of passing through:
//  * Weight decides who gives way (`bodyMass()`): a hero shoulders goblins aside, but a brute, a rare beast or the wyrm
//    barely budge, and a heavy body shoves a light one. A dash barges through any humanoid (so dashing past a brute's
//    wind-up still works) and stops dead with a THUD against a rare beast or the wyrm (`heavyFoe()`).
//  * The wyrm is not a circle. Its footprint is a chain of parts (`wyrmParts()`): the barrel of the body, the chest and
//    every link of the tail, laid on the ground in the same squashed perspective the art uses (`BODY_YS`). You walk round
//    it, never under it, and its tail is a wall you can be pinned against.
//  * Reach is measured to the body, not its middle (`bodyGap()`/`bodyPoint()`): the hero's swing lands on whichever part is
//    nearest (a blow on the tail always counts as a blow from behind, so it cracks), and the wyrm only bites from its
//    jaws (`wyrmBite()`), so its flank is safe from teeth.
//  * Knockback now has somewhere to go. A foe flung hard into a tree, a house, a barricade or another foe is SLAMMED:
//    hurt and dazed, and a foe it bowls into is hurt too (`bodySlam()`). Fight with your back to the open and their backs
//    to the trees.
//  * An enraged wyrm's scales are white-hot: pressing against its body or chest sears the hero (`SEAR_*`). The tail
//    stays cool, so the way in is still from behind.
const BODY_YS = 1.5;          // ground perspective: a vertical gap counts this much more than a horizontal one
const HERO_R = 13, HERO_R_MOUNT = 22, COMP_R = 0.8, FOE_R = 0.78;
const FOE_SEP = 0.85;         // foe to foe spacing (share of the two radii), as before
const SLAM_V = 200;           // a blow that sends a foe off this fast flings it (`e._flung`)
const SLAM_WIN = 0.35;        // seconds a flung foe can still slam into something
const SLAM_IN = 25;           // the least speed into a surface that still counts
const SLAM_DMG = 0.45;        // share of the hero's attack a slam deals (scaled by the speed)
const SLAM_STUN = 0.45;
const WYRM_JAW = 50;          // bite reach from the snout's ground point
const SEAR_T = 0.7, SEAR_DMG = 0.2, SEAR_TOUCH = 3;
var bodySlams = 0, searHintShown = false;

function bodyMass(e) {
  if (e === player) return player.mount ? 12 : (player.dashTime > 0 ? 20 : 2);
  if (e.type === 'dragon') return Infinity;
  let m = e.rare ? 14 : e.type === 'brute' ? 10 : e.type === 'shieldbearer' ? (e.hasShield ? 4 : 2.5) : e.type === 'archer' ? 0.8 : e.type === 'bomber' ? 0.9 : 1;
  if (e.nemesis) m *= 2; if (e.elite) m *= 1.5;
  return m;
}
function heavyFoe(e) { return e.type === 'dragon' || !!e.rare; } // a dash stops dead only on these; brutes and shields are barged aside

// the wyrm's footprint: body, chest and tail links (ground points, radii in the squashed metric)
function wyrmParts(d) {
  if (d._bpT === time && d._bpX === d.x && d._bpY === d.y && d._bpF === d.facing) return d._bp;
  const c = Math.cos(d.facing), s = Math.sin(d.facing) * 0.55, out = [
    { x: d.x, y: d.y + 2, r: 42, k: 'body' },
    { x: d.x + c * 34, y: d.y + s * 34 + 2, r: 26, k: 'chest' }
  ];
  const sweeping = d.aiState === 'tail_sweep';
  if (d.tail && !sweeping) for (let i = 0; i < d.tail.length; i++) { const n = d.tailCut ? 9 : d.tail.length; out.push({ x: d.tail[i].x, y: d.tail[i].y, r: 13 * Math.max(0, 1 - i / n) + 5, k: 'tail' }); }
  d._bp = out; d._bpT = time; d._bpX = d.x; d._bpY = d.y; d._bpF = d.facing;
  return out;
}
function wyrmJaw(d) { const c = Math.cos(d.facing), s = Math.sin(d.facing) * 0.55; return { x: d.x + c * 60, y: d.y + s * 60 + 4 }; }
function sqd(dx, dy) { return Math.hypot(dx, dy * BODY_YS); }
// the gap from a point to a foe's body (for ordinary foes this is exactly the old centre minus radius)
function bodyGap(e, x, y) {
  if (e.type !== 'dragon' || e.flying) return Math.hypot(e.x - x, e.y - y) - e.r;
  let g = Infinity;
  for (const p of wyrmParts(e)) { const v = sqd(p.x - x, p.y - y) - p.r; if (v < g) g = v; }
  return g;
}
// the nearest part of a foe's body to a point: {x, y, r, k}
function bodyPoint(e, x, y) {
  if (e.type !== 'dragon' || e.flying) return { x: e.x, y: e.y, r: e.r, k: 'body' };
  let best = null, g = Infinity;
  for (const p of wyrmParts(e)) { const v = sqd(p.x - x, p.y - y) - p.r; if (v < g) { g = v; best = p; } }
  return best;
}
// the wyrm only bites what is in front of its jaws
function wyrmBite(d) { const j = wyrmJaw(d); return sqd(player.x - j.x, player.y - j.y) < WYRM_JAW + HERO_R; }
// the angle a swing lands at: a blow on the tail is always a blow from behind
function bodyHitAng(e, bp) {
  if (e.type === 'dragon' && bp && bp.k === 'tail') return e.facing;
  return Math.atan2((bp ? bp.y : e.y) - player.y, (bp ? bp.x : e.x) - player.x);
}

// ---- resolving contacts ----
// push a (radius ra, mass ma) and b (rb, mb) apart; metric squashed by ys; returns the normal from a to b, or null
function bodyPush(a, ra, ma, b, rb, mb, ys) {
  let dx = b.x - a.x, dy = (b.y - a.y) * ys, d = Math.hypot(dx, dy);
  const min = ra + rb;
  if (d >= min) return null;
  if (d < 0.001) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d = Math.hypot(dx, dy); }
  const nx = dx / d, ny = dy / d, over = min - d;
  const wa = ma === Infinity ? 0 : (mb === Infinity ? 1 : mb / (ma + mb)), wb = 1 - wa;
  a.x -= nx * over * wa; a.y -= ny * over * wa / ys;
  b.x += nx * over * wb; b.y += ny * over * wb / ys;
  return { nx, ny: ny / ys, over };
}
function solidFoe(e) { return e && !e.flying && !e.dead && e.hp > 0; }

// replaces the old soft spacing: weighted pushes, wyrm parts, the hero, the allies, slams and searing scales
const sepList = []; // the sweep's sorted foes, reused frame to frame
function separateEnemies(dt) {
  dt = dt || 1 / 60;
  const slams = [];
  // foe against foe: a sweep along x. The foes are kept sorted by x (insertion sort on a reused list:
  // nearly sorted already from the last frame, so about linear) and each is tested only against those
  // whose x is near enough to touch, instead of every pair (n^2: 7,000 pairs for a Pit crowd of 120).
  const L = sepList; let n = 0, rmax = 0;
  for (const e of enemies) if (solidFoe(e) && e.type !== 'dragon') { L[n++] = e; e._sr = e.r * FOE_SEP; e._sm = bodyMass(e); if (e._sr > rmax) rmax = e._sr; }
  L.length = n;
  for (let i = 1; i < n; i++) { const e = L[i], x = e.x; let j = i - 1; while (j >= 0 && L[j].x > x) { L[j + 1] = L[j]; j--; } L[j + 1] = e; }
  for (let i = 0; i < n; i++) {
    const a = L[i], reach = a._sr + rmax, ax = a.x;
    for (let j = i + 1; j < n; j++) {
      const b = L[j];
      if (b.x - ax >= reach) break; // everything further along is further away still
      // a foe flung into another bowls it over
      const rvx = (a.vx || 0) - (b.vx || 0), rvy = (a.vy || 0) - (b.vy || 0);
      const nn = bodyPush(a, a._sr, a._sm, b, b._sr, b._sm, 1);
      if (!nn) continue;
      const closing = rvx * nn.nx + rvy * nn.ny;
      if (Math.abs(closing) > SLAM_IN) {
        const mover = closing > 0 ? a : b, hit = mover === a ? b : a;
        if (mover._flung && !(mover._slamCd > 0)) slams.push({ e: mover, hit, v: mover._flung.v, nx: closing > 0 ? nn.nx : -nn.nx, ny: closing > 0 ? nn.ny : -nn.ny, kind: 'foe' });
      }
    }
  }
  // the wyrm's parts against everything on foot
  const wyrms = enemies.filter(e => e.type === 'dragon' && solidFoe(e));
  for (const d of wyrms) {
    const parts = wyrmParts(d);
    for (const e of enemies) {
      if (e === d || !solidFoe(e)) continue;
      for (const p of parts) { const n = bodyPush(p, p.r, Infinity, e, e.r * FOE_R, 1, BODY_YS); if (n && e._flung && !(e._slamCd > 0)) slams.push({ e, hit: null, v: e._flung.v, nx: -n.nx, ny: -n.ny, kind: 'scales' }); }
    }
    for (const c of companions) if (!c.down) for (const p of parts) bodyPush(p, p.r, Infinity, c, c.r * COMP_R, 1, BODY_YS);
  }
  // allies against foes
  for (const c of companions) {
    if (c.down) continue;
    for (const e of enemies) if (solidFoe(e) && e.type !== 'dragon') bodyPush(c, c.r * COMP_R, 2.5, e, e.r * FOE_R, bodyMass(e), 1);
  }
  // the hero
  if (state === 'play' && player && player.hp > 0) heroBodies(dt, wyrms);
  for (const s of slams) bodySlam(s.e, s.v, s.nx, s.ny, s.kind, s.hit);
  for (const e of enemies) { if (e._slamCd > 0) e._slamCd -= dt; if (e._flung && (e._flung.t -= dt) <= 0) e._flung = null; }
}

function heroBodies(dt, wyrms) {
  const hr = player.mount ? HERO_R_MOUNT : HERO_R, hm = bodyMass(player);
  let thud = null;
  for (const e of enemies) {
    if (!solidFoe(e) || e.type === 'dragon') continue;
    const em = bodyMass(e), n = bodyPush(player, hr, hm, e, e.r * FOE_R, em, 1);
    if (!n) continue;
    if (player.dashTime > 0 && heavyFoe(e)) thud = thud || { e, nx: n.nx, ny: n.ny };
    else if (player.dashTime <= 0 && n.over > 1.5 && Math.random() < dt * 6 && particles.length < MAXP) // shouldering through a crowd kicks up dust
      particles.push({ x: e.x, y: e.y + 2, vx: n.nx * 40, vy: n.ny * 40 - 10, life: 0.35, maxLife: 0.35, color: biome.path2, size: rand(3, 5), kind: 'smoke', g: 0 });
  }
  for (const d of wyrms) {
    let touch = null, tk = '';
    for (const p of wyrmParts(d)) {
      const n = bodyPush(p, p.r, Infinity, player, hr, hm, BODY_YS);
      if (!n) { if (p.k !== 'tail' && sqd(player.x - p.x, player.y - p.y) - p.r - hr < SEAR_TOUCH) { touch = touch || p; tk = tk || p.k; } continue; }
      if (p.k !== 'tail') { touch = p; tk = p.k; }
      if (player.dashTime > 0) thud = thud || { e: d, nx: n.nx, ny: n.ny };
    }
    searScales(d, touch, dt);
  }
  if (thud) dashThud(thud.e, thud.nx, thud.ny);
  player.x = Math.max(40, Math.min(WORLD_W - 40, player.x)); player.y = Math.max(50, Math.min(WORLD_H - 40, player.y));
}

// a dash that meets something it can't move stops dead
function dashThud(e, nx, ny) {
  player.dashTime = 0; player.vx = -nx * 150; player.vy = -ny * 150;
  shake = Math.max(shake, 8); hitStop = Math.max(hitStop, 0.04);
  sfx('bash', player.x, player.y); spawnBurst(player.x + nx * 16, player.y + ny * 16 - 22, '#ced4da', 10, 'spark');
  addRing(player.x + nx * 14, player.y + ny * 14, 34, '#e9ecef', 0.25, 4);
  addFloatText(player.x, player.y - 60, e.type === 'dragon' ? 'THUD! Scales like iron' : 'THUD!', '#ced4da', 15);
}

// an enraged wyrm's hide is white-hot: leaning on its body or chest burns
function searScales(d, part, dt) {
  if (!d.enraged || !part) { d._sear = Math.max(0, (d._sear || 0) - dt); return; }
  d._sear = (d._sear || 0) + dt;
  if (Math.random() < dt * 14 && particles.length < MAXP) particles.push({ x: (player.x + part.x) / 2 + rand(-6, 6), y: (player.y + part.y) / 2 - rand(10, 30), vx: rand(-20, 20), vy: rand(-80, -40), life: 0.5, maxLife: 0.5, color: Math.random() < 0.5 ? '#ff922b' : '#ffd43b', size: rand(3, 6), kind: 'ember', g: -20 });
  if (d._sear >= SEAR_T) {
    d._sear = 0;
    if (player.invuln > 0 || player.spinTime > 0) return;
    sfx('fire', player.x, player.y);
    damagePlayer(Math.max(3, Math.round(d.damage * SEAR_DMG)), d.x, d.y, true);
    addFloatText(player.x, player.y - 64, 'SEARING SCALES', '#ff922b', 14);
    if (!searHintShown) { searHintShown = true; addFloatText(player.x, player.y - 90, 'Its hide burns while it rages: strike the tail', '#ffd8a8', 15); }
  }
}

// ---- slams: knockback into something solid ----
function bodySlam(e, v, nx, ny, kind, other) {
  if (!enemies.includes(e) || e._slamCd > 0 || e.type === 'dragon') return;
  e._slamCd = 0.4; e._flung = null;
  const k = Math.min(1.6, v / 300), dmg = Math.max(4, Math.round(atkDmg() * SLAM_DMG * k));
  // bounce off what it hit, keeping a little of the speed
  const into = (e.vx || 0) * nx + (e.vy || 0) * ny;
  if (into > 0) { e.vx -= nx * into * 1.4; e.vy -= ny * into * 1.4; }
  e.stun = Math.max(e.stun || 0, SLAM_STUN);
  shake = Math.max(shake, 5); bodySlams++;
  spawnBurst(e.x + nx * e.r * 0.8, e.y + ny * e.r * 0.8 - 18, kind === 'tree' ? '#a9e34b' : '#dee2e6', 10, 'spark');
  addRing(e.x + nx * e.r, e.y + ny * e.r, 30, '#ffe8cc', 0.25, 4);
  sfxLater('bash', 0.01, e.x, e.y);
  addFloatText(e.x, e.y - 56, kind === 'foe' ? 'BOWLED OVER!' : 'SLAMMED!', '#ffc078', 15);
  const ang = Math.atan2(ny, nx);
  if (typeof armsEvent === 'function') armsEvent('slam', 1);
  damageEnemy(e, dmg, ang, 0, true);
  if (other && enemies.includes(other)) {
    other.vx = (other.vx || 0) + nx * v * 0.6; other.vy = (other.vy || 0) + ny * v * 0.6;
    other.stun = Math.max(other.stun || 0, SLAM_STUN * 0.7); other._slamCd = 0.4;
    damageEnemy(other, Math.max(3, Math.round(dmg * 0.7)), ang, 0, true);
  }
}
// a hard blow flings a foe: for a moment, whatever it meets it slams into
damageEnemy = (function (orig) { return function (e) {
  const r = orig.apply(this, arguments);
  if (e && e.type !== 'dragon' && enemies.includes(e)) { const v = Math.hypot(e.vx || 0, e.vy || 0); if (v > SLAM_V && !(e._slamCd > 0)) e._flung = { t: SLAM_WIN, v }; }
  return r;
}; })(damageEnemy);
// a flung foe staggers for a moment instead of walking straight back in (it slides the full length of the blow)
function bodyStagger(orig) { return function (e) { if (e && e._flung && e._flung.t > SLAM_WIN - 0.12) { e.walkPhase = 0; return; } return orig.apply(this, arguments); }; }
updateMelee = bodyStagger(updateMelee); updateArcher = bodyStagger(updateArcher); updateBomber = bodyStagger(updateBomber);
// trees, houses and barricades report a foe they had to push back out
function bodyBumpWrap(orig, kind) {
  return function (ent) {
    const x0 = ent.x, y0 = ent.y, r = orig.apply(this, arguments);
    const mx = ent.x - x0, my = ent.y - y0, m = Math.hypot(mx, my);
    if (m > 0.3 && ent !== player && !(ent._slamCd > 0) && ent.vx !== undefined && enemies.includes(ent)) {
      const nx = -mx / m, ny = -my / m, into = (ent.vx || 0) * nx + (ent.vy || 0) * ny; // the surface lies opposite the push
      if (ent._flung && into > SLAM_IN) {
        if (kind === 'tree') for (const t of trees) if (treeAlive(t) && Math.hypot(t.x - ent.x, t.y - ent.y) < 60) { t.shake = 0.28; t.dir = mx > 0 ? -1 : 1; break; }
        bodySlam(ent, ent._flung.v, nx, ny, kind, null);
      }
    }
    return r;
  };
}
pushOutOfTrees = bodyBumpWrap(pushOutOfTrees, 'tree');
pushOutOfHouses = bodyBumpWrap(pushOutOfHouses, 'house');
pushOutOfWalls = bodyBumpWrap(pushOutOfWalls, 'wall');

// ---- drawing: a raging wyrm's hide shimmers with heat ----
drawDragon = (function (orig) { return function (d) {
  orig.apply(this, arguments);
  if (d.enraged && !d.flying && typeof drawGlow === 'function') {
    ctx.save(); ctx.translate(d.x, d.y);
    drawGlow(0, -30, 70, '#ff6b00', 0.12 + 0.06 * Math.sin(time * 11));
    ctx.restore();
    if (Math.random() < 0.35 && particles.length < MAXP) { const p = wyrmParts(d)[Math.random() < 0.6 ? 0 : 1]; particles.push({ x: p.x + rand(-p.r, p.r) * 0.8, y: p.y - rand(20, 60), vx: rand(-10, 10), vy: rand(-60, -30), life: 0.6, maxLife: 0.6, color: '#ff922b', size: rand(2, 4), kind: 'ember', g: -10 }); }
  }
}; })(drawDragon);
