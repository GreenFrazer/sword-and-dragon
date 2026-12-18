// ======================= THE HEIR'S GRAVE =======================
// When a hero falls, the heir inherits more than a name: the fallen hero is buried where they died, on the wave they
// reached, with a share of their gold and the echo of their finest blessing. In a later run, when the heir reaches
// that wave, the grave stands in the field (a minimap marker and an arrow lead the way). Walk onto it before the
// wave is over to take the gold, a rank of that blessing for the rest of the run, and a mending. One grave waits at a
// time: a later death replaces it only if it reached at least as far. The Daily Hunt has no graves (it must stay fair).
// Stored in meta.grave (carried by save codes); never in the saga: it belongs to the line, not the run.
const GRAVE_REACH = 58, GRAVE_MIN_WAVE = 2;
var grave = null; // the grave standing in this wave: { w, x, y, gold, echo, name, killer, run, t0, claimed }

function graveClean(g) {
  if (!g || typeof g !== 'object') return null;
  const num = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0)), txt = s => String(s == null ? '' : s).replace(/[<>&"'`]/g, '').slice(0, 44);
  const w = num(g.w, 9999); if (w < GRAVE_MIN_WAVE) return null;
  const echo = UPGRADES.some(u => u.id === g.echo) ? g.echo : '';
  return { w, x: Math.max(80, Math.min(WORLD_W - 80, num(g.x, WORLD_W))), y: Math.max(80, Math.min(WORLD_H - 80, num(g.y, WORLD_H))), gold: num(g.gold, 1e5), echo, name: txt(g.name) || 'A fallen hero', killer: txt(g.killer), run: txt(g.run) };
}
function graveEcho() { // the fallen hero's finest blessing that still has a rank to give
  let best = '', rank = 0;
  for (const u of UPGRADES) { const r = (player.upg && player.upg[u.id]) || 0; if (r > rank && r < u.max) { best = u.id; rank = r; } }
  return best;
}
function graveRecord() {
  if (pitRun || wave < GRAVE_MIN_WAVE) return null;
  let name = 'A fallen hero'; try { if (typeof balladTitle === 'function' && ballad) name = balladTitle() || name; } catch (e) {}
  const killer = fall && fall.last && fall.last.n ? fall.last.n : '';
  const g = graveClean({ w: wave, x: player.x, y: player.y, gold: Math.min(5000, Math.max(15 + 5 * wave, Math.round(gold * 0.3))), echo: graveEcho(), name, killer, run: runId });
  const old = meta.grave;
  if (!g || (old && old.run !== g.run && g.w < old.w)) return null; // an earlier, lesser fall does not bury the deeper one
  meta.grave = g; saveMeta(); return g;
}
startFall = (function (orig) { return function () { const r = orig.apply(this, arguments); try { graveRecord(); } catch (e) {} return r; }; })(startFall);

// ---- standing in the field ----
function graveSpot(g) { // keep it off the houses and trees it might have been buried beside
  let x = g.x, y = g.y;
  for (let i = 0; i < 40; i++) {
    const blocked = (village && village.houses || []).some(h => Math.hypot(h.x - x, h.y - y) < 120) || (typeof trees !== 'undefined' && trees.some(t => treeAlive(t) && Math.hypot(t.x - x, t.y - y) < 60));
    if (!blocked) break;
    x = Math.max(80, Math.min(WORLD_W - 80, g.x + (Math.random() - 0.5) * 60 * (1 + i / 4))); y = Math.max(80, Math.min(WORLD_H - 80, g.y + (Math.random() - 0.5) * 60 * (1 + i / 4)));
  }
  return { x, y };
}
startWave = (function (orig) {
  return function (w) {
    const r = orig.apply(this, arguments);
    grave = null;
    const g = meta.grave;
    if (g && !pitRun && g.run !== runId && g.w === w) { const p = graveSpot(g); grave = Object.assign({}, g, { x: p.x, y: p.y, t0: time, claimed: false }); }
    return r;
  };
})(startWave);
function claimGrave() {
  const g = grave; if (!g || g.claimed) return false;
  g.claimed = true; grave = null; meta.grave = null; meta.graves = (meta.graves || 0) + 1; saveMeta();
  gold += g.gold; addFloatText(g.x, g.y - 60, '+' + g.gold + ' GOLD', '#ffd43b', 24);
  let echoTxt = '';
  if (g.echo) { const u = UPGRADES.find(x => x.id === g.echo); if (u && ((player.upg && player.upg[g.echo]) || 0) < u.max) { applyUpgrade(g.echo); echoTxt = ' · echo of ' + u.title; addFloatText(player.x, player.y - 100, u.icon + ' ' + u.title.toUpperCase(), '#b197fc', 22); } }
  player.hp = Math.min(player.maxHp, player.hp + Math.round(player.maxHp * 0.25));
  addRing(g.x, g.y, 200, '#ffd43b', 0.7, 8); flash('#ffd43b', 0.35); sfx('legend');
  bannerText = 'THE FALLEN REST'; bannerSub = g.name + ' gives what they carried' + echoTxt; bannerT = bannerMax = 4;
  return true;
}
stepSimulation = (function (orig) {
  return function (dt) {
    const r = orig.apply(this, arguments);
    if (grave && state === 'play' && player && Math.hypot(player.x - grave.x, player.y - grave.y) < GRAVE_REACH) { try { claimGrave(); } catch (e) {} }
    return r;
  };
})(stepSimulation);

// ---- drawing: a headstone with a planted sword, an ember glow, and the name when you are near ----
function drawHeirGrave() {
  const g = grave; if (!g) return;
  const age = time - g.t0, p = 0.5 + 0.5 * Math.sin(time * 2.4), near = Math.hypot(player.x - g.x, player.y - g.y) < 260;
  ctx.save(); ctx.translate(g.x, g.y);
  ctx.fillStyle = 'rgba(10,6,4,0.4)'; ctx.beginPath(); ctx.ellipse(2, 4, 34, 12, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#4b6b3a'; ctx.beginPath(); ctx.ellipse(0, 2, 28, 9, 0, 0, TAU); ctx.fill(); // turned earth
  ctx.fillStyle = '#6a5642'; ctx.beginPath(); ctx.ellipse(0, 3, 22, 6, 0, 0, TAU); ctx.fill();
  const gr = ctx.createLinearGradient(-12, -44, 12, 0); gr.addColorStop(0, '#c9c3b6'); gr.addColorStop(1, '#6f695e'); // headstone
  ctx.fillStyle = gr; ctx.strokeStyle = '#2d2a24'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-12, -32); ctx.arc(0, -32, 12, Math.PI, 0); ctx.lineTo(12, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(40,36,30,.7)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(0, -38); ctx.lineTo(0, -20); ctx.moveTo(-6, -32); ctx.lineTo(6, -32); ctx.stroke(); // cross
  ctx.save(); ctx.rotate(0.18); ctx.fillStyle = '#d7dbe0'; ctx.strokeStyle = '#3a3f46'; ctx.lineWidth = 1.5; // planted sword
  ctx.beginPath(); ctx.rect(15, -50, 4, 46); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#8a6a2a'; ctx.fillRect(10, -52, 14, 4); ctx.restore();
  ctx.globalCompositeOperation = 'lighter'; // embers
  const glow = ctx.createRadialGradient(0, -20, 4, 0, -20, 70 + 14 * p); glow.addColorStop(0, `rgba(255,190,80,${0.34 + 0.16 * p})`); glow.addColorStop(1, 'rgba(255,120,30,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -20, 84, 0, TAU); ctx.fill();
  for (let i = 0; i < 5; i++) { const k = (age * 0.35 + i / 5) % 1; ctx.fillStyle = `rgba(255,${150 + i * 20},60,${0.8 * (1 - k)})`; ctx.beginPath(); ctx.arc(Math.sin(i * 7 + age) * 16, -8 - k * 70, 2.2 * (1 - k) + 0.6, 0, TAU); ctx.fill(); }
  ctx.globalCompositeOperation = 'source-over';
  if (near) {
    ctx.font = '700 15px Georgia,serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const label = '† ' + g.name, w2 = ctx.measureText(label).width + 22;
    ctx.fillStyle = 'rgba(20,10,6,.82)'; ctx.fillRect(-w2 / 2, -86, w2, 22); ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 1; ctx.strokeRect(-w2 / 2, -86, w2, 22);
    ctx.fillStyle = '#ffe9b0'; ctx.fillText(label, 0, -75);
  }
  ctx.restore();
}
drawArtsGround = (function (orig) { return function () { orig.apply(this, arguments); try { drawHeirGrave(); } catch (e) {} }; })(drawArtsGround);
drawMinimap = (function (orig) {
  return function () {
    orig.apply(this, arguments);
    const g = grave; if (!g || state !== 'play') return;
    const sx = 150 / WORLD_W, sy = 117 / WORLD_H, p = 0.5 + 0.5 * Math.sin(time * 5);
    mctx.strokeStyle = '#ffb347'; mctx.lineWidth = 2; mctx.beginPath(); mctx.arc(g.x * sx, g.y * sy, 4 + 3 * p, 0, TAU); mctx.stroke();
    mctx.fillStyle = '#ffe9b0'; mctx.font = '9px serif'; mctx.textAlign = 'center'; mctx.fillText('†', g.x * sx, g.y * sy + 3);
    const s = worldToScreen(g.x, g.y - 30);
    if (!(s.x > 30 && s.x < W - 30 && s.y > 30 && s.y < H - 30)) {
      const a = Math.atan2(s.y - H / 2, s.x - W / 2), m = 50, x = Math.max(m, Math.min(W - m, s.x)), y = Math.max(m + 60, Math.min(H - m - 90, s.y));
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(1 + 0.12 * p, 1 + 0.12 * p);
      ctx.fillStyle = '#ffb347'; ctx.strokeStyle = '#3a1a06'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-8, -13); ctx.lineTo(-3, 0); ctx.lineTo(-8, 13); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
      ctx.save(); ctx.font = '700 17px Georgia,serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const ix = x - Math.cos(a) * 28, iy = y - Math.sin(a) * 28;
      ctx.fillStyle = 'rgba(30,16,6,.9)'; ctx.beginPath(); ctx.arc(ix, iy, 14, 0, TAU); ctx.fill(); ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#ffe9b0'; ctx.fillText('†', ix, iy + 1); ctx.restore();
    }
  };
})(drawMinimap);

// ---- the title: a grave waits ----
function graveCard() {
  const g = meta.grave; if (!g) return '';
  const u = UPGRADES.find(x => x.id === g.echo);
  return `<div class="omen grv"><div class="omen-h"><span>† A FALLEN HERO WAITS</span><em>WAVE ${g.w}</em></div><div class="omen-b"><div><b>${g.name}</b><small>${g.killer ? 'Fell to ' + g.killer + '. ' : ''}Reach wave ${g.w} and walk to the grave for ${g.gold} gold${u ? ' and the echo of ' + u.title : ''}.</small></div></div></div>`;
}
renderMenu = (function (orig) {
  return function () {
    orig.apply(this, arguments);
    const it = MENU[menuIdx]; if (!it || it.id !== 'play' || state !== 'title') return;
    try { const om = $('menu-panel').querySelector('.omen'), h = graveCard(); if (om && h && om.insertAdjacentHTML) om.insertAdjacentHTML('beforebegin', h); } catch (e) {}
  };
})(renderMenu);

// ---- save codes carry the grave ----
loadCode = (function (orig) {
  return function (str) {
    const ok = orig.apply(this, arguments); if (!ok) return ok;
    try { const o = JSON.parse(atob((str || '').trim())), m = o && o.m || {}; if ('grave' in m) meta.grave = graveClean(m.grave); if ('graves' in m) meta.graves = Math.max(0, Math.min(9999, Math.floor(Number(m.graves)) || 0)); saveMeta(); } catch (e) {}
    return ok;
  };
})(loadCode);
