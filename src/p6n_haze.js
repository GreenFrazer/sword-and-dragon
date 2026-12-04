// ======================= HEAT HAZE =======================
// Fire now shimmers the air: over campfires, burning pools, a breathing or enraged wyrm and the
// lava lands, the finished frame is re-drawn in thin rippling slices (rising, wobbling sideways),
// so scenery wavers behind the flames. One frame copy, at most HAZE_MAX shimmer zones, no filters.
const HAZE_MAX = 4, HAZE_SLICE = 5;
var hazeCv = null, hazeCtx = null;
function hazeSources() {
  const out = [], z = baseScale() * (1 + zoomKick);
  const add = (x, y, r, a) => {
    const s = worldToScreen(x, y - 20), rr = r * z;
    if (s.x < -rr || s.x > W + rr || s.y < -rr || s.y > H + rr) return;
    out.push({ x: s.x, y: s.y, r: rr, a, d: Math.hypot(s.x - W / 2, s.y - H / 2) });
  };
  for (const f of fires) add(f.x, f.y, 110, 2.4);
  for (const p of rarePools) if (p.warn <= 0 && p.life > 0.3) add(p.x, p.y, p.r * 1.7, 3);
  for (const e of enemies) {
    if (e.type !== 'dragon' || e.flying) continue;
    if (e.aiState === 'breath_fire') add(e.x + Math.cos(e.facing) * 150, e.y + Math.sin(e.facing) * 75, 230, 5);
    else if (e.enraged) add(e.x, e.y - 20, 190, 3.2);
  }
  for (const e of enemies) if (e.type === 'bomber' && e.fuse > 0) add(e.x, e.y, 70, 2.2);
  if (biomeIdx === 3) for (const L of lavaLights) add(L.x, L.y, 120, 2.2);
  out.sort((a, b) => a.d - b.d);
  return out.slice(0, HAZE_MAX);
}
function hazePass() {
  if (!canvas || !canvas.width || state === 'title' || refReduced() || (typeof meta !== 'undefined' && meta && meta.haze === false)) return;
  const src = hazeSources(); if (!src.length) return;
  if (!hazeCv) { hazeCv = document.createElement('canvas'); hazeCtx = hazeCv.getContext('2d'); }
  if (!hazeCtx) return;
  if (hazeCv.width !== canvas.width || hazeCv.height !== canvas.height) { hazeCv.width = canvas.width; hazeCv.height = canvas.height; }
  hazeCtx.setTransform(1, 0, 0, 1, 0, 0); hazeCtx.globalCompositeOperation = 'copy'; hazeCtx.drawImage(canvas, 0, 0);
  const k = canvas.width / W;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const s of src) {
    const rx = s.r * k, ry = rx * 0.8, cx = s.x * k, cy = s.y * k, top = Math.max(0, Math.floor(cy - ry)), bot = Math.min(canvas.height, Math.ceil(cy + ry));
    const sl = HAZE_SLICE * k;
    ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.clip();
    for (let y = top; y < bot; y += sl) {
      const mid = y + sl / 2, fall = 1 - Math.min(1, Math.abs(mid - cy) / ry), edge = Math.sin(fall * Math.PI / 2);
      const dx = (Math.sin(mid * 0.045 / k - time * 7 + s.x * 0.02) * 0.7 + Math.sin(mid * 0.11 / k - time * 11) * 0.3) * s.a * edge * k;
      ctx.drawImage(hazeCv, 0, y, canvas.width, sl, dx, y, canvas.width, sl);
    }
    ctx.restore();
  }
  ctx.restore();
}
bloomPass = (function (orig) { return function () { try { hazePass(); } catch (e) {} return orig.apply(this, arguments); }; })(bloomPass);
