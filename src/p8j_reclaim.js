
// ======================= THE RECLAIMING: taking back what your nemesis stole =======================
// A slain nemesis no longer drops its relic as ordinary loot, which the wave-clear magnet hauled in during the
// slow-motion kill and equipped (or, worse, quietly sold) before the player ever saw it. Now the relic plants
// itself in the ground as a shrine (pickup type 'relic': never magnetised, never auto-sold). While one lies
// unclaimed the wave will not end (`relicHold()` in the wave-clear branch of p3_sim.js); an edge arrow, a minimap
// beacon and a prompt lead the hero to it. Walking onto it (`stepRelic()`) freezes the world (state 'relic'),
// raises the relic in a short cinematic, then opens the Reclaiming card `#relic-modal`: the relic beside what is
// in hand, stat by stat, with a choice to WIELD IT AGAIN or keep the current piece and sell the relic.
const RELIC_R = 46, RELIC_CINE = 0.8, RELIC_DRIFT = 14; // pick-up reach, cinematic length, seconds held before it drifts to you
let relicFx = null; // { t0, x, y, item, from, shown }
function relicPickups() { return pickups.filter(p => p.type === 'relic'); }
function relicHold() { return state === 'play' && pickups.some(p => p.type === 'relic'); }
function dropRelic(e, n) {
  const x = Math.max(70, Math.min(WORLD_W - 70, e.x)), y = Math.max(90, Math.min(WORLD_H - 70, e.y + 10));
  pickups.push({ x, y, type: 'relic', item: n.relic, from: nemFull(n), bob: 0, age: 0, hold: 0 });
  // the purse bursts out as coins round the shrine
  if (n.purse) {
    const k = Math.max(3, Math.min(10, Math.ceil(n.purse / 25))); let left = n.purse;
    for (let i = 0; i < k; i++) {
      const v = i === k - 1 ? left : Math.floor(n.purse / k); left -= v;
      const a = i / k * TAU + rand(-0.2, 0.2), d = rand(40, 80);
      pickups.push({ x: Math.max(40, Math.min(WORLD_W - 40, x + Math.cos(a) * d)), y: Math.max(60, Math.min(WORLD_H - 40, y + Math.sin(a) * d * 0.6)), type: 'gold', val: v, bob: rand(0, 6) });
    }
  }
}
function stepRelic(dt) {
  for (const pk of relicPickups()) {
    pk.age += dt;
    if (clearTimer !== null) pk.hold += dt;
    const dx = player.x - pk.x, dy = player.y - pk.y, d = Math.hypot(dx, dy);
    if (pk.hold > RELIC_DRIFT && d > 1) { pk.x += dx / d * 160 * dt; pk.y += dy / d * 160 * dt; } // never strand a wave
    if (particles.length < MAXP && Math.random() < dt * 14) particles.push({ x: pk.x + rand(-12, 12), y: pk.y - rand(0, 10), vx: rand(-8, 8), vy: rand(-70, -35), life: 1.1, maxLife: 1.1, color: Math.random() < 0.5 ? '#ff4a4a' : RARITY[pk.item.rarity].c, size: rand(2, 4), kind: 'ember', g: -10 });
    if (d < RELIC_R && pk.age > 0.5) { claimRelic(pk); return; }
  }
}
function claimRelic(pk) {
  pickups.splice(pickups.indexOf(pk), 1);
  relicFx = { t0: time, x: pk.x, y: pk.y, item: pk.item, from: pk.from, shown: false };
  state = 'relic'; player.vx = player.vy = 0;
  sfx('legend'); flash('#ffd43b', 0.35); shake = Math.max(shake, 6);
  addRing(pk.x, pk.y, 160, '#ff4a4a', 0.7, 8); addRing(pk.x, pk.y, 110, RARITY[pk.item.rarity].c, 0.6, 6);
  spawnBurst(pk.x, pk.y - 20, RARITY[pk.item.rarity].c, 24, 'ember');
}
function relicSell(it) { return Math.round((15 + wave * 3) * (it.rarity + 1)) * 2; }
function relicSums(it) { const s = {}; if (it) for (const a of it.aff) s[a.k] = (s[a.k] || 0) + a.v; return s; }
function relicFmt(k, v, sign) {
  const A = AFFIX[k], n = A.pct ? Math.round(v * 100) : Math.round(v * 10) / 10;
  return (sign && n > 0 ? '+' : n < 0 ? '−' : sign ? '±' : '+') + Math.abs(n) + (A.pct ? '% ' : ' ') + A.label;
}
function relicPanel(it, tag, other) {
  const r = RARITY[it.rarity], mine = relicSums(it), theirs = relicSums(other);
  let rows = it.aff.map(a => `<li>${fmtAffix(a)}</li>`).join('');
  if (it.legend) rows += `<li class="rl-leg">★ ${it.legend.name}: ${it.legend.desc}</li>`;
  let diff = '';
  if (other) {
    const keys = Object.keys(Object.assign({}, mine, theirs)).filter(k => AFFIX[k]);
    diff = keys.map(k => { const d = (mine[k] || 0) - (theirs[k] || 0); if (Math.abs(d) < 1e-6) return ''; return `<span class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '▲' : '▼'} ${relicFmt(k, d, true)}</span>`; }).join('');
    if (other.legend && !it.legend) diff += `<span class="dn">▼ loses ${other.legend.name}</span>`;
    if (it.legend && !(other.legend && other.legend.id === it.legend.id)) diff += `<span class="up">▲ ${it.legend.name}</span>`;
    diff = diff ? `<div class="rl-diff">${diff}</div>` : '';
  }
  return `<div class="rl-item" style="--rc:${r.c}"><div class="rl-tag">${tag}</div><div class="rl-ico">${SLOT_ICON[it.slot]}</div><div class="rl-rar">${r.n} ${it.slot}</div><div class="rl-name">${it.name}</div><ul>${rows}</ul>${diff}</div>`;
}
function openRelicCard() {
  const fx = relicFx; if (!fx) return; fx.shown = true;
  const it = fx.item, cur = gear[it.slot], better = !cur || itemScore(it) >= itemScore(cur);
  $('rl-from').textContent = fx.from ? `Torn from the grip of ${fx.from}` : 'Torn from the grip of your nemesis';
  let pair = relicPanel(it, better ? 'YOUR RELIC · STRONGER' : 'YOUR RELIC', cur);
  if (cur) pair = relicPanel(cur, better ? 'IN HAND' : 'IN HAND · STRONGER', null) + '<div class="rl-vs">VS</div>' + pair;
  $('rl-pair').innerHTML = pair;
  const keep = $('rl-keep');
  keep.style.display = cur ? '' : 'none';
  keep.textContent = cur ? `KEEP ${cur.name.toUpperCase()} · SELL RELIC +${relicSell(it)}G` : '';
  $('rl-take').textContent = 'WIELD IT AGAIN';
  $('rl-take').classList[better ? 'add' : 'remove']('rl-pulse'); keep.classList[better ? 'remove' : 'add']('rl-pulse');
  $('relic-modal').scrollTop = 0; $('relic-modal').style.display = 'flex';
}
function resolveRelic(take) {
  const fx = relicFx; if (!fx || !fx.shown) return;
  const it = fx.item, col = RARITY[it.rarity].c;
  relicFx = null; $('relic-modal').style.display = 'none'; state = 'play';
  if (take) {
    gear[it.slot] = it; recalcGear();
    addFloatText(player.x, player.y - 70, `${it.name} RECLAIMED`, col, 22);
    if (it.legend) addFloatText(player.x, player.y - 94, `★ ${it.legend.name}`, '#ff922b', 15);
    sfx('loot'); flash(col, 0.25); addRing(player.x, player.y, 90, col, 0.6, 7); spawnBurst(player.x, player.y - 24, col, 20, 'ember');
  } else {
    const g = relicSell(it); gold += g;
    addFloatText(player.x, player.y - 64, `Sold ${it.name} +${g}G`, '#ffd43b', 16); sfx('coin');
  }
}
if (typeof document !== 'undefined') {
  const tk = $('rl-take'), kp = $('rl-keep');
  if (tk && tk.addEventListener) { tk.addEventListener('click', () => resolveRelic(true)); kp.addEventListener('click', () => resolveRelic(false)); }
}
if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('keydown', e => {
  if (state !== 'relic') return;
  const c = keyNorm(e.code);
  if (e.stopImmediatePropagation) e.stopImmediatePropagation(); if (e.preventDefault) e.preventDefault();
  if (!relicFx || !relicFx.shown || e.repeat) return;
  if (c === 'Enter' || c === 'Digit1' || c === 'Numpad1') resolveRelic(true);
  else if ((c === 'Digit2' || c === 'Numpad2') && gear[relicFx.item.slot]) resolveRelic(false);
}, true);
resetGame = (function (orig) { return function () { relicFx = null; const m = $('relic-modal'); if (m) m.style.display = 'none'; return orig.apply(this, arguments); }; })(resetGame);

