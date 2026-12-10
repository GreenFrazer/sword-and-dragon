
// ======================= THE WATCHING FOLK (Crowd Favour in the hunt) =======================
// The Pit's Crowd Favour engine (end of p8l_pit.js) brought to the hunt. The audience is whoever is alive to watch: the
// villagers of standing towns on village waves, the camp folk on the others (`cheerFolk()`). No folk, no meter (trials,
// a burnt-out village). Skill fills `pitFav` exactly as in the Pit; at full the folk throw their thanks: coins and, when the
// hero is hurt, a draught, from the hands of the villagers themselves (`favourSeat()` picks one). The more of them you kept
// alive, the more they throw (`cheerCount()`). They hop and cheer as the meter rises (wrapped `drawVillager()`), and the
// ribbon reads VILLAGE or CAMP. The Pit is untouched: every branch here is `!pitRun`.
const CHEER_VAL = 6, CHEER_MIN = 3, CHEER_MAX = 9;
var cheerThanks = 0; // fills this run (for tests and the ballad's curious)
function cheerFolk() {
  if (pitRun || state !== 'play' && state !== 'paused') return [];
  if (typeof trial !== 'undefined' && trial) return [];
  if (village && village.towns) { const out = []; for (const t of village.towns) if (!t.lost) for (const v of t.villagers) out.push(v); return out; }
  if (camp && camp.workers) return camp.workers;
  return [];
}
function cheerOn() { return pitRun || cheerFolk().length > 0; }
function cheerWho() { return village ? 'VILLAGE' : 'CAMP'; }
function cheerCount() { return Math.max(CHEER_MIN, Math.min(CHEER_MAX, 2 + Math.ceil(cheerFolk().length / 2) + Math.floor(wave / 6))); }

// the engine, opened to the hunt (later declarations replace the Pit's)
function favourAdd(n) { if (state !== 'play' || !cheerOn()) return; favIdle = 0; pitFav = Math.min(FAV_MAX, pitFav + n); if (pitFav >= FAV_MAX) favourGifts(pitRun ? 0 : cheerCount()); }
function favourSeat(x, y) {
  if (pitRun) { let best = null, bd = 1e9; for (let i = 0; i < pitFans.length; i += 3) { const f = pitFans[i], d = Math.hypot(f.x - x, f.y - y) + Math.random() * 260; if (d < bd) { bd = d; best = f; } } return best || { x: WORLD_W / 2, y: 20 }; }
  const folk = cheerFolk(); if (!folk.length) return { x: x, y: Math.max(20, y - 400) };
  const v = folk[Math.floor(Math.random() * folk.length)]; v._throwT = 0.5; return { x: v.x, y: v.y - 22 };
}
favourGifts = (function (orig) {
  return function (n, cx, cy) {
    if (pitRun) return orig.apply(this, arguments);
    const before = gifts.length, w = wave; orig.call(this, n || cheerCount(), cx, cy);
    for (let i = before; i < gifts.length; i++) if (gifts[i].kind === 'coin') gifts[i].val = CHEER_VAL + 2 * w; // the hunt pays a little less than the arena
    cheerThanks++; floatTexts.length && (floatTexts[floatTexts.length - 1].text = 'THE ' + cheerWho() + ' THROWS ITS THANKS!');
  };
})(favourGifts);

// what earns favour in the hunt (the Pit's own wrappers already cover parries and shield blocks, now open to the hunt)
killEnemy = (function (orig) { return function (e) { const r = orig.apply(this, arguments); if (!pitRun && e && !e.ghost) favourAdd(e.type === 'dragon' ? 40 : e.rare || e.nemesis ? 25 : e.elite ? 8 : 3 + Math.min(8, combo * 0.5)); return r; }; })(killEnemy);
damagePlayer = (function (orig) { return function () { const h = player.hp, r = orig.apply(this, arguments); if (!pitRun && player.hp < h) favourBreak(); return r; }; })(damagePlayer);
stepSimulation = (function (orig) {
  return function (dt) {
    const r = orig.apply(this, arguments);
    if (!pitRun && state === 'play') {
      stepGifts(dt); favIdle += dt;
      if (!cheerOn()) pitFav = Math.max(0, pitFav - 30 * dt);
      else if (favIdle > FAV_IDLE && pitFav > 0) pitFav = Math.max(0, pitFav - FAV_DECAY * dt);
    }
    return r;
  };
})(stepSimulation);
startWave = (function (orig) { return function () { if (!pitRun) { gifts = []; pitFav *= 0.5; } return orig.apply(this, arguments); }; })(startWave);
resetGame = (function (orig) { return function () { cheerThanks = 0; return orig.apply(this, arguments); }; })(resetGame);
worldDraw.push(function () { return !pitRun && gifts.length ? [{ y: 99999, f: drawGifts }] : []; });

