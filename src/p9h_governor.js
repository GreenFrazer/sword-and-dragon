// ======================= THE FRAME GOVERNOR (adaptive quality) =======================
// The game draws every frame at up to 2× pixel density and then runs up to five full-screen
// post passes (lens split, heat haze, refraction, bloom, tilt-shift). A desktop shrugs that off;
// an older iPhone does not, and the fight stutters exactly when the screen is busiest. The
// governor watches the real frame interval while playing and steps quality down one rung at a
// time when frames run long, and back up after a long smooth stretch. It never fights a display
// cap: a step that does not shorten the frame (Low Power Mode's 30 fps, a 30 Hz screen) is undone.
// A step up that brings the stutter back bans that rung for the session. The rung reached is
// remembered per device (localStorage 'swordDragonGov'), so the next session starts there.
// Pause → QUALITY cycles AUTO / HIGH / LOW. Everything here is canvas-only and local.
const GOV_LV = [
  //  name     pixel density  passes                                         bloom (0 off, n = refresh every n frames)
  { n: 'HIGH', dpr: 2, haze: 1, refract: 1, lens: 1, tilt: 1, bloom: 1 },
  { n: 'FINE', dpr: 2, haze: 0, refract: 0, lens: 1, tilt: 1, bloom: 1 },
  { n: 'SWIFT', dpr: 2, haze: 0, refract: 0, lens: 0, tilt: 0, bloom: 2 },
  { n: 'LEAN', dpr: 1.5, haze: 0, refract: 0, lens: 0, tilt: 0, bloom: 2 },
  { n: 'LOW', dpr: 1, haze: 0, refract: 0, lens: 0, tilt: 0, bloom: 0 },
];
const GOV_MISS = 25, GOV_KEY = 'swordDragonGov', GOV_WIN = 1.5, GOV_SLOW = 20.5, GOV_FAST = 17.5, GOV_UP_AFTER = 6, GOV_RELAPSE = 12;
var gov = null; // { mode, lv, ceil, win[], sum, slowN, fastN, last, upAt, prevM, check, hold, log }
function govInit() {
  if (gov) return gov;
  let saved = null;
  try { if (typeof localStorage !== 'undefined' && typeof storageOK !== 'undefined' && storageOK) saved = JSON.parse(localStorage.getItem(GOV_KEY) || 'null'); } catch (e) {}
  const mode = saved && (saved.mode === 'high' || saved.mode === 'low') ? saved.mode : 'auto';
  const lv = saved && saved.lv >= 0 && saved.lv < GOV_LV.length ? saved.lv | 0 : 0;
  gov = { mode, lv: mode === 'high' ? 0 : mode === 'low' ? GOV_LV.length - 1 : lv, ceil: 0, t: 0, n: 0, sum: 0, slowN: 0, fastN: 0, last: 0, upAt: -1, check: null, hold: 0, log: [] };
  return gov;
}
function govSave() {
  try { if (typeof localStorage !== 'undefined' && typeof storageOK !== 'undefined' && storageOK) localStorage.setItem(GOV_KEY, JSON.stringify({ mode: gov.mode, lv: gov.lv })); } catch (e) {}
}
function govLevel() { return GOV_LV[(gov || govInit()).lv]; }
function govOn(fx) { return !!govLevel()[fx]; }
function govDpr() { return gov ? GOV_LV[gov.lv].dpr : 2; } // before start-up finishes: the old cap

