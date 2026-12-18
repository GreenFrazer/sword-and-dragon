// ======================= RENDERING =======================
function rrect(x, y, w, h, r) { if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
const WEAPON_TINT = { greatsword: ['#ffb08a', '#ff6b35'], daggers: ['#d8c2ff', '#9775fa'], spear: ['#a9f0b8', '#40c057'] };
function bladeStyle() {
  if (player.lightning) return { fill: '#d0ebff', glow: '#74c0fc' };
  const t = player.swordTier, wt = WEAPON_TINT[player.weapon];
  if (wt) return { fill: wt[0], glow: t >= 4 ? wt[1] : null };
  if (t < 4) return { fill: '#e9ecef', glow: null };
  if (t < 7) return { fill: '#a5d8ff', glow: '#4dabf7' };
  if (t < 10) return { fill: '#ffe066', glow: '#fcc419' };
  return { fill: '#fcc2d7', glow: '#f06595' };
}

function render() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  const z = baseScale() * (1 + zoomKick);
  // cam is the top-left of the view at the base zoom; a zoom kick punches in about the view's centre
  ctx.translate(W / 2, H / 2); ctx.scale(z, z);
  ctx.translate(-(camCX() + (Math.random() - 0.5) * shake), -(camCY() + (Math.random() - 0.5) * shake));
  bladeCamGrab(); // world <- device, for blade ribbons (p6j_trails.js)
  ctx.fillStyle = '#0b0a10'; ctx.fillRect(-1500, -1500, WORLD_W + 3000, WORLD_H + 3000);
  if (ground) ctx.drawImage(ground, 0, 0);
  drawPonds(); drawGrass();

  // scorch marks & blood decals
  for (const s of scorches) {
    ctx.globalAlpha = Math.min(0.5, s.life / (s.blood ? 8 : 14) * 0.5);
    ctx.fillStyle = s.blood ? '#5a1010' : '#000';
    ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r, s.r * 0.7, 0, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawArtsGround();
  drawLeaves(true);

  if (village) for (const tw of village.towns) {
    ctx.fillStyle = 'rgba(120,90,50,0.35)'; ctx.beginPath(); ctx.ellipse(tw.x, tw.y + 22, 170, 100, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(150,115,70,0.4)'; ctx.beginPath(); ctx.ellipse(tw.x, tw.y + 22, 120, 66, 0, 0, TAU); ctx.fill();
  }
  // spike traps with warning flicker
  for (const h of hazards) {
    const active = h.timer > 2.0, warn = !active && h.timer > 1.55;
    ctx.fillStyle = '#2f2f2f'; ctx.beginPath(); ctx.ellipse(h.x, h.y, h.r, h.r * 0.72, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.ellipse(h.x, h.y, h.r * 0.8, h.r * 0.55, 0, 0, TAU); ctx.fill();
    if (warn && Math.floor(h.timer * 12) % 2 === 0) { ctx.strokeStyle = 'rgba(255,80,60,0.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(h.x, h.y, h.r, h.r * 0.72, 0, 0, TAU); ctx.stroke(); }
    if (active) {
      ctx.fillStyle = '#e9ecef';
      for (let s = -1; s <= 1; s++) for (let r = -1; r <= 1; r++) {
        ctx.beginPath(); ctx.moveTo(h.x + s * 14 - 4, h.y + r * 10); ctx.lineTo(h.x + s * 14, h.y + r * 10 - 14); ctx.lineTo(h.x + s * 14 + 4, h.y + r * 10); ctx.fill();
      }
    }
  }

  // telegraphs
  for (const e of enemies) {
    if (e.type === 'dragon') {
      const pulse = 0.2 + 0.1 * Math.sin(time * 18);
      if (e.aiState === 'breath_telegraph') { ctx.fillStyle = `rgba(255,70,50,${pulse + 0.1})`; ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.arc(e.x, e.y, 260, e.facing - 0.36, e.facing + 0.36); ctx.closePath(); ctx.fill(); }
      else if (e.aiState === 'fly_telegraph') {
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(e.targetX, e.targetY, 115, 78, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#ff4d4d'; ctx.lineWidth = 3; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,77,77,0.6)'; ctx.beginPath(); ctx.ellipse(e.targetX, e.targetY, 115 * (e.aiTimer / 1.4), 78 * (e.aiTimer / 1.4), 0, 0, TAU); ctx.stroke();
      } else if (e.aiState === 'barrage_telegraph') {
        ctx.fillStyle = `rgba(255,140,40,${pulse})`; ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.arc(e.x, e.y, 520, e.facing - 0.5, e.facing + 0.5); ctx.closePath(); ctx.fill();
      } else if (e.aiState === 'nova_telegraph') {
        ctx.strokeStyle = `rgba(255,90,40,${0.4 + pulse})`; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(e.x, e.y, 420 * (1 - e.aiTimer), 420 * (1 - e.aiTimer) * 0.78, 0, 0, TAU); ctx.stroke();
      }
    } else if (e.windup > 0) {
      const pr = 1 - e.windup / 0.38;
      ctx.fillStyle = `rgba(255,60,40,${0.12 + pr * 0.3})`; ctx.beginPath(); ctx.ellipse(e.x, e.y, e.r + 44, (e.r + 44) * 0.72, 0, 0, TAU); ctx.fill();
    } else if (e.type === 'archer' && e.aim > 0) {
      ctx.strokeStyle = `rgba(255,70,50,${0.25 + (0.85 - e.aim) * 0.7})`; ctx.lineWidth = 2 + (0.85 - e.aim) * 4;
      ctx.beginPath(); ctx.moveTo(e.x, e.y - 20); ctx.lineTo(e.x + Math.cos(e.aimAng) * 460, e.y - 20 + Math.sin(e.aimAng) * 460); ctx.stroke();
    } else if (e.type === 'bomber' && e.fuse > 0) {
      ctx.strokeStyle = `rgba(255,120,30,${0.5 + 0.4 * Math.sin(time * 40)})`; ctx.lineWidth = 3; ctx.fillStyle = 'rgba(255,100,30,0.14)';
      ctx.beginPath(); ctx.ellipse(e.x, e.y, 110, 80, 0, 0, TAU); ctx.fill(); ctx.stroke();
    }
  }
  drawRareGround(); drawTntWarnings(); for (const f of fires) drawFireRing(f);
  // meteor warning rings
  for (const m of meteors) {
    ctx.strokeStyle = `rgba(255,120,30,${0.45 + 0.3 * Math.sin(time * 22)})`; ctx.fillStyle = 'rgba(255,90,20,0.12)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(m.x, m.y, m.r, m.r * 0.72, 0, 0, TAU); ctx.fill(); ctx.stroke();
    const k = Math.max(0, m.delay / m.total);
    ctx.beginPath(); ctx.ellipse(m.x, m.y, m.r * k, m.r * 0.72 * k, 0, 0, TAU); ctx.stroke();
  }

  // dash afterimages: flat steel silhouettes cooling from white-gold to blue, joined by a streak of light
  if (ghosts.length) {
    const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < ghosts.length; i++) {
      const g = ghosts[i], k = Math.max(0, g.life / 0.26), n = ghosts[i + 1];
      if (n && Math.hypot(n.x - g.x, n.y - g.y) < 80) { ctx.strokeStyle = 'rgba(' + Math.round(120 + 110 * k) + ',' + Math.round(170 + 70 * k) + ',255,' + (0.38 * k).toFixed(3) + ')'; ctx.lineWidth = 3 + 11 * k; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(g.x, g.y - 30); ctx.lineTo(n.x, n.y - 30); ctx.stroke(); }
      ctx.globalAlpha = k * 0.6; ctx.globalCompositeOperation = 'source-over';
      drawRider({ ...player, _an: null, ghost: true, hitFlash: 1, ghostTint: k > 0.6 ? '#9cc0ee' : (k > 0.3 ? '#6b98d6' : '#4a74b8'), x: g.x, y: g.y, facing: g.facing, walkPhase: g.walkPhase, invuln: 0 });
      ctx.globalCompositeOperation = 'lighter';
    }
    ctx.globalCompositeOperation = op;
  }
  ctx.globalAlpha = 1;

  drawSunShadows();
  // depth-sorted world
  const dr = [];
  for (const t of trees) dr.push({ y: t.y, f: () => drawTree(t) });
  for (const p of props) dr.push({ y: p.y, f: () => drawProp(p) });
  for (const w of walls) dr.push({ y: w.y, f: () => drawWall(w) });
  for (const f of fires) dr.push({ y: f.y, f: () => drawFire(f) });
  for (const t of towers) dr.push({ y: t.y, f: () => drawTower(t) });
  for (const pk of pickups) dr.push({ y: pk.y, f: () => drawPickup(pk) });
  for (const fn of worldDraw) { const xs = fn(); if (xs) for (const o of xs) dr.push(o); } // Pit house, Trial props
  if (village) {
    for (const h of village.houses) dr.push({ y: h.y, f: () => drawHouse(h) });
    for (const v of village.villagers) dr.push({ y: v.y, f: () => drawVillager(v) });
  }
  if (camp) {
    dr.push({ y: camp.y, f: () => drawCamp() });
    for (const v of camp.workers) dr.push({ y: v.y, f: () => drawVillager(v) });
  }
  for (const c of companions) { if (c.down) dr.push({ y: c.gy, f: () => drawGrave(c) }); else dr.push({ y: c.y, f: () => drawHumanoid(c, false) }); }
  dr.push({ y: player.y, f: () => { if (frenzyT > 0) drawFrenzyAura(); drawRider(player); if (player.shieldT > 0) drawPlayerShield(); drawMountCast(); } });
  if (herald) dr.push({ y: herald.y, f: drawHerald });
  for (const s of steeds) dr.push({ y: s.y, f: () => drawSteed(s) });
  for (const e of enemies) {
    if (e.type === 'dragon') { if (!e.flying) dr.push({ y: e.y, f: () => drawDragon(e) }); }
    else if (e.rare) dr.push({ y: e.y, f: () => drawRare(e) });
    else dr.push({ y: e.y, f: () => drawHumanoid(e, false) });
  }
  for (const p of projectiles) dr.push({ y: p.y, f: () => drawProjectile(p) });
  for (const c of corpses) dr.push({ y: c.y - 2, f: () => drawCorpse(c) });
  dr.sort((a, b) => a.y - b.y);
  for (const d of dr) d.f();
  drawLeaves(false);
  drawFlyingWyrms();

  drawBladeTrails();
  // slash crescents (the hero's are fainter: the blade ribbon carries the swing)
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const s of slashes) {
    if (s.thrust) { drawThrust(s); continue; }
    const A = s.arc || 1.25, p = 1 - s.life / s.maxLife, a1 = s.ang + s.dir * (-A + 2 * A * p), a0 = a1 - s.dir * Math.min(1.6, A * 1.25);
    ctx.save(); ctx.translate(s.x, s.y); ctx.scale(1, 0.8);
    ctx.globalAlpha = (1 - p) * (s.hero ? 0.38 : 0.9); ctx.fillStyle = s.color;
    ctx.beginPath(); ctx.arc(0, 0, s.R, a0, a1, s.dir < 0); ctx.arc(0, 0, s.R * 0.7, a1, a0, s.dir > 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // lightning bolts
  for (const b of bolts) {
    ctx.globalAlpha = b.life / b.maxLife; ctx.strokeStyle = '#a5d8ff'; ctx.lineWidth = 4; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(b.x1, b.y1);
    for (let i = 1; i < 6; i++) { const t = i / 6; ctx.lineTo(b.x1 + (b.x2 - b.x1) * t + Math.sin(b.seed + i * 7 + time * 40) * 14, b.y1 + (b.y2 - b.y1) * t + Math.cos(b.seed + i * 5 + time * 40) * 14); }
    ctx.lineTo(b.x2, b.y2); ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.restore();

  drawArtsAir(); // spin vortex, dash streak, cast rune, meteor pillar (p6h_arts.js)
  // expanding rings
  for (const r of rings) {
    const p = 1 - r.life / r.maxLife, rad = r.maxR * (1 - Math.pow(1 - p, 3));
    ctx.globalAlpha = 1 - p; ctx.strokeStyle = r.color; ctx.lineWidth = r.w * (1 - p * 0.6);
    ctx.beginPath(); ctx.ellipse(r.x, r.y, rad, rad * 0.75, 0, 0, TAU); ctx.stroke();
  }
  for (const n of novas) {
    ctx.globalAlpha = 0.85; ctx.strokeStyle = '#ff7a2a'; ctx.lineWidth = 16;
    ctx.beginPath(); ctx.ellipse(n.x, n.y, n.r, n.r * 0.78, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 5; ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // meteors falling
  for (const m of meteors) drawMeteorFall(m);
  // glows (additive lighting)
  for (const g of glows) drawGlow(g.x, g.y, g.r, g.color, g.life / g.maxLife * 0.85);
  if (bloodMoon) for (const e of enemies) if (e.type !== 'dragon') { const ex = Math.cos(e.facing) * 4; drawGlow(e.x - 5 + ex, e.y - e.r - 14, 13, '#ff1a2e', 0.9); drawGlow(e.x + 5 + ex, e.y - e.r - 14, 13, '#ff1a2e', 0.9); }
  for (const e of enemies) {
    if (e.type === 'dragon' && e.aiState === 'breath_fire') drawGlow(e.x + Math.cos(e.facing) * 120, e.y - 30 + Math.sin(e.facing) * 60, 170, e.skin.glow, 0.45 + 0.2 * Math.sin(time * 30));
    if (e.type === 'bomber' && e.fuse > 0) drawGlow(e.x, e.y - 30, 50, '#ff922b', 0.6);
  }

  drawFlies();
  // particles
  for (const p of particles) {
    const lf = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'spark') { ctx.globalAlpha = lf; ctx.strokeStyle = p.color; ctx.lineWidth = p.size * 0.45; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04); ctx.stroke(); }
    else if (p.kind === 'smoke') { ctx.globalAlpha = lf * 0.35; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 + (1 - lf) * 1.4), 0, TAU); ctx.fill(); }
    else if (p.kind === 'ember') { drawGlow(p.x, p.y, p.size * 2.2, p.color.length === 7 ? p.color : '#ff922b', lf); }
    else { ctx.globalAlpha = lf; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 0.8, 0, TAU); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const f of floatTexts) {
    ctx.globalAlpha = Math.min(1, f.life / 0.3); ctx.font = `700 ${f.size}px Georgia, serif`;
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  drawSlainWorld(); drawImpactWorld();
  ctx.restore();

  // ---------- screen-space overlays ----------
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (biome.tint) { ctx.fillStyle = biome.tint; ctx.fillRect(0, 0, W, H); }
  lightingPass(); drawSkyLayer();
  bloomPass();
  ctx.drawImage(vig, 0, 0, W, H);
  if (state !== 'title' && player.hp < player.maxHp * 0.3) {
    ctx.fillStyle = `rgba(200,0,0,${0.1 + 0.08 * Math.sin(time * 6)})`; ctx.fillRect(0, 0, W, H);
  }
  if (frenzyT > 0) { // fiery vignette
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75), a = Math.min(1, frenzyT / 1.5) * (0.4 + 0.08 * Math.sin(time * 9));
    g.addColorStop(0, 'rgba(255,90,10,0)'); g.addColorStop(1, `rgba(255,70,0,${a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  if (flashA > 0) { ctx.globalAlpha = Math.min(0.8, flashA); ctx.fillStyle = flashC; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  drawBanner();
  drawVillageIndicator(); drawRareIndicator(); drawHeraldIndicator();
  drawIntro();
  drawSlain(); drawImpactScreen(); drawFinaleCut(); drawCutIn();
  if (joy.active) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(joy.sx, joy.sy, 55, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.arc(joy.sx + joy.dx * 55, joy.sy + joy.dy * 55, 22, 0, TAU); ctx.fill();
  }
  drawMinimap();
}

// Everything drawn over the lit world and under the post passes: the blood moon, fog, rain, the grade,
// the storm sky, drifting embers/snow/petals and the herald's marker. The GPU compositor (p9k_gpu.js)
// may hold it back and draw it after the composite, so the night never darkens the rain.
function drawSkyLayer() {
  drawBloodMoon(); drawFogRays(); drawWeather(); colorGrade(); drawArtsSky();
  for (const a of ambient) {
    if (biome.amb === 'ember') drawGlow(a.x, a.y, a.s * 2.5, a.col, 0.55 + 0.3 * Math.sin(a.ph * 3));
    else if (biome.amb === 'snow') { ctx.globalAlpha = 0.85; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(a.x, a.y, a.s * 0.6, 0, TAU); ctx.fill(); }
    else { ctx.globalAlpha = 0.85; ctx.fillStyle = a.col; ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.ph); ctx.scale(1, 0.5 + 0.5 * Math.sin(a.ph * 2)); ctx.beginPath(); ctx.ellipse(0, 0, a.s * 1.2, a.s * 0.7, 0, 0, TAU); ctx.fill(); ctx.restore(); }
  }
  ctx.globalAlpha = 1;
  drawHeraldGlyph();
}

function drawMinimap() {
  const sx = 150 / WORLD_W, sy = 117 / WORLD_H;
  mctx.clearRect(0, 0, 150, 117);
  mctx.fillStyle = biome.mini; mctx.fillRect(0, 0, 150, 117);
  mctx.fillStyle = 'rgba(0,0,0,0.25)'; for (const t of trees) if (treeAlive(t)) mctx.fillRect(t.x * sx - 1, t.y * sy - 1, 3, 3);
  mctx.fillStyle = '#ffd43b'; for (const p of pickups) { if (p.type === 'wood') continue; mctx.fillRect(p.x * sx - 1, p.y * sy - 1, 2, 2); }
  mctx.fillStyle = '#c4894a'; for (const p of pickups) if (p.type === 'wood') mctx.fillRect(p.x * sx - 1, p.y * sy - 1, 3, 2);
  mctx.fillStyle = '#c86a2a'; for (const p of props) mctx.fillRect(p.x * sx - 1, p.y * sy - 1, 3, 3);
  mctx.fillStyle = '#d9b27c'; for (const w of walls) mctx.fillRect(w.x * sx - 2, w.y * sy - 2, 4, 4);
  mctx.fillStyle = '#ffe8a3'; for (const t of towers) mctx.fillRect(t.x * sx - 3, t.y * sy - 3, 6, 6);
  mctx.fillStyle = '#ffa94d'; for (const f of fires) { mctx.beginPath(); mctx.arc(f.x * sx, f.y * sy, 3, 0, TAU); mctx.fill(); }
  for (const e of enemies) {
    if (e.type === 'dragon') { mctx.fillStyle = '#ff2a2a'; mctx.beginPath(); mctx.arc(e.x * sx, e.y * sy, 5, 0, TAU); mctx.fill(); }
    else if (e.rare) { mctx.fillStyle = '#f8f9fa'; mctx.strokeStyle = '#111'; mctx.lineWidth = 1; mctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, rr = i % 2 ? 2.6 : 6; mctx.lineTo(e.x * sx + Math.cos(a) * rr, e.y * sy + Math.sin(a) * rr); } mctx.closePath(); mctx.fill(); mctx.stroke(); }
    else { mctx.fillStyle = e.type === 'archer' ? '#69db7c' : (e.type === 'bomber' ? '#ff922b' : '#ff6b6b'); mctx.fillRect(e.x * sx - 2, e.y * sy - 2, 4, 4); }
  }
  if (camp) { mctx.fillStyle = '#e8a65a'; mctx.fillRect(camp.x * sx - 3, camp.y * sy - 3, 6, 5); }
  if (village) for (const h of village.houses) { mctx.fillStyle = h.dead ? '#5a2a1a' : '#ffa94d'; mctx.fillRect(h.x * sx - 3, h.y * sy - 3, 6, 6); }
  mctx.fillStyle = '#69db7c'; for (const c of companions) if (!c.down) mctx.fillRect(c.x * sx - 2, c.y * sy - 2, 4, 4);
  if (herald && herald.st !== 'thanks') { mctx.font = '900 12px Georgia, serif'; mctx.textAlign = 'center'; mctx.lineWidth = 3; mctx.strokeStyle = '#2b1a05'; const ch = herald.st === 'offer' ? '!' : '?'; mctx.strokeText(ch, herald.x * sx, herald.y * sy + 4); mctx.fillStyle = herald.st === 'active' ? '#ced4da' : '#ffd43b'; mctx.fillText(ch, herald.x * sx, herald.y * sy + 4); }
  mctx.fillStyle = '#4dd4ff'; mctx.beginPath(); mctx.arc(player.x * sx, player.y * sy, 3.5, 0, TAU); mctx.fill();
  const z = baseScale() * (1 + zoomKick);
  mctx.strokeStyle = 'rgba(255,255,255,0.6)'; mctx.lineWidth = 1; mctx.strokeRect(cam.x * sx, cam.y * sy, Math.min(150, W / z * sx), Math.min(117, H / z * sy));
}

function drawProjectile(p) {
  if (p.kind === 'bolt' || p.kind === 'quake') { drawBolt(p); return; }
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 8, 4, 0, 0, TAU); ctx.fill();
  const y = p.y - 22;
  if (p.kind === 'arrow') {
    ctx.save(); ctx.translate(p.x, y); ctx.rotate(p.ang);
    ctx.strokeStyle = p.friendly ? '#74c0fc' : '#d6b88a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(12, 0); ctx.stroke();
    ctx.fillStyle = p.friendly ? '#e7f5ff' : '#dee2e6'; ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(10, -4); ctx.lineTo(10, 4); ctx.fill();
    ctx.fillStyle = '#c92a2a'; ctx.fillRect(-16, -3, 5, 6);
    ctx.restore();
    if (p.friendly) drawGlow(p.x, y, 22, '#74c0fc', 0.7);
  } else {
    const c = p.col || (p.friendly ? '#74c0fc' : '#ff7a2a');
    drawGlow(p.x, y, 38, c, 0.8);
    ctx.fillStyle = p.col ? '#ebfbee' : (p.friendly ? '#e7f5ff' : '#ffe066'); ctx.beginPath(); ctx.arc(p.x, y, p.r * 0.6, 0, TAU); ctx.fill();
  }
}

function drawStump(t) {
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(t.x, t.y + 6, t.r * 0.5, t.r * 0.28, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = biome.trunk; ctx.fillRect(t.x - 8, t.y - 6, 16, 12);
  ctx.fillStyle = '#d9b27c'; ctx.beginPath(); ctx.ellipse(t.x, t.y - 6, 8, 3.5, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(120,80,40,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(t.x, t.y - 6, 4.5, 2, 0, 0, TAU); ctx.stroke();
}
function drawTree(t) {
  if (t.fell <= 0 && t.regrow > 0) { drawStump(t); return; }
  let sw = Math.sin(time * 1.4 + t.sway) * 2.6;
  const falling = t.fell > 0, k = falling ? 1 - t.fell / 0.55 : 0;
  ctx.save();
  if (falling) { drawStump(t); ctx.translate(t.x, t.y - 4); ctx.rotate(t.dir * k * k * 1.45); ctx.globalAlpha = 1 - k * k * 0.5; ctx.translate(-t.x, -t.y + 4); }
  else {
    if (t.grow < 1) { ctx.translate(t.x, t.y); ctx.scale(t.grow, t.grow); ctx.translate(-t.x, -t.y); }
    if (t.shake > 0) sw += Math.sin(t.shake * 70) * t.shake * 18;
  }
  drawTreeBody(t, sw);
  ctx.restore();
}
// drawTreeBody lives in p6c_canopy.js (painterly sprites that lean in the wind)
// a lit barrel shows the full blast radius on the ground: a pulsing red ring with a core that fills as the fuse burns down
function drawTntWarnings() {
  for (const p of props) {
    if (p.type !== 'tnt' || p.fuse === undefined) continue;
    const k = Math.max(0, Math.min(1, 1 - p.fuse / (p.fuse0 || 1))), pulse = 0.55 + 0.35 * Math.sin(time * 26), R = TNT_BLAST;
    ctx.fillStyle = `rgba(255,30,20,${0.16 + k * 0.16})`; ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, TAU); ctx.fill();
    ctx.fillStyle = `rgba(255,140,40,${0.22 + k * 0.18})`; ctx.beginPath(); ctx.arc(p.x, p.y, R * k, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(40,0,0,0.55)'; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, TAU); ctx.stroke(); // dark backing so it reads on any ground
    ctx.setLineDash([22, 12]); ctx.lineDashOffset = -time * 60;
    ctx.strokeStyle = `rgba(255,70,50,${pulse + 0.1})`; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
  }
}
function drawProp(p) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 4, 20, 12, 0, 0, TAU); ctx.fill();
  if (p.type === 'tnt') {
    ctx.fillStyle = p.fuse !== undefined && Math.floor(p.fuse * 16) % 2 === 0 ? '#fff' : '#c92a2a'; ctx.fillRect(p.x - 15, p.y - 32, 30, 34);
    ctx.fillStyle = '#343a40'; ctx.fillRect(p.x - 16, p.y - 26, 32, 5); ctx.fillRect(p.x - 16, p.y - 8, 32, 5);
    ctx.fillStyle = '#ffd43b'; ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText('TNT', p.x, p.y - 13);
    drawGlow(p.x, p.y - 36, 14 + 4 * Math.sin(time * 12), '#ff922b', 0.7);
  } else {
    ctx.fillStyle = '#a47148'; ctx.fillRect(p.x - 16, p.y - 30, 32, 32);
    ctx.strokeStyle = '#6f4518'; ctx.lineWidth = 3; ctx.strokeRect(p.x - 16, p.y - 30, 32, 32);
    ctx.beginPath(); ctx.moveTo(p.x - 16, p.y - 30); ctx.lineTo(p.x + 16, p.y + 2); ctx.moveTo(p.x + 16, p.y - 30); ctx.lineTo(p.x - 16, p.y + 2); ctx.stroke();
  }
}
const SHIELD_TIME = 8;
function drawFrenzyAura() {
  const x = player.x, y = player.y - 24, p = 0.75 + 0.25 * Math.sin(time * 14), fade = Math.min(1, frenzyT / 1.5);
  drawGlow(x, y, 90 * p, '#ff7a1a', 0.5 * fade); drawGlow(x, y, 44, '#ffd43b', 0.35 * fade);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 * fade; ctx.strokeStyle = '#ff9f1c'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(x, player.y + 4, 88 * (0.9 + 0.1 * p), 88 * 0.55 * (0.9 + 0.1 * p), 0, 0, TAU); ctx.stroke(); ctx.restore();
}
function drawPlayerShield() {
  const t = player.shieldT, blink = t < 2 && Math.floor(t * 8) % 2 === 0;
  if (blink) return;
  const x = player.x, y = player.y - 24, r = 40 + 2 * Math.sin(time * 5);
  ctx.save();
  drawGlow(x, y, r + 14, '#ffe066', 0.25);
  ctx.globalAlpha = 0.14; ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.globalAlpha = 0.75; ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
  ctx.globalAlpha = 0.9; ctx.lineWidth = 3.5; const a = time * 2.5;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x, y, r, a + i * TAU / 3, a + i * TAU / 3 + 0.6); ctx.stroke(); }
  ctx.restore();
}
function drawPickup(pk) {
  const yo = Math.sin(pk.bob) * 4;
  if (pk.type === 'loot') { drawLootPickup(pk, yo); return; }
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(pk.x, pk.y + 4, 12, 7, 0, 0, TAU); ctx.fill();
  if (pk.type === 'gold') {
    drawGlow(pk.x, pk.y - 8 + yo, 20, '#ffd43b', 0.45);
    ctx.fillStyle = '#fcc419'; ctx.beginPath(); ctx.arc(pk.x, pk.y - 8 + yo, 8, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#e67700'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fff3bf'; ctx.fillRect(pk.x - 2, pk.y - 12 + yo, 2, 5);
  } else if (pk.type === 'potion') {
    drawGlow(pk.x, pk.y - 10 + yo, 22, '#ff6b6b', 0.4);
    ctx.fillStyle = '#fa5252'; ctx.beginPath(); ctx.arc(pk.x, pk.y - 9 + yo, 9, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e9ecef'; ctx.fillRect(pk.x - 3, pk.y - 21 + yo, 6, 5);
  } else if (pk.type === 'shield') {
    const sx = pk.x, sy = pk.y - 16 + yo, pulse = 0.5 + 0.5 * Math.sin(time * 5);
    drawGlow(sx, sy, 40 + 6 * pulse, '#ffe066', 0.55 + 0.25 * pulse);
    ctx.save(); ctx.globalAlpha = 0.35 + 0.35 * pulse; ctx.strokeStyle = '#fff3bf'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sx, sy, 22 + 4 * pulse, 0, TAU); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.translate(sx, sy); ctx.scale(1.5, 1.5);
    ctx.beginPath(); ctx.moveTo(-10, -11); ctx.lineTo(10, -11); ctx.lineTo(10, 0); ctx.quadraticCurveTo(9, 9, 0, 13); ctx.quadraticCurveTo(-9, 9, -10, 0); ctx.closePath();
    ctx.fillStyle = '#4c6ef5'; ctx.fill(); ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#ffd43b'; ctx.fillRect(-1.5, -8, 3, 17); ctx.fillRect(-7, -3, 14, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-8, -9, 6, 3);
    ctx.restore();
  } else if (pk.type === 'wood') {
    drawGlow(pk.x, pk.y - 6, 26, '#ffd8a0', 0.28 + 0.1 * Math.sin(time * 4 + pk.bob));
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(pk.x, pk.y + 5, 24, 8, 0, 0, TAU); ctx.fill();
    const lg = (x, y, a) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = '#8a5a2b'; ctx.fillRect(-15, -4, 30, 8); ctx.fillStyle = '#d9b27c'; ctx.beginPath(); ctx.ellipse(15, 0, 3, 4, 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(-15, -4, 30, 2); ctx.restore(); };
    lg(pk.x - 4, pk.y, -0.08); lg(pk.x + 3, pk.y - 7, 0.1); if (pk.n > 2) lg(pk.x - 1, pk.y - 13, -0.04); if (pk.n > 3) lg(pk.x + 6, pk.y - 5, 0.3);
  } else {
    drawGlow(pk.x, pk.y - 12 + yo, 24, '#74c0fc', 0.5);
    ctx.save(); ctx.translate(pk.x, pk.y - 12 + yo); ctx.rotate(-0.6);
    ctx.fillStyle = '#74c0fc'; ctx.fillRect(-3, -18, 6, 24); ctx.fillStyle = '#ffd43b'; ctx.fillRect(-8, 4, 16, 4); ctx.restore();
  }
}

const TYPE_COL = { merchant: '#8a4fb0', herald: '#7048e8', rare: '#3b3f4a', grunt: '#c92a2a', shield: '#495057', brute: '#862e9c', archer: '#2f9e44', bomber: '#e67700', squire: '#4c6ef5', ranger: '#12b886', elf: '#2b8a3e', elfblade: '#2b8a3e', cleric: '#f1f3f5' };
const EYE_COL = { merchant: '#222', herald: '#222', rare: '#e7f5ff', grunt: '#ff2a2a', shield: '#ff2a2a', brute: '#ffd43b', archer: '#ffe066', bomber: '#ff922b', squire: '#4dabf7', ranger: '#4dabf7', elf: '#8ce99a', elfblade: '#8ce99a', cleric: '#74c0fc' };

// ---------- procedural character animation: bob, lean, squash & stretch, lunge, springs, footsteps ----------
function charAnim(ent, isPlayer) {
  let a = ent._an;
  if (!a) a = ent._an = { px: ent.x, py: ent.y, t: time, sx: 0, sy: 0, sp: 0, st: 0, vf: ent.facing, sq: 0, sqv: 0, id: Math.random() * 6.28, hf: 0, atk: 0, dash: 0, step: 0 };
  const dtr = time - a.t;
  if (dtr > 0.0005 && hitStop <= 0) {
    const dt = Math.min(dtr, 0.1); a.t = time;
    let vx = (ent.x - a.px) / dt, vy = (ent.y - a.py) / dt;
    if (Math.hypot(vx, vy) > 1400) { vx = vy = 0; }
    a.px = ent.x; a.py = ent.y;
    const k = 1 - Math.exp(-dt * 14); a.sx += (vx - a.sx) * k; a.sy += (vy - a.sy) * k;
    const s0 = a.sp; a.sp = Math.hypot(a.sx, a.sy);
    a.st += (Math.max(-0.16, Math.min(0.16, (a.sp - s0) / dt / 2200)) - a.st) * (1 - Math.exp(-dt * 18));
    a.vf += normalizeAngle(ent.facing - a.vf) * (1 - Math.exp(-dt * 26));
    // spring-driven squash impulses: hits, swings, dash start
    const hf = ent.hitFlash > 0 ? 1 : 0; if (hf && !a.hf) a.sqv -= 3.2; a.hf = hf;
    const at = isPlayer && player.atkTimer > 0 ? 1 : 0; if (at && !a.atk) a.sqv += 2.2; a.atk = at;
    const ds = isPlayer && player.dashTime > 0 ? 1 : 0; if (ds && !a.dash) a.sqv += 4; a.dash = ds;
    a.sqv += (-a.sq * 260 - a.sqv * 15) * dt; a.sq += a.sqv * dt;
    // footstep dust when a foot plants
    const ph = Math.sin(ent.walkPhase), sgn = ph > 0 ? 1 : -1;
    if (sgn !== a.step) { a.step = sgn; if (a.sp > 90 && state === 'play' && particles.length < MAXP) particles.push({ x: ent.x + sgn * 6, y: ent.y + 3, vx: -a.sx * 0.05 + rand(-8, 8), vy: rand(-14, -4), life: 0.4, maxLife: 0.4, color: biome.path2, size: rand(2.5, 4.5), kind: 'smoke', g: 0 }); }
  }
  return a;
}
// ---------- shaded figures: cached gradients in figure-local space, memoised tints ----------
const figGradCache = {}, figShMemo = {};
function figSh(c, f) { const k = c + f; return figShMemo[k] || (figShMemo[k] = cShade(c, f)); }
function figGrad(kind, col) {
  const key = kind + col; let g = figGradCache[key]; if (g) return g;
  if (kind === 'torso') { g = ctx.createLinearGradient(-13, -38, 12, -12); g.addColorStop(0, cShade(col, 0.34)); g.addColorStop(0.45, col); g.addColorStop(1, cShade(col, -0.45)); }
  else if (kind === 'head') { g = ctx.createRadialGradient(-3.5, -48, 1, 0, -44, 11); g.addColorStop(0, cShade(col, 0.4)); g.addColorStop(0.55, col); g.addColorStop(1, cShade(col, -0.38)); }
  else if (kind === 'helm') { g = ctx.createRadialGradient(-4, -53, 0.5, 0, -46, 13); g.addColorStop(0, cShade(col, 0.7)); g.addColorStop(0.35, col); g.addColorStop(1, cShade(col, -0.5)); }
  else if (kind === 'pad') { g = ctx.createRadialGradient(-2, -37, 0.5, 0, -34, 18); g.addColorStop(0, cShade(col, 0.6)); g.addColorStop(0.5, col); g.addColorStop(1, cShade(col, -0.5)); }
  else if (kind === 'shield') { g = ctx.createRadialGradient(-5, -5, 1, 0, 0, 15); g.addColorStop(0, cShade(col, 0.55)); g.addColorStop(0.6, col); g.addColorStop(1, cShade(col, -0.4)); }
  else { g = ctx.createLinearGradient(0, -36, 0, -4); g.addColorStop(0, cShade(col, 0.12)); g.addColorStop(1, cShade(col, -0.45)); } // cape
  return figGradCache[key] = g;
}
// ---- simulated cloth cape: a verlet ribbon pinned at the shoulders, trailing the hero's real motion ----
// Two columns (left/right edge) x CAPE_N rows in world space. Inertia drags it behind a run, a dash streams it
// flat, a stop makes it overshoot and settle, a breeze ripples the hem. Drawn in figure space from drawHumanoid().
const CAPE_N = 9, CAPE_L = 3.7;
var capeSim = null;
function capeReset(ent) {
  capeSim = { t: time, px: ent.x, py: ent.y, rows: [] };
  for (let i = 0; i < CAPE_N; i++) { const y = ent.y - 35 + i * CAPE_L; capeSim.rows.push({ lx: ent.x - 10, ly: y, llx: ent.x - 10, lly: y, rx: ent.x + 10, ry: y, rlx: ent.x + 10, rly: y }); }
}
function capeStep(ent) {
  if (!capeSim || Math.hypot(ent.x - capeSim.px, ent.y - capeSim.py) > 160 || time < capeSim.t) capeReset(ent);
  const dt = Math.min(0.034, time - capeSim.t);
  if (dt <= 0) return;
  const dx = ent.x - capeSim.px, dy = ent.y - capeSim.py, vx = dx / dt, vy = dy / dt, sp = Math.hypot(vx, vy);
  capeSim.t = time; capeSim.px = ent.x; capeSim.py = ent.y;
  const R = capeSim.rows, g = 760 * dt * dt * (1 - Math.min(0.75, sp / 520)), air = Math.min(1, sp / 300);
  const w = (typeof windAt === 'function') ? windAt(ent.x, ent.y) : null, wx = w && typeof w === 'object' ? (w.x || 0) : 0;
  for (let i = 1; i < CAPE_N; i++) {
    const r = R[i], k = i / CAPE_N, fl = Math.sin(time * 9 + i * 0.9) * 0.5 * (0.3 + air) * k + wx * 0.01 * k;
    for (const c of ['l', 'r']) {
      const x = r[c + 'x'], y = r[c + 'y'];
      let nx = x + (x - r[c + 'lx']) * 0.93 + fl * (c === 'l' ? -1 : 1), ny = y + (y - r[c + 'ly']) * 0.93 + g;
      r[c + 'lx'] = x; r[c + 'ly'] = y; r[c + 'x'] = nx; r[c + 'y'] = ny;
    }
  }
  for (let it = 0; it < 5; it++) {
    const ax = ent.x, ay = ent.y - 35;
    R[0].lx = ax - 9; R[0].ly = ay; R[0].rx = ax + 9; R[0].ry = ay;
    for (let i = 1; i < CAPE_N; i++) {
      const a = R[i - 1], b = R[i], wd = 18 + i * 0.9;
      for (const c of ['l', 'r']) { // down the cloth
        let ux = b[c + 'x'] - a[c + 'x'], uy = b[c + 'y'] - a[c + 'y'], d = Math.hypot(ux, uy) || 1, f = (d - CAPE_L) / d;
        if (i === 1) { b[c + 'x'] -= ux * f; b[c + 'y'] -= uy * f; } else { b[c + 'x'] -= ux * f * 0.5; b[c + 'y'] -= uy * f * 0.5; a[c + 'x'] += ux * f * 0.5; a[c + 'y'] += uy * f * 0.5; }
      }
      let ux = b.rx - b.lx, uy = b.ry - b.ly, d = Math.hypot(ux, uy) || 1, f = (d - wd) / d * 0.5; // across: keep the cloth its width
      b.lx += ux * f; b.ly += uy * f; b.rx -= ux * f; b.ry -= uy * f;
    }
  }
}
function drawClothCape(ent, col, edge, sideFlip) {
  if (typeof time === 'undefined') return false;
  capeStep(ent);
  const R = capeSim.rows, ox = ent.x, oy = ent.y;
  ctx.fillStyle = figGrad('cape', col);
  ctx.beginPath(); ctx.moveTo(R[0].lx - ox, R[0].ly - oy);
  for (let i = 1; i < CAPE_N; i++) ctx.lineTo(R[i].lx - ox, R[i].ly - oy);
  for (let i = CAPE_N - 1; i >= 0; i--) ctx.lineTo(R[i].rx - ox, R[i].ry - oy);
  ctx.closePath(); ctx.fill(); ctx.strokeStyle = edge; ctx.lineWidth = 1.4; ctx.lineJoin = 'round'; ctx.stroke();
  // folds: shade each band by how far the cloth bends there, so billows read as light and shadow
  for (let i = 1; i < CAPE_N - 1; i++) {
    const a = R[i - 1], b = R[i], c = R[i + 1];
    const bend = ((c.lx + c.rx) - 2 * (b.lx + b.rx) + (a.lx + a.rx)) * 0.5 * sideFlip;
    const sh = Math.max(-1, Math.min(1, bend / 5));
    if (Math.abs(sh) < 0.12) continue;
    ctx.fillStyle = sh > 0 ? 'rgba(0,0,0,' + (sh * 0.28).toFixed(3) + ')' : 'rgba(255,240,220,' + (-sh * 0.2).toFixed(3) + ')';
    ctx.beginPath(); ctx.moveTo(b.lx - ox, b.ly - oy); ctx.lineTo(c.lx - ox, c.ly - oy); ctx.lineTo(c.rx - ox, c.ry - oy); ctx.lineTo(b.rx - ox, b.ry - oy); ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = figSh(col, -0.25); ctx.lineWidth = 1; ctx.beginPath(); // long folds
  for (const t of [0.3, 0.5, 0.7]) { ctx.moveTo(R[0].lx + (R[0].rx - R[0].lx) * t - ox, R[0].ly - oy); for (let i = 1; i < CAPE_N; i++) ctx.lineTo(R[i].lx + (R[i].rx - R[i].lx) * t - ox, R[i].ly + (R[i].ry - R[i].ly) * t - oy); }
  ctx.stroke();
  const h = R[CAPE_N - 1]; ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(h.lx - ox, h.ly - oy); ctx.lineTo(h.rx - ox, h.ry - oy); ctx.stroke(); // gold hem
  return true;
}
// ---- the hero's knightly kit: secondary motion (head lag, plume, footfall dust) and plate, tabard, helm, pauldrons ----
var WHITE = '#fff'; // flat colour of a 'flashing' figure: white for hits, steel for dash afterimages
var heroFx = null;
const PLUME_N = 7, PLUME_L = 3.3;
function heroSec(ent, sf) {
  if (!heroFx || Math.hypot(ent.x - heroFx.x, ent.y - heroFx.y) > 160 || time < heroFx.t) {
    heroFx = { t: time, x: ent.x, y: ent.y, vx: 0, vy: 0, hx: 0, hy: 0, hvx: 0, hvy: 0, sg: 0, pl: [] };
    for (let i = 0; i < PLUME_N; i++) heroFx.pl.push({ x: ent.x, y: ent.y - 58 - i * PLUME_L, lx: ent.x, ly: ent.y - 58 - i * PLUME_L });
  }
  const H = heroFx, dt = Math.min(0.034, time - H.t);
  if (dt <= 0) return H;
  const vx = (ent.x - H.x) / dt, vy = (ent.y - H.y) / dt, ax = (vx - H.vx) / dt, ay = (vy - H.vy) / dt, sp = Math.hypot(vx, vy);
  H.t = time; H.x = ent.x; H.y = ent.y; H.vx = vx; H.vy = vy;
  // head: a damped spring that lags behind pushes and stops (overshoot reads as weight)
  H.hvx += (-420 * H.hx - 17 * H.hvx - ax * 0.0011 * 420) * dt; H.hvy += (-420 * H.hy - 17 * H.hvy - ay * 0.0011 * 420) * dt;
  H.hx = Math.max(-4.5, Math.min(4.5, H.hx + H.hvx * dt)); H.hy = Math.max(-3.5, Math.min(3.5, H.hy + H.hvy * dt));
  // plume: verlet chain on the helm socket, springing back to a swept-back rest pose
  const ax0 = ent.x + H.hx, ay0 = ent.y - 58 + H.hy, rx = -sf * 0.62, ry = -0.78, rl = Math.hypot(rx, ry), P = H.pl;
  for (let i = 1; i < PLUME_N; i++) {
    const q = P[i], tx = ax0 + rx / rl * PLUME_L * i, ty = ay0 + ry / rl * PLUME_L * i, fl = Math.sin(time * 11 + i) * 0.35 * (0.2 + Math.min(1, sp / 300));
    const nx = q.x + (q.x - q.lx) * 0.9 + (tx - q.x) * 0.1 + fl, ny = q.y + (q.y - q.ly) * 0.9 + (ty - q.y) * 0.1 + 0.18;
    q.lx = q.x; q.ly = q.y; q.x = nx; q.y = ny;
  }
  for (let it = 0; it < 3; it++) {
    P[0].x = ax0; P[0].y = ay0;
    for (let i = 1; i < PLUME_N; i++) { const a = P[i - 1], b = P[i], ux = b.x - a.x, uy = b.y - a.y, d = Math.hypot(ux, uy) || 1, f = (d - PLUME_L) / d; if (i === 1) { b.x -= ux * f; b.y -= uy * f; } else { b.x -= ux * f * 0.5; b.y -= uy * f * 0.5; a.x += ux * f * 0.5; a.y += uy * f * 0.5; } }
  }
  // footfall dust: a puff each time a boot lands while running
  const sg = Math.sin(ent.walkPhase || 0) >= 0 ? 1 : -1;
  if (sg !== H.sg) { if (H.sg && sp > 150 && !ent.mount && state === 'play' && particles.length < MAXP) for (let k = 0; k < 2; k++) { const l = rand(0.3, 0.5); particles.push({ x: ent.x + rand(-6, 6), y: ent.y + 2, vx: rand(-26, 26) - vx * 0.1, vy: rand(-22, -4), life: l, maxLife: l, color: 'rgba(206,188,150,0.8)', size: rand(2.5, 4.5), kind: 'dot', g: 0 }); } H.sg = sg; }
  return H;
}
function heroStatic(ent, sf) { // title muster and afterimages: the plume at rest, nothing simulated
  const pl = [], rx = -sf * 0.62, ry = -0.78, rl = Math.hypot(rx, ry);
  for (let i = 0; i < PLUME_N; i++) pl.push({ x: ent.x + rx / rl * PLUME_L * i + (i * i) * -sf * 0.18, y: ent.y - 58 + ry / rl * PLUME_L * i + i * i * 0.12 });
  return { hx: 0, hy: 0, pl };
}
function heroMetal(base) { return figGrad('pad', base); }
function heroPlume(ent, col, edge, H) {
  const P = H.pl, ox = ent.x, oy = ent.y, L = [], R = [];
  for (let i = 0; i < PLUME_N; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(PLUME_N - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, w = 0.9 + 3.6 * Math.sin(Math.min(1, (i + 0.4) / (PLUME_N - 0.5)) * Math.PI * 0.85);
    L.push([P[i].x - ox + (-dy / d) * w, P[i].y - oy + (dx / d) * w]); R.push([P[i].x - ox - (-dy / d) * w, P[i].y - oy - (dx / d) * w]);
  }
  ctx.fillStyle = col; ctx.strokeStyle = edge; ctx.lineWidth = 1.2; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(L[0][0], L[0][1]); for (let i = 1; i < PLUME_N; i++) ctx.lineTo(L[i][0], L[i][1]); for (let i = PLUME_N - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = figSh(col, 0.4); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(P[0].x - ox, P[0].y - oy); for (let i = 1; i < PLUME_N; i++) ctx.lineTo(P[i].x - ox, P[i].y - oy); ctx.stroke();
}
function heroPlate(tcol, sideFlip, flashing, ink, line) {
  // steel cuirass over the tunic: ridge, gold rim, a gorget at the neck
  ctx.fillStyle = flashing ? WHITE : heroMetal('#c3ccd6'); ctx.strokeStyle = line('#7b8794'); ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-10.5, -36.5); ctx.quadraticCurveTo(-11.8, -27, -7.5, -19.5); ctx.lineTo(7.5, -19.5); ctx.quadraticCurveTo(11.8, -27, 10.5, -36.5); ctx.quadraticCurveTo(0, -39.5, -10.5, -36.5); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (flashing) return;
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-0.5 + sideFlip * 0.8, -36); ctx.quadraticCurveTo(-1.5, -28, -0.5, -21); ctx.stroke();
  ctx.strokeStyle = 'rgba(30,40,55,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(sideFlip * 3.2 + 1, -35); ctx.quadraticCurveTo(sideFlip * 5.6, -28, sideFlip * 4.2, -21); ctx.stroke();
  ctx.strokeStyle = '#f2c34a'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-7.2, -20); ctx.lineTo(7.2, -20); ctx.stroke();
  ctx.fillStyle = '#f2c34a'; for (const rx of [-8, 8]) { ctx.beginPath(); ctx.arc(rx, -33.5, 0.9, 0, TAU); ctx.fill(); }
  ctx.fillStyle = heroMetal('#aeb8c4'); ctx.strokeStyle = 'rgba(40,50,62,0.8)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.ellipse(0, -37.8, 6.2, 2.4, 0, 0, TAU); ctx.fill(); ctx.stroke();
}
function heroTabard(capeCol, sway, flashing, line) {
  const w0 = 5.6, y0 = -14, y1 = -2 + Math.abs(sway) * 0.25;
  ctx.fillStyle = flashing ? WHITE : figGrad('cape', capeCol); ctx.strokeStyle = line(capeCol); ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(-w0, y0); ctx.lineTo(w0, y0); ctx.lineTo(w0 - 0.8 + sway * 0.25, y1); ctx.lineTo(0 + sway * 0.4, y1 + 2.2); ctx.lineTo(-w0 + 0.8 + sway * 0.25, y1); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (!flashing) { ctx.strokeStyle = '#f2c34a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, y0 + 1); ctx.lineTo(sway * 0.4, y1 + 1); ctx.stroke(); }
}
function heroPauldrons(wsx, wsy, osx, osy, flashing, line) {
  for (const [x, y] of [[osx, osy - 2.5], [wsx, wsy - 2.5]]) {
    ctx.fillStyle = flashing ? WHITE : heroMetal('#c9d1da'); ctx.strokeStyle = line('#7b8794'); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(x, y, 6.2, Math.PI * 0.95, Math.PI * 2.05); ctx.quadraticCurveTo(x + 5, y + 5, x, y + 4.2); ctx.quadraticCurveTo(x - 5, y + 5, x - 6.1, y - 0.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (flashing) continue;
    ctx.strokeStyle = 'rgba(40,50,62,0.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 4.2, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(x - 0.5, y - 0.5, 5.2, Math.PI * 1.15, Math.PI * 1.55); ctx.stroke();
    ctx.fillStyle = '#f2c34a'; ctx.beginPath(); ctx.arc(x, y - 2.2, 1.1, 0, TAU); ctx.fill();
  }
}
// ---- swing anticipation: the arm holds its follow-through, draws back and coils just before the next strike, then snaps ----
var swingFx = { t: -1, near: false, last: 0, was: 0, dir: 1 };
function heroSwing() {
  const S = swingFx;
  if (S.t !== time) {
    S.t = time; let near = false;
    if (!player.mount && player.spinTime <= 0 && player.dashTime <= 0) for (const e of enemies) { if (!e.flying && bodyGap(e, player.x, player.y) < player.range + 46) { near = true; break; } }
    S.near = near;
    if (player.atkTimer > 0) { S.was = 1; S.dir = player.atkDir; } else if (S.was) { S.was = 0; S.last = time; }
  }
  const cd = player.atkCooldown, ready = Math.max(0, 1 - cd / 0.2); // 0 -> 1 over the last 0.2s before the next strike
  let w = 0, hold = 0, snap = 0;
  if (player.atkTimer > 0) snap = Math.max(0, 1 - (1 - player.atkTimer / player.atkDuration) * 3.2);
  else if (S.near && player.atkDuration > 0) { w = ready * ready * (3 - 2 * ready); hold = 0.85 + 0.45 * w; }
  else hold = Math.max(0, 1 - (time - S.last) / 0.28);
  return { w, hold, snap, dir: player.atkTimer > 0 ? player.atkDir : S.dir };
}
function drawHumanoid(ent, isPlayer) {
  WHITE = ent.ghostTint || '#fff';
  const type = ent.type, scale = type === 'rare' ? 1.7 : type === 'brute' ? 1.22 : (type === 'bomber' ? 0.9 : 1);
  const ride = isPlayer && ent.mount; // in the saddle: the horse casts the shadow and the legs hang still
  ctx.save(); ctx.translate(ent.x, ent.y); ctx.scale(scale, scale);
  if (!ride) { ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.beginPath(); ctx.ellipse(0, 4, 18, 10, 0, 0, TAU); ctx.fill(); }
  const SWP = isPlayer && ent === player && !ent.ghost ? heroSwing() : null;
  const an = ent.ghost ? null : charAnim(ent, isPlayer);
  if (an) { // body animation (shadow stays planted on the ground)
    const nm = Math.min(1, an.sp / 240), ph = ent.walkPhase;
    const bob = ride ? 0 : -Math.abs(Math.sin(ph)) * 3.4 * nm, breathe = 1 + 0.02 * Math.sin(time * 2.4 + an.id) * (1 - nm);
    let lunge = 0, lean = Math.max(-1, Math.min(1, an.sx / 240)) * 0.15 + Math.max(-1, Math.min(1, an.sy / 240)) * 0.02;
    if (isPlayer && player.atkTimer > 0) { const pr = 1 - player.atkTimer / player.atkDuration; lunge = Math.sin(Math.min(1, pr) * Math.PI) * 7; lean += Math.cos(ent.facing) * 0.12 * Math.sin(Math.min(1, pr) * Math.PI); }
    else if (SWP && SWP.w > 0) { lunge = -3.2 * SWP.w; lean -= Math.cos(ent.facing) * 0.13 * SWP.w; }
    else if (!isPlayer && ent.windup > 0) { const pr = 1 - ent.windup / 0.38; lunge = pr < 0.7 ? -pr * 5 : (pr - 0.7) / 0.3 * 12 - 3.5; lean += Math.cos(ent.facing) * (pr < 0.7 ? -0.1 : 0.16); }
    if (isPlayer && player.dashTime > 0) lean = Math.max(-1, Math.min(1, an.sx / 500)) * 0.4;
    const st = an.st + an.sq * 0.35, stride = 1 + 0.03 * Math.cos(ph * 2) * nm;
    const coil = SWP ? SWP.w : 0, sxs = (1 - st * 0.6) * (isPlayer && player.dashTime > 0 ? 1.12 : 1) * (1 + coil * 0.035), sys = (1 + st) * breathe * stride * (isPlayer && player.dashTime > 0 ? 0.9 : 1) * (1 - coil * 0.045);
    ctx.save(); ctx.translate(Math.cos(ent.facing) * lunge, Math.sin(ent.facing) * lunge * 0.55 + bob); ctx.rotate(lean); ctx.scale(sxs, sys);
  }
  if (ent.elite) drawEliteAura(ent);
  const flashing = ent.hitFlash > 0 || (type === 'bomber' && ent.fuse > 0 && Math.floor(time * 18) % 2 === 0);
  if ((isPlayer || ent.ally) && ent.invuln > 0 && Math.floor(ent.invuln * 20) % 2 === 0) ctx.globalAlpha *= 0.55;
  const stride = ride ? 0 : Math.sin(ent.walkPhase) * 8;
  const fem = isPlayer ? meta.hero === 'f' : ent.fem;
  const aim = an ? an.vf : ent.facing, sideFlip = Math.cos(aim) >= 0 ? 1 : -1;
  const HX = isPlayer ? (ent === player ? heroSec(ent, sideFlip) : heroStatic(ent, sideFlip)) : { hx: 0, hy: 0 };

  // ---- shaded figure: light from the top left, tinted outlines, a face that turns away when walking up-screen ----
  const tcol = isPlayer ? (fem ? '#d6336c' : '#1c7ed6') : (TYPE_COL[type] || '#c92a2a');
  const skinC = (isPlayer || ent.ally) ? '#ffdbac' : '#94d82d', skin = flashing ? WHITE : skinC;
  const goblin = !isPlayer && !ent.ally && type !== 'herald' && type !== 'merchant';
  const sa = Math.sin(aim), away = sa < -0.5, front = sa > 0.5;
  const ink = (c) => flashing ? WHITE : c, line = (c) => flashing ? WHITE : figSh(c, -0.62);
  const tube = (x0, y0, x1, y1, w, c) => {
    ctx.lineCap = 'round';
    ctx.strokeStyle = line(c); ctx.lineWidth = w + 2.2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = ink(c); ctx.lineWidth = w; ctx.stroke();
    if (!flashing) { ctx.strokeStyle = figSh(c, 0.32); ctx.lineWidth = Math.max(1, w * 0.32); ctx.beginPath(); ctx.moveTo(x0 - w * 0.22, y0 - 0.5); ctx.lineTo(x1 - w * 0.22, y1 - 0.5); ctx.stroke(); }
  };
  const capeCol = (isPlayer && typeof armsCape === 'function' && armsCape()) || (fem ? '#5f3dc4' : '#a61e1e');
  // cape behind the hero (or over the back when walking away)
  if (isPlayer && !away) {
    if (ent === player && !flashing && drawClothCape(ent, capeCol, line(capeCol), sideFlip)) { /* simulated cloth drawn */ }
    else {
    const sway = Math.sin(time * 6 + ent.walkPhase) * 3, back = -sideFlip, flow = Math.min(14, Math.hypot(ent.vx || 0, ent.vy || 0) * 0.06);
    ctx.fillStyle = flashing ? WHITE : figGrad('cape', capeCol);
    ctx.beginPath(); ctx.moveTo(-10, -35); ctx.lineTo(10, -35);
    ctx.quadraticCurveTo(12 + back * (6 + flow) + sway, -20, 8 + back * 12 + sway * 1.5, -6);
    ctx.lineTo(-8 + back * 12 + sway * 1.5, -6); ctx.quadraticCurveTo(-12 + back * 6 + sway, -20, -10, -35); ctx.fill();
    ctx.strokeStyle = line(capeCol); ctx.lineWidth = 1.4; ctx.stroke();
    }
  }
  // legs & boots
  const legC = isPlayer ? '#2b3a4a' : (goblin ? '#3a2a22' : '#2d1e1e');
  tube(-6, -14, -7, -2 + stride, 5, legC); tube(6, -14, 7, -2 - stride, 5, legC);
  for (const [bx, by] of [[-7, stride], [7, -stride]]) {
    ctx.fillStyle = ink('#4a3219'); ctx.strokeStyle = line('#4a3219'); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(bx + sideFlip * 1.6, by, 5.2, 3.4, 0, 0, TAU); ctx.fill(); ctx.stroke();
    if (!flashing) { ctx.fillStyle = 'rgba(255,230,190,0.35)'; ctx.beginPath(); ctx.ellipse(bx + sideFlip * 1.6 - 1.5, by - 1.3, 2.2, 1, 0, 0, TAU); ctx.fill(); }
  }
  // torso: broad shoulders, a waist, lit from the top left
  ctx.fillStyle = flashing ? WHITE : figGrad('torso', tcol);
  ctx.beginPath(); ctx.moveTo(-13, -32); ctx.quadraticCurveTo(-13.5, -37.5, -8, -37.5); ctx.lineTo(8, -37.5); ctx.quadraticCurveTo(13.5, -37.5, 13, -32);
  ctx.lineTo(10.5, -20); ctx.quadraticCurveTo(12.5, -14, 11, -11.5); ctx.lineTo(-11, -11.5); ctx.quadraticCurveTo(-12.5, -14, -10.5, -20); ctx.closePath();
  ctx.fill(); ctx.strokeStyle = line(tcol); ctx.lineWidth = 1.6; ctx.stroke();
  if (!flashing) {
    ctx.save(); ctx.clip();
    if (isPlayer && !away) { ctx.fillStyle = figSh(tcol, 0.45); ctx.beginPath(); ctx.moveTo(-3, -34); ctx.lineTo(3, -34); ctx.lineTo(0, -27); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#fcc419'; ctx.beginPath(); ctx.arc(0, -29.5, 1.8, 0, TAU); ctx.fill(); }
    if (goblin && (type === 'grunt' || type === 'archer' || type === 'bomber')) { ctx.strokeStyle = '#5c3a21'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-11 * sideFlip, -36); ctx.lineTo(9 * sideFlip, -18); ctx.stroke(); }
    if (type === 'shield' || type === 'brute') { ctx.fillStyle = 'rgba(0,0,0,0.22)'; for (let y = -34; y < -19; y += 4) for (let x = -10 + (y % 8 ? 2 : 0); x < 11; x += 4) { ctx.beginPath(); ctx.arc(x, y, 1.1, 0, TAU); ctx.fill(); } }
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(-13, -38, 30, 2); // shoulder sheen
    ctx.restore();
  }
  if (isPlayer && !away) heroPlate(tcol, sideFlip, flashing, ink, line);
  ctx.fillStyle = ink('#5c3a21'); ctx.fillRect(-11.5, -18, 23, 4.5);
  if (!away) { ctx.fillStyle = ink('#ffd43b'); ctx.fillRect(-2.2, -18.5, 4.4, 5.5); if (!flashing) { ctx.fillStyle = '#5c3a21'; ctx.fillRect(-0.8, -17, 1.6, 2.5); } }
  if (isPlayer && !away) heroTabard(capeCol, Math.sin(time * 6 + ent.walkPhase) * 3 + Math.max(-6, Math.min(6, -(ent.vx || 0) * 0.02)), flashing, line);
  if (type === 'shield' || type === 'brute') {
    for (const s of [-1, 1]) {
      ctx.fillStyle = flashing ? WHITE : figGrad('pad', '#868e96'); ctx.strokeStyle = line('#868e96'); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(s * 11.5, -34, 6.5, 0, TAU); ctx.fill(); ctx.stroke();
      if (type === 'brute') { ctx.fillStyle = ink('#e9ecef'); ctx.beginPath(); ctx.moveTo(s * 9.5, -38.5); ctx.lineTo(s * 13, -46); ctx.lineTo(s * 14.5, -38); ctx.closePath(); ctx.fill(); }
    }
  }
  // the hero's cape hangs over the back when walking away
  if (isPlayer && away) {
    const sway = Math.sin(time * 6 + ent.walkPhase) * 2.5;
    ctx.fillStyle = flashing ? WHITE : figGrad('cape', capeCol);
    ctx.beginPath(); ctx.moveTo(-11, -36); ctx.lineTo(11, -36); ctx.quadraticCurveTo(14, -20, 12 + sway, -5); ctx.quadraticCurveTo(0, -2 + sway * 0.5, -12 + sway, -5); ctx.quadraticCurveTo(-14, -20, -11, -36); ctx.fill();
    ctx.strokeStyle = line(capeCol); ctx.lineWidth = 1.4; ctx.stroke();
    if (!flashing) { ctx.strokeStyle = figSh(capeCol, -0.3); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-4, -33); ctx.lineTo(-5 + sway * 0.5, -7); ctx.moveTo(4, -33); ctx.lineTo(5 + sway * 0.5, -7); ctx.stroke(); }
    if (!flashing && typeof armsBack === 'function') armsBack(sway);
  }
  // long hair behind the head (female heroes and companions)
  const hairCol = flashing ? WHITE : (isPlayer ? '#e6b45e' : (type === 'elf' || type === 'elfblade') ? '#f1e6a6' : (type === 'cleric' ? '#c9a46a' : (type === 'squire' ? '#8a4b2a' : '#3b2a1a')));
  if (fem && !away) { ctx.fillStyle = hairCol; ctx.beginPath(); rrect(-11, -52, 22, 30 + Math.sin(ent.walkPhase) * 1.5, 9); ctx.fill(); }
  // goblin ears, behind the head
  if (goblin) {
    for (const s of [-1, 1]) {
      const ex = s * (away ? 1 : (s === sideFlip && !front ? 0.75 : 1));
      ctx.fillStyle = ink(skinC); ctx.strokeStyle = line(skinC); ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(ex * 7.5, -48); ctx.lineTo(ex * 19, -53); ctx.lineTo(ex * 8.5, -41); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (!flashing) { ctx.fillStyle = figSh(skinC, -0.3); ctx.beginPath(); ctx.moveTo(ex * 9.5, -47); ctx.lineTo(ex * 16, -51.5); ctx.lineTo(ex * 10, -43.5); ctx.closePath(); ctx.fill(); }
    }
  }
  if (isPlayer) heroPlume(ent, flashing ? WHITE : capeCol, line(capeCol), HX);
  ctx.save(); if (isPlayer) ctx.translate(HX.hx, HX.hy);
  // head: a lit sphere
  ctx.fillStyle = flashing ? WHITE : figGrad('head', skinC);
  ctx.beginPath(); ctx.arc(0, -44, 10, 0, TAU); ctx.fill(); ctx.strokeStyle = line(skinC); ctx.lineWidth = 1.6; ctx.stroke();
  const ex = front ? 0 : sideFlip * 2.5; // eyes slide towards the way they look
  if (isPlayer) {
    const hc = fem ? hairCol : '#3b2a1a';
    if (away) { ctx.fillStyle = ink(hc); ctx.beginPath(); ctx.arc(0, -44.5, 10.2, 0, TAU); ctx.fill(); if (fem) { ctx.beginPath(); rrect(-10, -46, 20, 22 + Math.sin(ent.walkPhase) * 1.5, 8); ctx.fill(); }
      ctx.fillStyle = flashing ? WHITE : figGrad('helm', '#b9c3cf'); ctx.strokeStyle = line('#7b8794'); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, -46.5, 10.9, Math.PI * 0.98, TAU * 1.02); ctx.lineTo(10, -42); ctx.lineTo(-10, -42); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = ink('#f2c34a'); ctx.fillRect(-10.8, -49.2, 21.6, 2.6); ctx.beginPath(); ctx.arc(0, -59.4, 2.2, 0, TAU); ctx.fill(); }
    else {
      for (const hs of [-1, 1]) { ctx.fillStyle = ink(hc); ctx.beginPath(); ctx.ellipse(hs * 9.3, -45, 2.6, 4.2, hs * 0.15, 0, TAU); ctx.fill(); } // hair at the temples
      // winged steel helm, gold-rimmed, with a nasal bar
      for (const hs of [-1, 1]) { ctx.fillStyle = ink('#f2c34a'); ctx.strokeStyle = line('#f2c34a'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hs * 9.5, -50); ctx.quadraticCurveTo(hs * 15, -52, hs * 18.5, -58); ctx.quadraticCurveTo(hs * 15.5, -50.5, hs * 10.5, -46.5); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = flashing ? WHITE : figGrad('helm', '#b9c3cf'); ctx.strokeStyle = line('#7b8794'); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, -48.6, 10.8, Math.PI, TAU); ctx.lineTo(10.8, -47.2); ctx.lineTo(-10.8, -47.2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = ink('#f2c34a'); ctx.fillRect(-10.8, -49.2, 21.6, 2.6);
      ctx.fillStyle = ink('#f2c34a'); ctx.beginPath(); ctx.arc(0, -59.4, 2.2, 0, TAU); ctx.fill(); // plume socket
      if (!flashing) { ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(-1.5, -48.6, 8.6, Math.PI * 1.12, Math.PI * 1.52); ctx.stroke(); }
      if (!away) { ctx.fillStyle = flashing ? WHITE : figSh('#b9c3cf', -0.05); ctx.fillRect(-1.1 + ex * 0.55, -47.2, 2.2, 5.6); }
    }
    if (!away) {
      const fierce = player.atkTimer > 0 || player.spinTime > 0 || player.dashTime > 0, ir = fem ? '#8e44ad' : '#2f7fc4';
      for (const es of [-1, 1]) {
        const cx = es * 3.9 + ex;
        ctx.fillStyle = flashing ? WHITE : '#fff'; ctx.beginPath(); ctx.ellipse(cx, -43.4, 2.3, fierce ? 2.1 : 2.7, 0, 0, TAU); ctx.fill();
        if (!flashing) { ctx.fillStyle = ir; ctx.beginPath(); ctx.ellipse(cx + ex * 0.15, -43.2, 1.45, fierce ? 1.6 : 1.95, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#10151c'; ctx.beginPath(); ctx.arc(cx + ex * 0.2, -43.2, 0.8, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(cx - 0.2, -44.4, 0.9, 0.9); }
        ctx.strokeStyle = ink('#4a3219'); ctx.lineWidth = 1.3; ctx.lineCap = 'round'; ctx.beginPath();
        if (fierce) { ctx.moveTo(cx - es * 2.7, -45.6); ctx.lineTo(cx + es * 2.6, -47.4); } else { ctx.moveTo(cx - es * 2.4, -46.5); ctx.lineTo(cx + es * 2.4, -46.9); }
        ctx.stroke();
      }
      if (fierce) { ctx.fillStyle = ink('#5a1d1d'); ctx.beginPath(); ctx.ellipse(ex * 0.7, -39, 2.1, 1.7, 0, 0, TAU); ctx.fill(); }
      else { ctx.strokeStyle = ink('#7a3b2b'); ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(ex * 0.7, -40.6, 2.1, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
      if (!flashing) { ctx.fillStyle = 'rgba(230,110,110,0.3)'; ctx.beginPath(); ctx.arc(-6.6 + ex, -40.3, 2, 0, TAU); ctx.arc(6.6 + ex, -40.3, 2, 0, TAU); ctx.fill(); }
    }
  } else {
    const helm = (c) => { ctx.fillStyle = flashing ? WHITE : figGrad('helm', c); ctx.strokeStyle = line(c); ctx.lineWidth = 1.4; };
    if (type === 'archer' || type === 'ranger' || type === 'elf' || type === 'elfblade') {
      const hc = ent.ally ? ((type === 'elf' || type === 'elfblade') ? '#5c940d' : '#0b7a5a') : '#1b6b30';
      helm(hc); ctx.beginPath();
      if (away) ctx.arc(0, -45, 11.5, 0, TAU); else ctx.arc(0, -46, 11.5, Math.PI * 0.95, TAU * 1.03);
      ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-sideFlip * 7, -53); ctx.quadraticCurveTo(-sideFlip * 17, -52, -sideFlip * 19, -42); ctx.quadraticCurveTo(-sideFlip * 13, -47, -sideFlip * 9, -45); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    if (type === 'shield' || type === 'brute' || type === 'squire') {
      const mc = ent.ally ? '#ced4da' : '#868e96';
      helm(mc); ctx.beginPath(); ctx.arc(0, -47, 10.8, Math.PI, TAU); ctx.lineTo(10.8, -45); ctx.lineTo(-10.8, -45); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (!away) { ctx.fillStyle = ink(mc); ctx.fillRect(-1.3 + ex * 0.6, -46, 2.6, 7); }
      if (type === 'brute') { // horns
        for (const s of [-1, 1]) {
          ctx.fillStyle = ink('#f1e3c6'); ctx.strokeStyle = line('#f1e3c6'); ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(s * 8, -51); ctx.quadraticCurveTo(s * 19, -52, s * 18, -64); ctx.quadraticCurveTo(s * 14, -55, s * 5, -55); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      } else { ctx.fillStyle = ink(mc); ctx.fillRect(-1.5, -57, 3, 8); }
      if (ent.ally) { ctx.fillStyle = ink('#e03131'); ctx.beginPath(); ctx.ellipse(-sideFlip * 2, -60, 3, 5.5, -sideFlip * 0.4, 0, TAU); ctx.fill(); }
    }
    if (type === 'cleric') { helm('#f8f9fa'); ctx.beginPath(); if (away) ctx.arc(0, -45, 11.5, 0, TAU); else ctx.arc(0, -46, 11.5, Math.PI * 0.9, TAU * 1.05); ctx.fill(); ctx.stroke(); ctx.fillStyle = ink('#ffd43b'); ctx.fillRect(-4, -57, 8, 3); }
    if (type === 'merchant') { helm('#d4a437'); ctx.beginPath(); ctx.ellipse(0, -50, 17, 5, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, -53, 9, Math.PI, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = ink('#c92a2a'); ctx.fillRect(-9, -55, 18, 3); ctx.fillStyle = ink('#f8f9fa'); ctx.beginPath(); ctx.ellipse(sideFlip * 8, -58, 2, 6, sideFlip * 0.6, 0, TAU); ctx.fill(); }
    if (type === 'herald') { helm('#7048e8'); ctx.beginPath(); ctx.ellipse(0, -51, 13, 4, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, -52, 7.5, Math.PI, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = ink('#ffd43b'); ctx.beginPath(); ctx.ellipse(-sideFlip * 6, -57, 2, 6, -sideFlip * 0.6, 0, TAU); ctx.fill(); }
    if (fem) { ctx.fillStyle = hairCol; ctx.beginPath(); if (away) ctx.arc(0, -44.5, 10.4, 0, TAU); else ctx.arc(0, -46, 10.5, Math.PI * 1.02, TAU * 0.99); ctx.fill(); }
    if (type === 'elf' || type === 'elfblade') { // pointed ears
      ctx.fillStyle = flashing ? WHITE : '#ffdbac'; ctx.strokeStyle = line('#ffdbac'); ctx.lineWidth = 1.3;
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 9, -48); ctx.lineTo(s * 19, -55); ctx.lineTo(s * 10, -42); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    }
    if (type === 'bomber') { // goggles
      ctx.fillStyle = ink('#3b2a1a'); ctx.fillRect(-10.5, -48.5, 21, 3.5);
      if (!away) for (const gx of [-3.6 + ex, 3.6 + ex]) { ctx.fillStyle = ink('#495057'); ctx.beginPath(); ctx.arc(gx, -46.5, 3.6, 0, TAU); ctx.fill(); ctx.fillStyle = ink('#ff922b'); ctx.beginPath(); ctx.arc(gx, -46.5, 2.3, 0, TAU); ctx.fill(); }
    }
    if (!away && type !== 'bomber') {
      const ec = EYE_COL[type] || '#f00';
      if (goblin) { // scowl, glowing eyes and a pair of fangs
        ctx.strokeStyle = ink('#1a2a0a'); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-6 + ex, -49); ctx.lineTo(-1.5 + ex, -47.2); ctx.moveTo(6 + ex, -49); ctx.lineTo(1.5 + ex, -47.2); ctx.stroke();
        ctx.fillStyle = ec; ctx.fillRect(-5 + ex, -46, 3, 2.6); ctx.fillRect(2 + ex, -46, 3, 2.6);
        if (!flashing) { drawGlow(-3.5 + ex, -44.7, 5, ec, 0.55); drawGlow(3.5 + ex, -44.7, 5, ec, 0.55); }
        ctx.fillStyle = '#2a1a10'; ctx.fillRect(-3 + ex, -39.8, 6, 1.4);
        ctx.fillStyle = '#fff8e0'; ctx.beginPath(); ctx.moveTo(-2.6 + ex, -39.6); ctx.lineTo(-1.6 + ex, -37.4); ctx.lineTo(-0.8 + ex, -39.6); ctx.moveTo(0.8 + ex, -39.6); ctx.lineTo(1.6 + ex, -37.4); ctx.lineTo(2.6 + ex, -39.6); ctx.fill();
      } else {
        ctx.fillStyle = ec; ctx.fillRect(-4.5 + ex, -45, 2.6, 3); ctx.fillRect(2 + ex, -45, 2.6, 3);
        if (!flashing) { ctx.fillStyle = '#fff'; ctx.fillRect(-4 + ex, -44.6, 1, 1); ctx.fillRect(2.5 + ex, -44.6, 1, 1); }
      }
    }
  }
  ctx.restore();
  // arms: sleeve to the elbow, then skin, with a shaded hand
  const arm = (x0, y0, x1, y1) => {
    const mx = x0 + (x1 - x0) * 0.5, my = y0 + (y1 - y0) * 0.5;
    tube(mx, my, x1, y1, 4.4, skinC); tube(x0, y0, mx, my, 5.6, tcol);
    ctx.fillStyle = flashing ? WHITE : figSh(skinC, -0.05); ctx.strokeStyle = line(skinC); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(x1, y1, 3.2, 0, TAU); ctx.fill(); ctx.stroke();
  };
  // swing: twin daggers alternate hands (atkDir flips every strike), everything else swings the weapon hand
  const dual = isPlayer && player.weapon === 'daggers' && !ent.hasShield;
  let swing = 0, offSwing = 0;
  if (isPlayer && player.spinTime > 0) { swing = (player.spinTime / 0.34) * Math.PI * 4; if (dual) offSwing = swing; }
  else if (isPlayer && player.atkTimer > 0) {
    const pr = 1 - player.atkTimer / player.atkDuration, ez = 1 - Math.pow(1 - pr, 2.3) + Math.sin(pr * Math.PI) * 0.07, arc = (ez - 0.5) * 2.4 * player.atkDir; // snaps out of the draw-back, eases into the follow-through
    if (dual && player.atkDir < 0) offSwing = arc; else swing = arc;
  }
  else if (SWP && (SWP.hold > 0)) { // between strikes: hold the follow-through, draw back before the next
    const nd = -SWP.dir, wind = -1.2 * nd * SWP.hold;
    if (dual) { if (nd < 0) offSwing = wind; else swing = wind; } else swing = wind;
  }
  else if (!isPlayer && ent.windup > 0) swing = -0.9 * sideFlip;
  const offA = aim + 0.65 * sideFlip + offSwing, osx = -11 * sideFlip, osy = -31, ohx = osx + Math.cos(offA) * 14, ohy = osy + Math.sin(offA) * 10;
  arm(osx, osy, ohx, ohy);
  if (dual) {
    const bs = bladeStyle();
    ctx.save(); ctx.translate(ohx, ohy); ctx.rotate(offA - 0.35 * sideFlip);
    if (ent === player) bladeSample('off', 6, 31);
    drawDagger(flashing ? WHITE : bs.fill, bs.glow); ctx.restore();
    drawBracer(osx, osy, ohx, ohy, flashing);
  }
  if (isPlayer && heroShows(ent)) drawHeroShield(ohx, ohy, aim, flashing);
  else if (ent.hasShield) {
    ctx.save(); ctx.translate(ohx + Math.cos(aim) * 6, ohy + Math.sin(aim) * 4);
    ctx.fillStyle = flashing ? WHITE : figGrad('shield', '#adb5bd'); ctx.strokeStyle = '#343a40'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 14, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = flashing ? WHITE : 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, 10.5, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke();
    ctx.fillStyle = '#ffd43b'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill(); ctx.restore();
  }
  const wa = aim + swing, wsx = 11 * sideFlip, wsy = -31, whx = wsx + Math.cos(wa) * 15, why = wsy + Math.sin(wa) * 11;
  arm(wsx, wsy, whx, why);
  if (dual) drawBracer(wsx, wsy, whx, why, flashing);
  if (isPlayer) heroPauldrons(wsx, wsy, osx, osy, flashing, line);

  if (type === 'archer' || type === 'ranger' || type === 'elf') {
    ctx.save(); ctx.translate(whx, why); ctx.rotate(aim);
    ctx.strokeStyle = '#8d5a2b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 15, -1.2, 1.2); ctx.stroke();
    const pull = ent.aim > 0 ? 8 : 0;
    ctx.strokeStyle = '#dee2e6'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(15 * Math.cos(-1.2), 15 * Math.sin(-1.2)); ctx.lineTo(-pull, 0); ctx.lineTo(15 * Math.cos(1.2), 15 * Math.sin(1.2)); ctx.stroke();
    if (ent.aim > 0) { ctx.strokeStyle = '#d6b88a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-pull, 0); ctx.lineTo(18, 0); ctx.stroke(); }
    ctx.restore();
  } else if (type === 'merchant') { // a fat purse of coin
    ctx.save(); ctx.translate(whx, why + 2); ctx.fillStyle = '#7b4a22'; ctx.strokeStyle = '#3d2711'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(4, 2, 9, 10, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(4, -6, 3.2, 0, TAU); ctx.fill(); ctx.strokeStyle = '#8a5a10'; ctx.stroke(); ctx.restore();
  } else if (type === 'herald') { // unrolled bounty scroll
    ctx.save(); ctx.translate(whx, why - 4);
    ctx.fillStyle = '#f3e3b5'; ctx.strokeStyle = '#7a5a2a'; ctx.lineWidth = 1.2; ctx.fillRect(-2, -14, 14, 22); ctx.strokeRect(-2, -14, 14, 22);
    ctx.fillStyle = '#c9a46a'; ctx.fillRect(-4, -16, 18, 4); ctx.fillRect(-4, 7, 18, 4);
    ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 1; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(1, -9 + i * 4); ctx.lineTo(9, -9 + i * 4); ctx.stroke(); }
    ctx.fillStyle = '#c92a2a'; ctx.beginPath(); ctx.arc(5, 5, 2.4, 0, TAU); ctx.fill(); ctx.restore();
  } else if (type === 'cleric') {
    ctx.strokeStyle = '#a47148'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(whx, why + 8); ctx.lineTo(whx + Math.cos(wa) * 6, why - 36); ctx.stroke();
    drawGlow(whx + Math.cos(wa) * 6, why - 38, 16 + (ent.windup > 0 ? 10 : 0), '#69db7c', 0.85);
    ctx.fillStyle = '#d3f9d8'; ctx.beginPath(); ctx.arc(whx + Math.cos(wa) * 6, why - 38, 4, 0, TAU); ctx.fill();
  } else if (type === 'bomber') {
    ctx.fillStyle = '#212529'; ctx.beginPath(); ctx.arc(whx + 2, why - 6, 9, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.arc(whx - 1, why - 9, 3, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(whx + 2, why - 15); ctx.lineTo(whx + 5, why - 20); ctx.stroke();
    drawGlow(whx + 5, why - 20, 10 + 4 * Math.sin(time * 30), '#ffd43b', 0.9);
  } else {
    ctx.save(); ctx.translate(whx, why); ctx.rotate(wa);
    const wk = isPlayer ? player.weapon : 'sword';
    const bs = isPlayer ? bladeStyle() : { fill: '#ced4da', glow: null };
    const bf = flashing ? WHITE : bs.fill;
    if (wk === 'spear') {
      const L = 62 + Math.min(player.swordTier, 12) * 2;
      if (ent === player) bladeSample('main', L - 8, L + 20);
      ctx.strokeStyle = flashing ? WHITE : '#7a4a24'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(L, 0); ctx.stroke();
      ctx.fillStyle = bf; ctx.strokeStyle = '#343a40'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(L - 4, -6); ctx.lineTo(L + 20, 0); ctx.lineTo(L - 4, 6); ctx.lineTo(L, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = flashing ? WHITE : '#c1272d'; ctx.fillRect(L - 9, -4, 4, 8);
      if (bs.glow) drawGlow(L + 10, 0, 18, bs.glow, 0.8);
    } else if (wk === 'daggers') {
      if (ent === player) bladeSample('main', 6, 31);
      drawDagger(bf, bs.glow);
    } else {
      const big = wk === 'greatsword';
      ctx.fillStyle = '#fcc419'; ctx.fillRect(0, big ? -9 : -6, big ? 6 : 4, big ? 18 : 12);
      const bl = isPlayer ? ((big ? 46 : 32) + Math.min(player.swordTier, 12) * 3) : 26, hw = big ? 6 : 3.5;
      if (ent === player) bladeSample('main', 6 + bl * 0.2, 4 + bl + 8);
      ctx.fillStyle = bf;
      ctx.beginPath(); ctx.moveTo(6, -hw); ctx.lineTo(4 + bl, -hw * 0.6); ctx.lineTo(4 + bl + 8, 0); ctx.lineTo(4 + bl, hw * 0.6); ctx.lineTo(6, hw); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#343a40'; ctx.lineWidth = 1.2; ctx.stroke();
      if (bs.glow) { drawGlow(4 + bl * 0.6, 0, 26, bs.glow, 0.7); drawGlow(4 + bl, 0, 16, bs.glow, 0.9); }
    }
    if (SWP && (SWP.w > 0.2 || SWP.snap > 0)) { if (SWP.w > 0.2) drawGlow(30, 0, 12 + 22 * SWP.w, '#ffe9a8', 0.75 * SWP.w); if (SWP.snap > 0) drawGlow(34, 0, 34 * SWP.snap, '#ffffff', 0.9 * SWP.snap); }
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  if (an) ctx.restore();
  if (type === 'herald' || type === 'merchant' || ent.dead) { /* no health bar */ }
  else if (ent.ally) {
    const bw = 42, pct = Math.max(0, ent.hp / ent.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(-bw / 2, -66, bw, 6);
    ctx.fillStyle = pct > 0.4 ? '#69db7c' : '#ffa94d'; ctx.fillRect(-bw / 2 + 1, -65, (bw - 2) * pct, 4);
    ctx.fillStyle = '#d3f9d8'; ctx.font = 'bold 10px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText(ent.name, 0, -71);
  } else if (!isPlayer) {
    const bw = 40, pct = Math.max(0, ent.hp / ent.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(-bw / 2, -64, bw, 6);
    ctx.fillStyle = pct > 0.5 ? '#ff4d4d' : '#ff922b'; ctx.fillRect(-bw / 2 + 1, -63, (bw - 2) * pct, 4);
    if (ent.hasShield) { ctx.fillStyle = '#74c0fc'; ctx.fillRect(-bw / 2, -70, bw * ((ent.maxShieldHits - ent.shieldHits) / ent.maxShieldHits), 3); }
    if (ent.stun > 0) { ctx.fillStyle = '#ffd43b'; ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText('STUNNED!', 0, -74); }
  }
  WHITE = '#fff';
  ctx.restore();
}

// one dagger in hand-local space (blade along +x); twin daggers draw one per hand
function drawDagger(bf, glow) {
  ctx.fillStyle = '#fcc419'; ctx.fillRect(0, -5, 3, 10);
  ctx.fillStyle = bf; ctx.beginPath(); ctx.moveTo(3, -3); ctx.lineTo(24, -1.5); ctx.lineTo(31, 0); ctx.lineTo(24, 1.5); ctx.lineTo(3, 3); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#343a40'; ctx.lineWidth = 1; ctx.stroke();
  if (glow) drawGlow(26, 0, 12, glow, 0.8);
}

// drawDragon lives in p6e_beasts.js (articulated, lit wyrm)

var worldDraw = []; // functions returning extra depth-sorted { y, f } entries for the world
function drawHouse(h) {
  ctx.save(); ctx.translate(h.x, h.y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 10, 52, 18, 0, 0, TAU); ctx.fill();
  if (h.dead) {
    ctx.fillStyle = '#2b1d16'; ctx.fillRect(-36, -8, 72, 14); ctx.fillStyle = '#3d2a1e'; ctx.fillRect(-26, -20, 22, 14); ctx.fillRect(8, -16, 24, 12);
    ctx.strokeStyle = '#1a110c'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-30, -6); ctx.lineTo(-10, -34); ctx.moveTo(14, -8); ctx.lineTo(30, -30); ctx.stroke();
    drawGlow(0, -14, 56, '#ff6a1a', 0.4 + 0.15 * Math.sin(time * 9 + h.x));
    ctx.restore(); return;
  }
  const fl = h.hitFlash > 0, wall = ['#d9b98a', '#cdb08a', '#e0c298'][h.v], roof = ['#b5442b', '#3b6fb5', '#7a4a9a'][h.v];
  ctx.fillStyle = fl ? '#fff' : wall; ctx.fillRect(-34, -44, 68, 50); ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 2.5; ctx.strokeRect(-34, -44, 68, 50);
  ctx.strokeStyle = 'rgba(74,50,32,0.6)'; ctx.beginPath(); ctx.moveTo(-34, -20); ctx.lineTo(34, -20); ctx.moveTo(0, -44); ctx.lineTo(0, -20); ctx.stroke();
  ctx.fillStyle = '#5c3a21'; ctx.fillRect(-8, -26, 16, 32);
  ctx.fillStyle = '#ffe8a3'; ctx.fillRect(-28, -36, 11, 11); ctx.fillRect(17, -36, 11, 11);
  drawGlow(-22, -30, 18, '#ffd43b', 0.28); drawGlow(22, -30, 18, '#ffd43b', 0.28);
  ctx.fillStyle = fl ? '#fff' : roof; ctx.beginPath(); ctx.moveTo(-46, -42); ctx.lineTo(0, -86); ctx.lineTo(46, -42); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#6b4a30'; ctx.fillRect(18, -82, 9, 22);
  if (h.hp < h.maxHp) {
    const bw = 64, pct = h.hp / h.maxHp;
    ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(-bw / 2, -104, bw, 8); ctx.fillStyle = pct > 0.4 ? '#ffd43b' : '#ff6b6b'; ctx.fillRect(-bw / 2 + 1, -103, (bw - 2) * pct, 6);
    if (pct < 0.4) drawGlow(0, -50, 46, '#ff6a1a', 0.3);
  }
  ctx.restore();
}
function drawCamp() {
  const c = camp, x = c.x, y = c.y;
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(0, 8, 56, 17, 0, 0, TAU); ctx.fill();
  // tent
  ctx.fillStyle = '#b5784a'; ctx.beginPath(); ctx.moveTo(-44, 4); ctx.lineTo(-4, -50); ctx.lineTo(36, 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d9a066'; ctx.beginPath(); ctx.moveTo(-4, -50); ctx.lineTo(36, 4); ctx.lineTo(-4, 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3b2a1c'; ctx.beginPath(); ctx.moveTo(-14, 4); ctx.lineTo(-4, -22); ctx.lineTo(8, 4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-4, -50); ctx.lineTo(-4, -62); ctx.stroke();
  ctx.fillStyle = '#e8590c'; ctx.beginPath(); ctx.moveTo(-4, -62); ctx.lineTo(10, -57); ctx.lineTo(-4, -52); ctx.closePath(); ctx.fill();
  // stockpile of logs grows with the stock
  const n = Math.min(10, Math.ceil(campStock / 2.4));
  for (let i = 0; i < n; i++) {
    const col = i % 3, row = Math.floor(i / 3);
    ctx.fillStyle = '#8a5a2b'; ctx.fillRect(34 + col * 7 - row * 3, 4 - row * 6, 7, 5);
    ctx.fillStyle = '#d9b27c'; ctx.fillRect(34 + col * 7 - row * 3 + 5, 4 - row * 6, 2, 5);
  }
  if (campStock > 0) { ctx.fillStyle = '#ffe9c2'; ctx.font = 'bold 12px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText(`🪵 ${campStock}`, 46, -18); }
  // little fire
  drawGlow(-62, -2, 26, '#ff9f43', 0.35 + 0.1 * Math.sin(time * 9));
  ctx.fillStyle = '#ff922b'; ctx.beginPath(); ctx.ellipse(-62, -4, 4, 7 + Math.sin(time * 11) * 1.5, 0, 0, TAU); ctx.fill();
  ctx.restore();
}
function drawGrave(c) {
  ctx.save(); ctx.translate(c.gx, c.gy);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 4, 16, 7, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#adb5bd'; ctx.beginPath(); ctx.moveTo(-10, 2); ctx.lineTo(-10, -22); ctx.arc(0, -22, 10, Math.PI, 0); ctx.lineTo(10, 2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#495057'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#495057'; ctx.fillRect(-1.5, -26, 3, 12); ctx.fillRect(-5, -22, 10, 3);
  drawGlow(0, -16, 34, '#b2f2bb', 0.35 + 0.2 * Math.sin(time * 4));
  if (c.rev > 0) { ctx.strokeStyle = '#69db7c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, -14, 24, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, c.rev / 2.5)); ctx.stroke(); }
  if (Math.hypot(player.x - c.gx, player.y - c.gy) < 170) { ctx.fillStyle = '#d3f9d8'; ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText(`Stand near to revive ${c.name}`, 0, -42); }
  ctx.restore();
}
function worldToScreen(wx, wy) { const z = baseScale() * (1 + zoomKick); return { x: (wx - camCX()) * z + W / 2, y: (wy - camCY()) * z + H / 2 }; }
function drawVillageIndicator() {
  if (!village || housesAlive() === 0 || state === 'title') return;
  for (const tw of village.towns) {
    if (tw.houses.every(h => h.dead)) continue;
    const p = worldToScreen(tw.x, tw.y), m = 44;
    if (p.x > m && p.x < W - m && p.y > m + 70 && p.y < H - m) continue;
    const dx = p.x - W / 2, dy = p.y - H / 2;
    const sc = Math.min((W / 2 - m) / Math.abs(dx || 1), (H / 2 - m - 40) / Math.abs(dy || 1));
    const ix = W / 2 + dx * sc, iy = H / 2 + dy * sc + 10, ang = Math.atan2(dy, dx);
    const hurt = tw.houses.some(h => h.hitFlash > 0), pulse = 0.75 + 0.25 * Math.sin(time * (hurt ? 16 : 5));
    ctx.save(); ctx.translate(ix, iy); ctx.globalAlpha = pulse;
    ctx.fillStyle = hurt ? 'rgba(180,30,30,0.9)' : 'rgba(40,26,12,0.88)'; ctx.strokeStyle = '#f59f00'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.font = '20px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText('🏠', 0, 7);
    if (village.towns.length > 1) { ctx.font = 'bold 12px Georgia, serif'; ctx.fillStyle = '#ffd43b'; ctx.fillText('AB'[tw.idx], 0, -24); }
    ctx.rotate(ang); ctx.fillStyle = '#f59f00'; ctx.beginPath(); ctx.moveTo(32, 0); ctx.lineTo(22, -8); ctx.lineTo(22, 8); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

// ======================= HUD =======================
const hudCache = {};
const hudFx = { ghost: 1, hold: 0, gold: 0, pop: 0, wave: -1, tot: 0 };
function setText(id, v) { if (hudCache[id] === v) return; hudCache[id] = v; $(id).textContent = v; }
function setStyle(id, prop, v) { const k = id + prop; if (hudCache[k] === v) return; hudCache[k] = v; $(id).style[prop] = v; }
function setClass(id, cls, on) { const k = id + '.' + cls; if (hudCache[k] === on) return; hudCache[k] = on; $(id).classList[on ? 'add' : 'remove'](cls); }

function updateHUD() {
  updateBuildHud();
  if (typeof coachTick === 'function') coachTick();
  if (typeof rivalTick === 'function') rivalTick();
  setStyle('pausebtn', 'display', 'block');
  const ward = Math.round(player.ward || 0);
  setText('hp-text', `${Math.ceil(player.hp)} / ${player.maxHp}${ward > 0 ? ' +' + ward + ' 🩸' : ''}`);
  setClass('hh-bar', 'warded', ward > 0);
  const hpR = Math.max(0, Math.min(1, player.hp / player.maxHp));
  // damage trail: the gold ghost bar holds briefly, then drains down to the real health
  if (hpR >= hudFx.ghost) { hudFx.ghost = hpR; hudFx.hold = 0; } else if (++hudFx.hold > 24) hudFx.ghost = Math.max(hpR, hudFx.ghost - 0.012);
  setStyle('hp-bar', 'width', `${(hpR * 100).toFixed(1)}%`);
  setStyle('hp-ghost', 'width', `${(hudFx.ghost * 100).toFixed(1)}%`);
  setClass('hud-hero', 'low', hpR < 0.3 && player.hp > 0);
  if (gold > hudFx.gold) hudFx.pop = 22; hudFx.gold = gold;
  setClass('gold-chip', 'pop', hudFx.pop > 0 && hudFx.pop-- > 0);
  setText('wave-text', wave); setText('gold-text', gold); setText('wood-text', wood); setText('sword-text', player.swordTier);
  const foes = enemies.length + waveQueue.length;
  if (hudFx.wave !== wave) { hudFx.wave = wave; hudFx.tot = 0; }
  hudFx.tot = Math.max(hudFx.tot, foes);
  setText('enemies-text', foes); setText('biome-text', biome.name);
  setStyle('foe-ring', 'strokeDashoffset', (169.6 * (hudFx.tot ? foes / hudFx.tot : 1)).toFixed(1));
  setClass('hud-foes', 'clear', foes === 0);
  const boss = enemies.find(e => e.type === 'dragon');
  updateQuestHud();
  const rare = boss ? null : enemies.find(e => e.rare);
  setClass('boss-hud', 'rare', !!rare);
  if (boss) { setStyle('boss-hud', 'display', 'flex'); setText('boss-name', boss.skin.name + (boss.enraged ? ' — ENRAGED' : '')); setStyle('boss-bar-fill', 'width', `${Math.max(0, boss.hp / boss.maxHp * 100)}%`); }
  else if (rare) { setStyle('boss-hud', 'display', 'flex'); setText('boss-name', '★ ' + rare.name + (rare.fleeing ? ' — FLEEING' : (rare.cast ? ' — ' + RARE_ABIL[rare.cast.id] : ' · Rare'))); setStyle('boss-bar-fill', 'width', `${Math.max(0, rare.hp / rare.maxHp * 100)}%`); }
  else setStyle('boss-hud', 'display', 'none');
  updateSkillHud();
  updatePartyCards(); hudGhostStep(1 / 60);
  if (village) {
    const alive = housesAlive(), tot = village.houses.reduce((a, h) => a + h.hp, 0), mx = village.houses.reduce((a, h) => a + h.maxHp, 0);
    setStyle('village-hud', 'display', 'block');
    const multi = village.towns.length > 1;
    setText('village-text', village.lost ? (multi ? '🔥 BOTH TOWNS HAVE FALLEN' : '🔥 THE VILLAGE HAS FALLEN') : (multi ? `🏠 DEFEND BOTH TOWNS  ` + village.towns.map(t => 'AB'[t.idx] + ' ' + t.houses.filter(h => !h.dead).length + '/' + t.houses.length).join(' · ') : `🏠 DEFEND THE VILLAGE  ${alive}/${village.houses.length}`));
    setStyle('village-bar', 'width', `${tot / mx * 100}%`);
  } else setStyle('village-hud', 'display', 'none');
  setClass('combo', 'frenzy', frenzyT > 0);
  if (combo >= 2 || frenzyT > 0) {
    setStyle('combo', 'display', 'block');
    if (frenzyT > 0) { setText('combo-text', `🔥 FRENZY x${combo}`); setText('combo-sub', `${frenzyT.toFixed(1)}s · +40% dmg · +35% speed`); }
    else { setText('combo-text', `x${combo} COMBO`); setText('combo-sub', frenzyCd > 0 ? `+${Math.round(Math.min(combo, 20) * 5)}% gold` : (combo >= FRENZY_AT - 4 ? `FRENZY IN ${FRENZY_AT - combo}!` : `+${Math.round(Math.min(combo, 20) * 5)}% gold · frenzy at ${FRENZY_AT}`)); }
  } else setStyle('combo', 'display', 'none');
}

// ======================= START =======================
