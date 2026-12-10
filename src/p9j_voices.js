// ======================= VOICES OF THE FIELD: in-world conversation =======================
// The field talks. Heralds call you over and brief you, villagers scream when raiders reach their walls and
// thank you when the wave is won, goblins jeer and break, allies cry out when they fall, the nemesis taunts
// you with the gear it took, and each named wyrm answers its title card with a line drawn from its record
// against your line, which the hero answers. Lines are drawn as scrolls in screen space (after every post
// pass, so never blurred or darkened), tied to the speaker by a tail, typed in letter by letter, and spoken
// in a synthesised babble (formant-filtered blips, each speaker with its own pitch and timbre: no samples).
// `say(who, kind, text, o)` speaks one line; `converse([[who, kind, text], ...])` queues an exchange; at most
// VO_MAX scrolls show at once and each speaker and kind has a cooldown, so the field never chatters.
// Pause → #vo-btn cycles VOICES · ON (scrolls + babble) / TEXT (scrolls only) / OFF (meta.voices).
// Speech is rare on purpose: ambient lines need an empty screen, a quiet spell (VO_AIR seconds since the last
// line) and no crowd round the hero; only story moments (exchanges, pri 3) may share the screen, two at most.
const VO_MAX = 2, VO_CPS = 40, VO_WRAP = 170, VO_AIR = 18, VO_CROWD = 3;
const VO_STYLE = {
  hero: { bg: '#e8eef7', bd: '#3b5b8c', ink: '#14213a', nm: '#3b5b8c', f: 1.0, w: 'sine', fm: 1 },
  ally: { bg: '#eaf4e6', bd: '#3f7a3a', ink: '#16261a', nm: '#2f6a2a', f: 1.0, w: 'triangle', fm: 1 },
  folk: { bg: '#f4e8cc', bd: '#7a5a2e', ink: '#2b1d0c', nm: '#7a5a2e', f: 1.15, w: 'triangle', fm: 1.1 },
  herald: { bg: '#f7edd2', bd: '#c79a1e', ink: '#2b1d0c', nm: '#8a5d00', f: 1.25, w: 'square', fm: 1.2 },
  foe: { bg: '#2a1a14', bd: '#a5412a', ink: '#ffd9c4', nm: '#ff8a65', f: 0.8, w: 'sawtooth', fm: 0.8, rough: true },
  rare: { bg: '#1d1f2a', bd: '#9aa7c7', ink: '#e7ecf7', nm: '#c5d0ea', f: 0.62, w: 'sawtooth', fm: 0.7, rough: true },
  nemesis: { bg: '#1e0b0d', bd: '#e03131', ink: '#ffe3e3', nm: '#ff6b6b', f: 0.55, w: 'sawtooth', fm: 0.65, rough: true },
  wyrm: { bg: '#120806', bd: '#ff7a2a', ink: '#ffe0b8', nm: '#ffb35c', f: 0.32, w: 'sawtooth', fm: 0.5, rough: true, big: true }
};
const VO_KIND_GAP = { foe: 6.5, folk: 9, hero: 7, ally: 5, herald: 2, rare: 6, nemesis: 3, wyrm: 2 };
const VO = {
  heraldCall: ['Hero! A bounty for a steady blade!', 'Over here! The crown has work for you!', 'You there, with the sword! A word!'],
  heraldNag: ['Over here, {h}!', 'The bounty waits, {h}!', 'This way, quickly!'],
  heraldBrief: {
    slay: 'Thin their ranks. The fewer, the better.', archer: 'Their archers pin the roads. Cut the bowstrings.',
    brute: 'Brutes are smashing the fences. Bring them down.', shield: 'Break their shields. Show them steel bites.',
    rare: 'That one has a price on its head. Take it.', timber: 'The town needs timber. Fell a few trees.',
    crate: 'Their supplies are in those crates. Smash them.', charge: 'Ride them down, rider! Charge!',
    clean: 'Slay them without a scratch. Can you?', combo: 'Show me rhythm, hero. Chain your blows.'
  },
  heroAccept: ['Consider it done.', 'Easy coin.', 'Stand back, then.', 'As you wish.'],
  heraldDone: ['Splendid! Come and be paid!', 'Well struck! Your reward is here!'],
  heraldThanks: ['The crown thanks you, {h}.', 'Songs will be sung of this.', 'Gold well earned.'],
  folkRaid: ['Raiders at the walls!', 'They are burning the houses!', 'Help! Help us!', 'Hero, the town!', 'Bar the doors!'],
  folkThanks: ['Bless you, {h}!', 'Hurrah for {h}!', 'The town still stands!', 'We owe you our lives!'],
  campThanks: ['Back to work, lads!', 'They are gone! The logs are safe!', 'Thank you, {h}!'],
  foeSpawn: ['Fresh meat!', 'There it is! Get it!', 'Surround it!', 'For the warband!'],
  foeLow: ['It is bleeding! Finish it!', 'Look, it limps!', 'Now! While it is weak!'],
  foeFear: ['It is a demon!', 'Run! RUN!', 'Nobody told me about this!', 'I want my mum!'],
  foeBrute: ['SMASH!', 'Me crush tiny one!', 'HRRAAAH!'],
  foeArcher: ['Loose!', 'Hold still, will you?', 'Fill it with arrows!'],
  foeBomber: ['Hehehe... boom.', 'Catch!', 'Light the fuse!'],
  foeShield: ['Shields up!', 'Hold the line!', 'You will not pass!'],
  allyDown: ['I am down! Help!', 'Ugh... cannot stand...', '{h}... help me...'],
  allyJoin: ['At your side, {h}.', 'Point me at them.', 'Lead on.'],
  heroLow: ['Not... yet.', 'Is that all?', 'I have had worse.'],
  heroCombo: ['Who is next?', 'Keep coming!', 'Ha! Too slow!'],
  heroNem: ['Then I will take it back.', 'I remember you too.', 'Not this time.'],
  heroWyrm: ['Then let it end here.', 'Come down and say that.', 'I did not come this far to run.'],
  rareSpawn: ['You will make a fine trophy.', 'They say you are good. Show me.', 'I have hunted better.'],
  rareFlee: ['This is not over!', 'Another day, hero!', 'You got lucky!'],
  wyrmCut: ['My TAIL! You will burn for that!', 'Insect! You dare?'],
  wyrmSky: ['Enough! Burn, all of you!', 'Feel the sky fall!'],
  wyrmDie: ['I... will... return...', 'Your line... has not seen... the last of me...']
};
let talks = [], talkQ = [], voClock = 0, voKindT = {}, voNext = { foe: 12, folk: 14, hero: 10 }, voBlipT = 0, voWave = { clear: false, low: false, combo: false, raid: false };
const voPick = a => a[Math.floor(Math.random() * a.length)];
function voHero() { return (typeof ballad !== 'undefined' && ballad && ballad.first) || 'hero'; }
function voFill(t) { return String(t).replace(/\{h\}/g, voHero()); }
function voMode() { return meta.voices === 'text' || meta.voices === 'off' ? meta.voices : 'on'; }
function voHead(s) {
  if (!s) return 60;
  if (s.type === 'dragon') return 175; if (s.type === 'rare') return 104; if (s.type === 'brute') return 90; if (s.nemesis) return 96;
  if (s === herald) return 92; if (s.static) return s.h || 70;
  if (s.t || s.carry !== undefined) return 54; // villagers and camp workers are small folk
  return 76;
}
function voAlive(b) {
  const s = b.who; if (!s || s.static) return true;
  if (s === player) return true;
  if (s === herald) return herald === s;
  if (s.ally && s !== herald) return companions.indexOf(s) >= 0;
  if (s.hp !== undefined && s.type) return enemies.indexOf(s) >= 0;
  return true;
}
// one line from one speaker
function say(who, kind, text, o) {
  o = o || {};
  if (!who || voMode() === 'off') return false;
  if (!o.force && ((voKindT[kind] || 0) > voClock || (voKindT._air || 0) > voClock || talks.length || voCrowded())) return false;
  if (talks.length >= VO_MAX && (o.pri || 1) < 3 && !talks.some(t => t.who === who)) return false; // a full screen only yields to story
  if (!o.force && who._voT && who._voT > voClock) return false;
  if (typeof introT !== 'undefined' && introT > 0 && kind !== 'wyrm') return false;
  for (let i = talks.length - 1; i >= 0; i--) if (talks[i].who === who) talks.splice(i, 1); // one scroll per mouth
  const st = VO_STYLE[kind] || VO_STYLE.foe, txt = voFill(text), shout = st.rough && /!$/.test(txt) && txt.length < 26;
  const b = { who, kind, st, text: txt, name: o.name || '', shout, pri: o.pri || 1, t: 0, shown: 0, life: 1.1 + txt.length * 0.035 + (st.big ? 1.0 : 0), lay: null, pitch: who._voP || (who._voP = 0.86 + Math.random() * 0.32) };
  b.cps = st.big ? VO_CPS * 0.62 : VO_CPS;
  b.life += txt.length / b.cps;
  talks.push(b);
  while (talks.length > VO_MAX) { let lo = 0; for (let i = 1; i < talks.length; i++) if (talks[i].pri < talks[lo].pri || (talks[i].pri === talks[lo].pri && talks[i].t > talks[lo].t)) lo = i; talks.splice(lo, 1); }
  who._voT = voClock + Math.max(4, b.life + 2);
  voKindT[kind] = voClock + (VO_KIND_GAP[kind] || 4);
  voKindT._air = voClock + VO_AIR;
  return true;
}
// a scripted exchange: each line waits for the one before it to be read
function converse(lines, delay) {
  let at = voClock + (delay || 0);
  for (const l of lines) { talkQ.push({ at, who: l[0], kind: l[1], text: l[2], o: Object.assign({ force: true, pri: 3 }, l[3] || {}) }); at += 1.1 + voFill(l[2]).length / VO_CPS + 0.9; }
}
function voCrowded() { let n = 0; for (const e of enemies) if (Math.abs(e.x - player.x) < 230 && Math.abs(e.y - player.y) < 230 && ++n >= VO_CROWD) return true; return false; }
function voClear() { talks = []; talkQ = []; voKindT = {}; voWave = { clear: false, low: false, combo: false, raid: false }; voNext = { foe: voClock + 12, folk: voClock + 10, hero: voClock + 8 }; }

