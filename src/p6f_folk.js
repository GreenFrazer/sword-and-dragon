// ======================= TOWNSFOLK =======================
// Every villager and camp worker is a lit little person with a trade: farmers hoe, the smith hammers at an anvil,
// goodwives sweep, elders lean on a staff, children hop about, the miller hauls flour and woodcutters shoulder an axe.
// They wave at the hero when the coast is clear, flail and run when foes come, and cower by the houses.
// Drawing only: the AI in p2b_village.js is unchanged. Replaces the old drawVillager() in p4_render.js.
const FOLK_SKIN = ['#ffdbac', '#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffe0bd'];
const FOLK_HAIR = ['#2b1d14', '#5a3825', '#8a5a2b', '#c9a15a', '#b5532a', '#1f1a17'];
const FOLK_TRADES = ['farmer', 'goodwife', 'smith', 'elder', 'child', 'miller', 'farmer', 'goodwife'];
const FOLK_EARTH = '#7a6a55';
let folkSeq = 0;
function folkLook(v) {
  if (v.look) return v.look;
  const r = cRng(Math.floor((v.ph || 0) * 100000) + 7 + 131 * folkSeq++);
  const pick = a => a[Math.floor(r() * a.length)];
  let trade = 'woodcutter';
  if (v.t) { const i = Math.max(0, v.t.villagers.indexOf(v)); trade = FOLK_TRADES[(i + v.t.idx * 5) % FOLK_TRADES.length]; }
  const fem = trade === 'goodwife' ? true : trade === 'smith' || trade === 'woodcutter' ? false : r() < 0.5;
  const elder = trade === 'elder';
  const L = {
    trade, fem,
    skin: pick(FOLK_SKIN),
    hair: elder ? (fem ? '#ced4da' : '#e9ecef') : pick(FOLK_HAIR),
    tunic: cMix(v.col || '#b08a5a', FOLK_EARTH, trade === 'miller' ? 0.15 : 0.42),
    legs: pick(['#5c4632', '#4a5568', '#6b5a3e', '#3f4a3a']),
    skirt: fem ? cMix(pick(['#8c3b3b', '#3b5c8c', '#5c7a3b', '#7a4f8c']), FOLK_EARTH, 0.3) : null,
    scale: trade === 'child' ? 0.46 : elder ? 0.58 : 0.62,
    beard: !fem && (trade === 'smith' || elder || (trade === 'woodcutter' && r() < 0.6) || (trade === 'farmer' && r() < 0.3)),
    hatCol: pick(['#c0392b', '#2f6f4f', '#8e5a2b', '#3b5c8c']),
    ribbon: pick(['#c0392b', '#3b5c8c', '#6a3d8c']),
    tool: { farmer: 'hoe', smith: 'hammer', goodwife: 'broom', elder: 'staff', woodcutter: 'axe' }[trade] || null
  };
  if (trade === 'miller') L.tunic = cMix(L.tunic, '#efe6d2', 0.55); // dusted with flour
  return v.look = L;
}
function folkTube(x0, y0, x1, y1, w, c) {
  ctx.strokeStyle = figSh(c, -0.55); ctx.lineWidth = w + 1.6; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke();
}
// a tool held at (hx, hy); a = 0 points straight down, the head sits on the side the folk faces (fx)
function drawFolkTool(kind, hx, hy, a, fx) {
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(a);
  const wood = '#8a5a2b', iron = '#868e96';
  const len = { hoe: 26, hammer: 12, broom: 22, staff: 32, axe: 19 }[kind], back = kind === 'staff' ? 8 : kind === 'hammer' ? 3 : 6;
  folkTube(0, -back, 0, len, 2.3, kind === 'staff' ? '#6b4a2b' : wood);
  ctx.lineWidth = 1.2;
  if (kind === 'hoe') {
    ctx.fillStyle = iron; ctx.beginPath(); ctx.moveTo(0, len - 2); ctx.lineTo(fx * 8, len + 1); ctx.lineTo(fx * 8, len + 4); ctx.lineTo(0, len + 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#495057'; ctx.stroke();
  } else if (kind === 'hammer') {
    ctx.fillStyle = iron; ctx.fillRect(-5, len - 1, 10, 6); ctx.strokeStyle = '#343a40'; ctx.strokeRect(-5, len - 1, 10, 6);
    ctx.fillStyle = '#dee2e6'; ctx.fillRect(-4, len, 8, 1.5);
  } else if (kind === 'broom') {
    ctx.fillStyle = '#c9a15a'; ctx.beginPath(); ctx.moveTo(-2, len - 2); ctx.lineTo(2, len - 2); ctx.lineTo(6, len + 9); ctx.lineTo(-6, len + 9); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#8a6a32'; ctx.stroke();
    ctx.beginPath(); for (let i = -2; i <= 2; i++) { ctx.moveTo(i, len); ctx.lineTo(i * 2.4, len + 8); } ctx.stroke();
  } else if (kind === 'staff') {
    ctx.fillStyle = '#5a3d22'; ctx.beginPath(); ctx.arc(0, -back, 2.8, 0, TAU); ctx.fill();
  } else if (kind === 'axe') {
    ctx.fillStyle = iron; ctx.beginPath(); ctx.moveTo(0, len - 6); ctx.quadraticCurveTo(fx * 9, len - 9, fx * 10, len - 2); ctx.quadraticCurveTo(fx * 9, len + 4, 0, len + 1); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#343a40'; ctx.stroke(); ctx.strokeStyle = '#e9ecef'; ctx.beginPath(); ctx.moveTo(fx * 9.5, len - 6); ctx.lineTo(fx * 9.5, len + 1); ctx.stroke();
  }
  ctx.restore();
}
function folkToolTip(kind, hx, hy, a) { const len = { hoe: 28, hammer: 14, broom: 28, staff: 32, axe: 19 }[kind] || 0; return [hx - Math.sin(a) * len, hy + Math.cos(a) * len]; }
function drawVillager(v) {
  const L = folkLook(v), ph = v.ph || 0;
  // motion bookkeeping (drawing only): walk phase from distance moved, facing from the last sideways step
  const lx = v._lx == null ? v.x : v._lx, ly = v._ly == null ? v.y : v._ly, dx = v.x - lx, dy = v.y - ly; v._lx = v.x; v._ly = v.y;
  const mv = Math.hypot(dx, dy);
  if (mv > 0.05 && mv < 40) { v.wp = (v.wp || 0) + mv * 0.17; if (Math.abs(dx) > 0.03) v.fx = dx > 0 ? 1 : -1; v.up = dy < -Math.abs(dx) * 1.3; }
  const moving = v.moving, scared = v.scared;
  if (!moving) v.up = false;
  const run = scared && moving, cower = scared && !moving, carry = v.carry > 0 && !scared;
  const calm = state === 'play' && !(village && village.scared) && !enemies.length;
  const greet = !scared && !carry && calm && Math.hypot(player.x - v.x, player.y - v.y) < 150;
  let fx = v.fx || 1; if (greet) fx = player.x >= v.x ? 1 : -1;
  const up = v.up && moving, work = !moving && !scared && !carry && !greet;
  const S = L.scale, child = L.trade === 'child';
  const wp = v.wp || 0, stride = moving ? Math.sin(wp) * (run ? 9 : 6) : 0;
  let bob = moving ? -Math.abs(Math.sin(wp)) * (run ? 4 : 2.4) : Math.sin(time * 2.2 + ph) * 0.5;
  if (child && work) bob = -Math.abs(Math.sin(time * 5.5 + ph)) * 6;
  let lean = run ? fx * 0.2 : moving ? fx * 0.06 : 0; if (L.trade === 'elder') lean += fx * 0.1;
  const tremble = cower ? Math.sin(time * 42 + ph) * 0.8 : 0;

  ctx.save(); ctx.translate(v.x, v.y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 2, 9 * S / 0.62, 3.5 * S / 0.62, 0, 0, TAU); ctx.fill();
  ctx.scale(S, S); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // the smith's anvil stands beside them while they work
  if (L.trade === 'smith' && work) {
    ctx.save(); ctx.translate(fx * 17, 0);
    ctx.fillStyle = '#495057'; ctx.fillRect(-4, -10, 8, 10); ctx.fillStyle = '#6c757d'; ctx.beginPath(); ctx.moveTo(-9, -15); ctx.lineTo(9, -15); ctx.lineTo(fx * 13, -13); ctx.lineTo(6, -10); ctx.lineTo(-7, -10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#adb5bd'; ctx.fillRect(-8, -15, 16, 1.6); ctx.restore();
  }
  ctx.translate(tremble, bob); ctx.rotate(lean);
  if (cower) ctx.scale(1.08, 0.78);

  // ---- work cycle (sets the tool hand) ----
  let tool = L.tool, ta = 0, thx = fx * 8, thy = -20, impact = -1;
  if (scared) tool = null;
  else if (carry && tool !== 'staff') tool = null;
  if (tool) {
    if (work && (tool === 'hoe' || tool === 'hammer')) {
      const u = (time * (tool === 'hammer' ? 1.25 : 0.8) + ph) % 1;
      const k = u < 0.65 ? 1 - Math.sin(u / 0.65 * Math.PI / 2) : Math.pow((u - 0.65) / 0.35, 2);
      ta = fx * (tool === 'hammer' ? 2.9 + k * 2.75 : 2.6 + k * 2.95);
      const ddx = -Math.sin(ta), ddy = Math.cos(ta);
      thx = fx * 3 + ddx * 9; thy = -31 + ddy * 9;
      if (u < 0.14) impact = 1 - u / 0.14;
    } else if (work && tool === 'broom') { ta = -fx * 0.4 + Math.sin(time * 3.2 + ph) * 0.38; thx = fx * 7; thy = -23; }
    else if (tool === 'staff') { ta = -fx * 0.06; thx = fx * 11; thy = -27 + (moving ? Math.abs(Math.sin(wp)) : 0); }
    else if (tool === 'axe' && !moving) { ta = fx * 2.55; thx = fx * 6; thy = -29; }
    else { ta = -fx * 0.3 + (moving ? Math.sin(wp) * 0.15 : 0); thx = fx * 10 - (moving ? fx * Math.sin(wp) * 3 : 0); thy = -18; }
  }

  // ---- hair that hangs behind, the miller's sack ----
  const hx0 = 0, hy0 = -45 + (L.trade === 'elder' && work ? Math.sin(time * 1.5 + ph) * 0.7 : 0);
  if (L.fem && L.trade !== 'elder') { ctx.fillStyle = L.hair; ctx.beginPath(); ctx.ellipse(-fx * (up ? 0 : 2), -38, 7.5, 9, 0, 0, TAU); ctx.fill(); }
  if (L.trade === 'miller' && !carry) {
    ctx.fillStyle = figGrad('pad', '#e9e2cf'); ctx.beginPath(); ctx.ellipse(-fx * 10, -28, 7, 9.5, -fx * 0.25, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#a89c7e'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.beginPath(); ctx.moveTo(-fx * 11, -35); ctx.lineTo(-fx * 5, -36); ctx.stroke();
  }

  // ---- legs (or a skirt over stepping feet) ----
  const lf = [-3.5 + fx * stride * 0.6, -1 - Math.max(0, stride) * 0.25], rf = [3.5 - fx * stride * 0.6, -1 - Math.max(0, -stride) * 0.25];
  const boot = '#3b2a1c';
  if (cower) { lf[0] = -6; rf[0] = 6; }
  if (L.skirt) {
    ctx.fillStyle = boot; ctx.beginPath(); ctx.ellipse(lf[0], lf[1], 3, 2, 0, 0, TAU); ctx.ellipse(rf[0], rf[1], 3, 2, 0, 0, TAU); ctx.fill();
    const sw = moving ? Math.sin(wp) * 1.6 : Math.sin(time * 1.6 + ph) * 0.5;
    ctx.fillStyle = figGrad('torso', L.skirt); ctx.beginPath(); ctx.moveTo(-7, -20); ctx.lineTo(7, -20); ctx.lineTo(11 + sw, -2); ctx.quadraticCurveTo(0, 1, -11 + sw, -2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = figSh(L.skirt, -0.55); ctx.lineWidth = 1.3; ctx.stroke();
  } else {
    folkTube(-3.5, -16, lf[0], lf[1] - 2, 4.2, L.legs); folkTube(3.5, -16, rf[0], rf[1] - 2, 4.2, L.legs);
    ctx.fillStyle = boot; ctx.beginPath(); ctx.ellipse(lf[0] + fx, lf[1], 3.2, 2, 0, 0, TAU); ctx.ellipse(rf[0] + fx, rf[1], 3.2, 2, 0, 0, TAU); ctx.fill();
  }

  // ---- torso ----
  ctx.fillStyle = figGrad('torso', L.tunic); ctx.beginPath();
  ctx.moveTo(-9, -35); ctx.quadraticCurveTo(0, -38, 9, -35); ctx.lineTo(7.5, -19); ctx.lineTo(8.5, -14); ctx.lineTo(-8.5, -14); ctx.lineTo(-7.5, -19); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = figSh(L.tunic, -0.6); ctx.lineWidth = 1.4; ctx.stroke();
  if (!up && L.trade === 'smith') { ctx.fillStyle = '#6b4426'; ctx.beginPath(); ctx.moveTo(-5, -31); ctx.lineTo(5, -31); ctx.lineTo(7, -9); ctx.lineTo(-7, -9); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#3d2614'; ctx.stroke(); }
  else if (!up && L.trade === 'goodwife') { ctx.fillStyle = '#f1ece0'; ctx.beginPath(); ctx.moveTo(-5, -22); ctx.lineTo(5, -22); ctx.lineTo(7, -4); ctx.lineTo(-7, -4); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#b8ad96'; ctx.stroke(); }
  if (!L.skirt) { ctx.fillStyle = '#4a3220'; ctx.fillRect(-8, -19.5, 16, 2.6); ctx.fillStyle = '#c9a15a'; ctx.fillRect(-1.4, -19.6, 2.8, 2.8); }
  if (L.trade === 'woodcutter' && !up) { ctx.strokeStyle = figSh(L.tunic, -0.35); ctx.lineWidth = 1; ctx.beginPath(); for (let i = -6; i <= 6; i += 4) { ctx.moveTo(i, -34); ctx.lineTo(i, -20); } ctx.moveTo(-8, -28); ctx.lineTo(8, -28); ctx.stroke(); }

  // ---- arms ----
  const sleeve = L.trade === 'smith' ? L.skin : L.tunic, sh = -33;
  let la, ra; // hand positions (left/right of screen)
  const swing = moving ? Math.sin(wp) * (run ? 2 : 4) : 0;
  if (run) { const f = Math.sin(time * 18 + ph) * 3; la = [-13, -50 + f]; ra = [13, -50 - f]; }
  else if (cower) { la = [-5, -50]; ra = [5, -50]; }
  else if (carry) { la = [fx * 3 - 5, -38]; ra = [fx * 3 + 5, -38]; }
  else if (greet) { const w = Math.sin(time * 11 + ph) * 3.5; if (fx > 0) { ra = [15 + w, -53]; la = [-10, -18]; } else { la = [-15 + w, -53]; ra = [10, -18]; } }
  else if (L.trade === 'miller' && !moving) { la = [-10, -20]; ra = [10, -20]; }
  else if (child && work) { const k = Math.abs(Math.sin(time * 5.5 + ph)); la = [-12, -22 - k * 14]; ra = [12, -22 - k * 14]; }
  else { la = [-10 - swing * fx * 0.4, -18 + swing * 0.3]; ra = [10 + swing * fx * 0.4, -18 - swing * 0.3]; }
  if (tool && greet) { thx = -fx * 10; thy = -18; ta = fx * 0.3; }
  if (tool && !run && !cower) { if ((fx > 0) !== greet) ra = [thx, thy]; else la = [thx, thy]; }
  const toolBehind = tool && (up || (ta * fx > 1.8 && ta * fx < 4.2)); // raised over the shoulder: the haft passes behind the head
  if (tool && toolBehind) drawFolkTool(tool, thx, thy, ta, fx);
  for (const [s, h] of [[-1, la], [1, ra]]) {
    folkTube(s * 8.5, sh, h[0], h[1], 4, sleeve);
    ctx.fillStyle = figGrad('head', L.skin); ctx.beginPath(); ctx.arc(h[0], h[1], 2.4, 0, TAU); ctx.fill();
  }

  if (carry) { // logs across the shoulders
    ctx.save(); ctx.translate(-fx * 1.5, -37.5); ctx.rotate(-fx * 0.18);
    for (const oy of [0, -5]) { ctx.fillStyle = figGrad('torso', '#8a5a2b'); ctx.fillRect(-16, oy - 2.8, 32, 5.6); ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 1; ctx.strokeRect(-16, oy - 2.8, 32, 5.6); ctx.fillStyle = '#e0bd8a'; ctx.beginPath(); ctx.ellipse(16 * fx, oy, 1.6, 2.6, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#a07840'; ctx.stroke(); }
    ctx.restore();
    for (const h of [la, ra]) { ctx.fillStyle = figGrad('head', L.skin); ctx.beginPath(); ctx.arc(h[0], h[1], 2.4, 0, TAU); ctx.fill(); }
  }
  // ---- head and face ----
  ctx.fillStyle = figGrad('head', L.skin); ctx.beginPath(); ctx.arc(hx0, hy0, 8.5, 0, TAU); ctx.fill();
  ctx.strokeStyle = figSh(L.skin, -0.45); ctx.lineWidth = 1.2; ctx.stroke();
  const ff = fx * (moving ? 2.2 : greet ? 1.6 : 0.6); // how far the face turns to the side
  if (up) { ctx.fillStyle = L.trade === 'elder' && !L.fem ? L.skin : L.hair; ctx.beginPath(); ctx.arc(hx0, hy0, 8.6, 0, TAU); ctx.fill(); if (L.trade === 'elder' && !L.fem) { ctx.fillStyle = L.hair; ctx.beginPath(); ctx.arc(hx0, hy0 + 2, 8.6, 0.15, Math.PI - 0.15); ctx.fill(); } }
  else {
    // hair cap and fringe
    ctx.fillStyle = L.hair; ctx.beginPath();
    if (L.trade === 'smith' || (L.trade === 'elder' && !L.fem)) { ctx.ellipse(hx0 - 7.6, hy0 - 1.5, 2.2, 3.8, 0.2, 0, TAU); ctx.ellipse(hx0 + 7.6, hy0 - 1.5, 2.2, 3.8, -0.2, 0, TAU); }
    else { ctx.arc(hx0, hy0, 8.8, Math.PI * 1.02, Math.PI * 1.98); ctx.quadraticCurveTo(hx0 + ff + 4, hy0 - 6, hx0 + ff, hy0 - 4.5); ctx.quadraticCurveTo(hx0 + ff - 4, hy0 - 6.5, hx0 - 8.8, hy0); }
    ctx.fill();
    const ex = hx0 + ff, ey = hy0 + 0.5;
    ctx.fillStyle = '#1f1a17';
    if (cower) { ctx.fillRect(ex - 4, ey, 2.6, 0.9); ctx.fillRect(ex + 1.4, ey, 2.6, 0.9); }
    else { ctx.beginPath(); ctx.arc(ex - 2.8, ey, run ? 1.5 : 1.1, 0, TAU); ctx.arc(ex + 2.8, ey, run ? 1.5 : 1.1, 0, TAU); ctx.fill(); }
    if (run) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex - 2.5, ey - 0.4, 0.5, 0, TAU); ctx.arc(ex + 3.1, ey - 0.4, 0.5, 0, TAU); ctx.fill(); }
    if (scared) { ctx.strokeStyle = figSh(L.hair, -0.2); ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(ex - 4.2, ey - 3.6); ctx.lineTo(ex - 1.4, ey - 2.4); ctx.moveTo(ex + 4.2, ey - 3.6); ctx.lineTo(ex + 1.4, ey - 2.4); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,120,120,0.35)'; ctx.beginPath(); ctx.arc(ex - 4.6, ey + 2.8, 1.6, 0, TAU); ctx.arc(ex + 4.6, ey + 2.8, 1.6, 0, TAU); ctx.fill();
    if (L.beard) {
      ctx.fillStyle = L.hair; ctx.beginPath(); ctx.moveTo(hx0 - 7.8, hy0 + 1.5); ctx.quadraticCurveTo(hx0 + ff * 0.5, hy0 + (L.trade === 'elder' ? 17 : 13), hx0 + 7.8, hy0 + 1.5);
      ctx.quadraticCurveTo(hx0 + ff * 0.6, hy0 + 8.5, hx0 - 7.8, hy0 + 1.5); ctx.fill();
      ctx.strokeStyle = L.hair; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(ex - 3.4, ey + 4.6); ctx.quadraticCurveTo(ex, ey + 2.6, ex + 3.4, ey + 4.6); ctx.stroke(); // moustache
    }
    if (run || cower) { ctx.fillStyle = '#5a1e1e'; ctx.beginPath(); ctx.ellipse(ex, ey + 4.4, 1.5, run ? 2.2 : 1.2, 0, 0, TAU); ctx.fill(); }
    else { ctx.strokeStyle = '#7a3b2e'; ctx.lineWidth = 1; ctx.beginPath(); if (greet) ctx.arc(ex, ey + 2.6, 2.4, 0.2, Math.PI - 0.2); else { ctx.moveTo(ex - 1.5, ey + 4.2); ctx.lineTo(ex + 1.5, ey + 4.2); } ctx.stroke(); }
    if (run && Math.sin(time * 6 + ph) > 0) { ctx.fillStyle = '#a5d8ff'; ctx.beginPath(); const sx = hx0 - fx * 10, sy = hy0 - 6; ctx.moveTo(sx, sy - 3); ctx.quadraticCurveTo(sx + 2.2, sy + 1, sx, sy + 1.6); ctx.quadraticCurveTo(sx - 2.2, sy + 1, sx, sy - 3); ctx.fill(); }
  }

  // ---- hats ----
  const hb = run ? -Math.abs(Math.sin(wp * 2)) * 3 : 0, hy = hy0 + hb;
  if (L.trade === 'farmer') {
    ctx.fillStyle = '#c9a15a'; ctx.beginPath(); ctx.ellipse(hx0, hy - 6, 14, 3.8, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#8a6a32'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = figGrad('helm', '#e3c07a'); ctx.beginPath(); ctx.ellipse(hx0, hy - 8, 7.5, 6, 0, Math.PI, 0); ctx.fill(); ctx.stroke();
    ctx.fillStyle = L.ribbon; ctx.fillRect(hx0 - 7.5, hy - 9, 15, 2);
  } else if (L.trade === 'goodwife' || (L.trade === 'elder' && L.fem)) {
    const kc = L.trade === 'elder' ? '#6c5a7a' : L.hatCol;
    ctx.fillStyle = figGrad('helm', kc); ctx.beginPath(); ctx.arc(hx0, hy - 1, 9.6, Math.PI * 0.92, Math.PI * 2.08); ctx.quadraticCurveTo(hx0, hy - 4, hx0 - 9, hy + 1.5); ctx.fill();
    ctx.fillStyle = figSh(kc, -0.25); ctx.beginPath(); ctx.arc(hx0 - fx * 8.5, hy - 2, 2.4, 0, TAU); ctx.fill();
  } else if (L.trade === 'miller') {
    ctx.fillStyle = figGrad('helm', '#f1ece0'); ctx.beginPath(); ctx.ellipse(hx0 - fx * 2.5, hy - 7, 9.8, 5.2, -fx * 0.25, 0, TAU); ctx.fill(); ctx.strokeStyle = '#b8ad96'; ctx.lineWidth = 1; ctx.stroke();
  } else if (L.trade === 'woodcutter') {
    ctx.fillStyle = figGrad('helm', L.hatCol); ctx.beginPath(); ctx.arc(hx0, hy - 2, 9, Math.PI, 0); ctx.fill();
    ctx.fillStyle = figSh(L.hatCol, -0.2); ctx.fillRect(hx0 - 9.2, hy - 3.5, 18.4, 3.4);
    ctx.fillStyle = '#f1ece0'; ctx.beginPath(); ctx.arc(hx0 - fx * 2, hy - 11.5, 2.6, 0, TAU); ctx.fill();
  } else if (child && !up) {
    ctx.fillStyle = L.hair; ctx.beginPath(); ctx.moveTo(hx0 - 2, hy - 8.5); ctx.quadraticCurveTo(hx0, hy - 14, hx0 + 3, hy - 12); ctx.quadraticCurveTo(hx0 + 1, hy - 10, hx0 + 2, hy - 8.5); ctx.fill();
  }

  // ---- things carried in front ----
  if (tool && !toolBehind) drawFolkTool(tool, thx, thy, ta, fx);
  if (impact >= 0) {
    const [tx, ty] = folkToolTip(tool, thx, thy, ta);
    if (tool === 'hammer') { drawGlow(tx, ty, 14, '#ffb347', 0.55 * impact); ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.45, r0 = 3 + (1 - impact) * 10; ctx.moveTo(tx + Math.cos(a) * r0, ty + Math.sin(a) * r0); ctx.lineTo(tx + Math.cos(a) * (r0 + 4), ty + Math.sin(a) * (r0 + 4)); } ctx.stroke(); }
    else { ctx.fillStyle = `rgba(140,110,70,${0.5 * impact})`; ctx.beginPath(); ctx.arc(tx - 3, ty - 1 - (1 - impact) * 4, 2.6 + (1 - impact) * 3, 0, TAU); ctx.arc(tx + 3, ty - 2 - (1 - impact) * 5, 2 + (1 - impact) * 3, 0, TAU); ctx.fill(); }
  }
  if (L.trade === 'goodwife' && work) { const s = (time * 3.2 + ph) % 1; ctx.fillStyle = `rgba(170,150,110,${0.35 * (1 - s)})`; ctx.beginPath(); ctx.arc(fx * 12 + s * fx * 6, -2 - s * 4, 2 + s * 3, 0, TAU); ctx.fill(); }
  ctx.restore();
  if (scared) { ctx.fillStyle = '#ffd43b'; ctx.font = 'bold 12px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText('!', v.x, v.y - 64 * S - 4 + Math.sin(time * 12 + ph) * 1.5); }
  else if (greet && Math.sin(time * 0.9 + ph) > 0.82) { ctx.fillStyle = '#ffe9c2'; ctx.font = '11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('♥', v.x, v.y - 64 * S - 4); }
}
