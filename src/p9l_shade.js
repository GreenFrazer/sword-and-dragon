// ======================= FIRE-CAST SHADOWS (shadows thrown by the lights) =======================
// The sun's shadows all lean one way. Now the strong lights throw their own: a campfire, a burning
// house, a watchtower's brazier, a wyrm, a falling comet or a pool of dragon fire casts a soft
// shadow from every tree, house, crate and figure near it, pointing away from the flame, longer the
// further the thing stands from it, and stronger the darker the hour. They are drawn on the ground
// layer just after the sun's shadows (wrapped onto drawSunShadows()), so they fall under everything
// that stands, never across a tree's own crown. Lights come from gatherLights() with castsShadows set;
// the strongest SHADE_LIGHTS near the view are used. Canvas only (works without the GPU); the
// Governor's `shade` flag turns it off on LOW.
const SHADE_LIGHTS = 6, SHADE_MAX = 160, SHADE_ALPHA = 0.85;
var shadeSpr = null, shadeLs = [], shadeN = 0;
// one soft tapered wedge, base at the left edge, fading to the tip on the right
function shadeSprite() {
  if (shadeSpr) return shadeSpr;
  shadeSpr = document.createElement('canvas'); shadeSpr.width = 128; shadeSpr.height = 64;
  const g = shadeSpr.getContext('2d'); if (!g) return shadeSpr;
  const w = 128, h = 64;
  g.beginPath(); g.moveTo(0, h * 0.3); g.bezierCurveTo(w * 0.5, h * 0.18, w * 0.85, h * 0.08, w, h * 0.22);
  g.lineTo(w, h * 0.78); g.bezierCurveTo(w * 0.85, h * 0.92, w * 0.5, h * 0.82, 0, h * 0.7); g.closePath();
  const gr = g.createLinearGradient(0, 0, w, 0);
  gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.35, 'rgba(0,0,0,0.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fill();
  // soften the sides: fade the wedge toward its top and bottom edges
  g.globalCompositeOperation = 'destination-in';
  const gv = g.createLinearGradient(0, 0, 0, h);
  gv.addColorStop(0, 'rgba(0,0,0,0)'); gv.addColorStop(0.32, 'rgba(0,0,0,1)'); gv.addColorStop(0.68, 'rgba(0,0,0,1)'); gv.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gv; g.fillRect(0, 0, w, h);
  return shadeSpr;
}
function shadeOn() {
  if (state === 'title' || bloodMoon) return false;
  if (typeof meta !== 'undefined' && meta && meta.fireShadows === false) return false;
  return typeof govLevel !== 'function' || !!govLevel().shade;
}
// The shadow lights this frame: [{x, y, r, i, h}] in world space, ground point under the flame.
function shadeLights() {
  shadeLs.length = 0;
  const z = baseScale() * (1 + zoomKick), cx = cam.x + W / z / 2, cy = cam.y + H / z / 2, reach = Math.max(W, H) / z;
  gatherLights((x, y, r, i, col, sh, src) => {
    if (!sh || i < 0.35 || r < 100) return;
    const d = Math.hypot(x - cx, y - cy); if (d > reach) return;
    shadeLs.push({ x, y, r: r * 0.95, i: Math.min(1, i), d, src: src || null });
  });
  if (shadeLs.length > SHADE_LIGHTS) { shadeLs.sort((a, b) => a.d - b.d); shadeLs.length = SHADE_LIGHTS; }
  return shadeLs;
}
function drawLightShadows() {
  if (!shadeOn()) return;
  const Ls = shadeLights(); shadeN = 0; if (!Ls.length) return;
  const spr = shadeSprite(), z = baseScale() * (1 + zoomKick), x0 = cam.x - 200, x1 = cam.x + W / z + 200, y0 = cam.y - 200, y1 = cam.y + H / z + 300;
  const dk = typeof darkLevel === "function" ? darkLevel() : 0.3, night = 0.45 + 0.55 * Math.min(1, dk / 0.45);
  // a vertical thing of height h and half-width w standing at (x, y)
  const cast = (L, x, y, h, w, who) => {
    if ((who && who === L.src) || shadeN >= SHADE_MAX || x < x0 || x > x1 || y < y0 || y > y1) return;
    const dx = x - L.x, dy = (y - L.y) * 1.25, d = Math.hypot(dx, dy); // ground is squashed: a little more reach up and down
    if (d < 6 || d > L.r) return;
    const fade = 1 - d / L.r, a = SHADE_ALPHA * L.i * night * fade * Math.min(1, d / 30);
    if (a < 0.02) return;
    const len = Math.min(h * 4, h * (0.8 + d / 60)), ang = Math.atan2(dy / 1.25, dx);
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(1, 0.72 + 0.28 * Math.abs(Math.cos(ang))); // lying flat on the ground
    ctx.globalAlpha = a; ctx.drawImage(spr, 0, -w * 1.6, len, w * 3.2);
    ctx.restore(); shadeN++;
  };
  ctx.save();
  for (const L of Ls) {
    for (const t of trees) if (treeAlive(t)) {
      const lk = t.r / CANOPY_R, h = biome.tree === 'pine' ? 90 : biome.tree === 'dead' ? 70 : 64 * lk, w = biome.tree === 'dead' ? 6 : t.r * (biome.tree === 'pine' ? 0.8 : 0.9);
      cast(L, t.x, t.y + 2, h, w);
    }
    for (const p of props) cast(L, p.x, p.y + 2, 30, 14);
    if (village) for (const h of village.houses) if (!h.dead) cast(L, h.x, h.y + 6, 60, 34);
    for (const t of towers) cast(L, t.x, t.y + 4, 110, 22);
    const man = (e, sc) => cast(L, e.x, e.y + 2, 42 * sc, 9 * sc, e);
    if (player.mount) cast(L, player.x, player.y + 2, 46, 26); else man(player, 1);
    for (const c of companions) if (!c.down) man(c, 1);
    for (const e of enemies) {
      if (e.flying || e.dead) continue;
      if (e.type === 'dragon') cast(L, e.x, e.y + 4, 90, 44, e);
      else man(e, e.type === 'brute' ? 1.22 : e.rare ? 1.5 : e.type === 'bomber' ? 0.9 : 1);
    }
    if (village) for (const v of village.villagers) man(v, 0.9);
    if (camp) for (const v of camp.workers) man(v, 0.9);
  }
  ctx.restore();
}
drawSunShadows = (function (orig) {
  return function () { const r = orig.apply(this, arguments); try { drawLightShadows(); } catch (e) {} return r; };
})(drawSunShadows);

// The Governor's rungs: fire shadows on every rung but LOW, on both ladders.
(function () {
  const set = l => { l.shade = l.n === 'LOW' ? 0 : 1; };
  GOV_LV.forEach(set); if (typeof GOV_CANVAS !== 'undefined') GOV_CANVAS.forEach(set); if (typeof GOV_GPU !== 'undefined') GOV_GPU.forEach(set);
})();