// ---------- the babble ----------
const VO_FORM = [730, 1090, 1450, 2290, 520, 900];
function voBlip(b, ch) {
  if (!actx || muted || voMode() !== 'on') return;
  const n = performance.now(); if (n - voBlipT < 55) return; voBlipT = n;
  const st = b.st, s = b.who, base = 150 * st.f * b.pitch * (s === player && meta.hero === 'f' ? 1.45 : s && s.fem ? 1.4 : 1);
  let pan = 0;
  if (s && s.x != null && typeof cam !== 'undefined') { const cx = cam.x + W / baseScale() / 2; pan = Math.max(-0.7, Math.min(0.7, (s.x - cx) / (W * 0.6))); }
  const vow = VO_FORM[(ch.charCodeAt(0) * 7) % VO_FORM.length] * st.fm, up = b.shout ? 1.25 : 1, f = base * up * (0.92 + Math.random() * 0.16);
  const isQ = /\?/.test(b.text) && b.shown > b.text.length - 4;
  if (b.kind === 'wyrm') {
    voice({ f: f, slide: f * 0.8, dur: 0.11, type: 'sawtooth', vol: 0.09, dist: true, fl: [vow * 0.7, vow * 0.5, 2.5, 'bandpass'], pan, rev: 0.35 });
    nz({ dur: 0.1, vol: 0.05, fl: [600, 240, 1], brown: true, pan });
    return;
  }
  voice({ f, slide: isQ ? f * 1.3 : f * (0.9 + Math.random() * 0.15), dur: b.shout ? 0.075 : 0.06, type: st.w, vol: st.rough ? 0.06 : 0.05, dist: !!st.rough && b.shout, fl: [vow, vow * 0.85, 4, 'bandpass'], pan, rev: 0.12 });
}

