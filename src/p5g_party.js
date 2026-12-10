
// ---------- Party cards & buff orbs ----------
// Replaces the flat party rows and buff pills. Each companion gets a heraldic card: a lit
// crest with their class sigil inside an HP ring, name, HP or hire countdown and a bar. When
// fallen the crest becomes a gravestone, the ring fills with revive progress while the hero
// stands at the grave, and a compass arrow points the way. Buffs become gilded orbs whose
// ring drains with the waves (or seconds) left, beside a label that says exactly what is left.
const PC_CLASS = {
  squire:   { col: '#3b6fb6', svg: '<path d="M12 2.5 L19.5 5.2 V11 C19.5 15.8 16.4 19.2 12 21.5 C7.6 19.2 4.5 15.8 4.5 11 V5.2Z"/><path d="M12 6 V18 M7.5 10.5 H16.5" stroke="#1a2440" stroke-width="2" fill="none"/>' },
  ranger:   { col: '#3f8a3a', svg: '<path d="M7 3 C16.5 6 16.5 18 7 21" fill="none" stroke="#fff3d6" stroke-width="2.2"/><path d="M7 3 V21" stroke="#fff3d6" stroke-width="0.9"/><path d="M4 12 H19 M16 9.5 L19.5 12 L16 14.5" stroke="#fff3d6" stroke-width="1.6" fill="none"/>' },
  elf:      { col: '#23907f', svg: '<path d="M5 19.5 C5 9 11 4 20 4 C20 13.5 15 19.5 5 19.5Z"/><path d="M5 19.5 L15 9" stroke="#123d36" stroke-width="1.4" fill="none"/>' },
  elfblade: { col: '#6b5fb0', svg: '<path d="M19.5 3 L21 4.5 L9.5 16 L8 14.5Z"/><path d="M5 13 L11 19 M6.5 17.5 L3.5 20.5" stroke="#fff3d6" stroke-width="2" stroke-linecap="round" fill="none"/>' },
  cleric:   { col: '#c4921f', svg: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5 V5.5 M12 18.5 V21.5 M2.5 12 H5.5 M18.5 12 H21.5 M5.3 5.3 L7.4 7.4 M16.6 16.6 L18.7 18.7 M5.3 18.7 L7.4 16.6 M16.6 7.4 L18.7 5.3" stroke="#fff3d6" stroke-width="1.8" stroke-linecap="round"/>' }
};
const PC_GRAVE = '<path d="M6.5 21.5 V10 A5.5 5.5 0 0 1 17.5 10 V21.5Z"/><path d="M12 8 V16 M9 11 H15" stroke="#2a2630" stroke-width="1.8" fill="none"/><path d="M3.5 21.5 H20.5" stroke="#8a7f70" stroke-width="1.6"/>';
const pcHpCol = f => f > 0.5 ? '#69db7c' : f > 0.25 ? '#ffb347' : '#ff5a4a';

function rebuildParty() {
  const box = $('party'); box.innerHTML = '';
  for (const k of Object.keys(hudCache)) if (/^p[a-z]-\d/.test(k)) delete hudCache[k];
  companions.forEach((c, i) => {
    const cl = PC_CLASS[c.type] || PC_CLASS.squire;
    const card = document.createElement('div'); card.className = 'pc'; card.id = 'pc-' + i;
    card.style.setProperty && card.style.setProperty('--cc', cl.col);
    card.innerHTML = `<div class="pc-ring" id="pr-${i}"><div class="pc-sig"><svg viewBox="0 0 24 24" id="pg-${i}">${cl.svg}</svg></div><i class="pc-arw" id="pa-${i}"></i></div>`
      + `<div class="pc-tx"><div class="pc-nm" id="pl-${i}">${c.name}</div><div class="pc-sub"><span id="ps-${i}"></span><span id="pt-${i}"></span></div><div class="pc-bar"><i id="pb-${i}"></i></div></div>`;
    box.appendChild(card); c._pcOpen = time + 3.5; c._pcSt = '';
  });
}

function updatePartyCards() {
  setClass('party', 'compact', hudCompact());
  companions.forEach((c, i) => {
    const id = 'pc-' + i;
    // unroll the full card for a few seconds whenever something about this ally changes
    const st = c.down ? 'd' : (c.hp < c.maxHp * 0.3 ? 'l' : 'o') + (c.hired ? c.wavesLeft : '');
    if (c._pcSt !== st) { if (c._pcSt !== undefined) c._pcOpen = time + 3.5; c._pcSt = st; }
    setClass(id, 'open', !(time >= (c._pcOpen || 0)));
    setClass(id, 'down', !!c.down);
    if (c.down) {
      const rv = Math.min(1, (c.rev || 0) / 2.5), pct = Math.round(rv * 100);
      setStyle('pr-' + i, 'background', `conic-gradient(#8ce99a 0 ${pct}%, rgba(255,255,255,0.12) ${pct}% 100%)`);
      setStyle('pb-' + i, 'width', pct + '%');
      setText('ps-' + i, rv > 0 ? 'RISING…' : 'FALLEN');
      const dx = (c.gx || c.x) - player.x, dy = (c.gy || c.y) - player.y, d = Math.hypot(dx, dy);
      setText('pt-' + i, d < 66 ? 'stay close' : 'go to grave');
      setStyle('pa-' + i, 'transform', `rotate(${Math.round(Math.atan2(dy, dx) * 180 / Math.PI / 6) * 6}deg)`);
      setStyle('pa-' + i, 'opacity', d < 66 ? '0' : '1');
      setClass(id, 'low', false); setClass(id, 'hit', false);
    } else {
      const f = Math.max(0, c.hp / c.maxHp), pct = Math.round(f * 100), col = pcHpCol(f);
      setStyle('pr-' + i, 'background', `conic-gradient(${col} 0 ${pct}%, rgba(255,255,255,0.12) ${pct}% 100%)`);
      setStyle('pb-' + i, 'width', pct + '%');
      setStyle('pb-' + i, 'background', col);
      setText('ps-' + i, `${Math.max(0, Math.ceil(c.hp))} / ${c.maxHp}`);
      setText('pt-' + i, c.hired ? `hired · ${c.wavesLeft} wave${c.wavesLeft > 1 ? "s" : ""}` : (CTYPES[c.type] ? CTYPES[c.type].name.toLowerCase() : ''));
      setClass(id, 'low', f < 0.3);
      setClass(id, 'hit', c.hitFlash > 0);
    }
    const want = c.down ? 'g' : 'c';
    if (hudCache['pg-' + i + 'k'] !== want) {
      hudCache['pg-' + i + 'k'] = want; const g = $('pg-' + i);
      if (g) g.innerHTML = c.down ? PC_GRAVE : (PC_CLASS[c.type] || PC_CLASS.squire).svg;
    }
  });
}

function renderBuffHud() {
  const parts = [];
  const orb = (key, icon, name, left, total, unit, last) => {
    if (!bfSeen[key]) bfSeen[key] = time + 4;
    const p = Math.round(Math.max(0, Math.min(1, left / Math.max(1, total))) * 100);
    const pips = unit === 'w' ? '<span class="bf-pips">' + '●'.repeat(Math.max(0, left)) + '○'.repeat(Math.max(0, total - left)) + '</span>' : '';
    const when = unit === 'w' ? (last ? 'LAST WAVE' : left + ' waves left') : left + 's left';
    return `<div class="bf${last ? ' last' : ''}" id="bf-${key}"><div class="bf-orb" style="background:conic-gradient(${last ? '#ff9f43' : '#ffd76a'} 0 ${p}%, rgba(255,255,255,0.12) ${p}% 100%)"><b>${icon}</b></div>`
      + `<div class="bf-lbl"><span class="bf-nm">${name}</span><span class="bf-t">${pips}${when}</span></div></div>`;
  };
  for (const id in BUFFS) if (hasBuff(id)) { const b = BUFFS[id], n = activeBuffs[id]; parts.push(orb(id, b.icon, b.name, n, Math.max(b.waves || 2, n), 'w', n <= 1)); }
  if (player && player.shieldT > 0) { const s = Math.ceil(player.shieldT); parts.push(orb('gshield', '🛡️', 'Guardian Shield', s, typeof SHIELD_TIME !== 'undefined' ? SHIELD_TIME : s, 's', s <= 3)); }
  for (const k in bfSeen) if (!(k in activeBuffs) && !(k === 'gshield' && player && player.shieldT > 0)) delete bfSeen[k];
  $('buff-hud').innerHTML = parts.join('');
  for (const k of Object.keys(hudCache)) if (k.indexOf('bf-') === 0) delete hudCache[k];
}
var bfSeen = {};

// ---------- a HUD that gets out of the way ----------
// Phones: allies collapse to their crests and buffs to their orbs, unrolling briefly when they
// change. Everywhere: a side panel fades to a ghost while the hero,
// an ally, a foe, an enemy shot, loot or the herald is underneath it, so the world is never hidden.
function hudCompact() { return W <= 600 || (W < H && W <= 820); }
const HUD_GHOST = ['hud-hero', 'hud-foes', 'party', 'quest-hud', 'buff-hud', 'minimap', 'village-hud', 'combo'];
// The command wheel's anchors are 0x0, so each medallion is tested on its own (and fades less).
const HUD_GHOST_BTN = ['btn-parry', 'btn-dash', 'btn-spin', 'btn-cast', 'btn-ult', 'btn-tower', 'btn-wall', 'btn-fire'];
let hgT = 0, hgRects = [];
// The panels and medallions barely move, so their boxes are measured at most twice a second (and at once
// when the window or the body's classes change) instead of sixteen forced layouts ten times a second.
// Panels hidden under the War Ribbon are never measured: nothing can be seen through them.
var hgBox = {}, hgBoxT = -1, hgBoxSig = '';
function hgRectsFresh() {
  const now = typeof performance !== 'undefined' ? performance.now() : 0, b = typeof document !== 'undefined' && document.body;
  const sig = (typeof innerWidth !== 'undefined' ? innerWidth + 'x' + innerHeight : '') + '|' + (b ? b.className : '');
  if (sig !== hgBoxSig || now - hgBoxT > 500) { hgBox = {}; hgBoxT = now; hgBoxSig = sig; }
}
const HG_RIB_HIDDEN = { 'quest-hud': 1, 'village-hud': 1, 'combo': 1 };
function hgRect(id, el) {
  if (HG_RIB_HIDDEN[id] && typeof document !== 'undefined' && document.body && document.body.classList && document.body.classList.contains && document.body.classList.contains('rib')) return null;
  return hgBox[id] || (hgBox[id] = el.getBoundingClientRect());
}
function hudGhostStep(dt) {
  const cmp = hudCompact();
  setClass('buff-hud', 'compact', cmp);
  for (const k in bfSeen) { const el = $('bf-' + k); if (el && el.classList) setClass('bf-' + k, 'open', time < bfSeen[k]); /* a last-wave buff glows orange on its orb; it no longer stays unrolled over the field */ }
  hgT -= dt; if (hgT > 0) return; hgT = 0.1;
  if (state !== 'play' || !player) { for (const id of HUD_GHOST) setClass(id, 'ghost', false); for (const id of HUD_GHOST_BTN) if ($(id)) setClass(id, 'hghost', false); return; }
  const z = baseScale() * (1 + zoomKick), ox = W / 2 - camCX() * z, oy = H / 2 - camCY() * z;
  const pts = [];
  const add = (x, y, r) => pts.push(ox + x * z, oy + (y - r * 0.6) * z, r * z);
  add(player.x, player.y, 34);
  for (const c of companions) if (!c.down) add(c.x, c.y, 24); else add(c.gx || c.x, c.gy || c.y, 22);
  for (const e of enemies) if (!e.dead) add(e.x, e.y, Math.min(90, (e.r || 18) * 1.4));
  for (const p of projectiles) if (!p.friendly) add(p.x, p.y + 10, 14);
  for (const p of pickups) add(p.x, p.y, 16);
  if (herald) add(herald.x, herald.y, 24);
  hgRectsFresh();
  for (const id of HUD_GHOST) {
    const el = $(id); let hit = false;
    if (el && el.getBoundingClientRect) {
      const r = hgRect(id, el);
      if (r && r.width > 0) for (let i = 0; i < pts.length && !hit; i += 3) {
        const x = pts[i], y = pts[i + 1], rr = pts[i + 2];
        hit = x + rr > r.left && x - rr < r.right && y + rr > r.top && y - rr < r.bottom;
      }
    }
    setClass(id, 'ghost', hit);
  }
  for (const id of HUD_GHOST_BTN) {
    const el = $(id); if (!el) continue; let hit = false;
    if (el.getBoundingClientRect) {
      const r = hgRect(id, el);
      if (r && r.width > 0) for (let i = 0; i < pts.length && !hit; i += 3) {
        const x = pts[i], y = pts[i + 1], rr = pts[i + 2];
        hit = x + rr > r.left && x - rr < r.right && y + rr > r.top && y - rr < r.bottom;
      }
    }
    setClass(id, 'hghost', hit);
  }
}
