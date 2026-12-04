// ======================= TILT-SHIFT FOCUS =======================
// The hunt becomes a lit miniature: the top and bottom of the frame fall out of focus (a soft,
// two-stage downsample blur, no canvas filter so it works on iPhone), and the pull widens as the
// hero nears death, narrowing the world to the fight. Canvas-only; meta.tilt === false turns it off.
var tiltA = null, tiltB = null, tiltTop = null, tiltBot = null, tiltMix = 0;
function tiltBand(cv, w, h) { if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } }
function tiltPass() {
  if (!canvas || !canvas.width || !canvas.height || state === 'title' || (typeof meta !== 'undefined' && meta && meta.tilt === false)) return;
  if (!tiltA) { tiltA = document.createElement('canvas'); tiltB = document.createElement('canvas'); tiltTop = document.createElement('canvas'); tiltBot = document.createElement('canvas'); }
  const low = player.maxHp ? Math.max(0, Math.min(1, (0.45 - player.hp / player.maxHp) / 0.3)) : 0;
  tiltMix += ((state === 'play' || state === 'paused' ? 1 : 0.6) - tiltMix) * 0.1;
  const cw = canvas.width, ch = canvas.height, bandF = (0.17 + 0.07 * low) * tiltMix, bh = Math.round(ch * bandF);
  if (bh < 8) return;
  const ax = tiltA.getContext('2d'), bx = tiltB.getContext('2d');
  tiltBand(tiltA, Math.max(2, cw >> 2), Math.max(2, ch >> 2)); tiltBand(tiltB, Math.max(2, cw >> 4), Math.max(2, ch >> 4));
  ax.imageSmoothingEnabled = bx.imageSmoothingEnabled = true;
  ax.drawImage(canvas, 0, 0, tiltA.width, tiltA.height); bx.drawImage(tiltA, 0, 0, tiltB.width, tiltB.height); ax.drawImage(tiltB, 0, 0, tiltA.width, tiltA.height);
  const str = 0.9 + 0.1 * low;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true;
  for (let side = 0; side < 2; side++) {
    const cv = side ? tiltBot : tiltTop, c = cv.getContext('2d'), y0 = side ? ch - bh : 0, sy = y0 / ch * tiltA.height, sh = bh / ch * tiltA.height;
    tiltBand(cv, cw, bh);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, cw, bh);
    c.drawImage(tiltA, 0, sy, tiltA.width, sh, 0, 0, cw, bh);
    c.globalCompositeOperation = 'destination-in';
    const g = c.createLinearGradient(0, 0, 0, bh); // opaque at the frame edge, clear toward the middle
    g.addColorStop(side ? 1 : 0, 'rgba(0,0,0,' + str + ')'); g.addColorStop(side ? 0.55 : 0.45, 'rgba(0,0,0,0.55)'); g.addColorStop(side ? 0 : 1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, cw, bh);
    ctx.drawImage(cv, 0, y0);
  }
  ctx.restore();
}
bloomPass = (function (orig) { return function () { const r = orig.apply(this, arguments); try { tiltPass(); } catch (e) {} return r; }; })(bloomPass);
