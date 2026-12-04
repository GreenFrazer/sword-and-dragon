// ---------- Controls: key bindings, key sets, controller column, button layout ----------
// Every keyboard action can be rebound, two keys each, from the title (CONTROLS, before a hunt) and from
// the pause screen (KEYS & PAD). A controller column appears once a pad is seen (p8j_pad.js). Bindings live in meta.keys (a full map, written on the first change) and are
// read through keyCodes()/keyIs()/keyHeld() in p1_core.js. Esc (pause/back) and Enter (confirm) are
// kept for menus and can't be bound. The hint bar, the button key tags, the Chronicle and the field
// guide all name the keys as bound.
const KEY_ACTS = [
  { g: 'MOVE', a: 'up', n: 'Move up' }, { g: 'MOVE', a: 'down', n: 'Move down' }, { g: 'MOVE', a: 'left', n: 'Move left' }, { g: 'MOVE', a: 'right', n: 'Move right' },
  { g: 'FIGHT', a: 'dash', n: 'Dash' }, { g: 'FIGHT', a: 'parry', n: 'Parry' }, { g: 'FIGHT', a: 'spin', n: 'Spin' }, { g: 'FIGHT', a: 'cast', n: 'Cast' }, { g: 'FIGHT', a: 'ult', n: 'Meteor' },
  { g: 'BUILD', a: 'wall', n: 'Barricade' }, { g: 'BUILD', a: 'fire', n: 'Campfire' }, { g: 'BUILD', a: 'tower', n: 'Watchtower' },
  { g: 'CAMP', a: 'pause', n: 'Pause' }, { g: 'CAMP', a: 'mute', n: 'Mute' }, { g: 'CAMP', a: 'music', n: 'Music' }
];
const KEY_RESERVED = ['Escape', 'Enter', 'NumpadEnter', 'Tab', 'MetaLeft', 'CapsLock'];
const KEY_SYM = { Space: 'SPACE', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: 'SHIFT', ControlLeft: 'CTRL', AltLeft: 'ALT', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backspace: 'BKSP', Delete: 'DEL', PageUp: 'PG UP', PageDown: 'PG DN' };
var keysCap = null, keysModal = false, keysMsg = '';

function keyLabel(code) {
  if (!code) return '—';
  if (KEY_SYM[code]) return KEY_SYM[code];
  let m = /^Key([A-Z])$/.exec(code); if (m) return m[1];
  m = /^Digit(\d)$/.exec(code); if (m) return m[1];
  m = /^Numpad(.+)$/.exec(code); if (m) return 'NUM ' + m[1].toUpperCase();
  return code.toUpperCase();
}
// the keys an action is on, for text ("SPACE", "R / SHIFT")
function keyName(act, sep) { const k = keyCodes(act).filter(Boolean).map(keyLabel); return k.length ? k.join(sep || ' / ') : 'unbound'; }
function keyMoveName() {
  const p = ['up', 'left', 'down', 'right'].map(a => keyLabel(keyCodes(a)[0]));
  return p.join(' ') === 'W A S D' ? 'W A S D' : p.join(' ');
}
function cleanKeys(k) {
  if (!k || typeof k !== 'object') return undefined;
  const o = {}, used = new Set();
  for (const { a } of KEY_ACTS) {
    const src = Array.isArray(k[a]) ? k[a] : KEY_DEFAULT[a];
    o[a] = [0, 1].map(i => { const c = typeof src[i] === 'string' && /^[A-Za-z0-9]{1,20}$/.test(src[i]) && !KEY_RESERVED.includes(src[i]) && !used.has(src[i]) ? src[i] : ''; if (c) used.add(c); return c; });
  }
  return o;
}
function keyMap() { if (!meta.keys) meta.keys = cleanKeys(KEY_DEFAULT); return meta.keys; }

