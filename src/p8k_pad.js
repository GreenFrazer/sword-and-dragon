// ---------- Controllers (Gamepad API) ----------
// Any standard-mapping controller (Xbox, PlayStation, Switch Pro, MFi on iPad) plays the game: the left
// stick (and D-pad) moves, face and shoulder buttons fire the moves, and the controller runs every menu:
// on the title it sends arrow keys / Enter / Esc to menuKey(); on any other open modal it moves a gold
// focus ring between its buttons and cards (padfocus) and A presses the one in the ring. Start always pauses.
// Every button is remappable in the CONTROLS / KEYS & PAD panel (p8i_keys.js), kept in meta.pad.
// Polled from the wrapped update() (one rAF loop only). No network, nothing stored outside meta.
var PAD_START = 9, PAD_DEAD = 0.22;
var PAD_DEFAULT = { up: 12, down: 13, left: 14, right: 15, dash: 0, parry: 1, spin: 2, cast: 3, ult: 7, wall: 4, fire: 5, tower: 6, pause: 9, mute: -1, music: -1 };
var PAD_XB = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'VIEW', 'MENU', 'L3', 'R3', 'D↑', 'D↓', 'D←', 'D→', 'HOME'];
var PAD_PS = ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'SHARE', 'OPTIONS', 'L3', 'R3', 'D↑', 'D↓', 'D←', 'D→', 'PS'];
var pad = { seen: false, ps: false, prev: [], lx: 0, ly: 0, navT: 0, navDir: '', focus: -1, modal: null };
var inputMode = 'key';

function padLabel(b) { return b < 0 || b == null ? '—' : ((pad.ps ? PAD_PS : PAD_XB)[b] || 'B' + b); }
function padCode(act) {
  const m = meta.pad && Number.isInteger(meta.pad[act]) ? meta.pad[act] : undefined;
  return act === 'pause' ? PAD_START : (m !== undefined ? m : (PAD_DEFAULT[act] !== undefined ? PAD_DEFAULT[act] : -1));
}
function padName(act) { return padLabel(padCode(act)); }
function cleanPad(p) {
  if (!p || typeof p !== 'object') return undefined;
  const o = {}, used = new Set([PAD_START]);
  for (const a in PAD_DEFAULT) {
    if (a === 'pause') continue;
    const v = Number.isInteger(p[a]) && p[a] >= -1 && p[a] <= 16 ? p[a] : PAD_DEFAULT[a];
    o[a] = v >= 0 && used.has(v) ? -1 : v; if (o[a] >= 0) used.add(o[a]);
  }
  return o;
}
function padSet(act, b) {
  const full = {}; for (const a in PAD_DEFAULT) if (a !== 'pause') full[a] = padCode(a);
  const was = [];
  for (const a in full) if (a !== act && full[a] === b) { full[a] = -1; was.push(KEY_ACTS.find(x => x.a === a).n); }
  full[act] = b; meta.pad = full;
  keysMsg = `${KEY_ACTS.find(x => x.a === act).n}: ${padLabel(b)}` + (was.length ? ` (taken from ${was.join(', ')})` : '');
  saveMeta(); uiTone(700); keysRefresh();
}

// what the hero is playing with: tags and the hint bar follow it
function setInputMode(m) {
  if (inputMode === m) return;
  inputMode = m;
  const cl = wtBody(); if (cl) { cl.remove('inp-key'); cl.remove('inp-pad'); cl.remove('inp-touch'); cl.add('inp-' + m); }
  keysLabels();
}
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('keydown', e => { if (!e.synthetic) setInputMode('key'); }, true);
  window.addEventListener('pointerdown', e => setInputMode(e.pointerType === 'touch' || e.pointerType === 'pen' ? 'touch' : 'key'), true);
  window.addEventListener('gamepadconnected', e => padHello(e.gamepad));
  window.addEventListener('gamepaddisconnected', () => { pad.lx = pad.ly = 0; if (inputMode === 'pad') setInputMode('key'); });
}
function padHello(g) {
  pad.ps = !!(g && /054c|playstation|dualsense|dualshock|^wireless controller/i.test(g.id || ''));
  if (pad.seen) return;
  pad.seen = true; keysAvail();
  if (state === 'play') addFloatText(player.x, player.y - 90, '🎮 CONTROLLER READY', '#ffd76a', 18);
  if (keysModal || keysOnTitle()) keysRefresh(); else keysLabels();
}

