
// ======================= THE SAVE SCROLL: ONE FILE FOR EVERYTHING =======================
// Progress (embers, Forge, armoury, feats, best wave) and the waiting saga travel together in one small
// .json "save scroll". On a phone it goes through the share sheet (Save to Files / iCloud Drive / AirDrop);
// on a computer it downloads. Loading takes the file, a dropped file, or anything pasted: a scroll code,
// an old save code, a saga code or a save/run link. The browser is also asked to keep its storage from
// being cleared. No network: a scroll is only ever a local file the player keeps.
var scrollSafe = false, scrollAsked = false, scrollMemT = 0;
const SCROLL_T_KEY = 'swordDragonScrollT';
function scrollBundle() {
  const s = readSaga();
  return { game: 'sword-and-dragon', v: 2, t: Date.now(), code: metaCode(), saga: s ? sagaCode(s) : '' };
}
function scrollCode() { try { return 'SD2:' + btoa(unescape(encodeURIComponent(JSON.stringify(scrollBundle())))); } catch (e) { return ''; } }
function scrollName() {
  const s = readSaga(), d = new Date(), p = n => String(n).padStart(2, '0');
  return 'sword-and-dragon-' + (s ? 'wave' + s.w : 'progress') + '-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '.json';
}
function scrollLastT() { let t = scrollMemT; try { t = Math.max(t, +localStorage.getItem(SCROLL_T_KEY) || 0); } catch (e) {} return t; }
function noteScrollSaved() { scrollMemT = Date.now(); try { localStorage.setItem(SCROLL_T_KEY, String(scrollMemT)); } catch (e) {} }
const scrollTouch = () => { try { return !!(window.matchMedia && window.matchMedia('(pointer:coarse)').matches); } catch (e) { return false; } };

// ask once (after the first tap) for storage the browser won't clear when space runs low or the site sits unused
function guardStorage() {
  if (scrollAsked) return; scrollAsked = true;
  try {
    if (!storageOK || typeof navigator === 'undefined' || !navigator.storage || !navigator.storage.persist) return;
    navigator.storage.persisted().then(p => p || navigator.storage.persist()).then(p => { scrollSafe = !!p; if (state === 'title' && MENU[menuIdx] && MENU[menuIdx].id === 'saves') renderMenu(); }).catch(() => {});
  } catch (e) {}
}
var _initAudioScroll = initAudio;
initAudio = function () { guardStorage(); return _initAudioScroll.apply(this, arguments); };

// ---------- save ----------
async function exportScroll(msg) {
  const name = scrollName(), text = JSON.stringify(Object.assign({ note: 'Sword & Dragon save scroll. Load it from SAVE & LOAD on the title screen.' }, scrollBundle()), null, 1);
  // phones: the share sheet offers Save to Files, iCloud Drive, AirDrop, Messages…
  if (scrollTouch() && typeof File === 'function' && typeof navigator !== 'undefined' && navigator.canShare) {
    // Safari shares a .json; Chrome on Android only shares a few types, so a .txt copy is the second try
    for (const [nm, ty] of [[name, 'application/json'], [name.replace(/\.json$/, '.txt'), 'text/plain']]) {
      let f = null; try { f = new File([text], nm, { type: ty }); } catch (e) {}
      try {
        if (f && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); noteScrollSaved(); msg('✔ Save scroll kept. Load it from SAVE & LOAD on any device.'); return true; }
      } catch (e) { if (e && e.name === 'AbortError') { msg(''); return false; } break; }
    }
  }
  try {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, 5000);
    noteScrollSaved(); msg('✔ Saved as ' + name); return true;
  } catch (e) { msg('This viewer blocks files. Use COPY SAVE CODE under Other ways.'); return false; }
}
async function copyScrollCode(msg) {
  const c = scrollCode();
  try { await navigator.clipboard.writeText(c); noteScrollSaved(); msg('✔ Save code copied. Paste it into Notes to keep it.'); }
  catch (e) { const ta = $('scr-paste'); if (ta) { ta.value = c; try { ta.select(); } catch (e2) {} } msg('Copy blocked: the code is in the box, press and hold to copy.'); }
}

