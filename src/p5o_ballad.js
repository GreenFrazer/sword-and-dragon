
// ======================= THE BALLAD =======================
// Every run is a story with a name. Each hero is one of a line (`meta.line` counts the fallen): they get a name
// from `heroName(n)`, and a bard keeps the tale as it happens. Each wave is tallied in `bw` (reset by the wrapped
// `startWave()`); when the wave is cleared (the wrapped `settleVillage()`) the most notable thing that happened
// becomes a verse (`balladVerse()`), shown inked in the blessing modal (`#bard-verse`). Run-long tallies sit on
// `ballad.tl` and earn the hero an epithet (`balladEpithet()`). On death the wrapped `startFall()` adds the last
// verse, naming the killer, passes the sword to the heir (`meta.line++`) and writes the illuminated manuscript
// `#go-ballad` on the game-over screen, with a share button that sends the whole ballad as text.
// The ballad rides in the saga (`bl`), so a resumed run keeps its song.
var ballad = null, bw = null;
const BAL_M = ['Aldric', 'Brannoc', 'Cedric', 'Dunstan', 'Edric', 'Godwin', 'Hereward', 'Osric', 'Wulfric', 'Leofric', 'Tobias', 'Aethel'];
const BAL_F = ['Aelith', 'Brigid', 'Cwen', 'Edith', 'Freya', 'Gytha', 'Hild', 'Isolde', 'Maud', 'Rowena', 'Wynn', 'Elfrida'];
const BAL_PLACE = ['Thornwick', 'the Fens', 'Ashby', 'Greyhollow', 'Marrowdale', 'Kestrel Fell', 'Oakhurst', 'Westmere', 'Brackenridge', 'Hollin Moor', 'Saltcombe'];
const BAL_ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
function balHash(n) { n = (n * 2654435761) >>> 0; n ^= n >>> 15; n = (n * 2246822519) >>> 0; return (n ^ (n >>> 13)) >>> 0; }
function heroName(n, sex) { const h = balHash(n + 7), pool = (sex || meta.hero) === 'f' ? BAL_F : BAL_M; return { first: pool[(n * 5 + (h & 3)) % pool.length], place: BAL_PLACE[(h >>> 4) % BAL_PLACE.length] }; }
function lineOrd(n) { return n < BAL_ORD.length ? BAL_ORD[n] : (n + 1) + 'th'; }
function lineNo() { return Math.max(0, Math.floor(meta.line || 0)); }
function newBallad() { const n = lineNo(), nm = heroName(n); return { n, first: nm.first, place: nm.place, sex: meta.hero, verses: [], tl: { dr: 0, tail: 0, saved: 0, lost: 0, close: 0, rare: 0, nem: 0, evo: 0 } }; }
function newWaveTally() { return { k: kills, dragon: '', rare: '', nem: '', tail: false, elite: '', close: false, evo: player && player.evo ? Object.keys(player.evo).length : 0, comp: companions ? companions.length : 0, lost: [], land: '' }; }
// a verse kind that comes back rotates through its variants instead of repeating itself
function pick(arr, w) { const k = BV_KIND.get(arr), used = ballad && k ? ballad.verses.filter(v => v.kind === k).length : 0; return arr[(balHash((ballad ? ballad.n * 31 : 0) + 3) + used + (k ? 0 : w)) % arr.length]; }
function landName() { return biome && biome.name ? biome.name : 'the wilds'; }
function titleCase(s) { return String(s || '').toLowerCase().replace(/\b([a-z])/g, (m, c) => c.toUpperCase()).replace(/ (Of|The|A)\b/g, m => m.toLowerCase()); }

