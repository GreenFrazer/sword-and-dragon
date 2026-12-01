// ======================= SEVERING BLOWS =======================
// A killing blow cuts an ordinary foe in two along the line of the strike: a white-hot cut flashes across
// the body, the top half is flung away tumbling and lands, the legs buckle where they stood, and both halves
// then burn to embers like any fallen foe. Blasts (meteors, TNT, bombs) fling the halves much harder.
// The last foe of a wave gets a moment of slow motion. Dragons and rares keep their own deaths.
// The figure is drawn twice through two half-plane clips, so nothing new is baked and any foe works.
const SEVER_LIFE = 2.3, SEVER_G = 1500;
let finaleT = 0;

damageEnemy = (function (orig) { return function (e, amount, angle, knockback) {
  if (e && !e.flying) e._lb = { ang: angle || 0, kb: knockback || 0, t: time };
  return orig.apply(this, arguments);
}; })(damageEnemy);

addCorpse = (function (orig) { return function (e) {
  orig(e);
  if (e.type === 'dragon' || e.rare || e.type === 'herald') return;
  const c = corpses[corpses.length - 1]; if (!c || c.wyrm) return;
  const b = e._lb && time - e._lb.t < 0.1 ? e._lb : { ang: c.a, kb: 200 };
  const sc = e.type === 'brute' ? 1.22 : e.type === 'bomber' ? 0.9 : 1, blast = b.kb >= 360;
  // the cut runs across the line of the blow, tilted a little so no two fall alike
  const th = b.ang + Math.PI / 2 + rand(-0.55, 0.55), h = rand(18, 30) * sc;
  let ux = Math.cos(th), uy = Math.sin(th) * 0.55; const ul = Math.hypot(ux, uy); ux /= ul; uy /= ul;
  if (Math.abs(ux) < 0.35) { ux = 0.35 * Math.sign(ux || 1); uy = Math.sign(uy || 1) * Math.sqrt(1 - 0.35 * 0.35); } // never a vertical cut: it would read as a split, not a slice
  const v = blast ? rand(300, 420) : rand(150, 230);
  c.cut = { ux, uy, h, sc, ang: b.ang, blast,
    vx: Math.cos(b.ang) * v, vy: Math.sin(b.ang) * v * 0.6, vz: blast ? rand(520, 680) : rand(320, 420), spin: (Math.cos(b.ang) >= 0 ? 1 : -1) * rand(5, 9) * (blast ? 1.4 : 1),
    px: 0, py: 0, z: 0, rot: 0, landed: false, slump: Math.cos(b.ang) >= 0 ? 1 : -1, col: blast ? '#ffb347' : (bladeStyle().glow || '#ffffff') };
  c.life = SEVER_LIFE;
  // a spray along the cut, carried the way of the blow
  const cx = c.x, cy = c.y - h;
  for (let i = 0; i < 11 && particles.length < MAXP; i++) {
    const s = rand(-1, 1) * 14 * sc, sp = rand(60, 260);
    particles.push({ x: cx + ux * s, y: cy + uy * s, vx: Math.cos(b.ang + rand(-0.7, 0.7)) * sp, vy: Math.sin(b.ang + rand(-0.7, 0.7)) * sp - rand(40, 160), life: rand(0.35, 0.7), maxLife: 0.7,
      color: blast ? (Math.random() < 0.5 ? '#ffa94d' : '#ffd43b') : (Math.random() < 0.6 ? '#c92a2a' : '#ff6b6b'), size: rand(1.6, 3.2), kind: 'dot', g: 900 });
  }
  if (!enemies.length && !waveQueue.length && state === 'play') { // the final cut of the wave
    finaleT = 0.9; slowT = Math.max(slowT, 0.55); zoomKick = Math.max(zoomKick, 0.07); hitStop = Math.max(hitStop, 0.05);
    c.cut.final = true;
  }
}; })(addCorpse);

stepCorpses = (function (orig) { return function (dt) {
  orig(dt);
  if (finaleT > 0) finaleT -= dt;
  for (const c of corpses) {
    const k = c.cut; if (!k || k.landed) continue;
    k.px += k.vx * dt; k.py += k.vy * dt; k.vz -= SEVER_G * dt; k.z += k.vz * dt; k.rot += k.spin * dt;
    if (k.z <= 0 && k.vz < 0) {
      if (Math.abs(k.vz) > 260) { k.vz *= -0.32; k.vx *= 0.5; k.vy *= 0.5; k.spin *= 0.45; k.z = 0; } // one bounce
      else { k.z = 0; k.landed = true; k.vx = k.vy = 0; spawnBurst(c.x + k.px, c.y + k.py, 'rgba(120,95,70,0.8)', 6, 'smoke'); }
    }
  }
}; })(stepCorpses);