function keySet(act, slot, code) {
  const m = keyMap(), was = [];
  code = keyNorm(code);
  for (const { a, n } of KEY_ACTS) for (let i = 0; i < 2; i++) if (m[a][i] === code && !(a === act && i === slot)) { m[a][i] = ''; was.push(n); }
  m[act][slot] = code;
  const nm = KEY_ACTS.find(x => x.a === act).n;
  keysMsg = `${nm}: ${keyLabel(code)}` + (was.length ? ` (taken from ${was.join(', ')})` : '');
  saveMeta(); keysRefresh();
}

// ---------- the panel (title menu panel and pause modal share it) ----------
// ---------- key sets: whole layouts in one tap ----------
const KEY_SETS = {
  classic: { n: 'CLASSIC', d: 'WASD to move, Space dash, E spin, F cast, Q meteor', k: KEY_DEFAULT },
  arrows: { n: 'ARROWS', d: 'Arrows move, Space dash, Z parry, X spin, C cast, V meteor', k: {
    up: ['ArrowUp', ''], down: ['ArrowDown', ''], left: ['ArrowLeft', ''], right: ['ArrowRight', ''],
    dash: ['Space', ''], spin: ['KeyX', ''], parry: ['KeyZ', 'ShiftLeft'], cast: ['KeyC', ''], ult: ['KeyV', ''],
    wall: ['KeyA', ''], fire: ['KeyS', ''], tower: ['KeyD', ''], pause: ['KeyP', ''], mute: ['KeyM', ''], music: ['KeyN', ''] } },
  ijkl: { n: 'IJKL', d: 'Right hand on IJKL, left hand on Space / A S D F for moves', k: {
    up: ['KeyI', 'ArrowUp'], down: ['KeyK', 'ArrowDown'], left: ['KeyJ', 'ArrowLeft'], right: ['KeyL', 'ArrowRight'],
    dash: ['Space', ''], spin: ['KeyD', ''], parry: ['KeyS', 'ShiftLeft'], cast: ['KeyF', ''], ult: ['KeyA', ''],
    wall: ['KeyQ', ''], fire: ['KeyW', ''], tower: ['KeyE', ''], pause: ['KeyP', ''], mute: ['KeyM', ''], music: ['KeyN', ''] } }
};
function keySetNow() {
  const m = keyCodes && KEY_ACTS.map(r => keyCodes(r.a).join(',')).join(';');
  for (const id in KEY_SETS) if (KEY_ACTS.map(r => (KEY_SETS[id].k[r.a] || []).join(',')).join(';') === m) return id;
  return '';
}
function useKeySet(id) {
  const s = KEY_SETS[id]; if (!s) return;
  meta.keys = cleanKeys(s.k); keysCap = null; keysMsg = `${s.n}: ${s.d}.`; saveMeta(); uiTone(640); keysRefresh();
}

// ---------- who has what: phones only see the layout card until a keyboard or controller turns up ----------
var kbSeen = false;
function phoneOnly() {
  try {
    if (!(window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches)) return false;
    const s = window.screen || {}; return Math.min(s.width || 9999, s.height || 9999) < 600;
  } catch (e) { return false; }
}
function keysShowKb() { return kbSeen || !phoneOnly(); }
function padShown() { return typeof pad !== 'undefined' && pad.seen; }
function keysAvail() { const cl = wtBody(); if (cl) { if (keysShowKb() || padShown()) cl.remove('no-keys'); else cl.add('no-keys'); } }