// the folk cheer: a hop that quickens with the meter, arms of light at a roar, a fling when they throw
drawVillager = (function (orig) {
  return function (v) {
    if (pitRun || !v || v.scared || v.moving || pitFav < 25 || cheerFolk().indexOf(v) < 0) {
      if (v && v._throwT > 0) v._throwT = Math.max(0, v._throwT - 1 / 60);
      return orig.apply(this, arguments);
    }
    const k = pitFav / FAV_MAX, now = performance.now() / 1000, ph = (v.ph || 0) * 1.7;
    const hop = Math.max(0, Math.sin(now * (5 + k * 6) + ph)) * (2 + k * 5) + (v._throwT > 0 ? 6 * v._throwT : 0);
    if (v._throwT > 0) v._throwT = Math.max(0, v._throwT - 1 / 60);
    ctx.save(); ctx.translate(0, -hop); orig.apply(this, arguments); ctx.restore();
    if (k >= 0.5) { // raised hands: two little bright strokes above the shoulders
      const a = Math.min(1, (k - 0.5) * 3), sw = Math.sin(now * 9 + ph) * 3;
      ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = '#ffe8a3'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(v.x - 5, v.y - 20 - hop); ctx.lineTo(v.x - 9 + sw, v.y - 30 - hop); ctx.moveTo(v.x + 5, v.y - 20 - hop); ctx.lineTo(v.x + 9 - sw, v.y - 30 - hop); ctx.stroke();
      if (k >= 0.75 && Math.sin(now * 3 + ph) > 0.6) { ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 11px Georgia,serif'; ctx.textAlign = 'center'; ctx.fillText('HUZZAH', v.x, v.y - 38 - hop); }
      ctx.restore();
    }
  };
})(drawVillager);

// the hunt's top centre is busy (quest tracker, boss and rare nameplates): the ribbon sits under whichever is lowest
function cheerDodge(el) {
  if (typeof document === 'undefined' || !el.getBoundingClientRect) return;
  if (document.body && document.body.classList && document.body.classList.contains && document.body.classList.contains('rib')) return; // hidden under the ribbon
  let low = 0;
  for (const id of ['boss-hud', 'quest-hud']) {
    const q = $(id); if (!q || !q.getBoundingClientRect) continue;
    const r = q.getBoundingClientRect(); if (r.height > 0 && r.top < 200 && r.left < innerWidth / 2 + 120 && r.right > innerWidth / 2 - 120) low = Math.max(low, r.bottom);
  }
  const top = low ? Math.round(low + 6) + 'px' : '';
  if (el._top !== top) { el.style.top = top; el._top = top; }
}
// the ribbon: the Pit's chip, named for whoever is watching
updateHUD = (function (orig) {
  return function () {
    orig.apply(this, arguments);
    if (pitRun) return;
    const el = favEnsure(); if (!el) return;
    const on = (state === 'play' || state === 'paused') && cheerOn();
    const t = on ? favTier() : null;
    // on a phone the half-width ribbon shows just the mood; the meter width used to sit inside this comment and never moved
    favPaint(el, on, on && (typeof innerWidth !== 'undefined' && innerWidth < 720 ? '' : cheerWho() + ' · ') + t.n, pitFav, on && t.c); if (!on) return;
    cheerDodge(el);
    if (t.n !== el._tier) { if (el._tier && el.classList) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } el._tier = t.n; }
  };
})(updateHUD);