function sevClip(c, upper) { // the half-plane on one side of the cut, in figure space (feet at 0,0)
  const k = c.cut, L = 400, ox = 0, oy = -k.h, nx = -k.uy, ny = k.ux, s = (ny < 0) === upper ? 1 : -1; // normal pointing up-screen picks the upper half
  ctx.beginPath(); ctx.moveTo(ox - k.ux * L, oy - k.uy * L); ctx.lineTo(ox + k.ux * L, oy + k.uy * L);
  ctx.lineTo(ox + k.ux * L + nx * s * L, oy + k.uy * L + ny * s * L); ctx.lineTo(ox - k.ux * L + nx * s * L, oy - k.uy * L + ny * s * L); ctx.closePath(); ctx.clip();
}
function sevWound(c, a) { // the raw edge of the cut
  const k = c.cut, w = 13 * k.sc, x0 = -k.ux * w, y0 = -k.h - k.uy * w, x1 = k.ux * w, y1 = -k.h + k.uy * w;
  ctx.globalAlpha = a; ctx.lineCap = 'round';
  ctx.strokeStyle = k.blast ? '#3b1d0e' : '#5c0d0d'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.strokeStyle = k.blast ? '#ff922b' : '#e03131'; ctx.lineWidth = 2.2; ctx.stroke();
}
drawCorpse = (function (orig) { return function (c) {
  if (!c.cut) return orig(c);
  const k = c.cut, t = c.t, fade = Math.max(0, Math.min(1, (c.life - t) / (c.life * 0.45)));
  c.s.hitFlash = t < 0.08 ? 1 : 0;
  // legs: stay put, buckle and sag
  const sl = Math.min(1, t / 0.5), sag = 1 - Math.pow(1 - sl, 3);
  ctx.save(); ctx.globalAlpha = fade; ctx.translate(c.x, c.y);
  ctx.save(); ctx.rotate(k.slump * -0.5 * sag); ctx.scale(1, 1 - 0.18 * sag);
  sevClip(c, false); drawHumanoid(c.s, false); sevWound(c, fade);
  ctx.restore();
  // top half: flung, tumbling about the cut, with its own shadow on the ground
  const sep = Math.min(1, t / 0.06) * 4;
  ctx.fillStyle = `rgba(0,0,0,${0.28 * fade})`; ctx.beginPath(); ctx.ellipse(k.px, k.py + 2, 16 * k.sc / (1 + k.z / 300), 7 * k.sc / (1 + k.z / 300), 0, 0, TAU); ctx.fill();
  ctx.save(); ctx.translate(k.px, k.py - k.h - k.z - sep); ctx.rotate(k.rot); ctx.translate(0, k.h);
  sevClip(c, true); drawHumanoid(c.s, false); sevWound(c, fade);
  ctx.restore();
  ctx.restore();
  // the cut itself: a white-hot line through where the body stood
  if (t < 0.22) {
    const p = t / 0.22, L = (20 + 26 * Math.min(1, p * 5)) * k.sc, cx = c.x, cy = c.y - k.h;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    ctx.globalAlpha = 1 - p; ctx.strokeStyle = k.col; ctx.lineWidth = 5 * (1 - p) + 1;
    ctx.beginPath(); ctx.moveTo(cx - k.ux * L, cy - k.uy * L); ctx.lineTo(cx + k.ux * L, cy + k.uy * L); ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.8 * (1 - p) + 0.4; ctx.stroke();
    ctx.restore();
    drawGlow(cx, cy, 34 * (1 - p) + 8, k.col.length === 7 ? k.col : '#ffffff', 0.8 * (1 - p));
  }
}; })(drawCorpse);

// the final cut of a wave: a thin letterbox and a cold flash while time crawls
function drawFinaleCut() {
  if (finaleT <= 0) return;
  const a = Math.min(1, finaleT / 0.3), bh = Math.min(70, H * 0.08) * a;
  ctx.fillStyle = 'rgba(0,0,0,0.85)'; ctx.fillRect(0, 0, W, bh); ctx.fillRect(0, H - bh, W, bh);
  ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = 0.45 * a; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}