// ---------- the panel (title menu panel and pause modal share it) ----------
// focus index: -1 is ARRANGE THE BUTTONS, then the grid row by row (two key slots, then the pad slot)
function keysCols() { return (keysShowKb() ? 2 : 0) + (padShown() ? 1 : 0); }
function keysHtml(hiIdx, onTitle) {
  const g = wtHud().g, kb = keysShowKb(), pd = padShown(), cols = keysCols(), now = keySetNow();
  let h = `<div class="tm-ph">CONTROLS</div>`;
  h += `<div class="kb-card${hiIdx === -1 ? ' hi' : ''}"><div><b>BUTTON LAYOUT · ${WT_NAME[g]}</b><small>Move, size and regrip the touch buttons on the War Table.</small></div><button class="tm-buy" id="kb-wt">ARRANGE THE BUTTONS</button></div>`;
  if (kb) h += `<div class="kb-g">KEY SETS</div><div class="kb-sets">` + Object.keys(KEY_SETS).map(id => `<button class="kb-set${now === id ? ' on' : ''}" data-k="${id}"><b>${KEY_SETS[id].n}</b><small>${KEY_SETS[id].d}</small></button>`).join('') + `</div>`;
  if (cols) {
    h += `<div class="tm-pd" style="margin-top:10px">Tap a slot, then press the new ${kb && pd ? 'key or button' : pd ? 'button' : 'key'}. ${kb ? 'Backspace clears it, Esc cancels. ' : ''}Esc and ${pd ? padLabel(PAD_START) + ' always pause' : 'always pauses'}; Enter${pd ? ' and ' + padLabel(0) + ' in menus' : ''} always confirm${pd ? '' : 's'}.</div>`;
    h += `<div class="kb-grid" style="--kc:${cols}">` + `<div class="kb-r kb-head"><span></span>${kb ? '<i>KEY</i><i>ALSO</i>' : ''}${pd ? '<i>🎮 ' + (pad.ps ? 'PLAYSTATION' : 'PAD') + '</i>' : ''}</div>`;
    let grp = '';
    KEY_ACTS.forEach((r, i) => {
      if (r.g !== grp) { grp = r.g; h += `<div class="kb-g">${grp}</div>`; }
      const k = keyCodes(r.a);
      h += `<div class="kb-r"><span>${r.n}</span>`;
      if (kb) h += [0, 1].map(s => {
        const cap = keysCap && !keysCap.pad && keysCap.a === r.a && keysCap.s === s, hi = hiIdx === i * cols + s;
        return `<button class="kb-c${cap ? ' cap' : ''}${hi ? ' hi' : ''}${k[s] ? '' : ' none'}" data-a="${r.a}" data-s="${s}">${cap ? 'PRESS A KEY…' : keyLabel(k[s])}</button>`;
      }).join('');
      if (pd) {
        const fixed = r.a === 'pause', b = padCode(r.a), cap = keysCap && keysCap.pad && keysCap.a === r.a, hi = hiIdx === i * cols + cols - 1;
        h += `<button class="kb-c pad${cap ? ' cap' : ''}${hi ? ' hi' : ''}${b < 0 ? ' none' : ''}${fixed ? ' fixed' : ''}" data-a="${r.a}" data-pad="1"${fixed ? ' disabled' : ''}>${cap ? 'PRESS A BUTTON…' : padLabel(b)}</button>`;
      }
      h += '</div>';
    });
    h += `</div>`;
  }
  if (pd) h += rumbleHtml();
  if (!pd) h += `<div class="kb-pad-note">🎮 Pair a controller (Xbox, PlayStation, Switch Pro or MFi) and press any button: it plays straight away, and its buttons appear here to remap.</div>`;
  return h + `<div class="kb-msg" id="kb-msg">${keysMsg}</div><div class="kb-foot">${cols ? '<button class="tm-buy" id="kb-reset">RESET TO DEFAULTS</button>' : ''}</div>`;
}
function keysBind(root) {
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll('.kb-c').forEach(b => b.onclick = e => { if (e && e.stopPropagation) e.stopPropagation(); initAudio(); if (b.disabled) return; keysStart(b.dataset.a, b.dataset.pad ? -1 : +b.dataset.s); });
  root.querySelectorAll('.kb-set').forEach(b => b.onclick = e => { if (e && e.stopPropagation) e.stopPropagation(); useKeySet(b.dataset.k); });
  const r = $('kb-reset'); if (r) r.onclick = () => { meta.keys = cleanKeys(KEY_DEFAULT); if (typeof meta.pad !== 'undefined') meta.pad = undefined; keysCap = null; keysMsg = 'Keys and buttons reset to the defaults.'; saveMeta(); uiTone(380); keysRefresh(); };
  if (typeof rumbleBind === 'function') rumbleBind(root);
  const w = $('kb-wt'); if (w) w.onclick = e => { if (e && e.stopPropagation) e.stopPropagation(); keysToTable(); };
}
function keysToTable() {
  if (keysModal) { keysModal = false; keysCap = null; $('keys-modal').style.display = 'none'; $('pause-modal').style.display = 'flex'; }
  openWarTable();
}
function keysStart(a, s) { keysCap = s < 0 ? { a, s: 0, pad: true } : { a, s }; keysMsg = ''; uiTone(620); keysRefresh(); }
function keysOnTitle() { return state === 'title' && MENU[menuIdx] && MENU[menuIdx].id === 'keys'; }
function keysRefresh() {
  if (keysModal) { const b = $('keys-body'); if (b) { b.innerHTML = keysHtml(-2); keysBind(b); } }
  else if (keysOnTitle()) renderMenu();
  keysLabels();
}
// the key tags on the medallions and the hint bar follow the bindings, and what the hero last played with
function keysLabels() {
  const padMode = typeof inputMode !== 'undefined' && inputMode === 'pad';
  const name = (a, sep) => padMode ? padName(a) : keyName(a, sep);
  const has = a => padMode ? padCode(a) >= 0 : keyCodes(a).some(Boolean);
  for (const id of ['dash', 'spin', 'parry', 'cast', 'ult', 'wall', 'fire', 'tower']) {
    const b = $('btn-' + id), kb = b && b.querySelector ? b.querySelector('.kb') : null;
    if (kb) kb.textContent = has(id) ? '[' + name(id, '/') + ']' : '';
  }
  const h = $('hint');
  if (h) h.textContent = padMode
    ? `Left stick to move • Auto-attack • ${name('dash')} dash • ${name('parry')} parry • ${name('spin')} spin • ${name('cast')} cast • ${name('ult')} meteor • ${padLabel(PAD_START)} pause`
    : `Drag / ${keyMoveName()} to move • Auto-attack • ${keyName('parry')} parry shots • ${keyName('wall')} barricade • ${keyName('fire')} campfire • ${keyName('tower')} watchtower (villages) • ${keyName('pause')} pause • ${keyName('mute')} mute`;
  if (typeof wtHintFit === 'function') wtHintFit();
}