// ---------- the director: who speaks, and when ----------
function voNearFoe(maxD, f) {
  let best = null, bd = maxD;
  for (const e of enemies) { if (e.type === 'dragon' || e.rare || e.nemesis || e.flying || e.hp <= 0 || (f && !f(e))) continue; const d = Math.hypot(e.x - player.x, e.y - player.y); if (d < bd && Math.random() < 0.7) { bd = d; best = e; } }
  return best;
}
function voFolk() {
  if (village && village.villagers && village.villagers.length) return village.villagers;
  if (typeof camp !== 'undefined' && camp && camp.workers) return camp.workers;
  return [];
}
function stepVoices(dt) {
  voClock += dt;
  for (let i = talkQ.length - 1; i >= 0; i--) {
    const q = talkQ[i]; if (q.at > voClock) continue;
    if (typeof introT !== 'undefined' && introT > 0 && q.kind !== 'wyrm') { q.at = voClock + 0.3; continue; }
    talkQ.splice(i, 1); if (voAlive({ who: q.who })) say(q.who, q.kind, q.text, q.o);
  }
  for (let i = talks.length - 1; i >= 0; i--) {
    const b = talks[i]; b.t += dt;
    const was = Math.floor(b.shown); b.shown = Math.min(b.text.length, b.shown + dt * b.cps);
    for (let k = was; k < Math.floor(b.shown); k++) { const ch = b.text[k]; if (/[a-z]/i.test(ch) && k % 2 === 0) voBlip(b, ch); }
    if (b.t > b.life || !voAlive(b)) { if (b.t > b.life || b.fade == null) b.fade = b.fade == null ? 0.35 : b.fade; }
    if (b.fade != null) { b.fade -= dt; if (b.fade <= 0) talks.splice(i, 1); }
  }
  if (state !== 'play') return;
  // ambient voices of the fight
  const n = enemies.length;
  if (voClock > voNext.foe && n) {
    voNext.foe = voClock + 28 + Math.random() * 14;
    const low = player.hp < player.maxHp * 0.35, fear = combo >= 14;
    const e = voNearFoe(460);
    if (e) {
      let pool = fear ? VO.foeFear : low ? VO.foeLow : e.type === 'brute' ? VO.foeBrute : e.type === 'archer' ? VO.foeArcher : e.type === 'bomber' ? VO.foeBomber : e.type === 'shield' ? VO.foeShield : VO.foeSpawn;
      say(e, 'foe', voPick(pool));
    }
  }
  if (!voWave.low && player.hp > 0 && player.hp < player.maxHp * 0.22 && n) { voWave.low = true; say(player, 'hero', voPick(VO.heroLow), { name: voHero() }); }
  if (!voWave.combo && combo >= 25) { voWave.combo = true; say(player, 'hero', voPick(VO.heroCombo), { name: voHero() }); }
  // the herald keeps calling until you come
  if (herald && herald.st === 'offer' && (herald._voN || 0) < 2 && Math.hypot(herald.x - player.x, herald.y - player.y) > 260 && voClock > (herald._voNag || 0)) {
    herald._voNag = voClock + 20; if (say(herald, 'herald', voPick(herald._voCalled ? VO.heraldNag : VO.heraldCall), { name: 'THE HERALD', pri: 2 })) { herald._voCalled = true; herald._voN = (herald._voN || 0) + 1; }
  }
  // the last foe falls: the folk cheer
  if (!voWave.clear && !n && waveQueue.length === 0 && wave > 0) {
    voWave.clear = true;
    const fk = voFolk(); let v = null, bd = 1e9;
    for (const f of fk) { const d = Math.hypot(f.x - player.x, f.y - player.y); if (d < bd) { bd = d; v = f; } }
    if (v) say(v, 'folk', voPick(village ? VO.folkThanks : VO.campThanks), { name: voFolkName(v), force: true, pri: 2 });
  }
  // wyrm moments
  for (const d of enemies) {
    if (d.type !== 'dragon') continue;
    if (!d._voIntro && (typeof introT === 'undefined' || introT <= 0)) { d._voIntro = true; voWyrmIntro(d); }
    if (!d._voSky && d.aiState && String(d.aiState).indexOf('sky_') === 0) { d._voSky = true; say(d, 'wyrm', voPick(VO.wyrmSky), { name: voWyrmName(d), force: true, pri: 3 }); }
  }
}
function voFolkName(v) { try { const t = folkLook(v).trade; return t ? String(t).toUpperCase() : 'VILLAGER'; } catch (e) { return 'VILLAGER'; } }
function voWyrmName(d) { const i = typeof wyrmIdx === 'function' ? wyrmIdx(d) : 0; return (typeof WYRM_LORE !== 'undefined' && WYRM_LORE[i]) ? WYRM_LORE[i].n : 'THE WYRM'; }
function voWyrmLine(d) {
  const i = typeof wyrmIdx === 'function' ? wyrmIdx(d) : 0, r = typeof wyrmRec === 'function' ? wyrmRec(i) : { s: 0, b: 0 }, seen = typeof arrSeen !== 'undefined' ? arrSeen[i] : 1;
  if (seen > 1) return 'Did you think I would stay dead, little ' + voHero() + '?';
  if (r.b && r.s) return 'You have slain me ' + r.s + (r.s > 1 ? ' times' : ' time') + '. I have burned ' + r.b + ' of you. I am winning.';
  if (r.b) return 'I have burned ' + r.b + ' of your line. You will be ' + (r.b + 1) + '.';
  if (r.s) return 'Your line has slain me ' + r.s + (r.s > 1 ? ' times' : ' time') + '. I remember every one.';
  return 'Another morsel of the line of ' + ((ballad && ballad.place) || 'nothing') + '. Kneel.';
}
function voWyrmIntro(d) {
  if (typeof pitRun !== 'undefined' && pitRun) return;
  converse([[d, 'wyrm', voWyrmLine(d), { name: voWyrmName(d) }], [player, 'hero', voPick(VO.heroWyrm), { name: voHero() }]], 0.4);
}

