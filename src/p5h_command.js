
// ---------- Command wheel ----------
// Drives the forged skill medallions laid out in p0_head.html. Each one has a rim ring that
// fills as it readies (cooldown, the next Cast charge, Meteor charge), a clock sweep with the
// seconds left while cooling, a ping when it comes ready, and a gold tag naming the combo when
// pressing it now would chain (Dash → Spin = Whirlwind Rush, Spin → Cast = Arcane Fan,
// Cast → Meteor = Starcall). Button ids and handlers are unchanged.
var skPrev = {}, skPing = {};
function skRing(id, f) {
  const p = Math.round(Math.max(0, Math.min(1, f)) * 100);
  setStyle('sr-' + id, 'background', p >= 100 ? 'var(--rc)' : `conic-gradient(var(--rc) 0 ${p}%, rgba(255,255,255,0.1) ${p}% 100%)`);
}
function skCool(id, rem, total) {
  const on = rem > 0;
  setClass('btn-' + id, 'cool', on);
  if (on) {
    const p = Math.round(Math.max(0, Math.min(1, rem / Math.max(0.01, total))) * 100);
    setStyle('cd-' + id, 'background', `conic-gradient(rgba(6,4,10,0.72) 0 ${p}%, rgba(6,4,10,0.15) ${p}% 100%)`);
    setText('cd-' + id, rem >= 10 ? String(Math.ceil(rem)) : rem.toFixed(1));
  }
}
function skReady(id, ready) {
  if (skPrev[id] === false && ready) skPing[id] = time + 0.5;
  skPrev[id] = ready;
  setClass('btn-' + id, 'ping', time < (skPing[id] || 0));
}
function skChain(id, on, label) {
  setClass('btn-' + id, 'chain', on);
  if (on) setText('tag-' + id, label);
}
function updateSkillHud() {
  const p = player;
  // Dash and Spin: cooldowns
  skCool('dash', p.dashCd, p.dashMaxCd || 1); skRing('dash', 1 - p.dashCd / (p.dashMaxCd || 1)); skReady('dash', p.dashCd <= 0);
  skCool('spin', p.spinCd, p.spinMaxCd || 1); skRing('spin', 1 - p.spinCd / (p.spinMaxCd || 1)); skReady('spin', p.spinCd <= 0);
  // Parry: no cooldown, lights up while the window is open
  setClass('btn-parry', 'up', p.parryT > 0); skRing('parry', 1);
  // Cast: three gems, the ring fills towards the next charge
  const full = 4 * cdrMul();
  for (let i = 0; i < 3; i++) setClass('cg-' + i, 'lit', i < p.cast);
  skRing('cast', p.cast >= 3 ? 1 : 1 - Math.max(0, p.castT) / full);
  skCool('cast', p.cast < 1 ? Math.max(0, p.castT) : 0, full); skReady('cast', p.cast >= 1);
  // Meteor: charge ring, READY with a burning corona
  const u = Math.min(100, Math.floor(p.ult)), ready = p.ult >= 100;
  skRing('ult', u / 100); setText('ult-text', ready ? 'READY' : u + '%');
  setClass('btn-ult', 'ready', ready); skReady('ult', ready);
  // combo prompts: what the last move chains into right now
  const since = time - (p.lastMoveT || -99);
  skChain('spin', p.lastMove === 'dash' && since <= COMBO_WINDOW.rush && p.spinCd <= 0, 'WHIRLWIND');
  skChain('cast', p.lastMove === 'spin' && since <= COMBO_WINDOW.fan && p.cast >= 1, 'ARCANE FAN');
  skChain('ult', p.lastMove === 'cast' && since <= COMBO_WINDOW.star && ready, 'STARCALL');
}