// ---------- pause screen: KEYS & PAD opens a modal ----------
function openKeys() {
  if (state !== 'paused') return;
  keysModal = true; keysCap = null; keysMsg = '';
  $('pause-modal').style.display = 'none'; $('keys-modal').style.display = 'flex';
  keysRefresh(); uiTone(520);
}
function closeKeys() {
  if (!keysModal) return;
  keysModal = false; keysCap = null; $('keys-modal').style.display = 'none';
  if (state === 'paused') $('pause-modal').style.display = 'flex';
}

// keys are caught before the game or the menu sees them while choosing one or while the modal is up
if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('keydown', e => {
  if (!e.synthetic && !kbSeen) { kbSeen = true; keysAvail(); if (keysOnTitle()) renderMenu(); }
  if (keysCap) {
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat) return;
    const c = keyNorm(e.code);
    if (c === 'Escape') { keysCap = null; keysMsg = 'Unchanged.'; keysRefresh(); return; }
    if (keysCap.pad) return; // waiting for a controller button
    if (c === 'Backspace' || c === 'Delete') { const m = keyMap(); m[keysCap.a][keysCap.s] = ''; keysMsg = KEY_ACTS.find(x => x.a === keysCap.a).n + ': cleared'; keysCap = null; saveMeta(); keysRefresh(); return; }
    if (KEY_RESERVED.includes(c) || !c) { keysMsg = `${keyLabel(c)} is kept for menus. Pick another key.`; keysRefresh(); return; }
    const { a, s } = keysCap; keysCap = null; keySet(a, s, c); uiTone(700); return;
  }
  if (keysModal) {
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.code === 'Escape' || e.code === 'Enter') closeKeys();
  }
}, true);

