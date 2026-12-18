// ======================= WYRMS & FALLEN FOES =======================
// The dragon is drawn as an articulated, lit wyrm: a ribbon tail with dorsal spines and a spade tip, membrane wings
// on finger bones, haunches and clawed feet, a scaled body with belly plates, and an S-curved neck carrying a head
// whose jaw opens to breathe. It stays visible in flight, soaring overhead between take-off and the dive.
// Slain foes no longer vanish: they flash, topple away from the blow and burn away into embers.
var corpses = [], corpseWave = -1, wyrmGradCache = {};
const CORPSE_LIFE = 1.9, WYRM_CORPSE_LIFE = 2.8, CORPSE_MAX = 24;

function wyrmGrad(sk, kind) {
  const key = sk.name + kind; let g = wyrmGradCache[key]; if (g) return g;
  if (kind === 'body') { g = ctx.createRadialGradient(-14, -58, 3, 0, -40, 46); g.addColorStop(0, cShade(sk.body, 0.4)); g.addColorStop(0.5, sk.body); g.addColorStop(1, cShade(sk.body, -0.55)); }
  else if (kind === 'belly') { g = ctx.createLinearGradient(0, -48, 0, -14); g.addColorStop(0, cShade(sk.belly, 0.3)); g.addColorStop(1, cShade(sk.belly, -0.35)); }
  else if (kind === 'head') { g = ctx.createRadialGradient(-2, -8, 1, 6, 0, 30); g.addColorStop(0, cShade(sk.head, 0.42)); g.addColorStop(0.5, sk.head); g.addColorStop(1, cShade(sk.head, -0.5)); }
  else if (kind === 'thigh') { g = ctx.createRadialGradient(-5, -30, 1, 0, -22, 18); g.addColorStop(0, cShade(sk.leg, 0.45)); g.addColorStop(0.6, sk.leg); g.addColorStop(1, cShade(sk.leg, -0.45)); }
  else { g = ctx.createLinearGradient(0, -100, 0, -10); g.addColorStop(0, cShade(sk.wing, 0.25)); g.addColorStop(1, cShade(sk.wing, -0.45)); } // wing membrane
  return wyrmGradCache[key] = g;
}

