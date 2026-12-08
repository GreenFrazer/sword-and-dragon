
// ======================= THE FALL: a death you can read =======================
// Every hit on the hero is blamed on its source (`noteHurt`). When the hero dies, `startFall()` freezes the
// world in a slow, desaturating close-up: the hero topples, the killer is marked and named, and only then does
// the game-over screen rise, opening with a Killing Blow recap (what hurt you in the last 8 seconds) and one
// field lesson for that foe. Tap (or Enter) after a beat to skip straight to the screen.
const FALL_T = 2.6, FALL_SKIP = 0.55, HURT_WIN = 8;
var hurtLog = [], fall = null, fallLast = 0, fallTap = false;
const FOE_NAME = { grunt: 'Goblin', archer: 'Goblin Archer', brute: 'Brute', shield: 'Shieldbearer', bomber: 'Bomber' };
const FALL_LESSON = {
  arrow: 'Archers kill from range. Tap <b>PARRY</b> as an arrow lands to send it back, or close in and cut them down first.',
  grunt: 'The swarm wore you down. <b>SPIN</b> clears a ring of goblins; never let them surround you.',
  brute: 'Brutes rear back before they swing. <b>DASH</b> through them during the wind-up, then strike.',
  shield: 'Shieldbearers block from the front. <b>DASH</b> behind them or <b>CAST</b> a bolt through the line.',
  bomber: 'Bombers burst on contact. Pick them off with <b>CAST</b> before they reach you.',
  dragon: 'When the wyrm takes off it marks the ground. <b>DASH</b> out of the circle, never stand before its jaws, and never lean on its hide while it rages: strike the cool tail.',
  fire: 'Dragonfire travels slowly. Step sideways out of its line rather than running away from it.',
  rare: 'Rare beasts telegraph every slam and cleave. Watch the ground, then punish the recovery.',
  pool: 'Rare beasts leave burning pools. Fight them on clean ground.',
  spikes: 'Spike traps fire every few seconds. Read the floor before you fight on it.',
  blast: 'Barrels and bombers blast through any shield. Give them room.',
  other: 'Keep moving. A hero who stands still is a hero who falls.'
};
function fallOn() { return !!fall && !fall.shown; }
// work out what dealt a hit from where it came from
function blameHit(fx, fy, unblockable) {
  if (typeof incomingProj !== 'undefined' && incomingProj) {
    const k = incomingProj.kind === 'fire' ? 'fire' : 'arrow';
    let src = null, bd = 1e9;
    forEachEnemy(e => { if ((k === 'fire' ? e.type === 'dragon' : e.type === 'archer') && !e.dead) { const d = Math.hypot(e.x - player.x, e.y - player.y); if (d < bd) { bd = d; src = e; } } });
    return { k, n: k === 'fire' ? 'Dragonfire' : 'Arrow', e: src };
  }
  let hit = null;
  forEachEnemy(e => { if (!hit && Math.abs(e.x - fx) < 2 && Math.abs(e.y - fy) < 2) hit = e; });
  if (!hit && typeof corpses !== 'undefined') for (const c of corpses) if (Math.abs(c.x - fx) < 2 && Math.abs(c.y - fy) < 2) { hit = Object.assign({}, c.s, { x: c.x, y: c.y }); break; }
  if (hit) {
    const k = hit.rare ? 'rare' : hit.type === 'dragon' ? 'dragon' : (hit.type in FOE_NAME ? hit.type : 'grunt');
    const n = hit.nemesis ? hit.nName : hit.rare ? (hit.name || 'Rare Beast') : hit.type === 'dragon' ? ((hit.skin && hit.skin.name) || 'The Dragon') : hit.elite && hit.eName ? hit.eName : FOE_NAME[k];
    return { k, n: fallTitle(n), e: hit };
  }
  for (const h of hazards) if (Math.hypot(h.x - fx, h.y - 30 - fy) < 4) return { k: 'spikes', n: 'Spike Trap', e: null };
  if (typeof rarePools !== 'undefined') for (const p of rarePools) if (Math.abs(p.x - fx) < 2 && Math.abs(p.y - fy) < 2) return { k: 'pool', n: 'Burning Pool', e: null };
  if (unblockable) return { k: 'blast', n: 'Blast', e: null };
  const dr = enemies.find(e => e.type === 'dragon');
  if (dr) return { k: 'dragon', n: fallTitle(dr.skin && dr.skin.name || 'The Dragon'), e: dr };
  return { k: 'other', n: 'Unknown Blow', e: null };
}
function fallTitle(s) { return String(s).toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()); }
function noteHurt(dmg, fx, fy, unblockable) {
  let b; try { b = blameHit(fx, fy, unblockable); } catch (err) { b = { k: 'other', n: 'Unknown Blow', e: null }; }
  hurtLog.push({ t: time, d: dmg, k: b.k, n: b.n, e: b.e });
  if (hurtLog.length > 60) hurtLog.shift();
}
function startFall() {
  const last = hurtLog[hurtLog.length - 1] || { k: 'other', n: 'Unknown Blow', d: 0, e: null };
  const recent = hurtLog.filter(h => time - h.t <= HURT_WIN), by = {};
  for (const h of recent) { const o = by[h.n] || (by[h.n] = { n: h.n, k: h.k, d: 0, hits: 0 }); o.d += h.d; o.hits++; }
  const rows = Object.values(by).sort((a, b) => b.d - a.d).slice(0, 4), total = recent.reduce((s, h) => s + h.d, 0);
  // lesson: the source that did the most harm, not merely the last tap
  const worst = rows[0] || last;
  const kx = last.e ? last.e.x : player.x - 60, ky = last.e ? last.e.y : player.y;
  fall = { t: 0, last, rows, total, worst, run: runId, side: player.x >= kx ? 1 : -1, kx, ky, killer: last.e, beats: 0, motes: [], shown: false };
  fallLast = typeof performance !== 'undefined' ? performance.now() : 0;
  try { fall.nem = typeof nemesisOnDeath === 'function' ? nemesisOnDeath(last) : ''; } catch (e) { fall.nem = ''; }
  renderFallRecap(); fallHud(true);
  const m = $('gameover-modal'); if (m && m.classList) m.classList.remove('fall-in');
}
function endFall() {
  if (!fall || fall.shown) return;
  fall.shown = true; fallHud(false);
  if (state !== 'gameover' || fall.run !== runId) return;
  const m = $('gameover-modal'); m.style.display = 'flex';
  if (m.classList) { m.classList.remove('fall-in'); void m.offsetWidth; m.classList.add('fall-in'); }
  if (m.scrollTop !== undefined) m.scrollTop = 0;
}
function renderFallRecap() {
  const box = $('go-fall'); if (!box || !fall) return;
  const L = fall.last, max = Math.max(1, ...fall.rows.map(r => r.d));
  const bars = fall.rows.map(r => `<div class="gf-row"><span class="gf-n">${r.n}${r.hits > 1 ? ` <i>×${r.hits}</i>` : ''}</span><span class="gf-bar"><b style="width:${Math.max(6, Math.round(r.d / max * 100))}%"></b></span><span class="gf-d">${r.d}</span></div>`).join('');
  box.innerHTML = `<div class="gf-head"><span class="gf-skull">☠</span><span><em>KILLING BLOW</em><strong>${L.n}</strong></span><span class="gf-dmg">${L.d}<i>DMG</i></span></div>`
    + (fall.rows.length > 1 ? `<div class="gf-cap">LAST ${HURT_WIN} SECONDS · ${fall.total} DAMAGE TAKEN</div>${bars}` : '')
    + (fall.nem ? `<div class="gf-nemline">${fall.nem}</div>` : '')
    + `<div class="gf-tip"><em>FIELD LESSON</em>${FALL_LESSON[fall.worst.k] || FALL_LESSON.other}</div>`;
}
function heartbeat(d, vol) { try { if (actx && !muted && typeof kick === 'function') { kick(actx.currentTime + d, vol, { f: 78, low: 34 }); kick(actx.currentTime + d + 0.2, vol * 0.7, { f: 70, low: 30 }); } } catch (e) {} }
function stepFall() {
  if (!fall) return 0;
  if (state !== 'gameover' || fall.run !== runId) { fall = null; fallHud(false); return 0; }
  const now = typeof performance !== 'undefined' ? performance.now() : fallLast + 16;
  const dt = Math.min(0.05, Math.max(0, (now - fallLast) / 1000)); fallLast = now;
  fall.t += dt;
  if (fall.beats === 0 && fall.t > 0.2) { fall.beats = 1; heartbeat(0, 0.5); }
  if (fall.beats === 1 && fall.t > 1.25) { fall.beats = 2; heartbeat(0, 0.3); }
  if (!fall.shown && fall.t >= FALL_T) endFall();
  if (fallTap && fall.t >= FALL_SKIP) endFall();
  fallTap = false;
  // the camera leans in on the fallen hero
  zoomKick = Math.max(zoomKick, 0.3 * easeFall(Math.min(1, fall.t / 1.5)));
  // embers rise through the stillness
  if (fall.motes.length < 70 && Math.random() < dt * 40) fall.motes.push({ x: Math.random() * W, y: H + 10, v: 30 + Math.random() * 60, s: 1 + Math.random() * 2.5, ph: Math.random() * 6 });
  if (!fall.shown) for (const m of fall.motes) { m.y -= m.v * dt; m.x += Math.sin((m.ph += dt * 2)) * 14 * dt; }
  fall.motes = fall.motes.filter(m => m.y > -10);
  return dt;
}
function fallHud(on) { try { const b = document.body; if (b && b.classList) b.classList[on ? 'add' : 'remove']('falling'); } catch (e) {} }
function easeFall(k) { return 1 - Math.pow(1 - k, 3); }
function toScreen(wx, wy) { const z = baseScale() * (1 + zoomKick); return [W / 2 + (wx - camCX()) * z, H / 2 + (wy - camCY()) * z, z]; }
function drawFall() {
  if (!fall) return;
  const t = fall.t, k = easeFall(Math.min(1, t / 1.2));
  ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  // drain the colour from the world
  ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = 0.9 * k; ctx.fillStyle = 'hsl(0,0%,50%)'; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  // a blood-dark vignette closing on the hero
  const [hx, hy] = toScreen(player.x, player.y - 20);
  const R = Math.max(W, H), vg = ctx.createRadialGradient(hx, hy, R * (0.42 - 0.24 * k), hx, hy, R * 0.85);
  vg.addColorStop(0, 'rgba(20,0,0,0)'); vg.addColorStop(0.55, `rgba(40,4,6,${0.55 * k})`); vg.addColorStop(1, `rgba(6,0,2,${0.92 * k})`);
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  // the killer is ringed in red and named
  if (fall.killer && t > 0.35 && !fall.shown) {
    const a = Math.min(1, (t - 0.35) / 0.4), [kx, ky, z] = toScreen(fall.killer.x, fall.killer.y), r = ((fall.killer.r || 24) + 16) * z;
    if (kx > -60 && kx < W + 60 && ky > -60 && ky < H + 60) {
      ctx.globalAlpha = a; ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = 2.5; ctx.setLineDash([7, 6]); ctx.lineDashOffset = -t * 30;
      ctx.beginPath(); ctx.ellipse(kx, ky, r, r * 0.55, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.font = '700 13px Georgia,serif'; ctx.textAlign = 'center';
      const lbl = fall.last.n.toUpperCase(), tw = ctx.measureText(lbl).width + 18, ly = ky - r * 0.55 - 70 * z;
      ctx.fillStyle = 'rgba(30,4,6,.85)'; ctx.fillRect(kx - tw / 2, ly - 15, tw, 22); ctx.fillStyle = '#ff3b30'; ctx.fillRect(kx - tw / 2, ly - 15, tw, 2);
      ctx.fillStyle = '#ffd6cf'; ctx.fillText(lbl, kx, ly + 1);
    }
  }
  // embers
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter';
  if (!fall.shown) for (const m of fall.motes) { ctx.fillStyle = m.s > 2.6 ? '#ffd43b' : '#ff7a2a'; ctx.globalAlpha = Math.min(1, (H - m.y) / 120) * 0.8; ctx.fillRect(m.x, m.y, m.s, m.s); }
  ctx.globalCompositeOperation = 'source-over';
  // letterbox
  const bar = Math.round(H * 0.11 * k); ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, bar); ctx.fillRect(0, H - bar, W, bar);
  // the words (gone once the game-over screen is up)
  if (t > 0.7 && !fall.shown) {
    const a = Math.min(1, (t - 0.7) / 0.5), big = Math.max(26, Math.min(64, W * 0.075)), cy = H * 0.36;
    ctx.globalAlpha = a; ctx.textAlign = 'center';
    ctx.font = `700 ${big}px Georgia,serif`; ctx.shadowColor = 'rgba(255,40,20,.6)'; ctx.shadowBlur = 24;
    ctx.fillStyle = '#f3e6d0'; ctx.fillText('YOU HAVE FALLEN', W / 2, cy + (1 - a) * 12);
    ctx.shadowBlur = 0;
    if (t > 1.15) {
      const b = Math.min(1, (t - 1.15) / 0.4); ctx.globalAlpha = b;
      ctx.font = `italic ${Math.max(15, Math.round(big * 0.36))}px Georgia,serif`; ctx.fillStyle = "#ff9a8a"; ctx.shadowColor = "rgba(0,0,0,.9)"; ctx.shadowBlur = 8;
      ctx.fillText(`slain by ${fall.last.n} · wave ${wave}`, W / 2, cy + Math.max(30, big * 0.62)); ctx.shadowBlur = 0;
    }
    if (t > 1.5) { ctx.globalAlpha = 0.45 + 0.3 * Math.sin(t * 4); ctx.font = '600 11px Georgia,serif'; ctx.fillStyle = '#c9b79c'; ctx.fillText('TAP TO CONTINUE', W / 2, H - bar - 16); }
  }
  ctx.restore();
}
// the hero topples away from the killing blow, over a spreading stain
drawRider = (function (orig) {
  return function (ent) {
    if (!fall || ent !== player || state !== 'gameover') return orig(ent);
    const fk = easeFall(Math.min(1, fall.t / 0.7)), side = fall.side, pool = easeFall(Math.min(1, fall.t / 2.2));
    ctx.save(); ctx.fillStyle = 'rgba(90,6,10,0.75)'; ctx.beginPath(); ctx.ellipse(ent.x + side * 26 * fk, ent.y + 4, 8 + 30 * pool, 4 + 12 * pool, 0, 0, TAU); ctx.fill(); ctx.restore();
    ctx.save(); ctx.translate(ent.x, ent.y); ctx.rotate(side * fk * 1.42); ctx.scale(1, 1 - fk * 0.1); ctx.translate(-ent.x, -ent.y);
    orig(Object.assign({}, ent, { hitFlash: 0, invuln: 0 })); ctx.restore();
  };
})(drawRider);
render = (function (orig) { return function () { orig(); if (fall) { stepFall(); try { drawFall(); } catch (e) {} } }; })(render);
(function () {
  if (typeof window === 'undefined' || !window.addEventListener) return;
  window.addEventListener('pointerdown', () => { if (fallOn()) fallTap = true; }, true);
})();
