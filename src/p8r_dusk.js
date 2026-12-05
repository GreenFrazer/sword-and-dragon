
// ======================= DAWN, DUSK AND NIGHT (the day turns with the dragon cycle) =======================
// Every three waves is one day: the first wave is MORNING (warm low sun from the top left), the village wave falls at DUSK
// (amber sky, violet shadows, every window lit) and the dragon comes at NIGHT (cool moonlight, the wyrm's fire and the
// campfires the only warmth). The next wave is dawn again. `todFor(w)` picks the phase (the Pit always fights by day);
// `todNow` eases towards it over `TOD_EASE` seconds from each wave start, so the light visibly turns as the banner unfurls.
// Hooks: the wrapped `darkLevel()` deepens the dark, the wrapped `lightingPass()` tints the darkness, the wrapped
// `colorGrade()` lays the sky's colour over the frame, and the wrapped `ambOneShot()` brings the crickets out at night.
// `meta.daycycle === false` turns it off.
const TOD_EASE = 3.5;
const TOD_DARK = [-0.05, 0.1, 0.28];           // added to darkLevel() by phase
const TOD_NIGHTCOL = [null, [74, 30, 52], [6, 14, 46]]; // what the darkness is made of at dusk and at night
const TOD_NAMES = ['MORNING', 'DUSK', 'NIGHT'];
var todNow = 0, todGoal = 0;
function todOn() { return !(typeof meta !== 'undefined' && meta && meta.daycycle === false); }
function todFor(w) {
  if (typeof pitRun !== 'undefined' && pitRun) return 0;
  return ((Math.max(1, w | 0) - 1) % 3 + 3) % 3;
}
function todW(i) { return Math.max(0, 1 - Math.abs(todNow - i)); } // how much of phase i is in the sky now
function todStep(dt) {
  const d = todGoal - todNow; if (!d) return;
  const s = dt * 2 / TOD_EASE; todNow = Math.abs(d) <= s ? todGoal : todNow + Math.sign(d) * s;
}
startWave = (function (orig) {
  return function (w) {
    const r = orig.apply(this, arguments);
    todGoal = todOn() ? todFor(w != null ? w : wave) : 0;
    if ((w != null ? w : wave) <= 1) todNow = todGoal; // a new hunt starts in the morning light, no fade
    return r;
  };
})(startWave);
resetGame = (function (orig) { return function () { todNow = 0; todGoal = 0; return orig.apply(this, arguments); }; })(resetGame);
updateFx = (function (orig) { return function (dt) { const r = orig.apply(this, arguments); if (state === 'play' || state === 'paused' || state === 'gameover') todStep(dt || 0); return r; }; })(updateFx);

darkLevel = (function (orig) {
  return function () {
    const d = orig.apply(this, arguments);
    if (bloodMoon || state === 'title' || !todOn()) return d;
    const add = TOD_DARK[0] * todW(0) + TOD_DARK[1] * todW(1) + TOD_DARK[2] * todW(2);
    return Math.max(0, Math.min(0.78, d + add - (lightFlash || 0) * 0.3 * todW(2)));
  };
})(darkLevel);

lightingPass = (function (orig) {
  return function () {
    const b = Math.max(0, biomeIdx), base = NIGHT[b];
    if (bloodMoon || state === 'title' || !todOn() || todNow < 0.05 || !base) return orig.apply(this, arguments);
    const keep = base.slice(), wd = todW(1), wn = todW(2);
    for (let i = 0; i < 3; i++) base[i] = Math.round(keep[i] * (1 - wd - wn) + TOD_NIGHTCOL[1][i] * wd + TOD_NIGHTCOL[2][i] * wn);
    try { return orig.apply(this, arguments); } finally { for (let i = 0; i < 3; i++) base[i] = keep[i]; }
  };
})(lightingPass);

colorGrade = (function (orig) {
  return function () {
    orig.apply(this, arguments);
    if (state === 'title' || !todOn() || bloodMoon || !W || !H) return;
    const wm = todW(0), wd = todW(1), wn = todW(2);
    ctx.save();
    if (wm > 0.02) { // morning: a low gold sun from the top left
      ctx.globalCompositeOperation = 'soft-light';
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.hypot(W, H));
      g.addColorStop(0, `rgba(255,214,140,${0.45 * wm})`); g.addColorStop(0.6, `rgba(255,236,200,${0.12 * wm})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    if (wd > 0.02) { // dusk: amber sky at the top, violet shadow below, a horizon glow
      ctx.globalCompositeOperation = 'overlay';
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, `rgba(255,110,50,${0.3 * wd})`); g.addColorStop(0.55, `rgba(200,84,96,${0.16 * wd})`); g.addColorStop(1, `rgba(80,40,140,${0.36 * wd})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'screen';
      const h = ctx.createLinearGradient(0, 0, 0, H * 0.45);
      h.addColorStop(0, `rgba(255,140,70,${0.09 * wd})`); h.addColorStop(1, 'rgba(255,150,70,0)');
      ctx.fillStyle = h; ctx.fillRect(0, 0, W, H * 0.45);
    }
    if (wn > 0.02) { // night: blue moonlight from the top right, colour drained
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = `rgba(92,112,176,${0.42 * wn})`; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'overlay';
      ctx.fillStyle = `rgba(36,64,150,${0.22 * wn})`; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over'; // the dark closes in from the edges of the hero's light
      const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.hypot(W, H) * 0.6);
      v.addColorStop(0, 'rgba(4,8,26,0)'); v.addColorStop(1, `rgba(4,8,26,${0.5 * wn})`);
      ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'screen';
      const m = ctx.createRadialGradient(W, 0, 0, W, 0, Math.hypot(W, H) * 0.8);
      m.addColorStop(0, `rgba(170,196,255,${0.12 * wn})`); m.addColorStop(1, 'rgba(170,196,255,0)');
      ctx.fillStyle = m; ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  };
})(colorGrade);

// the hour, named under the wave banner's subtitle for the first seconds of each wave
startWave = (function (orig) {
  return function () {
    const r = orig.apply(this, arguments);
    if (todOn() && !(typeof pitRun !== 'undefined' && pitRun) && typeof bannerSub === 'string') {
      const tag = todGoal === 2 ? '☾ NIGHTFALL' : todGoal === 1 ? '◐ DUSK' : '☀ MORNING';
      bannerSub = bannerSub ? bannerSub + ' · ' + tag : tag;
    }
    return r;
  };
})(startWave);

// crickets and owls come out after dark
ambOneShot = (function (orig) { return function (night) { return orig.call(this, night || (todOn() && todNow > 1.5)); }; })(ambOneShot);
