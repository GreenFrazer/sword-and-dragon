
// ======================= THE WYRM'S ARRIVAL (a named foe and a title card) =======================
// Each of the four wyrms is a character with a name and a title (`WYRM_LORE`, by skin index), and it remembers your line:
// `meta.wyrms[i] = {s, b}` counts how often an heir has slain it and how many heirs it has burned (from the wrapped
// `killEnemy()` and `startFall()`, never in the Pit). When it lands, the wrapped `spawnEnemy()` builds `arrival` (name, land,
// title, the record line) and sets `introT = ARR_T`; `drawIntro()` (redeclared, so it replaces p6_fx.js's red caption) lays a
// cinematic title card over the slowed world: gold-ruled letterbox, a fire rule sweeping out from the centre, the land in
// spaced capitals, the name burnt in from the left in the wyrm's own colour with a drum hit, its title, and what it has done
// to your line ("It has burned 2 of your line.", "Slain 3 times. It always returns.", or "Risen again" on a later cycle of
// the same run). Embers rise off the rule. `loadCode()` is wrapped to carry `wyrms` through `wyrmsClean()`.
const ARR_T = 3.4;
const WYRM_LORE = [
  { n: 'IGNAROTH', t: 'the Ash-Crowned' },
  { n: 'SORROWMAW', t: 'Bane of Harvests' },
  { n: 'GLACIARIS', t: 'the Frost Below' },
  { n: 'VOLGRATH', t: 'the Ember Titan' }
];
var arrival = null, arrSeen = [0, 0, 0, 0];
function wyrmsClean(v) {
  const n = x => Math.max(0, Math.min(9999, Math.floor(Number(x)) || 0));
  return [0, 1, 2, 3].map(i => { const o = Array.isArray(v) && v[i] || {}; return { s: n(o.s), b: n(o.b) }; });
}
function wyrmRec(i) { if (!meta.wyrms || meta.wyrms.length !== 4) meta.wyrms = wyrmsClean(meta.wyrms); return meta.wyrms[i]; }
function wyrmIdx(e) { const i = DRAGON_SKINS.indexOf(e && e.skin); return i < 0 ? Math.max(0, biomeIdx) % 4 : i; }
function wyrmRecLine(i) {
  const r = wyrmRec(i), runN = arrSeen[i];
  if (runN > 1) return { t: 'Risen again, and angrier.', c: '#ff8a5c' };
  if (r.s && r.b) return { t: `Slain ${r.s} time${r.s > 1 ? 's' : ''}. It has burned ${r.b} of your line.`, c: '#ffb38a' };
  if (r.s) return { t: `Slain ${r.s} time${r.s > 1 ? 's' : ''}. It always returns.`, c: '#ffd27a' };
  if (r.b) return { t: `It has burned ${r.b} of your line.`, c: '#ff6b5a' };
  return { t: 'No heir of your line has faced it.', c: '#e9dcc0' };
}
function wyrmFullName(e) { const l = WYRM_LORE[wyrmIdx(e)]; return l ? l.n.charAt(0) + l.n.slice(1).toLowerCase() + ', ' + l.t : ''; }

spawnEnemy = (function (orig) {
  return function (type) {
    const r = orig.apply(this, arguments);
    if (type === 'dragon') {
      const d = enemies[enemies.length - 1];
      if (d && d.type === 'dragon') {
        const i = wyrmIdx(d), l = WYRM_LORE[i]; arrSeen[i]++;
        d.wName = wyrmFullName(d);
        arrival = { i, name: l.n, title: l.t + ' · ' + fallTitle(d.skin.name), land: 'THE WYRM OF ' + String(biome && biome.name || 'THE WILDS').toUpperCase(),
          rec: wyrmRecLine(i), glow: d.skin.glow || '#ff7a2a', fire: (d.skin.fire && d.skin.fire[1]) || '#ffd43b', drum: false };
        introT = ARR_T;
      }
    }
    return r;
  };
})(spawnEnemy);
resetGame = (function (orig) { return function () { arrSeen = [0, 0, 0, 0]; arrival = null; return orig.apply(this, arguments); }; })(resetGame);
killEnemy = (function (orig) {
  return function (e) {
    const was = e && e.type === 'dragon' && enemies.indexOf(e) >= 0 && !pitRun;
    const r = orig.apply(this, arguments);
    if (was && enemies.indexOf(e) < 0) { wyrmRec(wyrmIdx(e)).s++; saveMeta(); }
    return r;
  };
})(killEnemy);
startFall = (function (orig) {
  return function () {
    const r = orig.apply(this, arguments);
    try {
      const k = fall && fall.killer, d = k && k.type === 'dragon' ? k : (curKind === 'boss' ? enemies.find(e => e.type === 'dragon' && !e.dead) : null);
      if (d && !pitRun && (k === d || /dragon|wyrm|fire|breath|flame|tail|sky/i.test(String(fall.last && fall.last.n)))) { wyrmRec(wyrmIdx(d)).b++; saveMeta(); }
    } catch (e) {}
    return r;
  };
})(startFall);
loadCode = (function (orig) {
  return function (str) {
    const ok = orig.apply(this, arguments); if (!ok) return ok;
    try { const o = JSON.parse(atob((str || '').trim())), m = o && o.m || {}; if ('wyrms' in m) { meta.wyrms = wyrmsClean(m.wyrms); saveMeta(); } } catch (e) {}
    return ok;
  };
})(loadCode);