// ---------- hooks into the game's own events ----------
spawnHerald = (function (orig) { return function () { const r = orig.apply(this, arguments); if (herald) herald._voNag = voClock + 3.2; return r; }; })(spawnHerald);
acceptQuest = (function (orig) {
  return function () {
    const h = herald, id = h && h.def && h.def.id, r = orig.apply(this, arguments);
    if (h) converse([[h, 'herald', VO.heraldBrief[id] || 'Good luck, hero.', { name: 'THE HERALD' }], [player, 'hero', voPick(VO.heroAccept), { name: voHero(), pri: 2 }]], 0.2);
    return r;
  };
})(acceptQuest);
questDone = (function (orig) { return function () { const r = orig.apply(this, arguments); if (herald) say(herald, 'herald', voPick(VO.heraldDone), { name: 'THE HERALD', force: true, pri: 3 }); return r; }; })(questDone);
questReward = (function (orig) { return function () { const h = herald, r = orig.apply(this, arguments); if (h) say(h, 'herald', voPick(VO.heraldThanks), { name: 'THE HERALD', force: true, pri: 3 }); return r; }; })(questReward);
damageHouse = (function (orig) {
  return function (h, dmg) {
    const fresh = h && !h.dead && !h._voRaid, r = orig.apply(this, arguments);
    if (fresh && village && !voWave.raid) {
      h._voRaid = true; voWave.raid = true; // one cry a wave, not one a house
      let v = null, bd = 1e9;
      for (const f of village.villagers) { if (f.t && f.t.idx !== h.town) continue; const d = Math.hypot(f.x - h.x, f.y - h.y); if (d < bd) { bd = d; v = f; } }
      if (v) say(v, 'folk', voPick(VO.folkRaid), { name: voFolkName(v), pri: 2 });
    }
    return r;
  };
})(damageHouse);
damageComp = (function (orig) {
  return function (c) {
    const was = c && !c.down, r = orig.apply(this, arguments);
    if (was && c.down) say(c, 'ally', voPick(VO.allyDown), { name: c.name, force: true, pri: 2 });
    return r;
  };
})(damageComp);
recruitCompanion = (function (orig) {
  return function () {
    const r = orig.apply(this, arguments), c = companions[companions.length - 1];
    if (c && state === 'play') say(c, 'ally', voPick(VO.allyJoin), { name: c.name, force: true });
    else if (c) c._voJoin = true;
    return r;
  };
})(recruitCompanion);
makeNemesis = (function (orig) {
  return function (en, n) {
    const r = orig.apply(this, arguments);
    const took = n && n.relic ? 'I still wear your ' + n.relic.name + ', ' + voHero() + '.' : n && n.rank > 1 ? 'I have killed ' + n.rank + ' of your kind. Kneel.' : 'Remember me, ' + voHero() + '?';
    converse([[en, 'nemesis', took, { name: en.nName }], [player, 'hero', voPick(VO.heroNem), { name: voHero() }]], 1.4);
    return r;
  };
})(makeNemesis);
makeRare = (function (orig) {
  return function () { const e = orig.apply(this, arguments); e._voSpawn = true; return e; };
})(makeRare);
rareFlee = (function (orig) { return function (e) { const r = orig.apply(this, arguments); if (e) say(e, 'rare', voPick(VO.rareFlee), { name: e.name, force: true, pri: 3 }); return r; }; })(rareFlee);
severTail = (function (orig) { return function (d) { const r = orig.apply(this, arguments); if (d) say(d, 'wyrm', voPick(VO.wyrmCut), { name: voWyrmName(d), force: true, pri: 3 }); return r; }; })(severTail);
killEnemy = (function (orig) {
  return function (e) {
    const drg = e && e.type === 'dragon' && enemies.indexOf(e) >= 0 && !(typeof pitRun !== 'undefined' && pitRun);
    const nm = drg ? voWyrmName(e) : '', x = e && e.x, y = e && e.y;
    const r = orig.apply(this, arguments);
    if (drg && enemies.indexOf(e) < 0) say({ x, y, static: true, h: 120 }, 'wyrm', voPick(VO.wyrmDie), { name: nm, force: true, pri: 3 });
    return r;
  };
})(killEnemy);
startWave = (function (orig) {
  return function () {
    const r = orig.apply(this, arguments); voClear();
    for (const c of companions) if (c._voJoin) { c._voJoin = false; talkQ.push({ at: voClock + 2.6, who: c, kind: 'ally', text: voPick(VO.allyJoin), o: { name: c.name, force: true } }); break; }
    return r;
  };
})(startWave);
resetGame = (function (orig) { return function () { voClear(); return orig.apply(this, arguments); }; })(resetGame);
stepSimulation = (function (orig) {
  return function (dt) {
    const r = orig.apply(this, arguments);
    // rares announce themselves once they are on the field
    for (const e of enemies) if (e._voSpawn) { e._voSpawn = false; talkQ.push({ at: voClock + 1.2, who: e, kind: 'rare', text: voPick(VO.rareSpawn), o: { name: e.name, force: true, pri: 2 } }); }
    return r;
  };
})(stepSimulation);
// speech runs on real time (not the slow motion of a finale or a hit-stop), and only while the fight is live
let voLastNow = -1;
update = (function (orig) {
  return function (now) {
    const r = orig.apply(this, arguments), n = +now || 0;
    const rdt = voLastNow < 0 ? 0 : Math.max(0, Math.min(0.1, (n - voLastNow) / 1000)); voLastNow = n;
    if (state === 'play' && rdt > 0) { try { stepVoices(rdt); } catch (e) {} }
    return r;
  };
})(update);