// ---------- drawing: the shrine in the world ----------
drawPickup = (function (orig) {
  return function (pk) {
    if (pk.type !== 'relic') return orig(pk);
    const col = RARITY[pk.item.rarity].c, p = 0.5 + 0.5 * Math.sin(time * 3), yo = Math.sin(pk.bob) * 5;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const bw = 22 + 8 * p, gr = ctx.createLinearGradient(0, pk.y - 320, 0, pk.y);
    gr.addColorStop(0, 'rgba(255,60,60,0)'); gr.addColorStop(0.6, col + '55'); gr.addColorStop(1, col + 'cc');
    ctx.fillStyle = gr; ctx.fillRect(pk.x - bw / 2, pk.y - 320, bw, 320);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(pk.x - 2, pk.y - 300, 4, 300);
    ctx.restore();
    // turning rune ring on the ground
    ctx.save(); ctx.translate(pk.x, pk.y + 4); ctx.scale(1, 0.42);
    ctx.strokeStyle = `rgba(255,70,70,${0.55 + 0.3 * p})`; ctx.lineWidth = 3; ctx.setLineDash([10, 7]); ctx.lineDashOffset = -time * 30;
    ctx.beginPath(); ctx.arc(0, 0, 44, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = col; ctx.globalAlpha = 0.8; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 30 + 4 * p, 0, TAU); ctx.stroke();
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + time * 0.8; ctx.fillStyle = '#ffd43b'; ctx.beginPath(); ctx.arc(Math.cos(a) * 44, Math.sin(a) * 44, 3.5, 0, TAU); ctx.fill(); }
    ctx.restore();
    drawGlow(pk.x, pk.y - 26 + yo, 60 + 10 * p, col, 0.8);
    ctx.save(); ctx.translate(pk.x, pk.y - 30 + yo); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#2a0c10'; ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.fillRect(-14, -14, 28, 28); ctx.strokeRect(-14, -14, 28, 28);
    ctx.strokeStyle = '#ff4a4a'; ctx.lineWidth = 1.5; ctx.strokeRect(-18, -18, 36, 36);
    ctx.rotate(-Math.PI / 4); ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(SLOT_ICON[pk.item.slot], 0, 1);
    ctx.restore();
    ctx.save(); ctx.font = '700 12px Georgia,serif'; ctx.textAlign = 'center';
    const lbl = 'YOUR ' + pk.item.name.toUpperCase(), w = ctx.measureText(lbl).width + 18, ly = pk.y - 74 + yo;
    ctx.fillStyle = 'rgba(30,4,8,.85)'; ctx.fillRect(pk.x - w / 2, ly - 14, w, 20); ctx.fillStyle = col; ctx.fillRect(pk.x - w / 2, ly + 4, w, 2);
    ctx.fillStyle = '#fff1d6'; ctx.fillText(lbl, pk.x, ly + 1); ctx.restore();
  };
})(drawPickup);

