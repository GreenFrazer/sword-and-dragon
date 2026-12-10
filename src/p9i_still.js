// ======================= STILL FRAMES: no world behind a full-screen page =======================
// Every page of the game (the war tent, the blessing, both merchants, the relic card, keys, the game
// over screen) is a full-screen .modal, 86-96% opaque with a backdrop blur. Behind it the world is
// frozen, yet it was drawn from scratch every frame: every figure, the lighting, five post passes and
// then the blur over all of it again, sixty times a second, for a picture nobody can make out. On a
// phone that is the heat and battery of a fight spent on a menu, and it makes the pages scroll badly.
// Now the first frame behind a page is drawn as usual and kept (in the post passes' shared scratch,
// `postGrab()`, which nothing else uses while the world is still); after that only what moves on the
// page is drawn: the heroes on the counters (heroPortrait() borrows the game canvas's top-left corner,
// which is put back from the kept frame) and the Last Stand replay. The canvas is left alone, so the
// browser keeps its blur too. A resize, leaving the page or photo mode draws the world again.
const STILL_PAGES = ['pause-modal', 'upgrade-modal', 'merchant-modal', 'pit-shop', 'relic-modal', 'gameover-modal', 'keys-modal'];
const LAND_SLICE = 4; // ms a frame given to baking the next wave's land behind a page
var still = { on: false, w: 0, h: 0, rw: 0, rh: 0, frames: 0 };
function stillPage() {
  for (const id of STILL_PAGES) { const el = $(id); if (el && el.style && el.style.display && el.style.display !== 'none') return true; }
  return false;
}
function stillWanted() {
  if (state === 'play' || state === 'title' || !canvas || !canvas.width) return false;
  if (typeof photoOn !== 'undefined' && photoOn) return false; // photo mode is the world, on show
  if (typeof fall !== 'undefined' && fall && !fall.shown) return false; // the fall is still playing out
  if (typeof relicFx !== 'undefined' && relicFx && !relicFx.shown) return false; // the relic's rising is drawn in render() and opens its card
  return stillPage();
}
// the corner each portrait borrows: recorded so it can be put back
heroPortrait = (function (orig) {
  return function (mc) {
    if (still.on && mc) { still.rw = Math.max(still.rw, mc.width | 0); still.rh = Math.max(still.rh, mc.height | 0); }
    return orig.apply(this, arguments);
  };
})(heroPortrait);
render = (function (orig) {
  return function () {
    if (!stillWanted()) { still.on = false; return orig.apply(this, arguments); }
    if (!still.on || canvas.width !== still.w || canvas.height !== still.h) {
      still.on = false;
      const r = orig.apply(this, arguments);
      if (postGrab()) { still.on = true; still.w = canvas.width; still.h = canvas.height; still.frames = 0; }
      return r;
    }
    still.frames++;
    if (typeof landAhead === 'function') try { landAhead(LAND_SLICE); } catch (e) {} // the next land, baked while the world is still
    still.rw = 0; still.rh = 0;
    try { counterDraw(1 / 60); } catch (e) {}
    if (still.rw && still.rh && postCv) {
      const w = Math.min(still.rw, canvas.width), h = Math.min(still.rh, canvas.height);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, w, h); ctx.drawImage(postCv, 0, 0, w, h, 0, 0, w, h);
      ctx.restore();
    }
    if (typeof rpDraw === 'function' && typeof rp !== 'undefined') {
      const now = time, dt = Math.max(0, Math.min(0.1, now - (rp.last || now))); rp.last = now;
      try { rpDraw(dt); } catch (e) {}
    }
  };
})(render);
// on the title the first wave's land is baked in the same small slices, so BEGIN starts at once
tbDraw = (function (orig) { return function (dt) { orig.apply(this, arguments); if (typeof landAhead === 'function') try { landAhead(LAND_SLICE); } catch (e) {} }; })(tbDraw);