// --- the verses ---
const BV = {
  arrive: ['In {L}, where the goblins had grown bold, / {H} of {P} took up a sword.', 'The ash had hidden the sun a year and more / when {H} of {P} walked out to meet it.', 'No one sent for {H}. / {H} came anyway, out of {P}, with a blade and a bad temper.'],
  land: ['The road ran on into {L}; / the foes there had heard of {H}, and came anyway.', '{H} crossed into {L} with the dawn, / and the dawn did not stay long.', 'Over the ridge lay {L}, / and in it, everything that wanted {H} dead.'],
  dragon: ['Then {E} came down on burning wings, / and {H} stood, and the wyrm fell.', 'The sky caught fire over {L}. / {H} answered it with steel, and {E} did not rise.', 'They will tell of the day {E} died, / and of the small figure that would not run.'],
  tail: ['{H} went where no one goes, behind the wyrm, / and cut its tail away.'],
  nem: ['{E}, who had killed one of the line before, / came back for {H}. It found a grave instead.', '{E} wore a dead hero\'s armour into battle. / {H} took it back.'],
  rare: ['{E} came hunting for a hero\'s hide / and left its hoard in the dust of {L}.', 'Some foes have names. {E} had one. / It is carved on a stone now.'],
  saved: ['The raiders came for the village by night; / {H} held the gate, and every roof still stood at dawn.', 'The villagers did not know {H}\'s name before that wave. / They do now.', 'Fire licked at the thatch, but {H} was quicker; / the children of {L} slept in their own beds.'],
  lost: ['{T} burned while {H} fought on. / The bard sings this verse quietly.', 'Not every house could be saved. / {H} remembers {T}.'],
  evo: ['Something old woke in {H}\'s blade that wave; / the foes who saw it did not see much else.', 'The steel of {H} changed that day, / and it did not change back.'],
  close: ['Bleeding, half-blind, down to a last breath, / {H} would not kneel.', 'Death leaned close enough to whisper. / {H} did not listen.'],
  elite: ['{E} wore its title like armour. / It did not help.', 'They called it {E}. / {H} called it done.'],
  ally: ['A blade-for-hire fell in beside {H}; / two swords sing louder than one.'],
  many: ['{N} foes came over the hill at wave {W}. / {N} foes did not go home.', 'At wave {W} the field ran thick with goblins, / and {H} thinned it by {N}.'],
  plain: ['Wave {W} came and went, as waves do; / {H} was still standing when it ended.', 'The bard was asleep for wave {W}. / {H} was not.', 'Another wave in {L}. Another night\'s work for {H}.']
};
const BV_DEATH = {
  dragon: ['At wave {W}, {K} had the last word. / So ended {H} of {P}.', 'The wyrm\'s fire found {H} at wave {W}, / and the song paused.'],
  nemesis: ['At wave {W}, {K} took the sword from {H}\'s hand / and swore to wait for the heir.'],
  default: ['And at the last, at wave {W}, {K} found the gap in the armour. / So ended {H} of {P}.', 'At wave {W}, {H} met {K}, / and the bard put down the lute.', '{K} struck the blow at wave {W}. / The field of {L} took {H} home.']
};
const BV_KIND = new Map(Object.keys(BV).map(k => [BV[k], k]));
function fillVerse(t, o) { return t.replace(/\{(\w)\}/g, (m, k) => o[k] != null ? o[k] : m); }
function verseVars(extra) { return Object.assign({ H: ballad.first, P: ballad.place, L: landName(), W: wave }, extra || {}); }
function addVerse(kind, tpl, extra) { if (!ballad) return; const t = fillVerse(tpl, verseVars(extra)), v = { w: wave, kind, text: t.charAt(0).toUpperCase() + t.slice(1) }; ballad.verses.push(v); if (ballad.verses.length > 40) ballad.verses.splice(1, 1); return v; }
// the single most notable thing in this wave becomes its verse
function balladVerse() {
  if (!ballad || !bw) return null;
  const tl = ballad.tl, killed = Math.max(0, kills - bw.k), w = wave;
  const evoNow = player && player.evo ? Object.keys(player.evo).length : 0;
  if (bw.dragon) { tl.dr++; const dn = titleCase(bw.dragon); return addVerse('dragon', pick(BV.dragon, w), { E: /^the /i.test(dn) ? dn : 'the ' + dn }); }
  if (bw.nem) { tl.nem++; return addVerse('nem', pick(BV.nem, w), { E: bw.nem }); }
  if (bw.rare) { tl.rare++; return addVerse('rare', pick(BV.rare, w), { E: bw.rare }); }
  if (bw.tail) { tl.tail++; return addVerse('tail', BV.tail[0]); }
  if (typeof villageResult !== 'undefined' && villageResult === 'lost') { tl.lost++; return addVerse('lost', pick(BV.lost, w), { T: 'The village' }); }
  if (bw.lost.length) { tl.lost++; return addVerse('lost', pick(BV.lost, w), { T: bw.lost[0] }); }
  if (typeof villageResult !== 'undefined' && villageResult === 'saved') { tl.saved++; return addVerse('saved', pick(BV.saved, w)); }
  if (bw.close) { tl.close++; return addVerse('close', pick(BV.close, w)); }
  if (evoNow > bw.evo) { tl.evo++; return addVerse('evo', pick(BV.evo, w)); }
  if (bw.elite) return addVerse('elite', pick(BV.elite, w), { E: titleCase(bw.elite) });
  if (companions && companions.length > bw.comp) return addVerse('ally', BV.ally[0]);
  if (killed >= 25) return addVerse('many', pick(BV.many, w), { N: killed });
  return addVerse('plain', pick(BV.plain, w));
}
function balladEpithet(final) {
  if (!ballad) return '';
  const t = ballad.tl;
  if (t.dr >= 3) return 'Bane of Wyrms';
  if (t.tail >= 1) return 'the Tail-Cutter';
  if (t.dr >= 1) return 'the Wyrm-Slayer';
  if (t.nem >= 1) return 'the Avenger';
  if (t.saved >= 2 && !t.lost) return 'Shield of the Villages';
  if (t.rare >= 2) return 'the Huntsman';
  if (t.close >= 3) return 'the Unkillable';
  if (typeof treesFelled !== 'undefined' && treesFelled >= 25) return 'the Tree-Feller';
  if (kills >= 250) return 'the Butcher';
  if (t.lost >= 2) return 'the Ill-Starred';
  if (wave >= 3) return 'the Stubborn';
  return final ? 'the Brief' : 'the Untested';
}
function balladTitle() { return ballad ? `${ballad.first} ${ballad.epithet || balladEpithet()}` : ''; } // once fallen, the name sealed at death everywhere