// ---------- the title card ----------
function arrRnd(n) { const s = Math.sin(n * 91.7 + 17.3) * 43758.5453; return s - Math.floor(s); }
function arrSerif(w, px) { return `${w} ${Math.round(px)}px Cinzel, 'Trajan Pro', 'Palatino Linotype', Palatino, Georgia, serif`; }
function drawIntro() {
  if (introT <= 0) return;
  const T = ARR_T - introT, out = Math.min(1, introT / 0.5), a = arrival;
  const k = Math.max(0, Math.min(1, T / 0.35, introT / 0.45)), bar = H * 0.1 * k;
  ctx.save();
  ctx.fillStyle = '#050307'; ctx.fillRect(0, 0, W, bar); ctx.fillRect(0, H - bar, W, bar);
  if (bar > 2) { ctx.fillStyle = 'rgba(217,164,65,0.55)'; ctx.fillRect(0, bar - 1, W, 1); ctx.fillRect(0, H - bar, W, 1); }
  const b = enemies.find(e => e.type === 'dragon');
  if (!b || !a) { ctx.restore(); return; }
  const small = W < 900, cx = W / 2, cy = H * 0.43;
  const nameFz = Math.min(small ? 46 : 78, W / 8.5);
  // a dark band of smoke behind the words, lit from below in the wyrm's colour
  ctx.globalAlpha = 0.85 * out * Math.min(1, T / 0.4);
  const band = ctx.createLinearGradient(0, cy - nameFz * 1.6, 0, cy + nameFz * 1.3);
  band.addColorStop(0, 'rgba(5,3,7,0)'); band.addColorStop(0.35, 'rgba(5,3,7,0.72)'); band.addColorStop(0.75, 'rgba(5,3,7,0.72)'); band.addColorStop(1, 'rgba(5,3,7,0)');
  ctx.fillStyle = band; ctx.fillRect(0, cy - nameFz * 1.6, W, nameFz * 2.9);
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W * 0.45, 200));
  glow.addColorStop(0, cRgbA(a.glow, 0.28)); glow.addColorStop(1, cRgbA(a.glow, 0));
  ctx.fillStyle = glow; ctx.fillRect(0, cy - nameFz * 1.6, W, nameFz * 2.9);
  ctx.globalAlpha = 1;
  // the fire rule, sweeping out from the centre
  const ry = cy + nameFz * 0.42, rk = Math.max(0, Math.min(1, (T - 0.25) / 0.5)), rw = Math.min(W * 0.84, 720) * (1 - Math.pow(1 - rk, 3));
  if (rw > 1) {
    ctx.globalAlpha = out; ctx.globalCompositeOperation = 'lighter';
    const rg = ctx.createLinearGradient(cx - rw / 2, 0, cx + rw / 2, 0);
    rg.addColorStop(0, cRgbA(a.glow, 0)); rg.addColorStop(0.5, a.fire); rg.addColorStop(1, cRgbA(a.glow, 0));
    ctx.fillStyle = rg; ctx.fillRect(cx - rw / 2, ry - 1.5, rw, 3);
    ctx.globalAlpha = 0.35 * out; ctx.fillRect(cx - rw / 2, ry - 6, rw, 12);
    for (let i = 0; i < 46; i++) { // embers off the rule
      const life = (T * (0.5 + arrRnd(i) * 0.6) + arrRnd(i + 50)) % 1, ex = cx + (arrRnd(i + 7) - 0.5) * rw + Math.sin(T * 3 + i) * 6;
      const ey = ry - life * (nameFz * 1.5 + arrRnd(i + 3) * 40), er = 0.8 + arrRnd(i + 11) * 1.8;
      ctx.globalAlpha = out * (1 - life) * 0.9; ctx.fillStyle = i % 3 ? a.fire : a.glow;
      ctx.beginPath(); ctx.arc(ex, ey, er, 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  // the land, in spaced capitals
  const la = Math.max(0, Math.min(1, (T - 0.4) / 0.35)) * out;
  if (la > 0) {
    const fz = Math.max(10, Math.min(15, W / 48)); ctx.font = arrSerif(700, fz); ctx.globalAlpha = la; ctx.fillStyle = '#d9a441';
    const s = '— ' + a.land.split('').join(' ') + ' —'; ctx.fillText(s, cx, cy - nameFz * 0.95);
  }
  // the name, burnt in from the left
  const nk = Math.max(0, Math.min(1, (T - 0.6) / 0.55));
  if (nk > 0) {
    if (!a.drum) { a.drum = true; try { if (typeof actx !== 'undefined' && actx && !muted) { kick(actx.currentTime, 0.9, { f: 70, low: 26, len: 0.5 }); kick(actx.currentTime + 0.16, 0.6, { f: 60, low: 24, len: 0.45 }); } } catch (e) {} shake = Math.max(shake, 7); }
    let fz = nameFz; ctx.font = arrSerif(900, fz); const nm = a.name.split('').join(' ');
    let tw = ctx.measureText(nm).width; if (tw > W * 0.92) { fz *= W * 0.92 / tw; ctx.font = arrSerif(900, fz); tw = ctx.measureText(nm).width; }
    const sc = 1 + 0.08 * (1 - Math.min(1, (T - 0.6) / 0.9));
    ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc);
    const x0 = -tw / 2 - 10, edge = x0 + (tw + 20) * nk;
    ctx.beginPath(); ctx.rect(x0, -fz * 1.2, edge - x0, fz * 1.6); ctx.clip();
    ctx.globalAlpha = out;
    ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, fz / 9); ctx.strokeStyle = 'rgba(8,3,4,0.95)'; ctx.strokeText(nm, 0, 0);
    const ng = ctx.createLinearGradient(0, -fz * 0.85, 0, fz * 0.1);
    ng.addColorStop(0, '#fff7e0'); ng.addColorStop(0.45, a.fire); ng.addColorStop(1, a.glow);
    ctx.fillStyle = ng; ctx.shadowColor = a.glow; ctx.shadowBlur = 18 + 10 * Math.sin(T * 6); ctx.fillText(nm, 0, 0); ctx.shadowBlur = 0;
    if (nk < 1) { // the burning edge
      ctx.globalCompositeOperation = 'lighter'; const eg = ctx.createLinearGradient(edge - 40, 0, edge, 0);
      eg.addColorStop(0, cRgbA(a.fire, 0)); eg.addColorStop(1, cRgbA('#ffffff', 0.9)); ctx.fillStyle = eg; ctx.fillRect(edge - 40, -fz * 1.1, 40, fz * 1.4);
    }
    ctx.restore();
  }
  // its title and what it has done to your line
  const ta = Math.max(0, Math.min(1, (T - 1.1) / 0.4)) * out;
  if (ta > 0) {
    const fz = Math.max(12, Math.min(19, W / 38)); ctx.font = `italic ${Math.round(fz)}px Georgia, 'Times New Roman', serif`;
    ctx.globalAlpha = ta; ctx.fillStyle = '#f3e2b8'; ctx.fillText(a.title, cx, ry + fz * 1.45);
  }
  const ca = Math.max(0, Math.min(1, (T - 1.5) / 0.4)) * out;
  if (ca > 0) {
    const fz = Math.max(10, Math.min(14, W / 52)); ctx.font = arrSerif(700, fz);
    ctx.globalAlpha = ca; ctx.fillStyle = a.rec.c; ctx.fillText(a.rec.t.toUpperCase().split('').join(' '), cx, ry + fz * 1.6 + Math.max(12, Math.min(19, W / 38)) * 1.45 + 4);
  }
  ctx.restore(); ctx.globalAlpha = 1;
}
function cRgbA(hex, al) {
  const h = String(hex || '#ffffff').replace('#', ''), v = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h.slice(0, 6), 16) || 0;
  return `rgba(${v >> 16 & 255},${v >> 8 & 255},${v & 255},${al})`;
}