// ---------- drawing: scrolls on top of the finished frame ----------
function voLayout(b) {
  const big = b.st.big, fs = (big ? 15 : 13) * (phoneish() ? 0.9 : 1), nfs = Math.round(fs * 0.68);
  const font = (b.st.rough ? 'italic 700 ' : '600 ') + fs + "px Georgia, 'Times New Roman', serif", nfont = '800 ' + nfs + 'px Georgia, serif';
  ctx.font = font;
  const words = b.text.split(' '), lines = [], wrap = VO_WRAP * (big ? 1.25 : 1);
  let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (cur && ctx.measureText(t).width > wrap) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur);
  let w = 0; for (const l of lines) w = Math.max(w, +ctx.measureText(l).width || 0);
  if (b.name) { ctx.font = nfont; w = Math.max(w, (+ctx.measureText(b.name).width || 0) + 6); }
  const lh = Math.round(fs * 1.25), pad = big ? 12 : 9;
  b.lay = { font, nfont, fs, nfs, lines, lh, pad, w: Math.ceil(w) + pad * 2, h: lines.length * lh + pad * 2 + (b.name ? nfs + 4 : 0) - 2 };
}
function phoneish() { return typeof W !== 'undefined' && Math.min(W, H) < 520; }
function voPath(x, y, w, h, tx, ty, shout) {
  const r = 7, mid = Math.max(x + 14, Math.min(x + w - 14, tx)), below = ty > y + h;
  ctx.beginPath();
  if (shout) { // a jagged shout
    const pts = [], sx = Math.max(4, Math.round(w / 16)), sy = Math.max(2, Math.round(h / 12));
    for (let i = 0; i <= sx; i++) pts.push([x + w * i / sx, y - (i % 2 ? 5 : 0)]);
    for (let i = 1; i <= sy; i++) pts.push([x + w + (i % 2 ? 5 : 0), y + h * i / sy]);
    for (let i = sx - 1; i >= 0; i--) { const px = x + w * i / sx; if (below && Math.abs(px - mid) < w / sx) { pts.push([mid + 8, y + h]); pts.push([tx, ty]); pts.push([mid - 8, y + h]); } pts.push([px, y + h + (i % 2 ? 5 : 0)]); }
    for (let i = sy - 1; i >= 1; i--) pts.push([x - (i % 2 ? 5 : 0), y + h * i / sy]);
    ctx.moveTo(pts[0][0], pts[0][1]); for (const p of pts) ctx.lineTo(p[0], p[1]); ctx.closePath(); return;
  }
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  if (below) { ctx.lineTo(mid + 7, y + h); ctx.lineTo(tx, ty); ctx.lineTo(mid - 7, y + h); }
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}
// the first hunt's Field Guide plate sits over the field: measured once per guide step, never per frame
let voCo = { step: -1, b: 0 };
function voCoachBottom() {
  if (typeof coach === 'undefined' || !coach || coachDone) return 0;
  if (voCo.step !== coach.step) { voCo = { step: coach.step, b: 0 }; try { voCo.b = bnClear() || 0; } catch (e) {} }
  return voCo.b;
}
function drawVoices() {
  if (!talks.length || (state !== 'play' && state !== 'paused') || (typeof fall !== 'undefined' && fall) || (typeof photoOn !== 'undefined' && photoOn)) return;
  ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const top = Math.max(8, (typeof hfBottom !== 'undefined' && hfBottom > 0 ? hfBottom : 60) + 6, voCoachBottom()), bot = H - 70, placed = [];
  const order = talks.slice().sort((a, b) => b.pri - a.pri), hp = worldToScreen(player.x, player.y - 30);
  for (const b of order) {
    if (!b.lay) voLayout(b);
    const L = b.lay, s = b.who, p = worldToScreen(s.x, s.y - voHead(s));
    const ax = Math.max(10, Math.min(W - 10, p.x)), ay = Math.max(top, Math.min(bot + 30, p.y));
    let x = Math.max(8, Math.min(W - 8 - L.w, ax - L.w / 2)), y = ay - 14 - L.h;
    if (y < top) y = top;
    if (y + L.h > bot) y = bot - L.h;
    for (let k = 0; k < 4; k++) { let moved = false; for (const q of placed) if (x < q.x + q.w && x + L.w > q.x && y < q.y + q.h + 6 && y + L.h + 6 > q.y) { y = q.y - L.h - 8; moved = true; } if (!moved) break; }
    if (y < top) { y = top; for (const q of placed) if (x < q.x + q.w && x + L.w > q.x && y < q.y + q.h + 6 && y + L.h > q.y) x = q.x + q.w / 2 < W / 2 ? q.x + q.w + 8 : q.x - L.w - 8; x = Math.max(8, Math.min(W - 8 - L.w, x)); }
    placed.push({ x, y, w: L.w, h: L.h });
    const pop = Math.min(1, b.t / 0.16), sc = pop < 1 ? 0.6 + 0.4 * pop + Math.sin(pop * Math.PI) * 0.12 : 1;
    let a = b.fade != null ? Math.max(0, b.fade / 0.35) : Math.min(1, b.t / 0.1);
    if (hp.x > x - 24 && hp.x < x + L.w + 24 && hp.y > y - 40 && hp.y < y + L.h + 50) a *= 0.4; // never hide the hero
    const tx = ax, ty = Math.max(y + L.h + 6, ay);
    ctx.save(); ctx.globalAlpha = a;
    ctx.translate(tx, y + L.h); ctx.scale(sc, sc); ctx.translate(-tx, -(y + L.h));
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
    voPath(x, y, L.w, L.h, tx, ty, b.shout);
    ctx.fillStyle = b.st.bg; ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    if (b.st.big) { ctx.strokeStyle = b.st.bd; ctx.globalAlpha = a * (0.35 + 0.2 * Math.sin(time * 6)); ctx.lineWidth = 6; ctx.stroke(); ctx.globalAlpha = a; }
    ctx.strokeStyle = b.st.bd; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
    if (!b.st.rough) { ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 8, y + 2.5); ctx.lineTo(x + L.w - 8, y + 2.5); ctx.stroke(); }
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    let ty2 = y + L.pad - 1;
    if (b.name) { ctx.font = L.nfont; ctx.fillStyle = b.st.nm; ctx.fillText(b.name, x + L.pad, ty2); ty2 += L.nfs + 4; }
    ctx.font = L.font; ctx.fillStyle = b.st.ink;
    let left = Math.floor(b.shown);
    for (const l of L.lines) { if (left <= 0) break; ctx.fillText(l.slice(0, left), x + L.pad, ty2); left -= l.length + 1; ty2 += L.lh; }
    ctx.restore();
  }
  ctx.restore();
}
bloomPass = (function (orig) { return function () { const r = orig.apply(this, arguments); try { drawVoices(); } catch (e) {} return r; }; })(bloomPass);

// ---------- the pause toggle ----------
function voBtnSync() { const b = $('vo-btn'); if (b) b.textContent = { on: '💬 VOICES · ON', text: '💬 VOICES · TEXT', off: '💬 VOICES · OFF' }[voMode()]; }
(function voBind() {
  if (typeof document === 'undefined') return;
  const b = $('vo-btn'); if (b) b.onclick = () => { const m = voMode(); meta.voices = m === 'on' ? 'text' : m === 'text' ? 'off' : 'on'; if (meta.voices === 'off') talks = []; saveMeta(); voBtnSync(); uiTone(meta.voices === 'off' ? 420 : 640); };
  voBtnSync();
})();