// ---------- load ----------
// returns { code, saga } (either may be empty) or null
function readScroll(text) {
  let t = String(text || '').trim(); if (!t) return null;
  const lk = /[#&](scroll|save|run)=([^&\s"]+)/.exec(t);
  if (lk) { try { t = decodeURIComponent(lk[2]); } catch (e) { return null; } }
  if (/^SD2:/.test(t)) { try { t = decodeURIComponent(escape(atob(t.slice(4)))); } catch (e) { return null; } }
  const metaOk = c => { try { const o = JSON.parse(atob(String(c).trim())); return !!(o && o.m && typeof o.m === 'object'); } catch (e) { return false; } };
  if (t[0] === '{') {
    let o = null; try { o = JSON.parse(t); } catch (e) { return null; }
    if (!o || (o.game && o.game !== 'sword-and-dragon')) return null;
    const code = o.code && metaOk(o.code) ? o.code : '', saga = o.saga ? sagaParse(o.saga) : null;
    return code || saga ? { code, saga } : null;
  }
  if (metaOk(t)) return { code: t, saga: null };
  const s = sagaParse(t); return s ? { code: '', saga: s } : null;
}
function scrollSummary(sc) {
  let m = null; try { m = sc.code ? JSON.parse(atob(sc.code)) : null; } catch (e) {}
  const bits = [];
  if (m) bits.push((Math.floor(m.m.embers) || 0) + ' embers' + (m.b > 1 ? ', best wave ' + Math.floor(m.b) : ''));
  if (sc.saga) bits.push('a saga at wave ' + sc.saga.w);
  return bits.join(' and ');
}
function applyScroll(sc, msg) {
  if (!sc) { msg('That is not a Sword & Dragon save.'); uiTone(140, 0.12, 0.08); return false; }
  const cur = readSaga(), has = meta.embers > 0 || bestWave > 1 || Object.keys(meta.unlocked || {}).length > 1 || !!cur;
  const what = scrollSummary(sc);
  if (has && typeof confirm === 'function' && !confirm('Load ' + what + '?' + (sc.code ? '\nProgress on this device is replaced by the save.' : '') + (sc.saga && cur && cur.id !== sc.saga.id ? '\nYour saga at wave ' + cur.w + ' is replaced.' : ''))) return false;
  if (sc.code && !loadCode(sc.code)) { msg('That save is damaged.'); return false; }
  if (sc.saga) writeSaga(sc.saga);
  sfx('legend'); menuIdx = 0; panelFocus = false; renderMenu();
  const t = $('title-best'); if (t) t.textContent = '✔ SAVE LOADED: ' + what.toUpperCase();
  return true;
}
function readScrollFile(f, msg) {
  if (!f) return;
  if (f.size > 200000) { msg('That file is too big to be a save.'); return; }
  const done = txt => applyScroll(readScroll(txt), msg);
  if (f.text) f.text().then(done, () => msg('Could not read that file.'));
  else { const r = new FileReader(); r.onload = () => done(String(r.result)); r.readAsText(f); }
}
// drop a save file anywhere on the title screen (computers)
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('dragover', e => { if (state === 'title' && e.dataTransfer) e.preventDefault(); });
  document.addEventListener('drop', e => {
    if (state !== 'title' || !e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) return;
    e.preventDefault(); readScrollFile(e.dataTransfer.files[0], t => { const tb = $('title-best'); if (tb && t) tb.textContent = t; });
  });
}

