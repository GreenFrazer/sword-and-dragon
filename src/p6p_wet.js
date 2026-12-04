// ======================= WET GROUND =======================
// Rain and storms now soak the land: puddles pool across the map, mirror a pale sky (and flare
// when lightning strikes), take rain-drop ripples all the time, and splash when anything walks
// through. They dry away when the weather clears. Drawn in the world, under props and figures.
var puddles = [], wetT = 0, wetSplashAt = 0;
function wetOn() { return weather === 'rain' || weather === 'storm'; }
function makePuddles() {
  puddles = [];
  if (!wetOn() || typeof WORLD_W !== 'number') return;
  const n = weather === 'storm' ? 40 : 30;
  for (let i = 0; i < n; i++) {
    const rx = rand(26, 80);
    puddles.push({ x: rand(120, WORLD_W - 120), y: rand(120, WORLD_H - 120), rx, ry: rx * rand(0.4, 0.55), rot: rand(-0.35, 0.35), rip: [], nextRip: rand(0, 1), ph: rand(0, 6), k: rand(0.7, 1) });
  }
}
startWave = (function (orig) { return function (w) { const r = orig.apply(this, arguments); try { makePuddles(); } catch (e) {} return r; }; })(startWave);
updateFx = (function (orig) {
  return function (dt) {
    orig(dt);
    wetT += ((wetOn() ? 1 : 0) - wetT) * Math.min(1, dt * 1.6);
    if (wetT < 0.02) { if (puddles.length && !wetOn()) puddles.length = 0; return; }
    for (const p of puddles) {
      p.nextRip -= dt * (weather === 'storm' ? 5 : 3);
      if (p.nextRip <= 0) { p.nextRip = rand(0.2, 0.9); if (p.rip.length < 6) p.rip.push({ x: rand(-0.7, 0.7), y: rand(-0.7, 0.7), t: 0 }); }
      for (const r of p.rip) r.t += dt;
      p.rip = p.rip.filter(r => r.t < 1.1);
    }
    if (state === 'play' && time > wetSplashAt) {
      for (const p of puddles) {
        const dx = (player.x - p.x) / p.rx, dy = (player.y - p.y) / p.ry;
        if (dx * dx + dy * dy < 0.8 && (Math.abs(player.vx || 0) + Math.abs(player.vy || 0) > 40)) {
          wetSplashAt = time + 0.16; p.rip.push({ x: dx * 0.8, y: dy * 0.8, t: 0, big: 1 }); spawnBurst(player.x, player.y - 2, '#cfe3ff', 5, 'spark'); break;
        }
      }
    }
  };
})(updateFx);
function drawPuddles() {
  if (wetT < 0.03 || !puddles.length) return;
  const z = baseScale() * (1 + zoomKick), fl = Math.min(1, lightFlash * 1.2);
  for (const p of puddles) {
    const s = worldToScreen(p.x, p.y), rr = p.rx * z;
    if (s.x < -rr || s.x > W + rr || s.y < -rr || s.y > H + rr) continue;
    const a = wetT * p.k * 0.72;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, p.ry / p.rx);
    ctx.globalAlpha = 0.5 * a; ctx.fillStyle = '#1b2230'; ctx.beginPath(); ctx.arc(0, 0, p.rx * 1.06, 0, TAU); ctx.fill(); // wet rim
    const g = ctx.createRadialGradient(-p.rx * 0.25, -p.rx * 0.3, p.rx * 0.1, 0, 0, p.rx);
    g.addColorStop(0, `rgba(${200 + 55 * fl},${220 + 35 * fl},255,${0.5 + 0.35 * fl})`); g.addColorStop(0.7, 'rgba(120,150,190,0.38)'); g.addColorStop(1, 'rgba(60,80,110,0.35)');
    ctx.globalAlpha = a; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, p.rx, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.35 * a; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, p.rx * 0.8, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke(); // sheen
    ctx.lineWidth = 1.6;
    for (const r of p.rip) {
      const q = r.t / 1.1, rad = (r.big ? 0.55 : 0.28) * p.rx * q + 3;
      ctx.globalAlpha = (1 - q) * 0.7 * a; ctx.strokeStyle = '#eaf3ff'; ctx.beginPath(); ctx.arc(r.x * p.rx, r.y * p.rx, rad, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
drawPonds = (function (orig) { return function () { orig.apply(this, arguments); try { drawPuddles(); } catch (e) {} }; })(drawPonds);