// ---------- drawing: the way to it, and the cinematic (screen space, after everything else) ----------
function drawRelicGuide() {
  const rel = relicPickups(); if (!rel.length || state !== 'play') return;
  const pk = rel[0], s = worldToScreen(pk.x, pk.y - 30), p = 0.5 + 0.5 * Math.sin(time * 5);
  if (!(s.x > 30 && s.x < W - 30 && s.y > 30 && s.y < H - 30)) {
    const a = Math.atan2(s.y - H / 2, s.x - W / 2), m = 50;
    const x = Math.max(m, Math.min(W - m, s.x)), y = Math.max(m + 60, Math.min(H - m - 90, s.y));
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(1 + 0.12 * p, 1 + 0.12 * p);
    ctx.fillStyle = '#ffd43b'; ctx.strokeStyle = '#5a0a10'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(-9, -14); ctx.lineTo(-3, 0); ctx.lineTo(-9, 14); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const ix = x - Math.cos(a) * 28, iy = y - Math.sin(a) * 28;
    ctx.fillStyle = 'rgba(42,6,12,.9)'; ctx.beginPath(); ctx.arc(ix, iy, 15, 0, TAU); ctx.fill(); ctx.strokeStyle = '#ff4a4a'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillText(SLOT_ICON[pk.item.slot], ix, iy + 1); ctx.restore();
  }
  if (clearTimer !== null) { // the wave waits for you
    const txt = `RECLAIM YOUR ${pk.item.name.toUpperCase()}`;
    ctx.save(); ctx.font = `700 ${W < 600 ? 14 : 17}px Georgia,serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(txt).width + 64, y = H * 0.72, x = W / 2;
    ctx.globalAlpha = 0.85 + 0.15 * p;
    ctx.fillStyle = 'rgba(30,4,8,.88)'; ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x - w / 2 + 14, y - 18); ctx.lineTo(x + w / 2 - 14, y - 18); ctx.lineTo(x + w / 2, y); ctx.lineTo(x + w / 2 - 14, y + 18); ctx.lineTo(x - w / 2 + 14, y + 18); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ff4a4a'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#ffd43b'; ctx.fillText('⚔  ' + txt + '  ⚔', x, y + 1); ctx.restore();
  }
}
function drawRelicCine() {
  const fx = relicFx; if (!fx) return;
  const k = Math.min(1, (time - fx.t0) / RELIC_CINE), e = 1 - Math.pow(1 - k, 3), col = RARITY[fx.item.rarity].c;
  ctx.save(); ctx.fillStyle = `rgba(8,2,6,${0.6 * e})`; ctx.fillRect(0, 0, W, H);
  const a = worldToScreen(fx.x, fx.y - 30), b = worldToScreen(player.x, player.y - 70);
  const x = a.x + (b.x - a.x) * e, y = a.y + (b.y - a.y) * e - Math.sin(k * Math.PI) * 60;
  ctx.globalCompositeOperation = 'lighter'; ctx.translate(x, y); ctx.rotate(time * 0.6);
  for (let i = 0; i < 12; i++) { ctx.rotate(TAU / 12); ctx.fillStyle = i % 2 ? col + '44' : 'rgba(255,70,70,0.22)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-14, -160 * e - 40); ctx.lineTo(14, -160 * e - 40); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  drawGlow(x, y, 70 + 40 * e, col, 0.9);
  ctx.save(); ctx.font = `${26 + 14 * e}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(SLOT_ICON[fx.item.slot], x, y); ctx.restore();
  if (!fx.shown && k >= 1) openRelicCard();
}
drawMinimap = (function (orig) {
  return function () {
    orig.apply(this, arguments);
    const rel = relicPickups();
    if (rel.length) {
      const sx = 150 / WORLD_W, sy = 117 / WORLD_H, p = 0.5 + 0.5 * Math.sin(time * 6);
      for (const pk of rel) { mctx.strokeStyle = '#ff4a4a'; mctx.lineWidth = 2; mctx.beginPath(); mctx.arc(pk.x * sx, pk.y * sy, 4 + 4 * p, 0, TAU); mctx.stroke(); mctx.fillStyle = '#ffd43b'; mctx.fillRect(pk.x * sx - 2, pk.y * sy - 2, 4, 4); }
    }
    drawRelicGuide(); drawRelicCine();
  };
})(drawMinimap);