// ---------- title: CONTROLS before the Chronicle (every device: phones get the War Table) ----------
if (!MENU.some(m => m.id === 'keys')) MENU.splice(MENU.findIndex(m => m.id === 'lore'), 0, { id: 'keys', label: 'CONTROLS', sub: 'Button layout, keys and controller' });
var _renderMenuKeys = renderMenu;
renderMenu = function () {
  _renderMenuKeys();
  if (!keysOnTitle()) return;
  const p = $('menu-panel'); if (!p) return;
  p.innerHTML = keysHtml(panelFocus ? subIdx : -2) + '<button class="tm-back show" id="tm-back">◀ BACK TO MENU</button>';
  keysBind(p);
  const bk = $('tm-back'); if (bk) bk.onclick = () => { panelFocus = false; keysCap = null; uiTone(400); renderMenu(); };
};
var _menuKeyKeys = menuKey;
menuKey = function (e) {
  if (!keysOnTitle() || !panelFocus || beginning) return _menuKeyKeys.apply(this, arguments);
  const c = e.code, cols = keysCols(), n = KEY_ACTS.length * cols, col = subIdx < 0 ? 0 : subIdx % Math.max(1, cols);
  if (c === 'Escape' || ((c === 'ArrowLeft' || c === 'KeyA') && col === 0)) { panelFocus = false; uiTone(400); renderMenu(); return; }
  if (subIdx < -1 || subIdx >= n) subIdx = -1;
  if (c === 'ArrowLeft' || c === 'KeyA') subIdx -= 1;
  else if (c === 'ArrowRight' || c === 'KeyD') { if (subIdx >= 0 && col < cols - 1) subIdx += 1; }
  else if (c === 'ArrowUp' || c === 'KeyW') subIdx = subIdx < cols ? -1 : subIdx - cols;
  else if (c === 'ArrowDown' || c === 'KeyS') subIdx = subIdx < 0 ? (cols ? 0 : -1) : Math.min(n - 1, subIdx + cols);
  else if (c === 'Enter' || c === 'Space') {
    if (subIdx < 0) { keysToTable(); return; }
    const r = KEY_ACTS[Math.floor(subIdx / cols)], padCol = padShown() && col === cols - 1;
    if (padCol && r.a === 'pause') return;
    keysStart(r.a, padCol ? -1 : col); return;
  }
  else return;
  uiTone(600); renderMenu();
};
// entering the panel starts on ARRANGE THE BUTTONS
var _renderMenuKeysFocus = renderMenu;
renderMenu = function () { if (keysOnTitle() && panelFocus && subIdx === 0 && !keysCols()) subIdx = -1; return _renderMenuKeysFocus.apply(this, arguments); };

(function keysWire() {
  const on = (id, fn) => { const el = $(id); if (el && el.addEventListener) el.addEventListener('click', fn); };
  on('keys-btn', () => openKeys());
  on('keys-done', () => closeKeys());
})();

// save codes carry the bindings (cleaned)
var _loadCodeKeys = loadCode;
loadCode = function (str) {
  const ok = _loadCodeKeys.apply(this, arguments);
  if (ok) { try { const o = JSON.parse(atob((str || '').trim())); meta.keys = cleanKeys(o.m && o.m.keys); saveMeta(); keysLabels(); } catch (e) {} }
  return ok;
};
meta.keys = cleanKeys(meta.keys);
