// ======================= BLADE RIBBONS =======================
// The hero's weapon leaves a swept ribbon of light that follows the real blade, frame by frame: every frame
// of a swing or spin, the blade's hilt and tip are taken from the canvas transform while the weapon is drawn
// (bladeSample, called from drawHumanoid) and turned back into world space through the camera captured at
// the top of render (bladeCamGrab). Consecutive samples are joined into quads, so a swing paints a fan,
// a spin paints a full disc, and the ribbon bends with the hero's lean and lunge.
// Each weapon has its own look: the longsword a clean bright arc, the greatsword a wide, slow-fading
// band that sheds embers, twin daggers two thin quick ribbons (one per hand), the spear a narrow streak
// of the head only. The old flat crescent stays under it, fainter, to show the reach.
let bladeInv = null, bladeSeg = 0, bladeWas = false;
const blades = { main: [], off: [] };
const BLADE_LOOK = {
  sword: { age: 0.15, inner: 0.42, edge: 2.6 },
  greatsword: { age: 0.24, inner: 0.55, edge: 4, embers: true },
  daggers: { age: 0.1, inner: 0.35, edge: 1.6 },
  spear: { age: 0.13, inner: 0.5, edge: 2 }
};
function bladeLook() { return BLADE_LOOK[player.weapon] || BLADE_LOOK.sword; }
function bladeCamGrab() {
  bladeInv = null;
  try { if (ctx.getTransform) bladeInv = ctx.getTransform().inverse(); } catch (e) { bladeInv = null; }
  const on = state === 'play' && (player.atkTimer > 0 || player.spinTime > 0) && !player.mount;
  if (on && !bladeWas) bladeSeg++;
  bladeWas = on;
}
function bladeSample(key, x0, x1) { // inside the weapon's own frame: the blade lies along +x from x0 (hilt end) to x1 (tip)
  if (!bladeInv || !bladeWas) return;
  let m; try { m = bladeInv.multiply(ctx.getTransform()); } catch (e) { return; }
  const bx = m.a * x0 + m.e, by = m.b * x0 + m.f, tx = m.a * x1 + m.e, ty = m.b * x1 + m.f;
  if (!isFinite(bx + by + tx + ty)) return;
  const tr = blades[key], last = tr[tr.length - 1];
  if (last && last.t === time) return; // drawn twice this frame (afterimage): keep the first
  tr.push({ bx, by, tx, ty, t: time, s: bladeSeg });
  if (tr.length > 40) tr.shift();
  const L = bladeLook();
  if (L.embers && particles.length < MAXP && Math.random() < 0.55) particles.push({ x: tx, y: ty, vx: rand(-40, 40), vy: rand(-90, -20), life: 0.45, maxLife: 0.45, color: Math.random() < 0.5 ? '#ffa94d' : '#ffd43b', size: rand(2, 3.5), kind: 'ember', g: 0 });
}
function crm(a, b, c, d, u) { // Catmull-Rom between b and c
  const u2 = u * u, u3 = u2 * u;
  return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (3 * b - a - 3 * c + d) * u3);
}
const BLADE_SUB = 4; // smoothing steps between two frames' samples, so a fast swing still curves
function bladeSmooth(tr) { // the samples of the newest swing runs, splined
  const out = [];
  for (let i = 0; i < tr.length; i++) {
    const b = tr[i], c = tr[i + 1];
    if (!c || c.s !== b.s) { out.push(b); continue; }
    const a = tr[i - 1] && tr[i - 1].s === b.s ? tr[i - 1] : b, d = tr[i + 2] && tr[i + 2].s === b.s ? tr[i + 2] : c;
    for (let j = 0; j < BLADE_SUB; j++) {
      const u = j / BLADE_SUB;
      out.push({ bx: crm(a.bx, b.bx, c.bx, d.bx, u), by: crm(a.by, b.by, c.by, d.by, u), tx: crm(a.tx, b.tx, c.tx, d.tx, u), ty: crm(a.ty, b.ty, c.ty, d.ty, u), t: b.t + (c.t - b.t) * u, s: b.s });
    }
  }
  return out;
}
function drawBladeRibbon(tr, col, L) {
  // drop samples that have aged out
  while (tr.length && time - tr[0].t > L.age) tr.shift();
  if (tr.length < 2) return;
  const sm = bladeSmooth(tr);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // pass 1: the tinted body, painted normally so it shows on bright ground too
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = col;
  for (let i = 1; i < sm.length; i++) {
    const a = sm[i - 1], b = sm[i]; if (a.s !== b.s) continue;
    const k = Math.pow(Math.max(0, 1 - (time - b.t) / L.age), 1.3); if (k <= 0) continue;
    ctx.globalAlpha = k * L.inner;
    ctx.beginPath(); ctx.moveTo(a.bx, a.by); ctx.lineTo(a.tx, a.ty); ctx.lineTo(b.tx, b.ty); ctx.lineTo(b.bx, b.by); ctx.closePath(); ctx.fill();
  }
  // pass 2: the outer half burns, and a white-hot edge follows the tip
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 1; i < sm.length; i++) {
    const a = sm[i - 1], b = sm[i]; if (a.s !== b.s) continue;
    const k = Math.pow(Math.max(0, 1 - (time - b.t) / L.age), 1.3); if (k <= 0) continue;
    const amx = a.bx + (a.tx - a.bx) * 0.55, amy = a.by + (a.ty - a.by) * 0.55, bmx = b.bx + (b.tx - b.bx) * 0.55, bmy = b.by + (b.ty - b.by) * 0.55;
    ctx.globalAlpha = k * 0.7; ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(amx, amy); ctx.lineTo(a.tx, a.ty); ctx.lineTo(b.tx, b.ty); ctx.lineTo(bmx, bmy); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = k; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = L.edge * (0.35 + 0.65 * k);
    ctx.beginPath(); ctx.moveTo(a.tx, a.ty); ctx.lineTo(b.tx, b.ty); ctx.stroke();
  }
  const h = tr[tr.length - 1];
  if (time - h.t < 0.03) drawGlow(h.tx, h.ty, 22, col.length === 7 ? col : '#ffffff', 0.7);
}
function drawBladeTrails() {
  const L = bladeLook(), bs = bladeStyle();
  const wt = WEAPON_TINT[player.weapon], col = bs.glow || (wt ? wt[1] : '#74b9ff');
  ctx.save();
  drawBladeRibbon(blades.main, col, L);
  drawBladeRibbon(blades.off, col, L);
  ctx.restore(); ctx.globalAlpha = 1;
}
startWave = (function (orig) { return function (w) { blades.main.length = 0; blades.off.length = 0; return orig(w); }; })(startWave);