// pose: { facing, fly (0..1 spread for flight), dead (0..1 slump), flash }
function drawWyrm(d, pose) {
  const sk = d.skin, fl = pose.flash, C = (c) => fl ? '#fff' : c, ink = (c) => fl ? '#fff' : cShade(c, -0.62);
  const f = pose.facing, fs = Math.cos(f) >= 0 ? 1 : -1, sa = Math.sin(f), away = sa < -0.35, fly = pose.fly || 0, dead = pose.dead || 0;
  const rear = pose.rear || 0, lunge = pose.lunge || 0, look = pose.look || 0, heave = pose.heave || 0, flare = Math.max(rear, lunge * 0.75), throat = pose.throat || 0;
  const flap = (Math.sin(d.wingPhase) * (d.enraged ? 22 : 16) * (1 - dead) + fly * Math.sin(d.wingPhase * 0.7) * 10) * (1 - flare * 0.7) - flare * 26; // wings rise and spread as it rears
  const stride = fly ? 0 : Math.sin(d.walkPhase) * 9 * (1 - dead);
  const mouth = !dead && (d.aiState === 'breath_telegraph' || d.aiState === 'breath_fire' || d.aiState === 'barrage_telegraph');
  const jaw = mouth ? Math.max(0.5 + 0.08 * Math.sin(time * 30), 0.3 + 0.5 * rear + 0.07 * Math.sin(time * 41)) : (dead ? 0.35 : 0.06 + 0.04 * Math.sin(time * 2.2));

  // ---- tail: a tapering ribbon through the chained tail points, spines on top, a spade at the tip ----
  if (d.tail && d.tail.length) {
    const pts = [[-Math.cos(f) * 22, -30]];
    for (const s of d.tail) pts.push(fly ? [pts[pts.length - 1][0] - Math.cos(f) * 15, pts[pts.length - 1][1] - Math.sin(f) * 8 + Math.sin(time * 4 + pts.length) * 2] : [s.x - d.x, s.y - d.y - 22]);
    const n = pts.length, L = [], R = [];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, w = 14 * (1 - i / (d.tailCut ? 9 : n)) + 2.5;
      L.push([pts[i][0] - dy / l * w, pts[i][1] + dx / l * w]); R.push([pts[i][0] + dy / l * w, pts[i][1] - dx / l * w]);
    }
    ctx.fillStyle = fl ? '#fff' : wyrmGrad(sk, 'body'); ctx.strokeStyle = ink(sk.body); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(L[0][0], L[0][1]);
    for (let i = 1; i < n; i++) ctx.lineTo(L[i][0], L[i][1]);
    for (let i = n - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = C(sk.belly);
    for (let i = 1; i < n - 1; i++) { const p = pts[i], top = L[i][1] < R[i][1] ? L[i] : R[i], h = 9 * (1 - i / n) + 3; ctx.beginPath(); ctx.moveTo(top[0] - 3, top[1] + 1); ctx.lineTo(top[0] + (p[0] - top[0]) * -0.2, top[1] - h); ctx.lineTo(top[0] + 3, top[1] + 1); ctx.fill(); }
    const tip = pts[n - 1], pre = pts[n - 2], ta = Math.atan2(tip[1] - pre[1], tip[0] - pre[0]);
    ctx.save(); ctx.translate(tip[0], tip[1]); ctx.rotate(ta);
    if (d.tailCut) tailStump(sk, fl); // severed: a raw, smouldering stump instead of the spade
    else {
      ctx.fillStyle = C(sk.wing); ctx.strokeStyle = ink(sk.wing); ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(10, -11); ctx.lineTo(22, 0); ctx.lineTo(10, 11); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  // ---- wings: arm bone to the wrist, three fingers, a scalloped membrane between them ----
  const span = 0.82 + fly * 0.55 - dead * 0.3 + flare * 0.38;
  for (const s of [-1, 1]) {
    const W = (x, y) => [s * x * span, y], sh = [s * 16, -52];
    const el = W(50, -80 + flap * 0.55), wr = W(86, -96 + flap), t1 = W(124, -74 + flap * 0.8), t2 = W(116, -42 + flap * 0.5), t3 = W(90, -18 + flap * 0.25), root = [s * 30, -26 + dead * 10];
    ctx.fillStyle = fl ? '#fff' : wyrmGrad(sk, 'wing'); ctx.globalAlpha *= 0.94;
    ctx.beginPath(); ctx.moveTo(sh[0], sh[1]); ctx.lineTo(el[0], el[1]); ctx.lineTo(wr[0], wr[1]); ctx.lineTo(t1[0], t1[1]);
    const scal = (a, b) => ctx.quadraticCurveTo((a[0] + b[0]) / 2 - s * 10 * span, (a[1] + b[1]) / 2 - 2, b[0], b[1]);
    scal(t1, t2); scal(t2, t3); scal(t3, root); ctx.closePath(); ctx.fill();
    ctx.globalAlpha /= 0.94;
    ctx.strokeStyle = ink(sk.wing); ctx.lineWidth = 1.6; ctx.stroke();
    if (!fl) { // veins catch the light, and glow when enraged
      ctx.strokeStyle = d.enraged ? sk.glow : cShade(sk.wing, 0.35); ctx.globalAlpha *= d.enraged ? 0.6 + 0.3 * Math.sin(time * 9) : 0.5; ctx.lineWidth = 1;
      ctx.beginPath(); for (const t of [t1, t2, t3]) { ctx.moveTo(wr[0], wr[1]); ctx.quadraticCurveTo((wr[0] + t[0]) / 2, (wr[1] + t[1]) / 2 + 6, t[0], t[1]); } ctx.stroke();
      ctx.globalAlpha /= d.enraged ? 0.6 + 0.3 * Math.sin(time * 9) : 0.5;
    }
    ctx.strokeStyle = C(cShade(sk.leg, -0.1)); ctx.lineWidth = 4.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(sh[0], sh[1]); ctx.lineTo(el[0], el[1]); ctx.lineTo(wr[0], wr[1]); ctx.stroke();
    ctx.lineWidth = 2.2; ctx.beginPath(); for (const t of [t1, t2, t3]) { ctx.moveTo(wr[0], wr[1]); ctx.lineTo(t[0], t[1]); } ctx.stroke();
    ctx.fillStyle = C('#f1f3f5'); ctx.beginPath(); ctx.moveTo(wr[0], wr[1] - 2); ctx.lineTo(wr[0] + s * 4, wr[1] - 11); ctx.lineTo(wr[0] + s * 5, wr[1] - 1); ctx.fill();
  }

  // ---- neck and head (drawn behind the body when it looks away up-screen) ----
  // the head looks toward the hero, rears back and up before the breath, and thrusts forward to pour it
  const f2 = f + look, sa2 = Math.sin(f2), hfs = Math.cos(f2) >= 0 ? 1 : -1;
  const hx = Math.cos(f2) * (42 * (1 - dead * 0.2) - 18 * rear + 16 * lunge), hy = -68 + sa2 * (sa2 > 0 ? 36 : 14) + dead * 46 - 24 * rear + 8 * lunge, nb = [Math.cos(f) * 12, -52 - 4 * rear];
  const neckHead = () => {
    const cx = (nb[0] + hx) / 2 - Math.cos(f) * 6, cy = Math.min(nb[1], hy) - 14 + dead * 20;
    ctx.lineCap = 'round';
    ctx.strokeStyle = ink(sk.body); ctx.lineWidth = 22; ctx.beginPath(); ctx.moveTo(nb[0], nb[1]); ctx.quadraticCurveTo(cx, cy, hx, hy); ctx.stroke();
    ctx.strokeStyle = C(sk.body); ctx.lineWidth = 18; ctx.stroke();
    if (!fl) { ctx.strokeStyle = cShade(sk.body, 0.3); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(nb[0] - 4, nb[1] - 5); ctx.quadraticCurveTo(cx - 4, cy - 5, hx - 4, hy - 6); ctx.stroke(); }
    if (!away && !fl) { ctx.strokeStyle = cShade(sk.belly, -0.1); ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(nb[0] + 3, nb[1] + 5); ctx.quadraticCurveTo(cx + 3, cy + 6, hx + 2, hy + 6); ctx.stroke(); }
    if (throat > 0.02 && !fl) { // fire rising in the throat: the neck glows from inside
      const go = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = sk.glow; ctx.globalAlpha *= 0.35 * throat; ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(nb[0], nb[1] + 3); ctx.quadraticCurveTo(cx, cy + 4, hx, hy + 3); ctx.stroke();
      ctx.strokeStyle = sk.fire[1]; ctx.globalAlpha *= 2; ctx.lineWidth = 4; ctx.stroke(); ctx.globalAlpha /= 0.7 * throat;
      ctx.globalCompositeOperation = go;
    }
    ctx.fillStyle = C(sk.belly); // neck spines
    for (let i = 1; i <= 3; i++) { const t = i / 4, x = (1 - t) * (1 - t) * nb[0] + 2 * (1 - t) * t * cx + t * t * hx, y = (1 - t) * (1 - t) * nb[1] + 2 * (1 - t) * t * cy + t * t * hy - 10; ctx.beginPath(); ctx.moveTo(x - 4, y + 2); ctx.lineTo(x - fs * 3, y - 9); ctx.lineTo(x + 4, y + 2); ctx.fill(); }
    // head in its own frame: snout points along +x, flipped to face left
    const hr = Math.max(-0.5, Math.min(0.5, sa2 * 0.45)) * hfs + dead * 0.5 - rear * 0.4 + lunge * 0.12;
    d._mouth = { x: d.x + hx + hfs * 1.3 * (30 * Math.cos(hr) - 4 * Math.sin(hr)), y: d.y + hy + 1.3 * (30 * Math.sin(hr) + 4 * Math.cos(hr)) }; // the snout, in the world (for the flame)
    d._eye = { x: d.x + hx + hfs * 1.3 * (6 * Math.cos(hr) + 5 * Math.sin(hr)), y: d.y + hy + 1.3 * (6 * Math.sin(hr) - 5 * Math.cos(hr)), t: time }; // the eye (its trail, p9p_mark.js)
    ctx.save(); ctx.translate(hx, hy); ctx.scale(1.3, 1.3); if (hfs < 0) ctx.scale(-1, 1); ctx.rotate(hr);
    const hfill = fl ? '#fff' : wyrmGrad(sk, 'head');
    // horns, swept back
    ctx.fillStyle = C('#f1e3c6'); ctx.strokeStyle = ink('#c9b48a'); ctx.lineWidth = 1.4;
    for (const [ox, oy, len] of [[-2, -10, 30], [4, -11, 20]]) { ctx.beginPath(); ctx.moveTo(ox - 4, oy + 3); ctx.quadraticCurveTo(ox - len * 0.5, oy - 6, ox - len, oy - 16); ctx.quadraticCurveTo(ox - len * 0.45, oy - 1, ox + 4, oy + 2); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    // lower jaw, hinged under the skull
    ctx.save(); ctx.translate(2, 5); ctx.rotate(jaw);
    ctx.fillStyle = hfill; ctx.strokeStyle = ink(sk.head); ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(26, 1); ctx.lineTo(24, 6); ctx.quadraticCurveTo(6, 9, -6, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (jaw > 0.2) { ctx.fillStyle = C('#fff8e0'); for (let x = 4; x < 24; x += 5) { ctx.beginPath(); ctx.moveTo(x, 0.5); ctx.lineTo(x + 1.5, -4); ctx.lineTo(x + 3, 0.5); ctx.fill(); } }
    ctx.restore();
    if (mouth) { const g0 = sk.fire[1]; drawGlow(16, 6, 30, sk.glow, 0.9); ctx.fillStyle = g0; ctx.beginPath(); ctx.ellipse(14, 6, 9, 3.5, 0.2, 0, TAU); ctx.fill(); }
    // skull and upper snout
    ctx.fillStyle = hfill; ctx.strokeStyle = ink(sk.head); ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-12, 2); ctx.quadraticCurveTo(-14, -12, 0, -13); ctx.quadraticCurveTo(14, -12, 20, -6); ctx.lineTo(31, -2); ctx.quadraticCurveTo(33, 2, 29, 4); ctx.lineTo(6, 6); ctx.quadraticCurveTo(-8, 8, -12, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (jaw > 0.2) { ctx.fillStyle = C('#fff8e0'); for (let x = 8; x < 28; x += 5) { ctx.beginPath(); ctx.moveTo(x, 4.5); ctx.lineTo(x + 1.5, 9); ctx.lineTo(x + 3, 4.5); ctx.fill(); } }
    if (!fl) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(27, -2, 2, 1.2, 0.3, 0, TAU); ctx.fill(); // nostril
      ctx.fillStyle = cShade(sk.head, 0.35); for (const x of [0, 7, 14]) { ctx.beginPath(); ctx.arc(x, -11, 1.6, 0, TAU); ctx.fill(); } // brow scales
    }
    if (!away) {
      const ec = d.enraged ? '#ff2a2a' : '#ffe066';
      ctx.fillStyle = dead ? '#3a2a1a' : ec; ctx.beginPath(); ctx.ellipse(6, -5, 4.5, 2.6, -0.2, 0, TAU); ctx.fill();
      if (!dead) { ctx.fillStyle = '#1a0505'; ctx.fillRect(5.4, -7.4, 1.4, 4.8); drawGlow(6, -5, 16 + 14 * Math.max(rear, lunge), ec, 0.65 + 0.3 * Math.max(rear, lunge)); }
      ctx.strokeStyle = ink(sk.head); ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(12, -7.5); ctx.stroke(); // brow ridge
    }
    ctx.restore();
  };
  if (away) neckHead();

  // ---- haunches and clawed feet ----
  if (!fly) for (const s of [-1, 1]) {
    const st = s < 0 ? stride : -stride, fx = s * 27, fy = 2 + st - dead * 4;
    ctx.save(); ctx.translate(s * 22, 0);
    ctx.fillStyle = fl ? '#fff' : wyrmGrad(sk, 'thigh'); ctx.strokeStyle = ink(sk.leg); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, -22 + dead * 8, 15, 17 - dead * 5, s * 0.2, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
    ctx.strokeStyle = ink(sk.leg); ctx.lineWidth = 11; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(s * 24, -14); ctx.lineTo(fx, fy - 4); ctx.stroke();
    ctx.strokeStyle = C(sk.leg); ctx.lineWidth = 8; ctx.stroke();
    ctx.fillStyle = C(sk.leg); ctx.beginPath(); ctx.ellipse(fx, fy - 1, 9, 5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = C('#f1f3f5'); for (const cx of [-6, 0, 6]) { ctx.beginPath(); ctx.moveTo(fx + cx - 2, fy + 1); ctx.lineTo(fx + cx + fs * 1.5, fy + 7); ctx.lineTo(fx + cx + 2, fy + 1); ctx.fill(); }
  } else for (const s of [-1, 1]) { ctx.fillStyle = C(sk.leg); ctx.beginPath(); ctx.ellipse(s * 18, -20, 8, 11, s * 0.5, 0, TAU); ctx.fill(); } // tucked up in flight

  // ---- body: lit, scaled, with belly plates and a spined ridge ----
  ctx.fillStyle = fl ? '#fff' : wyrmGrad(sk, 'body'); ctx.strokeStyle = ink(sk.body); ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.ellipse(0, -40 + dead * 12 - rear * 3, 38 * (1 + heave * 0.025 + rear * 0.05), (30 - dead * 8) * (1 + heave * 0.05 + rear * 0.1), 0, 0, TAU); ctx.fill(); ctx.stroke();
  if (!fl) {
    ctx.save(); ctx.clip();
    ctx.strokeStyle = cShade(sk.body, -0.35); ctx.lineWidth = 1.2; ctx.globalAlpha *= 0.55;
    for (let r = 0; r < 4; r++) for (let c = -3; c <= 3; c++) { const x = c * 10 + (r % 2) * 5, y = -60 + r * 9; ctx.beginPath(); ctx.arc(x, y, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
    ctx.globalAlpha /= 0.55;
    if (!away) { // belly plates
      ctx.fillStyle = wyrmGrad(sk, 'belly'); ctx.beginPath(); ctx.ellipse(0, -31, 21, 19, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = cShade(sk.belly, -0.45); ctx.lineWidth = 1.4;
      for (let y = -44; y < -14; y += 6) { const w = Math.sqrt(Math.max(0, 1 - Math.pow((y + 31) / 19, 2))) * 21; ctx.beginPath(); ctx.moveTo(-w, y); ctx.quadraticCurveTo(0, y + 3, w, y); ctx.stroke(); }
    }
    if (throat > 0.02) drawGlow(0, -32, 22 + 26 * throat, sk.glow, 0.55 * throat); // the furnace in its chest
    if (d.enraged || dead) wyrmVeins(d, sk, dead);
    ctx.restore();
  }
  ctx.fillStyle = C(sk.belly); ctx.strokeStyle = ink(sk.belly); ctx.lineWidth = 1.2; // ridge spines
  for (let i = -3; i <= 3; i++) { const a = -Math.PI / 2 + i * 0.32, bx = Math.cos(a) * 36, by = -40 + dead * 12 + Math.sin(a) * 28, h = 13 - Math.abs(i) * 2.2; ctx.beginPath(); ctx.moveTo(bx - 4, by + 2); ctx.lineTo(bx + Math.cos(a) * h, by + Math.sin(a) * h); ctx.lineTo(bx + 4, by + 2); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  if (!fly && !away) for (const s of [-1, 1]) { // forelegs
    const fx = s * 15, fy = -6 + (s < 0 ? -stride : stride) * 0.6 - dead * 2;
    ctx.strokeStyle = ink(sk.leg); ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(s * 18, -28); ctx.lineTo(fx, fy); ctx.stroke();
    ctx.strokeStyle = C(sk.leg); ctx.lineWidth = 7; ctx.stroke();
    ctx.fillStyle = C('#f1f3f5'); for (const cx of [-4, 0, 4]) { ctx.beginPath(); ctx.moveTo(fx + cx - 1.6, fy + 2); ctx.lineTo(fx + cx, fy + 7); ctx.lineTo(fx + cx + 1.6, fy + 2); ctx.fill(); }
  }
  if (!away) neckHead();
}

// molten veins: branching cracks across the hide that pulse with its heartbeat (enraged), or blaze as it dies
function wyrmVeins(d, sk, dead) {
  if (!d._veins) { // seeded once per wyrm: a few cracks that fork
    const V = [], r = (a) => Math.random() * a;
    for (let k = 0; k < 6; k++) {
      let x = -30 + r(60), y = -62 + r(40), a = r(TAU); const pl = [[x, y]];
      for (let i = 0; i < 4; i++) { a += (Math.random() - 0.5) * 1.6; x += Math.cos(a) * 9; y += Math.sin(a) * 6; pl.push([x, y]); if (i === 1 && Math.random() < 0.6) V.push([[x, y], [x + Math.cos(a + 1.2) * 9, y + Math.sin(a + 1.2) * 6]]); }
      V.push(pl);
    }
    d._veins = V;
  }
  const beat = Math.pow(0.5 + 0.5 * Math.sin(time * (d.enraged ? 8 : 5)), 3), k = dead ? Math.min(1, dead * 1.6) : 0.45 + 0.55 * beat;
  const go = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [w, a, c] of [[6, 0.25, sk.glow], [2.2, 0.9, sk.fire[1]]]) {
    ctx.strokeStyle = c; ctx.lineWidth = w; ctx.globalAlpha *= a * k; ctx.beginPath();
    for (const pl of d._veins) { ctx.moveTo(pl[0][0], pl[0][1]); for (let i = 1; i < pl.length; i++) ctx.lineTo(pl[i][0], pl[i][1]); }
    ctx.stroke(); ctx.globalAlpha /= a * k;
  }
  ctx.globalCompositeOperation = go;
}

function drawDragon(d) {
  ctx.save(); ctx.translate(d.x, d.y);
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(0, 8, 62, 28, 0, 0, TAU); ctx.fill();
  if (d.enraged) drawGlow(0, -40, 130, '#ff2a2a', 0.3 + 0.15 * Math.sin(time * 8));
  drawWyrm(d, Object.assign({ facing: d.facing, flash: d.hitFlash > 0 }, d._pose)); // d._pose: the wyrm's motion (p9n_wyrm.js)
  if (d.aiState === 'recover') { ctx.fillStyle = '#69db7c'; ctx.font = '700 14px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText('VULNERABLE!', 0, -112); }
  ctx.restore();
}

// in flight: climbs from the take-off point, soars overhead and dives on the marked spot
function wyrmFlight(d) {
  const k = Math.max(0, Math.min(1, 1 - d.aiTimer / 1.4)), m = k * k * (3 - 2 * k);
  const x = d.x + (d.targetX - d.x) * m, y = d.y + (d.targetY - d.y) * m;
  const alt = (k < 0.8 ? Math.sin(Math.min(1, k / 0.8) * Math.PI * 0.5) : 1 - (k - 0.8) / 0.2) * 230;
  return { x, y, alt, k, facing: Math.atan2(d.targetY - d.y, d.targetX - d.x) || d.facing };
}
function drawFlyingWyrms() {
  for (const d of enemies) {
    if (d.type !== 'dragon' || !d.flying || d.aiState !== 'fly_telegraph') continue;
    const p = wyrmFlight(d), sc = 1 + p.alt / 900;
    ctx.fillStyle = `rgba(0,0,0,${0.22 + 0.2 * (1 - p.alt / 230)})`; ctx.beginPath(); ctx.ellipse(p.x, p.y + 6, 110 * sc, 36 * sc, 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(p.x, p.y - p.alt); ctx.scale(sc * 1.1, sc * 1.1);
    drawWyrm(d, { facing: p.facing, fly: 1, flash: d.hitFlash > 0 });
    ctx.restore();
  }
}

// ---------- fallen foes ----------
function addCorpse(e) {
  if (e.type === 'herald') return;
  const a = Math.atan2(e.y - player.y, e.x - player.x) || 0, wyrm = e.type === 'dragon';
  const s = Object.assign({}, e, { ghost: true, dead: true, elite: false, windup: 0, stun: 0, aim: 0, fuse: 0, hitFlash: 0, x: 0, y: 0 });
  corpses.push({ s, x: e.x, y: e.y, a, side: Math.cos(a) >= 0 ? 1 : -1, t: 0, life: wyrm ? WYRM_CORPSE_LIFE : CORPSE_LIFE, wyrm });
  if (corpses.length > CORPSE_MAX) corpses.shift();
}
function stepCorpses(dt) {
  if (corpseWave !== wave) { corpseWave = wave; corpses = []; }
  for (const c of corpses) {
    c.t += dt;
    const burn = c.t - c.life * 0.5;
    if (burn > 0 && particles.length < MAXP && Math.random() < dt * (c.wyrm ? 60 : 14)) {
      const r = c.wyrm ? 70 : 22;
      particles.push({ x: c.x + rand(-r, r) + c.side * (c.wyrm ? 0 : 18), y: c.y - rand(0, c.wyrm ? 60 : 14), vx: rand(-14, 14), vy: rand(-70, -30), life: 0.9, maxLife: 0.9,
        color: c.wyrm ? (Math.random() < 0.5 ? c.s.skin.fire[0] : c.s.skin.glow) : (Math.random() < 0.6 ? '#ff922b' : '#ffd43b'), size: rand(2.5, 4.5), kind: 'ember', g: 0 });
    }
  }
  corpses = corpses.filter(c => c.t < c.life);
}
function drawCorpse(c) {
  const k = Math.min(1, c.t / (c.wyrm ? 0.9 : 0.32)), fall = 1 - Math.pow(1 - k, 3), bounce = k >= 1 ? Math.max(0, Math.sin((c.t - 0.32) * 18) * Math.exp(-(c.t - 0.32) * 9)) * 0.08 : 0;
  const fade = Math.max(0, Math.min(1, (c.life - c.t) / (c.life * 0.5)));
  ctx.save(); ctx.globalAlpha = fade;
  if (c.wyrm) {
    ctx.translate(c.x, c.y);
    c.s.wingPhase = (c.s.wingPhase || 0) + 0.02 * (1 - fall);
    drawWyrm(c.s, { facing: c.s.facing, dead: fall, flash: c.t < 0.12 });
  } else {
    const slide = fall * 16;
    ctx.translate(c.x + Math.cos(c.a) * slide, c.y + Math.sin(c.a) * slide * 0.5 + fall * 5);
    ctx.fillStyle = `rgba(0,0,0,${0.3 * fade})`; ctx.beginPath(); ctx.ellipse(c.side * 22 * fall, 0, 18 + 16 * fall, 9, 0, 0, TAU); ctx.fill();
    ctx.rotate(c.side * (fall * 1.38 - bounce)); ctx.scale(1, 1 - fall * 0.12);
    c.s.hitFlash = c.t < 0.1 ? 1 : 0;
    drawHumanoid(c.s, false);
  }
  ctx.restore();
}
