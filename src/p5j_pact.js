
// ======================= THE WYRM'S PACT =======================
// An opt-in difficulty ladder for heroes who have outgrown the hunt (see docs/POWER_REVIEW.md). Each rank adds one
// more rule on top of the ranks below it and multiplies the embers the run earns. A rank is SEALED by reaching
// PACT_SEAL wave (the third wyrm slain) under it; sealing pays a bounty once and opens the next rank.
// meta.pact is the rank chosen on the title screen, meta.pactBest the highest sealed; runPact is this run's rank.
const PACT_MAX = 10, PACT_SEAL = 10, PACT_EMBER = 0.15;
const PACT = [
  { icon: '🪨', name: 'Hardened Hides', desc: 'Foes have 20% more health' },
  { icon: '🌑', name: 'Swarming Dark', desc: '25% more foes each wave, and one more at a time' },
  { icon: '⚔️', name: 'Champions Rise', desc: 'Elites appear twice as often' },
  { icon: '🐉', name: "Wyrm's Fury", desc: 'Dragons have 30% more health and hit 20% harder' },
  { icon: '🛡️', name: 'Cracked Aegis', desc: 'Unbreakable lets blows through up to 15% of max HP; the blood ward holds only 20%' },
  { icon: '🗡️', name: 'Keen Blades', desc: 'Foes deal 20% more damage' },
  { icon: '🩸', name: 'Scarce Mercy', desc: 'All healing is 25% weaker' },
  { icon: '💨', name: 'Relentless', desc: 'Foes move 15% faster' },
  { icon: '💀', name: 'No Second Chances', desc: 'Phoenix Heart and Second Wind cannot raise you' },
  { icon: '👁️', name: 'The Hunt Is On', desc: 'A Rare Hunt stalks every wave without a dragon' }
];
var runPact = 0;
const pactAt = r => runPact >= r;
function pactOpen() { return Math.min(PACT_MAX, (meta.pactBest || 0) + 1); } // highest rank that may be chosen
function chosenPact() { return Math.max(0, Math.min(pactOpen(), Math.floor(meta.pact || 0))); }
function pactMul(r) { return 1 + PACT_EMBER * (r === undefined ? runPact : r); }
function pactBounty(r) { return 40 + 30 * r; }

// enemy-side hooks (spawnEnemy, maxAlive, the elite roll)
function pactFoe(en, type) {
  if (!runPact) return;
  let hp = 1, dm = 1;
  if (pactAt(1)) hp *= 1.2;
  if (pactAt(4) && type === 'dragon') { hp *= 1.3; dm *= 1.2; }
  if (pactAt(6)) dm *= 1.2;
  if (pactAt(8)) en.speed *= 1.15;
  if (hp !== 1) { en.hp = Math.round(en.hp * hp); en.maxHp = en.hp; }
  if (dm !== 1) en.damage = Math.round(en.damage * dm);
}
function pactAlive() { return pactAt(2) ? 1 : 0; }
function pactEliteMul() { return pactAt(3) ? 2 : 1; }
// hero-side hooks (masteryMitigate, healPlayer, the rising powers)
function blowCap() { return pactAt(5) ? 0.15 : BLOW_CAP; }
function wardMax() { return pactAt(5) ? 0.2 : WARD_MAX; }
function pactHealMul() { return pactAt(7) ? 0.75 : 1; }
function pactNoRise() { return pactAt(9); }

// called by startWave once the queue is built: more foes, the Hunt, and the seal
function pactWave(w) {
  if (!runPact) return;
  const boss = waveQueue.includes('dragon');
  if (pactAt(2) && !boss) {
    const extra = Math.ceil(waveQueue.length * 0.25);
    for (let i = 0; i < extra; i++) waveQueue.push(i % 4 === 3 ? 'brute' : (w >= 3 && i % 3 === 2 ? 'archer' : 'grunt'));
  }
  if (pactAt(10) && !boss && w >= 2 && !waveQueue.includes('rare')) waveQueue.splice(Math.floor(waveQueue.length * 0.35), 0, 'rare');
  if (w === 1) bannerSub = `Wyrm's Pact ${ROMAN[runPact]} · embers ×${pactMul().toFixed(2)}`;
  if (w >= PACT_SEAL && runPact > (meta.pactBest || 0)) sealPact(runPact);
}
function sealPact(r) {
  meta.pactBest = r; const b = pactBounty(r); meta.embers += b;
  saveMeta();
  bannerText = `PACT ${ROMAN[r]} SEALED`; bannerSub = `+${b} embers · Pact ${r < PACT_MAX ? ROMAN[r + 1] + ' awaits' : 'mastered'}`; bannerT = bannerMax = 3.5;
  if (player) { addRing(player.x, player.y, 200, '#ff4d4d', 0.7, 10); spawnBurst(player.x, player.y - 24, '#ff6b6b', 26, 'ember'); }
  flash('#b0001a', 0.35); sfx('legend');
}

// ---------- title screen: the Pact picker (lives in the Hunt Briefing, under the omen) ----------
function pactCard() {
  const open = pactOpen(), r = chosenPact(), best = meta.pactBest || 0;
  let seg = '';
  for (let i = 0; i <= open; i++) seg += `<button class="pk-r${i === r ? ' on' : ''}${i && i <= best ? ' sealed' : ''}" data-r="${i}" aria-label="Pact rank ${i}">${i ? ROMAN[i] : '—'}</button>`;
  const rules = r ? PACT.slice(0, r).map((p, i) => `<li class="${i === r - 1 ? 'new' : ''}"><span>${p.icon}</span><b>${p.name}</b> ${p.desc}</li>`).join('') : '<li class="none">No pact: the hunt as it was meant to be.</li>';
  const next = open > best && open <= PACT_MAX ? `Seal Pact ${ROMAN[open]} by reaching wave ${PACT_SEAL} under it (+${pactBounty(open)} embers).` : 'Every rank is sealed. You are the Wyrm\'s equal.';
  return `<div class="pact${r ? ' on' : ''}"><div class="omen-h"><span>THE WYRM'S PACT</span><em>${best ? 'BEST SEALED · ' + ROMAN[best] : 'NONE SEALED YET'}</em></div>
    <div class="pk-seg" id="pact-seg">${seg}</div>
    <div class="pk-mul">${r ? `Pact ${ROMAN[r]} · embers ×${pactMul(r).toFixed(2)}` : 'Choose harsher rules for more embers'}</div>
    <ul class="pk-rules">${rules}</ul><div class="pk-next">${next}</div></div>`;
}
function bindPactCard(p) {
  p.querySelectorAll('#pact-seg button').forEach(b => { b.onclick = ev => { if (ev) ev.stopPropagation(); initAudio(); meta.pact = +b.dataset.r; saveMeta(); sfx(meta.pact ? 'roar' : 'block'); renderMenu(); }; });
}
