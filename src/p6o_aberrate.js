// ======================= LENS SPLIT (chromatic aberration) =======================
// Hard moments tear the lens: red and cyan split radially from the centre of the frame on a
// wound, a roar or a heavy shake, and a faint pulse lingers when the hero is near death. The
// frame is split into a red copy and a cyan copy (multiply tints) and added back scaled apart.
var abT = 0, abR = null, abC = null;
function abAmount() {
  const sh = typeof shake === 'number' ? Math.min(1, shake / 28) : 0;
  const low = player.maxHp && state === 'play' ? Math.max(0, (0.3 - player.hp / player.maxHp) / 0.3) * (0.18 + 0.08 * Math.sin(time * 6)) : 0;
  return Math.max(abT, sh * 0.7, low);
}
damagePlayer = (function (orig) {
  return function (amount) {
    const hp0 = player.hp, r = orig.apply(this, arguments);
    if (player.hp < hp0 && player.maxHp) abT = Math.min(1, Math.max(abT, 0.4 + (hp0 - player.hp) / player.maxHp * 2.2));
    return r;
  };
})(damagePlayer);
updateFx = (function (orig) { return function (dt) { orig(dt); abT = Math.max(0, abT - dt * 2.2); }; })(updateFx);
function abPass() {
  if (!canvas || !canvas.width || state === 'title' || refReduced() || (typeof meta !== 'undefined' && meta && meta.lensSplit === false)) return;
  const a = abAmount(); if (a < 0.04) return;
  if (!abR) { abR = document.createElement('canvas'); abC = document.createElement('canvas'); }
  const w = canvas.width, h = canvas.height;
  for (const cv of [abR, abC]) if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const rc = abR.getContext('2d'), cc = abC.getContext('2d'); if (!rc || !cc) return;
  rc.globalCompositeOperation = 'copy'; rc.drawImage(canvas, 0, 0); rc.globalCompositeOperation = 'multiply'; rc.fillStyle = '#ff0000'; rc.fillRect(0, 0, w, h);
  cc.globalCompositeOperation = 'copy'; cc.drawImage(canvas, 0, 0); cc.globalCompositeOperation = 'multiply'; cc.fillStyle = '#00ffff'; cc.fillRect(0, 0, w, h);
  const k = 0.016 * a, cx = w / 2, cy = h / 2;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'lighter';
  ctx.setTransform(1 + k, 0, 0, 1 + k, cx * -k, cy * -k); ctx.drawImage(abR, 0, 0);
  ctx.setTransform(1 - k, 0, 0, 1 - k, cx * k, cy * k); ctx.drawImage(abC, 0, 0);
  ctx.restore();
}
bloomPass = (function (orig) { return function () { try { abPass(); } catch (e) {} return orig.apply(this, arguments); }; })(bloomPass);
