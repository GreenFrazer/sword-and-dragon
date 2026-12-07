
// ======================= THE BATTLE CAMERA =======================
// The view is no longer a fixed window on the hero. camZ multiplies the base zoom: when a crowd, a rare beast or the
// wyrm closes in, the camera pulls back to frame the fight (never below CAM_ZMIN, never wider than the world) and leans
// its centre towards the biggest threat; when the field is quiet it eases back in. Photo Mode (p9d_photo.js) drives the
// same camera by hand. meta.camAuto === false keeps the old fixed framing.
var camZ = 1, camZGoal = 1, camLeanX = 0, camLeanY = 0;
const CAM_ZMIN = 0.8, CAM_LOOK = 560, CAM_DRAGON = 950, CAM_PAD = 150, CAM_EASE = 0.3;
function baseScale() { return Math.max(0.65, Math.min(1, W / 1000)) * (camZ || 1); }
function camBase() { return Math.max(0.65, Math.min(1, W / 1000)); }
function camAuto() { return !(typeof meta !== 'undefined' && meta && meta.camAuto === false); }
// the zoom that frames the hero and everything that matters near them
function camWant() {
  if (!camAuto() || introT > 0 || !player) return 1;
  if (state !== 'play') return camZ; // hold the framing through the fall and the pages
  const b = camBase(), hw = W / b / 2, hh = H / b / 2;
  let mx = 0, my = 0, n = 0, lx = 0, ly = 0, lw = 0;
  for (const e of enemies) {
    if (!e || e.dead || e.ghost || e.hp <= 0) continue;
    const dx = e.x - player.x, dy = e.y - player.y, d = Math.hypot(dx, dy), big = e.type === 'dragon' || e.type === 'rare' || e.nemesis;
    if (d > (e.type === 'dragon' ? CAM_DRAGON : CAM_LOOK)) continue;
    n++;
    const r = big ? 120 : 30;
    mx = Math.max(mx, Math.abs(dx) + r); my = Math.max(my, Math.abs(dy) + r);
    const w = big ? 3 : 1; lx += dx * w; ly += dy * w; lw += w;
  }
  // lean the view a little towards the weight of the threat (half way at most)
  camLeanX = lw ? Math.max(-hw * 0.4, Math.min(hw * 0.4, lx / lw * 0.32)) : 0;
  camLeanY = lw ? Math.max(-hh * 0.4, Math.min(hh * 0.4, ly / lw * 0.32)) : 0;
  if (n < 3 && !(mx > 240)) return 1;
  const need = Math.min(hw / (mx + CAM_PAD - Math.abs(camLeanX)), hh / (my + CAM_PAD - Math.abs(camLeanY)));
  return Math.max(camZMin(), Math.min(1, need));
}
// never show more than the world (beyond it there is no ground)
function camZMin() { const b = camBase(); return Math.min(1, Math.max(CAM_ZMIN, W / b / WORLD_W, H / b / (WORLD_H + 260))); }
function updateCamera(dt, snap) {
  if (typeof photoOn !== 'undefined' && photoOn && typeof photoCamera === 'function') { photoCamera(dt); return; }
  // change the zoom about the current centre so the picture never jumps
  const cx0 = camCX(), cy0 = camCY();
  camZGoal = camWant();
  if (snap) camZ = camZGoal; else camZ += (camZGoal - camZ) * (1 - Math.pow(CAM_EASE, dt * (camZGoal < camZ ? 2.2 : 0.8)));
  cam.x = cx0 - W / baseScale() / 2; cam.y = cy0 - H / baseScale() / 2;
  const z = baseScale(), vw = W / z, vh = H / z;
  let tx = player.x + player.vx * 0.25 + camLeanX - vw / 2, ty = player.y + player.vy * 0.25 + camLeanY - vh / 2 - 20;
  if (introT > 0) { const bo = enemies.find(e => e.type === 'dragon'); if (bo) { tx = bo.x - vw / 2; ty = bo.y - vh / 2 - 40; } }
  tx = vw >= WORLD_W ? (WORLD_W - vw) / 2 : Math.max(0, Math.min(WORLD_W - vw, tx));
  // on phones let the camera scroll past the world edge so action near it clears the HUD (top) and controls (bottom)
  const padT = W < 900 ? 130 / z : 0, padB = W < 900 ? 250 / z : 0, lo = -padT, hi = WORLD_H - vh + padB;
  ty = hi < lo ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, ty));
  const k = snap ? 1 : 1 - Math.pow(0.0004, dt);
  cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
}
