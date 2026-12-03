// ---------- Key bindings ----------
// Every keyboard action can be rebound, two keys each, from the title (KEYS, before a hunt) and from
// the pause screen (KEYS). Bindings live in meta.keys (a full map, written on the first change) and are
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
function keysHtml(hiIdx) {
  let h = `<div class="tm-ph">KEYS</div><div class="tm-pd">Click a key, then press the new one. Backspace clears it, Esc cancels. Esc always pauses and Enter always confirms.</div><div class="kb-grid">`, g = '';
  KEY_ACTS.forEach((r, i) => {
    if (r.g !== g) { g = r.g; h += `<div class="kb-g">${g}</div>`; }
    const k = keyCodes(r.a);
    h += `<div class="kb-r"><span>${r.n}</span>` + [0, 1].map(s => {
      const cap = keysCap && keysCap.a === r.a && keysCap.s === s, hi = hiIdx === i * 2 + s;
      return `<button class="kb-c${cap ? ' cap' : ''}${hi ? ' hi' : ''}${k[s] ? '' : ' none'}" data-a="${r.a}" data-s="${s}">${cap ? 'PRESS A KEY…' : keyLabel(k[s])}</button>`;
    }).join('') + '</div>';
  });
  return h + `</div><div class="kb-msg" id="kb-msg">${keysMsg}</div><div class="kb-foot"><button class="tm-buy" id="kb-reset">RESET TO DEFAULTS</button></div>`;
}
function keysBind(root) {
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll('.kb-c').forEach(b => b.onclick = e => { if (e && e.stopPropagation) e.stopPropagation(); initAudio(); keysStart(b.dataset.a, +b.dataset.s); });
  const r = $('kb-reset'); if (r) r.onclick = () => { meta.keys = cleanKeys(KEY_DEFAULT); keysCap = null; keysMsg = 'Keys reset to the defaults.'; saveMeta(); uiTone(380); keysRefresh(); };
}
function keysStart(a, s) { keysCap = { a, s }; keysMsg = ''; uiTone(620); keysRefresh(); }
function keysOnTitle() { return state === 'title' && MENU[menuIdx] && MENU[menuIdx].id === 'keys'; }
function keysRefresh() {
  if (keysModal) { const b = $('keys-body'); if (b) { b.innerHTML = keysHtml(-1); keysBind(b); } }
  else if (keysOnTitle()) renderMenu();
  keysLabels();
}
// the key tags on the medallions and the hint bar follow the bindings
function keysLabels() {
  const tag = { dash: 'dash', spin: 'spin', parry: 'parry', cast: 'cast', ult: 'ult', wall: 'wall', fire: 'fire', tower: 'tower' };
  for (const id in tag) {
    const b = $('btn-' + id), kb = b && b.querySelector ? b.querySelector('.kb') : null;
    if (kb) kb.textContent = keyCodes(tag[id]).some(Boolean) ? '[' + keyName(tag[id], '/') + ']' : '';
  }
  const h = $('hint');
  if (h) h.textContent = `Drag / ${keyMoveName()} to move • Auto-attack • ${keyName('parry')} parry shots • ${keyName('wall')} barricade • ${keyName('fire')} campfire • ${keyName('tower')} watchtower (villages) • ${keyName('pause')} pause • ${keyName('mute')} mute`;
  if (typeof wtHintFit === 'function') wtHintFit();
}

// ---------- pause screen: KEYS opens a modal ----------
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
  if (keysCap) {
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat) return;
    const c = keyNorm(e.code);
    if (c === 'Escape') { keysCap = null; keysMsg = 'Unchanged.'; keysRefresh(); return; }
    if (c === 'Backspace' || c === 'Delete') { const m = keyMap(); m[keysCap.a][keysCap.s] = ''; keysMsg = KEY_ACTS.find(x => x.a === keysCap.a).n + ': cleared'; keysCap = null; saveMeta(); keysRefresh(); return; }
    if (KEY_RESERVED.includes(c) || !c) { keysMsg = `${keyLabel(c)} is kept for menus. Pick another key.`; keysRefresh(); return; }
    const { a, s } = keysCap; keysCap = null; keySet(a, s, c); uiTone(700); return;
  }
  if (keysModal) {
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.code === 'Escape' || e.code === 'Enter') closeKeys();
  }
}, true);

// ---------- title: a KEYS entry before the Chronicle (keyboards only) ----------
function keysWanted() {
  try { return !(window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches); } catch (e) { return true; }
}
if (keysWanted() && !MENU.some(m => m.id === 'keys')) MENU.splice(MENU.findIndex(m => m.id === 'lore'), 0, { id: 'keys', label: 'KEYS', sub: 'Rebind the keyboard to your hand' });
var _renderMenuKeys = renderMenu;
renderMenu = function () {
  _renderMenuKeys();
  if (!keysOnTitle()) return;
  const p = $('menu-panel'); if (!p) return;
  p.innerHTML = keysHtml(panelFocus ? subIdx : -1) + '<button class="tm-back show" id="tm-back">◀ BACK TO MENU</button>';
  keysBind(p);
  const bk = $('tm-back'); if (bk) bk.onclick = () => { panelFocus = false; keysCap = null; uiTone(400); renderMenu(); };
};
var _menuKeyKeys = menuKey;
menuKey = function (e) {
  if (!keysOnTitle() || !panelFocus || beginning) return _menuKeyKeys.apply(this, arguments);
  const c = e.code, n = KEY_ACTS.length * 2, col = subIdx % 2;
  if (c === 'Escape' || ((c === 'ArrowLeft' || c === 'KeyA') && col === 0)) { panelFocus = false; uiTone(400); renderMenu(); return; }
  if (c === 'ArrowLeft' || c === 'KeyA') subIdx -= 1;
  else if (c === 'ArrowRight' || c === 'KeyD') subIdx = Math.min(n - 1, subIdx + (col === 0 ? 1 : 0));
  else if (c === 'ArrowUp' || c === 'KeyW') subIdx = Math.max(0, subIdx - 2);
  else if (c === 'ArrowDown' || c === 'KeyS') subIdx = Math.min(n - 1, subIdx + 2);
  else if (c === 'Enter' || c === 'Space') { keysStart(KEY_ACTS[subIdx >> 1].a, subIdx % 2); return; }
  else return;
  uiTone(600); renderMenu();
};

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
keysLabels();
