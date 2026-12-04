
// ======================= NEMESIS: the foe that killed you remembers =======================
// When an ordinary foe lands the killing blow it becomes your Nemesis (`meta.nemesis`): it gets a name, takes your
// best piece of gear (the relic) and half your purse, and waits for you on the wave where you fell (never a dragon
// wave). In a later run, reaching that wave brings it back as a named, much stronger foe with a crimson aura.
// Slay it to take the relic and purse back plus an ember bounty. If it kills you again it ranks up and keeps the
// better of its relic and your best piece. One nemesis at a time; other deaths leave it waiting.
const NEM_NAMES = ['Grukk', 'Snagtooth', 'Vexra', 'Morgash', 'Skarn', 'Ulgrik', 'Nazzle', 'Brakka', 'Throg', 'Ziggit', 'Krulla', 'Draven'];
const NEM_TITLE = { grunt: 'the Herokiller', archer: 'Deadeye', brute: 'the Bonebreaker', shield: 'the Iron Wall' };
const NEM_MAX = 6;
var nemSeen = false; // spawned already this run
var nemTook = null; // what the nemesis took at this death ({item, gold}); really taken from the hero if they Rise Again
function nemKind(e) { return e && !e.rare && NEM_TITLE[e.type] ? e.type : null; }
function nemFull(n) { return n.name + ' ' + NEM_TITLE[n.type] + (n.rank > 1 ? ' ' + ROMAN[n.rank] : ''); }
function nemWave(n) { const w = Math.max(2, n.w); return w % 3 === 0 ? w - 1 : w; }
function nemBounty(n) { return 30 + 25 * n.rank + 2 * n.w; }
function bestGear() { let b = null; for (const s of SLOTS) { const it = gear[s]; if (it && (!b || itemScore(it) > itemScore(b))) b = it; } return b; }
function cleanItem(it) {
  if (!it || SLOTS.indexOf(it.slot) < 0 || !Array.isArray(it.aff)) return null;
  const aff = it.aff.filter(a => a && AFFIX[a.k] && isFinite(a.v)).slice(0, 4).map(a => ({ k: a.k, v: Math.max(0, Math.min(AFFIX[a.k].pct ? 1 : 500, +a.v)) }));
  const lg = it.legend && LEGEND[it.slot] && it.legend.id === LEGEND[it.slot].id ? LEGEND[it.slot] : null;
  return { slot: it.slot, rarity: Math.max(0, Math.min(3, it.rarity | 0)), aff, power: Math.max(0, Math.min(50, +it.power || 0)), legend: lg, name: String(it.name || 'Relic').slice(0, 40) };
}
function cleanNemesis(n) {
  if (!n || !NEM_TITLE[n.type]) return null;
  const num = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(Number(v)) || lo));
  return { type: n.type, name: NEM_NAMES.indexOf(n.name) >= 0 ? n.name : NEM_NAMES[0], rank: num(n.rank, 1, NEM_MAX), w: num(n.w, 1, 999), purse: num(n.purse, 0, 5000), relic: cleanItem(n.relic), wins: num(n.wins, 1, 999) };
}
// called from startFall(): returns a line for the Killing Blow card (or '')
function nemesisOnDeath(last) {
  const killer = last && last.e, cur = meta.nemesis ? cleanNemesis(meta.nemesis) : null, mine = bestGear();
  const keep = (a, b) => !a ? b : !b ? a : itemScore(b) > itemScore(a) ? b : a;
  let n, kind;
  nemTook = null;
  if (killer && killer.nemesis && cur) {
    n = cur; const p0 = n.purse, held = keep(n.relic, mine), stole = mine && held === mine ? mine : null;
    n.rank = Math.min(NEM_MAX, n.rank + 1); n.wins++; n.relic = cleanItem(held); n.purse = Math.min(5000, n.purse + Math.floor(gold * 0.5)); n.w = Math.max(n.w, wave); kind = 'up';
    nemTook = { item: stole, gold: n.purse - p0 };
  } else if (!cur && nemKind(killer)) {
    n = { type: nemKind(killer), name: NEM_NAMES[Math.floor(Math.random() * NEM_NAMES.length)], rank: 1, w: wave, purse: Math.min(5000, Math.floor(gold * 0.5)), relic: cleanItem(mine), wins: 1 }; kind = 'new';
    nemTook = { item: mine, gold: n.purse };
  } else if (cur) { n = cur; kind = 'wait'; }
  if (!n) return '';
  meta.nemesis = n; saveMeta();
  const took = n.relic ? `your <b>${n.relic.name}</b>` + (n.purse ? ` and ${n.purse} gold` : '') : n.purse ? `${n.purse} of your gold` : 'your pride';
  const who = `<b class="gf-nem">${nemFull(n)}</b>`, where = `It waits for you on <b>wave ${nemWave(n)}</b>.`;
  if (kind === 'new') return `🩸 ${who} is now your <b>NEMESIS</b>. It took ${took}. ${where}`;
  if (kind === 'up') return `🩸 ${who} has beaten you ${n.wins} times and grows stronger. It holds ${took}. ${where}`;
  return `🩸 Your nemesis ${who} still holds ${took}. ${where}`;
}
// Rise Again keeps the run going after the Fall, so what the nemesis took must really be gone: otherwise the
// hero would rise still holding the relic and the gold, and slaying the nemesis later would hand back copies.
function nemTookGold() { return nemTook && state === 'gameover' ? Math.min(gold, nemTook.gold) : 0; }
riseAgain = (function (orig) {
  return function () {
    if (state !== 'gameover' || !player || !nemTook) return orig.apply(this, arguments);
    const t = nemTook, n = meta.nemesis ? cleanNemesis(meta.nemesis) : null; nemTook = null;
    gold = Math.max(0, gold - Math.min(gold, t.gold));
    const lost = t.item && gear[t.item.slot] === t.item ? t.item : null;
    if (lost) { gear[lost.slot] = null; recalcGear(); if (typeof rebuildGear === 'function') rebuildGear(); }
    const r = orig.apply(this, arguments);
    if (n && (lost || t.gold)) addFloatText(player.x, player.y - 128, `${n.name} keeps ${lost ? 'your ' + lost.name : ''}${lost && t.gold ? ' and ' : ''}${t.gold ? t.gold + 'G' : ''}`, '#ff6b6b', 15);
    return r;
  };
})(riseAgain);
renderRiseBtn = (function (orig) {
  return function () {
    const g = gold, k = nemTookGold(); gold -= k; // the price of rising is reckoned on what the nemesis left you
    try { orig.apply(this, arguments); } finally { gold = g; }
    const t = nemTook, nt = $('go-rise-note'), it = t && t.item && gear[t.item.slot] === t.item ? t.item : null;
    if (nt && (it || k)) nt.textContent += ` Your nemesis keeps ${it ? 'your ' + it.name : ''}${it && k ? ' and ' : ''}${k ? k + ' gold' : ''} until you take ${it && k ? 'them' : 'it'} back.`;
  };
})(renderRiseBtn);
function nemesisWave(w) {
  const n = meta.nemesis ? cleanNemesis(meta.nemesis) : null;
  if (!n || nemSeen || w % 3 === 0 || w < nemWave(n)) return;
  nemSeen = true;
  waveQueue.splice(Math.min(waveQueue.length, 2 + Math.floor(waveQueue.length * 0.3)), 0, 'nemesis'); waveTotal++;
}
function makeNemesis(en, n) {
  en.nemesis = true; en.nRank = n.rank; en.nName = nemFull(n); en.elite = false;
  const hm = 3.5 + 1.5 * n.rank;
  en.hp = en.maxHp = Math.round(en.maxHp * hm); en.damage = Math.round(en.damage * (1.2 + 0.15 * n.rank)); en.r = Math.round(en.r * 1.15); en.speed *= 1.08;
  bannerText = 'NEMESIS — ' + en.nName.toUpperCase();
  bannerSub = n.relic ? `It carries your ${n.relic.name}. Take it back.` : 'It has come to finish what it started.';
  bannerT = bannerMax = 3.6;
  sfx('roar'); flash('#8a0010', 0.45); shake = Math.max(shake, 10);
  addRing(en.x, en.y, 140, '#ff2a3a', 0.8, 8);
}
spawnEnemy = (function (orig) {
  return function (type) {
    if (type !== 'nemesis') return orig(type);
    const n = meta.nemesis ? cleanNemesis(meta.nemesis) : null;
    if (!n) return orig('grunt');
    orig(n.type);
    const en = enemies[enemies.length - 1]; if (en) makeNemesis(en, n);
  };
})(spawnEnemy);
startWave = (function (orig) { return function (w) { orig(w); try { nemesisWave(w); } catch (e) {} }; })(startWave);
resetGame = (function (orig) { return function () { nemSeen = false; nemTook = null; orig(); }; })(resetGame);
// called from killEnemy()
function nemesisSlain(e) {
  const n = meta.nemesis ? cleanNemesis(meta.nemesis) : null; if (!n) return;
  const emb = nemBounty(n);
  meta.embers += emb; meta.nemesis = null; meta.nemSlain = (meta.nemSlain || 0) + 1; saveMeta();
  if (n.purse) addFloatText(e.x, e.y - 100, `${n.purse}G spills out`, '#ffd43b', 18);
  if (n.relic || n.purse) dropRelic(e, n); // p8j_reclaim.js: the relic waits as a shrine, the purse as coins
  addFloatText(e.x, e.y - 76, 'NEMESIS SLAIN', '#ff6b6b', 26);
  bannerText = 'NEMESIS SLAIN'; bannerSub = `${e.nName} falls · +${emb} embers` + (n.relic ? ` · reclaim your ${n.relic.name}` : '');
  bannerT = bannerMax = 3.6;
  flash('#ffd43b', 0.5); shake = Math.max(shake, 14); slowT = Math.max(slowT, 0.8); zoomKick = Math.max(zoomKick, 0.08); sfx('legend');
  explosionFx(e.x, e.y, 130, '#ff2a3a', true); addRing(e.x, e.y, 200, '#ffd43b', 0.7, 10);
}
// a crimson aura, a bigger frame and a nameplate
drawHumanoid = (function (orig) {
  return function (ent, isPlayer) {
    if (!ent || !ent.nemesis || ent.ghost && !ent.dead) return orig(ent, isPlayer);
    if (!ent.dead) {
      const p = 0.5 + 0.5 * Math.sin(time * 5);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(ent.x, ent.y, 4, ent.x, ent.y, 62);
      g.addColorStop(0, `rgba(255,40,50,${0.35 + 0.2 * p})`); g.addColorStop(1, 'rgba(255,40,50,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(ent.x, ent.y, 62, 30, 0, 0, TAU); ctx.fill(); ctx.restore();
      ctx.save(); ctx.strokeStyle = `rgba(255,70,70,${0.5 + 0.4 * p})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(ent.x, ent.y + 2, 34, 14, 0, 0, TAU); ctx.stroke(); ctx.restore();
    }
    ctx.save(); ctx.translate(ent.x, ent.y); ctx.scale(1.3, 1.3); ctx.translate(-ent.x, -ent.y); orig(ent, isPlayer); ctx.restore();
    if (!ent.dead) {
      ctx.save(); ctx.font = '700 12px Georgia,serif'; ctx.textAlign = 'center';
      const lbl = '☠ ' + ent.nName.toUpperCase(), w = ctx.measureText(lbl).width + 16, y = ent.y - 86;
      ctx.fillStyle = 'rgba(30,2,6,.85)'; ctx.fillRect(ent.x - w / 2, y - 14, w, 20); ctx.fillStyle = '#ff2a3a'; ctx.fillRect(ent.x - w / 2, y + 5, w * Math.max(0, ent.hp / ent.maxHp), 2);
      ctx.fillStyle = '#ffd6cf'; ctx.fillText(lbl, ent.x, y + 1); ctx.restore();
    }
  };
})(drawHumanoid);
