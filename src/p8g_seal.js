
// ======================= THE BOUND SCROLL: ONE SAVE FILE, SEALED AFTER EVERY WAVE =======================
// Every save scroll now has one name, `sword-and-dragon-save.json`, so a new save replaces the old one.
// Where the browser lets a page keep a file (Chrome and Edge on computers: the File System Access API),
// the first SAVE TO FILES asks where to put it, once. The file handle is kept in IndexedDB, and every
// save after that writes straight over the same file without asking. CHANGE LOCATION picks again;
// UNBIND forgets it. While bound, the game seals the file by itself after every cleared wave (and when
// it returns to the title), with a wax-seal stamp on screen. After a reload the browser may want its
// permission again: that is asked on the BEGIN / CONTINUE tap, never in the middle of a fight.
// Where it can't (Safari, iPhone, Firefox) the share sheet / download still uses the one name, and the
// waystone counts the waves since the last scroll so the player knows when to save one.
// No network: the scroll is only ever a local file.
const SEAL_NAME = 'sword-and-dragon-save.json';
const SEAL_INFO_KEY = 'swordDragonSealInfo';
const SEAL_DUE = 3; // waves without a scroll before the waystone nudges
var sealH = null, sealPend = false, sealQ = Promise.resolve(), sealAsked = false, sealStampT = 0;
var sealInfo = { name: '', t: 0, w: 0, auto: true, last: 0 };
try { const o = JSON.parse(localStorage.getItem(SEAL_INFO_KEY) || 'null'); if (o && typeof o === 'object') sealInfo = Object.assign(sealInfo, { name: String(o.name || '').slice(0, 80), t: +o.t || 0, w: +o.w || 0, auto: o.auto !== false, last: +o.last || 0 }); } catch (e) {}
function saveSealInfo() { try { localStorage.setItem(SEAL_INFO_KEY, JSON.stringify(sealInfo)); } catch (e) {} }

// every save, by any route, has the one name
function scrollName() { return SEAL_NAME; }
function scrollText() { return JSON.stringify(Object.assign({ note: 'Sword & Dragon save scroll. Load it from SAVE & LOAD on the title screen.' }, scrollBundle()), null, 1); }
function sealCan() { return typeof showSaveFilePicker === 'function'; }
// the wave a scroll would carry: the waiting saga's, else the run's next wave
function sealWave() { const s = readSaga(); return s ? s.w : 0; }