// The canvas size follows the rung. A later declaration replaces p1_core's (the resize listener
// is bound to this one through hoisting), so every caller gets the capped density.
function resizeCanvas() {
  DPR = Math.min(govDpr(), window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  vig = document.createElement('canvas');
  vig.width = Math.max(2, Math.round(W / 3)); vig.height = Math.max(2, Math.round(H / 3));
  const g = vig.getContext('2d');
  if (g) {
    const gr = g.createRadialGradient(vig.width / 2, vig.height / 2, Math.min(vig.width, vig.height) * 0.38,
      vig.width / 2, vig.height / 2, Math.hypot(vig.width, vig.height) * 0.55);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(0,0,0,0.6)');
    g.fillStyle = gr; g.fillRect(0, 0, vig.width, vig.height);
  }
  fxDirty = true;
}

// Bloom (replaces p6_fx's; every wrapper above still runs round it): on lighter rungs the
// downsampled glow is refreshed every other frame and only composited in between, which halves
// the full-frame read; on LOW it is skipped.
var bloomTick = 0;
function bloomPass() {
  if (!bloomCv || !canvas.width || !canvas.height || !bloomCv.width || !bloomCv.height) return; // a zero-size canvas (mid-resize) would throw and stop the loop
  const every = govLevel().bloom; if (!every) return;
  if (++bloomTick >= every) {
    bloomTick = 0;
    bloomCtx.globalCompositeOperation = 'copy'; bloomCtx.filter = 'contrast(1.7) brightness(0.9) saturate(1.25)';
    bloomCtx.drawImage(canvas, 0, 0, bloomCv.width, bloomCv.height); bloomCtx.filter = 'none';
  }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.34; ctx.imageSmoothingEnabled = true;
  ctx.drawImage(bloomCv, 0, 0, canvas.width, canvas.height); ctx.restore();
}
// The other passes are looked up by name from their bloomPass wrappers, so gating the names gates them.
hazePass = (function (orig) { return function () { if (govOn('haze')) return orig.apply(this, arguments); }; })(hazePass);
refractPass = (function (orig) { return function () { if (govOn('refract')) return orig.apply(this, arguments); }; })(refractPass);
abPass = (function (orig) { return function () { if (govOn('lens')) return orig.apply(this, arguments); }; })(abPass);
tiltPass = (function (orig) { return function () { if (govOn('tilt')) return orig.apply(this, arguments); }; })(tiltPass);

function govSet(lv, why) {
  lv = Math.max(0, Math.min(GOV_LV.length - 1, lv));
  if (lv === gov.lv) return;
  const dprWas = govDpr();
  gov.log.push({ t: +gov.t.toFixed(1), from: gov.lv, to: lv, why });
  if (gov.log.length > 40) gov.log.shift();
  gov.lv = lv; gov.n = 0; gov.sum = 0; gov.slowN = 0; gov.fastN = 0; gov.hold = 1; // let the next window settle
  if (govDpr() !== dprWas) { try { window.dispatchEvent(new Event('resize')); } catch (e) { resizeCanvas(); } }
  govSave(); govBtnSync();
}
// One measured window: mean frame interval m (ms).
function govJudge(m) {
  if (gov.hold > 0) { gov.hold--; return; }
  if (gov.check) { // the last step down: did it shorten the frame at all?
    const c = gov.check; gov.check = null;
    if (m > c.m * 0.95 && m > GOV_SLOW) { gov.ceil = Math.max(gov.ceil, c.from); govSet(c.from, 'cap'); gov.capT = gov.t; return; } // a display cap, not load: undo it
  }
  if (m > GOV_SLOW) {
    gov.fastN = 0;
    if (++gov.slowN >= 2 && gov.lv < GOV_LV.length - 1 && !(gov.capT != null && gov.t - gov.capT < 30)) {
      if (gov.upAt >= 0 && gov.t - gov.upAt < GOV_RELAPSE) gov.ceil = Math.max(gov.ceil, gov.lv + 1); // that rung was too much: stay off it
      gov.upAt = -1;
      const from = gov.lv; govSet(gov.lv + 1, 'slow ' + m.toFixed(1)); gov.check = { from, m };
    }
  } else if (m < GOV_FAST) {
    gov.slowN = 0;
    if (++gov.fastN >= GOV_UP_AFTER && gov.lv > gov.ceil) { govSet(gov.lv - 1, 'smooth ' + m.toFixed(1)); gov.upAt = gov.t; }
  } else { gov.slowN = 0; gov.fastN = 0; }
}
// Fed from the loop with the real interval since the last frame.
function govFrame(ms) {
  govInit();
  if (gov.mode !== 'auto' || state !== 'play') return;
  if (typeof gpu !== 'undefined' && gpu.trial) return; // the GPU's path trial is timing this rung: hold it still
  if (typeof document !== 'undefined' && document.visibilityState && document.visibilityState !== 'visible') return;
  if (!(ms > 3 && ms < 120)) return; // hitches, tab switches and the first frame say nothing about load
  gov.t += ms / 1000; gov.sum += ms; gov.n++; if (ms > GOV_MISS) gov.miss = (gov.miss || 0) + 1;
  // A window is judged by its mean interval stretched by the share of missed frames: Chrome on a Mac held
  // a 17 ms median at HIGH while 44% of frames took 33 ms, a stutter the plain mean (24) barely showed.
  if (gov.sum >= GOV_WIN * 1000) { const m = gov.sum / gov.n * (1 + (gov.miss || 0) / gov.n); gov.sum = 0; gov.n = 0; gov.miss = 0; govJudge(m); }
}
update = (function (orig) {
  var prev = 0;
  return function (now) {
    if (prev && typeof now === 'number') { try { govFrame(now - prev); } catch (e) {} }
    if (typeof now === 'number') prev = now;
    return orig.apply(this, arguments);
  };
})(update);

// Pause → QUALITY: AUTO (shows the rung it chose) → HIGH → LOW.
function govBtnSync() {
  const b = typeof $ === 'function' ? $('gfx-btn') : null; if (!b || !gov) return;
  b.textContent = gov.mode === 'auto' ? '⚙ QUALITY · AUTO (' + GOV_LV[gov.lv].n + ')' : gov.mode === 'high' ? '⚙ QUALITY · HIGH' : '⚙ QUALITY · LOW';
}
function govCycle() {
  govInit();
  const next = gov.mode === 'auto' ? 'high' : gov.mode === 'high' ? 'low' : 'auto';
  gov.mode = next; gov.ceil = 0; gov.check = null; gov.upAt = -1; gov.capT = null;
  govSet(next === 'low' ? GOV_LV.length - 1 : 0, 'player ' + next); // AUTO starts from the top and finds its rung again
  govSave(); govBtnSync();
  if (typeof uiTone === 'function') uiTone(next === 'low' ? 420 : 640);
}
togglePause = (function (orig) { return function () { const r = orig.apply(this, arguments); try { govInit(); govBtnSync(); } catch (e) {} return r; }; })(togglePause);
(function () {
  govInit();
  if (govDpr() < 2) resizeCanvas(); // a device that settled lower last time starts there
  const b = typeof $ === 'function' ? $('gfx-btn') : null;
  if (b) b.onclick = govCycle;
  govBtnSync();
})();