function padKey(code) {
  if (typeof KeyboardEvent === 'undefined') return;
  for (const t of ['keydown', 'keyup']) { const ev = new KeyboardEvent(t, { code, key: code, bubbles: true, cancelable: true }); ev.synthetic = true; window.dispatchEvent(ev); }
}
// the open modal the focus ring walks: the last visible one in the page
function padModal() {
  const ms = document.querySelectorAll('.modal'); let top = null;
  for (const m of ms) if (m.id !== 'title-modal' && getComputedStyle(m).display !== 'none') top = m;
  return top;
}
function padItems(m) {
  return Array.from(m.querySelectorAll('button, .card, [data-pad-nav]')).filter(el => !el.disabled && el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden');
}
function padRing(m, items, i) {
  m.querySelectorAll('.padfocus').forEach(el => el.classList.remove('padfocus'));
  pad.focus = i;
  const el = items[i]; if (!el) return;
  el.classList.add('padfocus');
  try { el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {}
}
function padNav(dir) {
  if (state === 'title' && !wtOn) { padKey({ u: 'ArrowUp', d: 'ArrowDown', l: 'ArrowLeft', r: 'ArrowRight' }[dir]); return; }
  const m = padModal(); if (!m) return;
  const items = padItems(m); if (!items.length) return;
  if (pad.modal !== m || pad.focus < 0 || pad.focus >= items.length) { pad.modal = m; padRing(m, items, 0); uiTone(560); return; }
  // move to the nearest item in that direction (by screen position), else step through in order
  const cur = items[pad.focus].getBoundingClientRect(), cx = cur.left + cur.width / 2, cy = cur.top + cur.height / 2;
  let best = -1, bd = 1e9;
  items.forEach((el, i) => {
    if (i === pad.focus) return;
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2 - cx, y = r.top + r.height / 2 - cy;
    const along = dir === 'u' ? -y : dir === 'd' ? y : dir === 'l' ? -x : x, across = dir === 'u' || dir === 'd' ? Math.abs(x) : Math.abs(y);
    if (along < 4) return;
    const s = along + across * 2.2; if (s < bd) { bd = s; best = i; }
  });
  if (best < 0) best = (pad.focus + (dir === 'u' || dir === 'l' ? items.length - 1 : 1)) % items.length;
  padRing(m, items, best); uiTone(600);
}
function padPress() {
  if (state === 'title' && !wtOn) { padKey('Enter'); return; }
  const m = padModal(); if (!m) return;
  const items = padItems(m);
  if (pad.modal !== m || pad.focus < 0 || !items[pad.focus]) { pad.modal = m; padRing(m, items, 0); return; }
  const el = items[pad.focus];
  if (el.onclick) el.onclick({ stopPropagation() {}, preventDefault() {}, target: el, currentTarget: el }); else el.click();
}

function padPoll() {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
  let g = null;
  try { const gs = navigator.getGamepads(); for (const x of gs) if (x && x.connected) { g = x; break; } } catch (e) { return; }
  if (!g) { pad.lx = pad.ly = 0; return; }
  if (!pad.seen) padHello(g);
  const btn = g.buttons.map(b => !!(b && (b.pressed || b.value > 0.5)));
  const was = pad.prev, just = i => btn[i] && !was[i];
  pad.prev = btn;
  const dz = v => Math.abs(v) < PAD_DEAD ? 0 : (v - Math.sign(v) * PAD_DEAD) / (1 - PAD_DEAD);
  pad.lx = dz(g.axes[0] || 0); pad.ly = dz(g.axes[1] || 0);
  const any = btn.some(Boolean) || pad.lx || pad.ly;
  if (any) setInputMode('pad');

  // choosing a button in the controls panel
  if (keysCap && keysCap.pad) {
    for (let i = 0; i < btn.length; i++) if (just(i)) {
      if (i === PAD_START || i === 16) { keysCap = null; keysMsg = 'Unchanged.'; keysRefresh(); return; }
      const a = keysCap.a; keysCap = null; padSet(a, i); return;
    }
    return;
  }
  // the War Table: B or Start puts the table away
  if (wtOn) { if (just(1) || just(PAD_START)) closeWarTable(); return; }

  if (state === 'play') {
    if (just(PAD_START)) { togglePause(); return; }
    const act = { dash: triggerDash, parry: triggerParry, spin: triggerSpin, cast: triggerCast, ult: triggerUlt, wall: buildWall, fire: buildFire, tower: buildTower, mute: toggleMute, music: toggleMusic };
    for (const a in act) { const b = padCode(a); if (b >= 0 && just(b)) { initAudio(); act[a](); } }
    return;
  }
  // menus: D-pad or stick to move (repeating while held), A to choose, B to go back, Start to resume
  const dir = btn[12] || pad.ly < -0.6 ? 'u' : btn[13] || pad.ly > 0.6 ? 'd' : btn[14] || pad.lx < -0.6 ? 'l' : btn[15] || pad.lx > 0.6 ? 'r' : '';
  if (dir && (dir !== pad.navDir || time > pad.navT)) { padNav(dir); pad.navT = time + (dir === pad.navDir ? 0.13 : 0.38); }
  pad.navDir = dir;
  if (just(0)) padPress();
  if (just(1)) padKey('Escape');
  if (just(PAD_START)) { if (state === 'paused' && !keysModal) togglePause(); else if (state === 'title') padKey('Enter'); }
}

// one loop: the controller is read at the top of every frame
var _updatePad = update;
update = function (now) { try { padPoll(); } catch (e) {} return _updatePad.apply(this, arguments); };
// the stick and the bound D-pad directions join the keyboard and the drag joystick
var _getInputPad = getInput;
getInput = function () {
  const r = _getInputPad.apply(this, arguments);
  if (!pad.seen) return r;
  let ix = r.ix + pad.lx, iy = r.iy + pad.ly;
  const held = a => { const b = padCode(a); return b >= 0 && pad.prev[b]; };
  if (held('up')) iy -= 1; if (held('down')) iy += 1; if (held('left')) ix -= 1; if (held('right')) ix += 1;
  const mag = Math.hypot(ix, iy); if (mag > 1) { ix /= mag; iy /= mag; }
  return { ix, iy, mag: Math.min(1, mag) };
};

// ---------- Rumble (controller vibration) ----------
// gamepad.vibrationActuator.playEffect('dual-rumble') works in Chrome/Edge (Windows, Mac, Linux, Android)
// and Safari on a Mac; never on iPhone/iPad (WebKit there has none) or in Firefox. Feature-detected, so
// where it can't rumble nothing happens. Only in play (and the fall), only while the pad is the input,
// at most one effect per RUMBLE_GAP unless a stronger one cuts in. meta.rumble (false = off), meta.rumbleLvl.
var RUMBLE_GAP = 0.07, RUMBLE_LVLS = [0.5, 1, 1.5];
var rumbleUntil = -1, rumbleStr = 0, rumbleLog = null;
function padLive() {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return null;
  try { for (const x of navigator.getGamepads()) if (x && x.connected) return x; } catch (e) {}
  return null;
}
function rumbleCan(g) { g = g || padLive(); return !!(g && g.vibrationActuator && typeof g.vibrationActuator.playEffect === 'function'); }
function padRumble(strong, weak, ms, force) {
  if (meta.rumble === false || inputMode !== 'pad') return;
  if (!force && state !== 'play') return;
  const g = padLive(); if (!rumbleCan(g)) return;
  const k = RUMBLE_LVLS.includes(meta.rumbleLvl) ? meta.rumbleLvl : 1;
  const st = Math.min(1, strong * k), wk = Math.min(1, weak * k), pw = Math.max(st, wk);
  if (time < rumbleUntil && pw <= rumbleStr) return; // a weaker one never cuts a stronger one short
  rumbleUntil = time + Math.max(RUMBLE_GAP, ms / 1000 * 0.6); rumbleStr = pw;
  const fx = { startDelay: 0, duration: Math.round(ms), strongMagnitude: st, weakMagnitude: wk };
  if (rumbleLog) rumbleLog.push(fx);
  try { const r = g.vibrationActuator.playEffect('dual-rumble', fx); if (r && r.catch) r.catch(() => {}); } catch (e) {}
}
function rumbleNear(e, pad) { return e && Math.hypot(e.x - player.x, e.y - player.y) < 200 + (e.r || 0) + (pad || 0); }
// Phone vibration (Android: Chrome, Samsung Internet, Firefox; iPhone has none). Only while playing by
// touch, only the big moments (hurt, parry, dragon kill, the fall) so the motor never nags. Shares the
// RUMBLE setting. A number is one buzz, an array a pattern (buzz, gap, buzz…), lengths scaled by the level.
var buzzUntil = -1, buzzLog = null;
function phoneCan() {
  try { return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); } catch (e) { return false; }
}
function phoneBuzz(pat, force) {
  if (meta.rumble === false || inputMode !== 'touch' || !phoneCan()) return;
  if (!force && state !== 'play') return;
  if (time < buzzUntil && !force) return;
  const k = RUMBLE_LVLS.includes(meta.rumbleLvl) ? meta.rumbleLvl : 1;
  const p = (Array.isArray(pat) ? pat : [pat]).map((v, i) => Math.round(i % 2 ? v : Math.min(800, v * k)));
  buzzUntil = time + Math.max(RUMBLE_GAP, p.reduce((a, b) => a + b, 0) / 1000);
  if (buzzLog) buzzLog.push(p);
  try { navigator.vibrate(p.length === 1 ? p[0] : p); } catch (e) {}
}
// the hero's blows: anything struck close to the hero (sword, spin, dash, charge); far hits are towers and fires
var _damageEnemyRumble = damageEnemy;
damageEnemy = function (e, amount) {
  const r = _damageEnemyRumble.apply(this, arguments);
  if (r && amount > 0 && rumbleNear(e)) padRumble(e.type === 'dragon' ? 0.3 : 0.08, e.type === 'dragon' ? 0.45 : 0.28, 45);
  return r;
};
var _killEnemyRumble = killEnemy;
killEnemy = function (e) {
  const drg = e && e.type === 'dragon', near = rumbleNear(e, drg ? 400 : 0);
  const r = _killEnemyRumble.apply(this, arguments);
  if (drg) { padRumble(1, 0.6, 600); phoneBuzz([120, 60, 220]); } else if (near) padRumble(0.4, 0.3, 70);
  return r;
};
var _damagePlayerRumble = damagePlayer;
damagePlayer = function (amount) {
  const hp0 = player.hp;
  const r = _damagePlayerRumble.apply(this, arguments);
  const lost = hp0 - player.hp;
  if (lost > 0) { const f = Math.min(1, lost / Math.max(1, player.maxHp) * 4); padRumble(0.5 + 0.5 * f, 0.4 + 0.4 * f, 120 + 100 * f, true); phoneBuzz(40 + 80 * f, f > 0.5); }
  return r;
};
var _parryBlockRumble = parryBlock;
parryBlock = function () { const r = _parryBlockRumble.apply(this, arguments); if (r) { padRumble(0, 0.7, 60); phoneBuzz(25); } return r; };
var _shieldBlockRumble = shieldBlock;
shieldBlock = function () { const r = _shieldBlockRumble.apply(this, arguments); if (r > 0) padRumble(0.1, 0.55, 60); return r; };
var _meteorLandedRumble = meteorLanded;
meteorLanded = function (m) { const r = _meteorLandedRumble.apply(this, arguments); if (m && Math.hypot(m.x - player.x, m.y - player.y) < 520) padRumble(0.8, 0.5, 180); return r; };
var _cavalryChargeRumble = cavalryCharge;
cavalryCharge = function () { const r = _cavalryChargeRumble.apply(this, arguments); padRumble(0.8, 0.5, 200); return r; };
var _dashThudRumble = dashThud;
dashThud = function () { const r = _dashThudRumble.apply(this, arguments); padRumble(0.85, 0.4, 160); return r; };
var _bodySlamRumble = bodySlam;
bodySlam = function (e) { const r = _bodySlamRumble.apply(this, arguments); if (rumbleNear(e)) padRumble(0.6, 0.4, 150); return r; };
var _startFallRumble = startFall;
startFall = function () { const r = _startFallRumble.apply(this, arguments); rumbleUntil = -1; padRumble(1, 0.8, 900, true); buzzUntil = -1; phoneBuzz([300, 120, 500], true); return r; };

// the RUMBLE row in the controls panel (with a pad connected)
function rumbleHtml() {
  const pd = typeof padShown === 'function' && padShown(), padOk = pd && rumbleCan(), ph = phoneCan();
  if (!padOk && !ph) return pd ? `<div class="kb-pad-note">📳 This browser can't rumble controllers (iPhone, iPad and Firefox can't). Chrome, Edge, or Safari on a Mac can.</div>` : '';
  const on = meta.rumble !== false, lv = RUMBLE_LVLS.includes(meta.rumbleLvl) ? meta.rumbleLvl : 1;
  const chip = (v, n) => `<button class="kb-rm${(v === 0 ? !on : on && lv === v) ? ' on' : ''}" data-rm="${v}">${n}</button>`;
  const what = padOk && ph ? 'Controller rumble, and phone buzzes when you are hurt or parry.' : padOk ? 'Controller rumble on hits, kills, parries and impacts.' : 'The phone buzzes when you are hurt, parry, slay a dragon or fall.';
  return `<div class="kb-g">${padOk ? 'RUMBLE' : 'VIBRATION'}</div><div class="kb-rms">${chip(0, 'OFF')}${chip(0.5, 'SOFT')}${chip(1, 'FULL')}${chip(1.5, 'STRONG')}</div><div class="kb-rm-d">${what}</div>`;
}
function rumbleBind(root) {
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll('.kb-rm').forEach(b => b.onclick = e => {
    if (e && e.stopPropagation) e.stopPropagation();
    const v = +b.dataset.rm;
    if (v === 0) { meta.rumble = false; keysMsg = 'Rumble off.'; }
    else { meta.rumble = true; meta.rumbleLvl = v; keysMsg = 'Rumble: ' + b.textContent + '.'; rumbleUntil = -1; buzzUntil = -1; padRumble(0.7, 0.5, 220, true); phoneBuzz(90, true); }
    saveMeta(); uiTone(600); keysRefresh();
  });
}

var _loadCodePad = loadCode;
loadCode = function (str) {
  const ok = _loadCodePad.apply(this, arguments);
  if (ok) { try { const o = JSON.parse(atob((str || '').trim())); meta.pad = cleanPad(o.m && o.m.pad); meta.rumble = o.m && o.m.rumble === false ? false : undefined; meta.rumbleLvl = o.m && RUMBLE_LVLS.includes(o.m.rumbleLvl) ? o.m.rumbleLvl : undefined; saveMeta(); } catch (e) {} }
  return ok;
};
meta.pad = cleanPad(meta.pad);
if (meta.rumble !== false) meta.rumble = undefined;
if (!RUMBLE_LVLS.includes(meta.rumbleLvl)) meta.rumbleLvl = undefined;
keysAvail();
keysLabels();