// ---------- the handle, kept in IndexedDB (a file handle can't go in localStorage) ----------
function sealDb() {
  return new Promise((res, rej) => {
    if (typeof indexedDB === 'undefined' || !indexedDB) { rej(new Error('no idb')); return; }
    const r = indexedDB.open('swordDragonSeal', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('h');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function sealStore(h) {
  try {
    const db = await sealDb();
    await new Promise((res, rej) => { const tx = db.transaction('h', 'readwrite'), st = tx.objectStore('h'); if (h) st.put(h, 'file'); else st.delete('file'); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
  } catch (e) {}
}
async function sealLoad() {
  try { const db = await sealDb(); return await new Promise(res => { const r = db.transaction('h').objectStore('h').get('file'); r.onsuccess = () => res(r.result || null); r.onerror = () => res(null); }); }
  catch (e) { return null; }
}
async function sealPerm(h, ask) {
  try {
    const o = { mode: 'readwrite' };
    let p = h.queryPermission ? await h.queryPermission(o) : 'granted';
    if (p === 'granted') return true;
    if (ask && h.requestPermission) p = await h.requestPermission(o);
    return p === 'granted';
  } catch (e) { return false; }
}
function sealNoted(name) {
  sealInfo.t = Date.now(); sealInfo.name = name || SEAL_NAME; sealInfo.w = sealWave(); sealInfo.last = sealInfo.w; saveSealInfo(); noteScrollSaved();
}
// writes are queued so an autosave and a tap never interleave
function sealWrite(h) {
  const job = sealQ.then(async () => {
    try { const w = await h.createWritable(); await w.write(scrollText()); await w.close(); sealNoted(h.name); return true; }
    catch (e) { return false; }
  });
  sealQ = job.then(() => {}, () => {});
  return job;
}
async function sealPick() {
  const h = await showSaveFilePicker({ suggestedName: SEAL_NAME, id: 'sword-dragon-save', startIn: 'documents', types: [{ description: 'Sword & Dragon save', accept: { 'application/json': ['.json'] } }] });
  sealH = h; sealPend = false; sealInfo.auto = true; await sealStore(h); return h;
}

// ---------- SAVE TO FILES ----------
var _exportScrollSeal = exportScroll;
exportScroll = async function (msg) {
  if (!sealCan()) { const ok = await _exportScrollSeal(msg); if (ok) { sealInfo.w = sealInfo.last = sealWave(); saveSealInfo(); } return ok; }
  try {
    let h = sealH, fresh = false;
    if (h && !(await sealPerm(h, true))) h = null; // permission refused: choose again
    if (!h) { h = await sealPick(); fresh = true; }
    if (await sealWrite(h)) { sealStamp(fresh ? 'BOUND' : 'SEALED'); msg('✔ ' + (fresh ? 'Bound to ' : 'Overwrote ') + (h.name || SEAL_NAME) + (sealInfo.auto ? '. It now saves itself after every wave.' : '.')); return true; }
    msg('Could not write the save file. Choose it again with CHANGE LOCATION.'); return false;
  } catch (e) {
    if (e && e.name === 'AbortError') { msg(''); return false; }
    return _exportScrollSeal(msg); // picker blocked (iframe, policy): the old download
  }
};
async function sealChange(msg) {
  if (!sealCan()) return false;
  try { const h = await sealPick(); if (await sealWrite(h)) { sealStamp('BOUND'); msg('✔ Now saving to ' + (h.name || SEAL_NAME) + '.'); return true; } }
  catch (e) { if (!(e && e.name === 'AbortError')) msg('Could not choose that place.'); }
  return false;
}
function sealForget() { sealH = null; sealPend = false; sealInfo.name = ''; saveSealInfo(); sealStore(null); }

// ---------- autosave ----------
async function sealAuto(why) {
  if (!sealH || !sealInfo.auto) return false;
  if (!(await sealPerm(sealH, false))) { sealPend = true; return false; }
  sealPend = false;
  const ok = await sealWrite(sealH);
  if (ok && why !== 'quiet') sealStamp('SEALED');
  return ok;
}
// after a reload the browser asks again: do it on the tap that starts a run (a real gesture, out of the fight)
function sealAskOnStart() {
  if (!sealH || !sealInfo.auto || sealAsked) return;
  sealAsked = true; sealPerm(sealH, true).then(ok => { sealPend = !ok; });
}
var _beginRunSeal = beginRun;
beginRun = function () { sealAskOnStart(); return _beginRunSeal.apply(this, arguments); };
var _continueSagaSeal = continueSaga;
continueSaga = function () { sealAskOnStart(); return _continueSagaSeal.apply(this, arguments); };
// after every cleared wave (the merchant opens once the saga is inscribed)
var _openMerchantSeal = openMerchant;
openMerchant = function () { const r = _openMerchantSeal.apply(this, arguments); sealAuto('wave').then(() => sealWaystone()); sealWaystone(); return r; };
// back on the title (rest, quit, after a fall): embers and the saga as they now stand
var _showTitleSeal = showTitle;
showTitle = function () { const r = _showTitleSeal.apply(this, arguments); sealAuto('quiet'); return r; };

// ---------- the wax seal stamp ----------
const SEAL_SVG = `<svg viewBox="0 0 64 64" class="ss-wax" aria-hidden="true"><defs><radialGradient id="ssg" cx="38%" cy="32%" r="70%"><stop offset="0" stop-color="#e8554a"/><stop offset=".55" stop-color="#a3161b"/><stop offset="1" stop-color="#5a0a0e"/></radialGradient></defs>
<path fill="url(#ssg)" d="M32 3c4 0 5 3 8 4s6-1 8 2 0 6 2 8 5 2 5 6-3 5-3 9 3 5 2 8-4 3-5 6 0 6-3 8-6 0-8 2-3 5-7 5-5-3-8-4-6 1-8-2 0-6-2-8-5-2-5-6 3-5 3-9-3-5-2-8 4-3 5-6 0-6 3-8 6 0 8-2 3-5 7-5z"/>
<circle cx="32" cy="32" r="18" fill="none" stroke="#5a0a0e" stroke-width="2" opacity=".7"/><circle cx="32" cy="32" r="18" fill="none" stroke="#ff9d8a" stroke-width=".8" opacity=".5" transform="translate(-.8 -.8)"/>
<path fill="#5a0a0e" d="M22 40c3-1 6-4 7-8-3 1-5 0-6-2 3 0 5-2 6-4-2-1-2-3-1-5 2 2 4 2 6 1 2 3 5 4 8 3-1 3-3 5-6 5 1 3 0 6-3 8 2 0 4 2 4 4-4-1-8 0-11 2-1-2-2-3-4-4z"/>
<path fill="#ff9d8a" opacity=".45" d="M23 39c3-1 5-3 6-7l1 1c-1 3-3 6-6 7z"/></svg>`;
function sealStamp(kind) {
  const el = $('seal-stamp'); if (!el) return;
  const w = sealWave();
  el.innerHTML = SEAL_SVG + `<div class="ss-t"><b>${kind === 'BOUND' ? 'SCROLL BOUND' : 'SAGA SEALED'}</b><span>${w ? 'Wave ' + w + ' · ' : ''}${sealInfo.name || SEAL_NAME}</span></div>`;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  sealStampT = Date.now();
  try { sfx('block'); } catch (e) {}
  clearTimeout(sealStamp._t); sealStamp._t = setTimeout(() => el.classList.remove('show'), 3200);
}

// ---------- the waystone on the merchant screen tells the truth about the file ----------
function sealDueWaves() { const w = sealWave(); return w && w > 1 ? w - Math.max(1, sealInfo.last || 1) : 0; }
function sealWaystone() {
  const b = $('ws-carry'), m = $('ws-msg'); if (!b) return;
  if (sealH && sealInfo.auto) {
    b.textContent = sealPend ? '💾 SAVE TO FILES' : '💾 SEALED ✔';
    // the line is ours until the player's own tap writes there
    if (m && (!m.textContent || m._seal)) { m._seal = true; m.textContent = sealPend ? 'Tap SAVE TO FILES to let the game write ' + (sealInfo.name || SEAL_NAME) + ' again.' : sealInfo.w === sealWave() ? 'Sealed into ' + (sealInfo.name || SEAL_NAME) + ' · wave ' + sealInfo.w : 'Sealing ' + (sealInfo.name || SEAL_NAME) + '…'; }
    b.classList.remove('due');
  } else {
    const due = sealDueWaves();
    b.classList[due >= SEAL_DUE ? 'add' : 'remove']('due');
    if (due >= SEAL_DUE) b.textContent = '💾 SAVE TO FILES · ' + due + ' WAVES UNSAVED';
  }
}
var _renderWaystoneSeal = renderWaystone;
renderWaystone = function () { _renderWaystoneSeal.apply(this, arguments); sealWaystone(); };

// ---------- SAVE & LOAD panel: the bound scroll card ----------
function sealCardHtml() {
  const nm = sealInfo.name || SEAL_NAME;
  let body, btns;
  if (!sealCan()) {
    body = `Every save is called <b class="sl-fn">${SEAL_NAME}</b>. ${scrollTouch() ? 'Save to the same folder and tap <b>Replace</b>: one file, always the latest.' : 'This browser can\'t remember a folder, so repeated downloads may be numbered; Chrome or Edge on a computer can bind one file and save to it after every wave.'}`;
    btns = '';
  } else if (!sealH) {
    body = `Choose where your save lives, once. Every save after that overwrites <b class="sl-fn">${SEAL_NAME}</b> there without asking, and the game seals it after every wave.`;
    btns = `<button class="tm-buy saga-go" id="seal-bind">📜 CHOOSE SAVE FILE</button>`;
  } else {
    body = `Saving to <b>${nm}</b>${sealInfo.t ? ', last sealed ' + agoText(sealInfo.t) + (sealInfo.w ? ' at wave ' + sealInfo.w : '') : ''}.${sealPend ? ' The browser will ask once to let the game write it again.' : ''}`;
    btns = `<button class="tm-buy" id="seal-auto">${sealInfo.auto ? '✔ AUTOSAVE EVERY WAVE: ON' : '✖ AUTOSAVE EVERY WAVE: OFF'}</button><button class="tm-buy" id="seal-move">📁 CHANGE LOCATION</button><button class="tm-buy" id="seal-free">UNBIND</button>`;
  }
  return `<div class="seal-card${sealH ? ' bound' : ''}">${SEAL_SVG}<div class="sc-t"><b>${sealH ? 'BOUND SCROLL' : 'ONE SAVE FILE'}</b><span>${body}</span>${btns ? '<div class="tm-xfer sc-b">' + btns + '</div>' : ''}</div></div>`;
}
var _scrollPanelHtmlSeal = scrollPanelHtml;
scrollPanelHtml = function () { return _scrollPanelHtmlSeal().replace('<div class="tm-pd sv-last">', sealCardHtml() + '<div class="tm-pd sv-last">'); };
var _bindScrollPanelSeal = bindScrollPanel;
bindScrollPanel = function () {
  _bindScrollPanelSeal();
  const msg = t => { const m = $('scr-msg'); if (m) m.textContent = t; };
  const again = () => { const keep = ($('scr-msg') || {}).textContent; renderMenu(); msg(keep || ''); };
  const bind = $('seal-bind'); if (bind) bind.onclick = () => exportScroll(msg).then(again);
  const mv = $('seal-move'); if (mv) mv.onclick = () => sealChange(msg).then(again);
  const au = $('seal-auto'); if (au) au.onclick = () => { sealInfo.auto = !sealInfo.auto; saveSealInfo(); uiTone(sealInfo.auto ? 660 : 300); if (sealInfo.auto) sealAuto('quiet'); again(); };
  const fr = $('seal-free'); if (fr) { let armed = false; fr.onclick = () => { if (!armed) { armed = true; fr.textContent = 'TAP AGAIN TO UNBIND'; uiTone(200, 0.12, 0.08); return; } sealForget(); uiTone(300); again(); msg('Unbound. The file is left where it is.'); }; }
  if (sealH) { const sv = $('scr-save'); if (sv) sv.textContent = '💾 SAVE NOW'; const pd = sv && sv.parentNode && sv.parentNode.parentNode && sv.parentNode.parentNode.querySelectorAll ? [...sv.parentNode.parentNode.querySelectorAll('.tm-pd')].find(e => /downloads as a small/.test(e.textContent)) : null; if (pd) pd.textContent = 'SAVE NOW writes over your bound file at once. To load, pick it, or drop it onto this window.'; }
};

// ---------- boot: fetch the bound file, if any ----------
if (sealCan()) sealLoad().then(h => {
  if (!h) return; sealH = h; if (!sealInfo.name) sealInfo.name = h.name || SEAL_NAME;
  sealPerm(h, false).then(ok => { sealPend = !ok; if (state === 'title' && MENU[menuIdx] && MENU[menuIdx].id === 'saves') renderMenu(); });
});