// ---------- the SAVE & LOAD panel on the title ----------
function scrollPanelHtml() {
  const s = readSaga(), last = scrollLastT();
  const status = storageOK
    ? `✔ Progress saves itself in this browser${scrollSafe ? ', protected from clean-up' : ''}. A save scroll is your backup and carries everything to another device.`
    : '⚠ This viewer can\'t keep saves. Save a scroll before you close it, then load it next time.';
  return `<div class="tm-ph">SAVE &amp; LOAD</div><div class="tm-pd">${status}</div>
    <div class="tm-brief"><div class="tm-stat"><b>${meta.embers}</b><span>EMBERS</span></div><div class="tm-stat"><b>${bestWave > 1 ? 'WAVE ' + bestWave : '—'}</b><span>BEST RUN</span></div><div class="tm-stat"><b>${s ? 'WAVE ' + s.w : '—'}</b><span>SAGA WAITING</span></div><div class="tm-stat"><b>${last ? agoText(last) : 'never'}</b><span>LAST SCROLL</span></div></div>
    <div class="tm-xfer" style="margin-top:14px"><button class="tm-buy saga-go" id="scr-save">💾 SAVE TO FILES</button><button class="tm-buy saga-go" id="scr-load">📂 LOAD SAVE FILE</button><input type="file" id="scr-fin" accept=".json,.txt,application/json,text/plain" style="display:none"></div>
    <span id="scr-msg" class="saga-msg"></span>
    <div class="tm-pd" style="margin-top:10px">${scrollTouch() ? 'On iPhone, pick <b>Save to Files</b> and choose iCloud Drive: the scroll is then on all your devices. To load, tap Load and pick it.' : 'The scroll downloads as a small .json file. To load, pick it, or drop it onto this window.'}</div>
    <details style="margin-top:10px"><summary class="tm-pd" style="cursor:pointer">Other ways: code or link</summary>
      <div class="tm-xfer" style="margin-top:8px"><button class="tm-buy" id="scr-copy">📋 COPY SAVE CODE</button><button class="tm-buy" id="scr-link">🔗 SHARE AS LINK</button></div>
      <textarea id="scr-paste" rows="2" spellcheck="false" placeholder="Paste a save code or link here" style="width:100%;box-sizing:border-box;background:rgba(0,0,0,0.4);color:#cbbfae;border:1px solid #4a3d3a;font-family:monospace;font-size:11px;padding:6px;touch-action:pan-y"></textarea>
      <button class="tm-buy" id="scr-paste-go" style="margin-top:6px">LOAD PASTED SAVE</button></details>`;
}
function bindScrollPanel() {
  const sv = $('scr-save'); if (!sv) return;
  const msg = t => { const m = $('scr-msg'); if (m) m.textContent = t; };
  sv.onclick = () => { exportScroll(msg).then(ok => { if (!ok) return; const keep = $('scr-msg').textContent; renderMenu(); msg(keep); }); };
  $('scr-load').onclick = () => $('scr-fin').click();
  $('scr-fin').onchange = e => { readScrollFile(e.target.files && e.target.files[0], msg); e.target.value = ''; };
  $('scr-copy').onclick = () => copyScrollCode(msg);
  $('scr-link').onclick = () => shareScrollLink(msg);
  const ta = $('scr-paste'); ta.addEventListener('keydown', e => e.stopPropagation());
  $('scr-paste-go').onclick = () => applyScroll(readScroll(ta.value), msg);
}
function scrollLink() { const base = typeof location !== 'undefined' && /^https?:/.test(location.protocol) ? location.origin + location.pathname : BASE_URL; return base + '#scroll=' + encodeURIComponent(scrollCode().slice(4)); }
async function shareScrollLink(msg) {
  const url = scrollLink();
  try { if (navigator.share) { await navigator.share({ title: 'Sword & Dragon save', url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); msg('✔ Link copied. Open it on any device to load this save.'); } catch (e) { msg('Copy blocked: use COPY SAVE CODE.'); }
}
// …#scroll=CODE links (and older #save= / #run= links, handled in their own files)
function importScrollFromHash() {
  if (typeof location === 'undefined') return;
  const m = /[#&]scroll=([^&]+)/.exec(location.hash || ''); if (!m) return;
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  let c = ''; try { c = 'SD2:' + decodeURIComponent(m[1]); } catch (e) {}
  applyScroll(readScroll(c), t => { const tb = $('title-best'); if (tb) tb.textContent = t; });
}

// the title menu gains SAVE & LOAD, before the Chronicle
if (!MENU.some(m => m.id === 'saves')) MENU.splice(MENU.findIndex(m => m.id === 'lore'), 0, { id: 'saves', label: 'SAVE & LOAD', sub: 'Back up your progress, move it to another device' });
var _renderMenuScroll = renderMenu;
renderMenu = function () {
  _renderMenuScroll();
  const it = MENU[menuIdx]; if (!it || state !== 'title') return;
  if (it.id === 'saves') { const p = $('menu-panel'); p.innerHTML = scrollPanelHtml() + '<button class="tm-back show" id="tm-back">◀ BACK TO MENU</button>'; bindScrollPanel(); const bk = $('tm-back'); if (bk) bk.onclick = () => { panelFocus = false; menuIdx = 0; uiTone(400); renderMenu(); }; }
};
