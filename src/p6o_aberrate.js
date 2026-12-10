// ======================= LENS SPLIT (chromatic aberration) =======================
// Hard moments tear the lens: red and cyan split radially from the centre of the frame on a
// wound, a roar or a heavy shake, and a faint pulse lingers when the hero is near death. The
// frame is split into a red copy and a cyan copy (multiply tints) and added back scaled apart.
var abT = 0;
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
  // One scratch copy: the frame is drawn back enlarged and multiplied to its red channel, then the
  // same copy is multiplied to cyan in place and added back shrunk. Same picture as two copies.
  const src = postGrab(); if (!src) return;
  const w = canvas.width, h = canvas.height, k = 0.016 * a, cx = w / 2, cy = h / 2;
  ctx.save(); ctx.globalAlpha = 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
  ctx.setTransform(1 + k, 0, 0, 1 + k, cx * -k, cy * -k); ctx.drawImage(src, 0, 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = '#ff0000'; ctx.fillRect(0, 0, w, h);
  postCtx.globalCompositeOperation = 'multiply'; postCtx.fillStyle = '#00ffff'; postCtx.fillRect(0, 0, w, h); postCtx.globalCompositeOperation = 'source-over';
  ctx.globalCompositeOperation = 'lighter';
  ctx.setTransform(1 - k, 0, 0, 1 - k, cx * k, cy * k); ctx.drawImage(src, 0, 0);
  ctx.restore();
}
bloomPass = (function (orig) { return function () { try { abPass(); } catch (e) {} return orig.apply(this, arguments); }; })(bloomPass);