// --- hooks ---
resetGame = (function (orig) { return function () { ballad = newBallad(); bw = null; return orig.apply(this, arguments); }; })(resetGame); // resetGame() itself starts wave 1
startWave = (function (orig) {
  return function (w) {
    const prevBiome = biome;
    orig.apply(this, arguments);
    try {
      if (!ballad) ballad = newBallad();
      bw = newWaveTally();
      if (w === 1 && !ballad.verses.length) { addVerse('arrive', pick(BV.arrive, 1)); if (!runPact && !pitRun) bannerSub = `${ballad.first} of ${ballad.place} takes up the sword`; }
      else if (biome !== prevBiome && ballad.verses.length && !ballad.verses.some(v => v.kind === 'land' && v.w === w)) addVerse('land', pick(BV.land, w));
    } catch (e) {}
  };
})(startWave);
killEnemy = (function (orig) {
  return function (e) {
    try {
      if (bw && e && enemies.indexOf(e) !== -1) {
        if (e.type === 'dragon') bw.dragon = (e.skin && e.skin.name) || 'the dragon';
        else if (e.nemesis) bw.nem = e.nName || 'the Nemesis';
        else if (e.rare) bw.rare = e.name || 'a named beast';
        else if (e.elite && !bw.elite) bw.elite = e.eName || '';
      }
    } catch (er) {}
    return orig.apply(this, arguments);
  };
})(killEnemy);
severTail = (function (orig) { return function (d) { const r = orig.apply(this, arguments); if (bw) bw.tail = true; return r; }; })(severTail);
damagePlayer = (function (orig) {
  return function () {
    const r = orig.apply(this, arguments);
    if (bw && state === 'play' && player.hp > 0 && player.hp < player.maxHp * 0.15) bw.close = true;
    return r;
  };
})(damagePlayer);
damageHouse = (function (orig) {
  return function (h) {
    const tw = village && village.towns ? village.towns[h.town] : null, was = tw ? tw.lost : true;
    const r = orig.apply(this, arguments);
    if (bw && tw && !was && tw.lost && village.towns.length > 1) bw.lost.push(titleCase(townName(tw)));
    return r;
  };
})(damageHouse);
settleVillage = (function (orig) { return function () { const r = orig.apply(this, arguments); try { if (state === 'play') bw && (bw.verse = balladVerse()); } catch (e) {} return r; }; })(settleVillage);
openUpgradeModal = (function (orig) {
  return function () {
    const r = orig.apply(this, arguments);
    try {
      const box = $('bard-verse'), v = bw && bw.verse;
      if (box) box.innerHTML = v ? `<em>THE BALLAD OF ${balladTitle().toUpperCase()} · VERSE ${ballad.verses.length}</em>` + v.text.split(' / ').map((l, i) => `<span style="animation-delay:${0.25 + i * 0.9}s">${l}</span>`).join('') : '';
    } catch (e) {}
    return r;
  };
})(openUpgradeModal);
startFall = (function (orig) {
  return function () {
    const r = orig.apply(this, arguments);
    try { balladFall(); } catch (e) {}
    return r;
  };
})(startFall);
function balladFall() {
  if (!ballad || ballad.ended) return;
  ballad.ended = true;
  const last = fall && fall.last ? fall.last : null, kn = last && last.n ? last.n : 'an unknown blade';
  const k = last && last.e && last.e.type === 'dragon' ? 'dragon' : (fall && fall.nem ? 'nemesis' : 'default');
  const ke = last && last.e, named = ke && (ke.rare || ke.nemesis || ke.elite || ke.type === 'dragon');
  let K = titleCase(kn);
  if (ke && ke.type === 'dragon' && !/^the /i.test(K)) K = 'the ' + K;
  else if (!named) K = (/^[aeiou]/i.test(kn) ? 'an ' : 'a ') + String(kn).toLowerCase(); // 'a bomber', 'an arrow'
  addVerse('death', pick(BV_DEATH[k], wave), { K });
  ballad.epithet = balladEpithet(true);
  meta.line = lineNo() + 1; saveMeta();
  try { $('go-code').value = metaCode(); } catch (e) {}
  renderBallad();
}
function balladStanzas() {
  const vs = ballad.verses;
  if (vs.length <= 8) return vs;
  return [vs[0], { gap: true }].concat(vs.slice(-6));
}
function renderBallad() {
  const box = $('go-ballad'); if (!box || !ballad) return;
  const heir = heroName(lineNo(), ballad.sex), ord = lineOrd(ballad.n);
  const st = balladStanzas().map((v, i) => v.gap ? '<p class="bl-gap">⁂</p>'
    : `<p class="bl-v${i === 0 ? ' bl-first' : ''}${v.kind === 'death' ? ' bl-death' : ''}"><i>${v.kind === 'death' ? '✝' : 'Wave ' + v.w}</i>${i === 0 ? `<span class="bl-cap">${v.text.charAt(0)}</span>${v.text.slice(1).split(' / ').join('<br>')}` : v.text.split(' / ').join('<br>')}</p>`).join('');
  box.innerHTML = `<div class="bl-kick">THE ${ord.toUpperCase()} OF THE LINE</div><h3 class="bl-title">The Ballad of ${ballad.first} ${ballad.epithet}</h3><div class="bl-orn">❦</div>${st}`
    + `<div class="bl-heir"><span>The sword passes to</span><b>${heir.first} of ${heir.place}</b><span>The song is not finished.</span></div>`
    + `<button class="bl-share" id="bl-share">📜 SHARE THE BALLAD</button>`;
  const b = $('bl-share'); if (b) b.onclick = () => shareBallad(b);
}
function balladText() {
  if (!ballad) return '';
  const lines = [`THE BALLAD OF ${ballad.first.toUpperCase()} ${String(ballad.epithet || balladEpithet()).toUpperCase()}`, `(the ${lineOrd(ballad.n)} of the line, fell at wave ${wave})`, ''];
  for (const v of balladStanzas()) lines.push(v.gap ? '⁂' : v.text.split(' / ').join('\n'), '');
  lines.push('The song is not finished. Take up the sword:');
  return lines.join('\n');
}
async function shareBallad(b) {
  const text = balladText(), url = typeof duelLink === 'function' ? duelLink() : '';
  try { if (navigator.share) { await navigator.share({ title: 'The Ballad of ' + ballad.first, text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text + (url ? '\n' + url : '')); b.textContent = '✔ BALLAD COPIED'; } catch (e) { b.textContent = 'COPY BLOCKED'; }
}
// the saga carries the song
sagaSnapshot = (function (orig) { return function (w) { const s = orig.apply(this, arguments); try { if (ballad) s.bl = { n: ballad.n, f: ballad.first, p: ballad.place, sx: ballad.sex, v: ballad.verses.slice(-40).map(v => ({ w: v.w, k: v.kind, t: v.text })), tl: Object.assign({}, ballad.tl) }; } catch (e) {} return s; }; })(sagaSnapshot);
resumeSaga = (function (orig) {
  return function (s) {
    const r = orig.apply(this, arguments);
    try {
      const b = s && s.bl;
      if (b && typeof b.f === 'string') {
        const clean = x => String(x == null ? '' : x).replace(/[<>&"]/g, '').slice(0, 240);
        ballad = newBallad(); ballad.n = Math.max(0, Math.floor(Number(b.n) || 0)); ballad.first = clean(b.f).slice(0, 24) || ballad.first; ballad.place = clean(b.p).slice(0, 30) || ballad.place; ballad.sex = b.sx === 'f' ? 'f' : 'm';
        if (Array.isArray(b.v)) ballad.verses = b.v.slice(-40).filter(v => v && typeof v.t === 'string').map(v => ({ w: Math.floor(Number(v.w) || 0), kind: clean(v.k).slice(0, 10), text: clean(v.t) }));
        if (b.tl) for (const k in ballad.tl) ballad.tl[k] = Math.max(0, Math.min(999, Math.floor(Number(b.tl[k]) || 0)));
      }
      bw = newWaveTally();
    } catch (e) {}
    return r;
  };
})(resumeSaga);
// the title names the hero who will take up the sword next
renderMenu = (function (orig) {
  return function () {
    try { const m = MENU.find(x => x.id === 'play'); if (m) { const h = heroName(lineNo()); m.sub = lineNo() ? `${h.first} of ${h.place}, the ${lineOrd(lineNo())} of the line, takes up the sword` : `${h.first} of ${h.place} takes up the sword. A dragon every third wave.`; } } catch (e) {}
    return orig.apply(this, arguments);
  };
})(renderMenu);
// rising again un-seals the death name: the song goes on
riseAgain = (function (orig) { return function () { const r = orig.apply(this, arguments); if (ballad && state === 'play') ballad.epithet = null; return r; }; })(riseAgain);
