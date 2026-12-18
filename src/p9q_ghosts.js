
// ======================= GHOSTS: Wraiths (foe), Souls, and the Wandering Shade (ally) =======================
// Wraiths haunt the night (waves 4+, not villages): they flicker between SOLID and FADED every few seconds;
// while faded they take a fifth of the damage, so you hold your blade and strike when they turn solid. A slain
// wraith may loose a Soul, a wisp you walk into for a heal and ultimate charge. On village waves, once the hero
// has reached wave 5 or freed two souls, a Wandering Shade drifts near the town asking to join: walk up to
// accept and a free Spectre ally follows, rending foes, draining life back to you and wailing to stun them.
var wisps = [], shade = null, soulsFreed = 0;
const WRAITH_CYCLE = 4.2, WRAITH_FADED = 1.5, WRAITH_RES = 0.2, SOUL_LIFE = 7, SHADE_REACH = 76, SPECTRE_WAIL = 9;
CTYPES.spectre = { name: 'Wandering Shade', hp: 95, dmg: 17, speed: 192, r: 18, atk: 0.7, icon: '👻', hireOnly: true, desc: 'A restless spirit. Rends foes, drains life back to you and wails to stun them. Dodges one blow in three.' };
if (typeof PC_CLASS !== 'undefined') PC_CLASS.spectre = { col: '#5fb8c4', svg: '<path d="M12 2.5 C7.5 2.5 5.5 6 5.5 10 V21 L8 18.5 L10 21 L12 18.5 L14 21 L16 18.5 L18.5 21 V10 C18.5 6 16.5 2.5 12 2.5Z"/><circle cx="9.5" cy="10" r="1.4" fill="#0e2a30"/><circle cx="14.5" cy="10" r="1.4" fill="#0e2a30"/>' };

function ghostsActive() { return curKind === 'plain' || curKind === 'boss'; }
function wraithsFor(w) { return w >= 4 && w % 3 !== 2 ? Math.min(5, 1 + Math.floor((w - 4) / 3)) : 0; }

spawnEnemy = (function (orig) {
  return function (type) {
    if (type !== 'wraith') return orig(type);
    const n0 = enemies.length; orig('grunt');
    const e = enemies[enemies.length - 1]; if (!e || enemies.length === n0) return;
    e.type = 'wraith'; e.wraith = true; e.hp = e.maxHp = Math.round(e.maxHp * 0.75); e.speed = 124; e.r = 19;
    e.gt = Math.random() * WRAITH_CYCLE; e.faded = false; e.hasShield = false; e.hitMsgT = 0;
    spawnBurst(e.x, e.y - 20, '#9fe3ee', 10, 'ember');
  };
})(spawnEnemy);

startWave = (function (orig) {
  return function (w) {
    orig(w);
    try {
      wisps = []; shade = null;
      if (ghostsActive()) {
        const n = wraithsFor(w);
        for (let i = 0; i < n; i++) waveQueue.splice(Math.floor(waveQueue.length * (0.3 + 0.12 * i)), 0, 'wraith');
        if (n && w % 3 === 0) { bannerSub = (bannerSub ? bannerSub + ' · ' : '') + '☠ THE DEAD WALK'; }
      }
      if (village && curKind === 'village' && (w >= 5 || soulsFreed >= 2) && !companions.some(c => c.type === 'spectre') && companions.length < 3) {
        const t = village.towns && village.towns[0];
        if (t) shade = { x: Math.max(80, Math.min(WORLD_W - 80, t.x + 110)), y: Math.max(90, Math.min(WORLD_H - 80, t.y + 70)), t: 0 };
      }
    } catch (e) {}
  };
})(startWave);

resetGame = (function (orig) { return function () { orig.apply(this, arguments); wisps = []; shade = null; soulsFreed = 0; }; })(resetGame);

damageEnemy = (function (orig) {
  return function (e, amount) {
    if (e && e.wraith && e.faded) {
      arguments[1] = Math.max(1, Math.round(amount * WRAITH_RES));
      if (time - (e.hitMsgT || 0) > 1.1) { e.hitMsgT = time; addFloatText(e.x, e.y - 50, 'PHASED', '#9fe3ee', 14); }
    }
    return orig.apply(this, arguments);
  };
})(damageEnemy);

addCorpse = (function (orig) {
  return function (e) {
    if (e && e.wraith) {
      spawnBurst(e.x, e.y - 22, '#9fe3ee', 22, 'ember'); addRing(e.x, e.y, 70, '#9fe3ee', 0.5, 5); sfx('cast', e.x, e.y);
      if (Math.random() < 0.55) wisps.push({ x: e.x, y: e.y - 10, life: SOUL_LIFE, ph: rand(0, 6) });
      return;
    }
    return orig.apply(this, arguments);
  };
})(addCorpse);

damageComp = (function (orig) {
  return function (c) {
    if (c && c.type === 'spectre' && !c.down && c.invuln <= 0 && Math.random() < 0.34) { addFloatText(c.x, c.y - 44, 'PHASE', '#9fe3ee', 14); c.invuln = 0.3; return; }
    return orig.apply(this, arguments);
  };
})(damageComp);

updateCompanion = (function (orig) {
  return function (c, dt) {
    if (c.type !== 'spectre' || c.down) return orig(c, dt);
    const T = CTYPES.spectre;
    c.invuln = Math.max(0, c.invuln - dt); c.hitFlash = Math.max(0, c.hitFlash - dt); c.atkCd = Math.max(0, c.atkCd - dt);
    c.windup = Math.max(0, c.windup - dt); c.aim = Math.max(0, c.aim - dt); c.wailT = (c.wailT === undefined ? 4 : c.wailT) - dt;
    c.vx *= 0.82; c.vy *= 0.82; c.x += c.vx * dt; c.y += c.vy * dt;
    const f = FORMATION[c.slot % 3], ax = player.x + f[0], ay = player.y + f[1], speed = T.speed * (1 + 0.05 * (player.upg.swift || 0));
    if (Math.hypot(c.x - player.x, c.y - player.y) > 700) { c.x = ax; c.y = ay; }
    const { en, ed } = nearestEnemyTo(c.x, c.y, 560);
    if (en && ed < 520) {
      if (ed > c.r + en.r + 18) moveCompanion(c, en.x, en.y, speed * 1.1, dt);
      else {
        c.facing = Math.atan2(en.y - c.y, en.x - c.x);
        if (c.atkCd <= 0) {
          c.atkCd = T.atk; c.windup = 0.14;
          suppressUlt = true; damageEnemy(en, compDmg(c), c.facing, 120, false, false, c); suppressUlt = false;
          slashes.push({ x: c.x, y: c.y - 20, ang: c.facing, dir: Math.random() < 0.5 ? 1 : -1, life: 0.16, maxLife: 0.16, R: 48, color: '#9fe3ee' });
          if (player.hp < player.maxHp) { healPlayer(2 + Math.floor(wave / 4)); addFloatText(player.x, player.y - 60, '+drain', '#9fe3ee', 12); }
        }
      }
      if (c.wailT <= 0 && ed < 260) { // the wail: nearby foes reel
        c.wailT = SPECTRE_WAIL; addRing(c.x, c.y, 150, '#9fe3ee', 0.6, 6); sfx('roar', c.x, c.y);
        addFloatText(c.x, c.y - 56, 'WAIL!', '#9fe3ee', 18);
        forEachEnemy(o => { if (o.type !== 'dragon' && !o.rare && Math.hypot(o.x - c.x, o.y - c.y) < 150) o.stun = Math.max(o.stun || 0, 1.1); });
      }
    } else if (Math.hypot(c.x - ax, c.y - ay) > 34) moveCompanion(c, ax, ay, speed * 1.2, dt);
    c.x = Math.max(45, Math.min(WORLD_W - 45, c.x)); c.y = Math.max(55, Math.min(WORLD_H - 45, c.y));
  };
})(updateCompanion);

function stepGhosts(dt) {
  for (const e of enemies) if (e.wraith) {
    e.gt = (e.gt + dt) % WRAITH_CYCLE; const f = e.gt > WRAITH_CYCLE - WRAITH_FADED;
    if (f !== e.faded) { e.faded = f; if (f) spawnBurst(e.x, e.y - 20, '#bfe9f0', 6, 'ember'); }
  }
  for (let i = wisps.length - 1; i >= 0; i--) {
    const w = wisps[i]; w.life -= dt;
    const d = Math.hypot(player.x - w.x, player.y - w.y);
    if (d < 150) { w.x += (player.x - w.x) / d * 220 * dt; w.y += (player.y - w.y) / d * 220 * dt; }
    if (d < 28) {
      wisps.splice(i, 1); soulsFreed++; healPlayer(12 + wave * 2); gainUlt(10);
      addFloatText(player.x, player.y - 70, 'SOUL FREED', '#9fe3ee', 18); spawnBurst(w.x, w.y - 10, '#e8fbff', 14, 'ember'); sfx('potion');
    } else if (w.life <= 0) wisps.splice(i, 1);
  }
  if (shade) {
    shade.t += dt;
    if (Math.hypot(player.x - shade.x, player.y - shade.y) < SHADE_REACH && companions.length < 3 && !companions.some(c => c.type === 'spectre')) {
      const sx = shade.x, sy = shade.y; shade = null;
      recruitCompanion('spectre', { name: 'Wandering Shade' });
      const c = companions[companions.length - 1]; if (c) { c.x = sx; c.y = sy; }
      bannerText = 'A SHADE JOINS'; bannerSub = 'The restless dead fight beside you'; bannerT = 2.6;
    }
  }
}
stepSimulation = (function (orig) { return function (dt) { orig(dt); try { stepGhosts(dt); } catch (e) {} }; })(stepSimulation);

function drawGhostBody(x, y, o) { // o: {facing, alpha, tint, hood, flash, scale, arms}
  const t = time, hov = Math.sin(t * 2.6 + x * 0.01) * 4 - 10;
  ctx.save(); ctx.translate(x, y + hov); ctx.scale(o.scale || 1, o.scale || 1);
  ctx.globalAlpha = 0.22 * o.alpha; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(0, 14 - hov, 16, 7, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = o.alpha;
  const g = ctx.createLinearGradient(0, -44, 0, 18); g.addColorStop(0, o.flash ? '#fff' : o.tint[0]); g.addColorStop(1, o.flash ? '#fff' : o.tint[1]);
  ctx.fillStyle = g; ctx.strokeStyle = o.tint[2]; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-15, 12);
  ctx.bezierCurveTo(-18, -14, -14, -42, 0, -42); ctx.bezierCurveTo(14, -42, 18, -14, 15, 12);
  for (let i = 0; i < 5; i++) { const px = 15 - i * 7.5, w = Math.sin(t * 5 + i * 1.7) * 3; ctx.quadraticCurveTo(px - 2, 20 + w, px - 7.5, 12 + (i % 2 ? 6 : 0) + w * 0.5); }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  const fx = Math.cos(o.facing) * 3; // reaching arms of mist
  ctx.strokeStyle = o.tint[0]; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.globalAlpha = o.alpha * 0.8;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 12, -20); ctx.quadraticCurveTo(s * 22 + fx * 3, -8 + Math.sin(t * 3 + s) * 3, s * 18 + Math.cos(o.facing) * 12, 2 + Math.sin(o.facing) * 5); ctx.stroke(); }
  ctx.globalAlpha = o.alpha;
  ctx.fillStyle = o.hood; ctx.beginPath(); ctx.ellipse(fx, -28, 8, 9, 0, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = o.eye;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(fx + s * 3.2, -29, 1.9, 0, TAU); ctx.fill(); }
  const gl = ctx.createRadialGradient(0, -20, 4, 0, -20, 46); gl.addColorStop(0, o.glow); gl.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = o.alpha * 0.45; ctx.fillStyle = gl; ctx.fillRect(-46, -66, 92, 92);
  ctx.restore();
}
const GH_WRAITH = { tint: ['#7a6fa8', '#2c2748', '#16132a'], hood: '#0b0a16', eye: '#ff5ad2', glow: 'rgba(160,110,255,0.9)' };
const GH_SHADE = { tint: ['#d4f6fb', '#5fb8c4', '#2e7480'], hood: '#12343c', eye: '#ffffff', glow: 'rgba(130,235,245,0.9)' };
drawHumanoid = (function (orig) {
  return function (ent, isPlayer) {
    if (ent.type === 'wraith') drawGhostBody(ent.x, ent.y, { ...GH_WRAITH, facing: ent.facing, alpha: ent.faded ? 0.28 : 0.9, flash: ent.hitFlash > 0, scale: 1.05 });
    else if (ent.type === 'spectre') drawGhostBody(ent.x, ent.y, { ...GH_SHADE, facing: ent.facing, alpha: ent.invuln > 0 ? 0.45 : 0.82, flash: ent.hitFlash > 0, scale: 1 });
    else return orig.apply(this, arguments);
  };
})(drawHumanoid);

function drawGhostExtras() {
  for (const w of wisps) {
    const a = Math.min(1, w.life / 2), y = w.y + Math.sin(time * 4 + w.ph) * 5;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a;
    const g = ctx.createRadialGradient(w.x, y, 1, w.x, y, 22); g.addColorStop(0, '#fff'); g.addColorStop(0.35, 'rgba(150,235,245,0.7)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(w.x - 22, y - 22, 44, 44); ctx.restore();
  }
  if (shade) {
    drawGhostBody(shade.x, shade.y, { ...GH_SHADE, facing: Math.atan2(player.y - shade.y, player.x - shade.x), alpha: 0.85, scale: 1.1 });
    ctx.save(); ctx.textAlign = 'center'; ctx.font = 'bold 13px sans-serif'; ctx.fillStyle = '#d4f6fb'; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 3;
    const ty = shade.y - 78 + Math.sin(time * 3) * 3; ctx.strokeText('A SHADE WISHES TO JOIN', shade.x, ty); ctx.fillText('A SHADE WISHES TO JOIN', shade.x, ty); ctx.restore();
  }
}
worldDraw.push(function () { return wisps.length || shade ? [{ y: 99998, f: drawGhostExtras }] : []; });

// ---- voices and codex for the dead ----
const GH_VO = {
  wraith: ['Cold... so cold...', 'Join us...', 'Your steel cannot hold me...', 'We were here before your walls...', 'Let me in...'],
  shadeAsk: ['Please... I cannot rest. Let me fight.', 'I was a villager once. Take me with you.', 'The dead remember. Let me stand beside you.'],
  shadeJoin: ['At last... a purpose.', 'I will be your shield from beyond.', 'Rest is for later.'],
  soul: ['Go in peace.', 'Rest now.', 'Another soul freed.'],
  spectre: ['They shall not pass.', 'Cold hands, warm heart.', 'I remember how to fight.']
};
const ghPick = a => a[Math.floor(Math.random() * a.length)];
function ghSay(who, kind, line, o) { try { if (typeof say === 'function') say(who, kind, line, o || {}); } catch (e) {} }
var ghWraithSaid = -1;
spawnEnemy = (function (orig) {
  return function (type) {
    const n0 = enemies.length, r = orig.apply(this, arguments);
    if (type === 'wraith' && enemies.length > n0 && ghWraithSaid !== wave) { ghWraithSaid = wave; ghSay(enemies[enemies.length - 1], 'foe', ghPick(GH_VO.wraith), { name: 'Wraith' }); }
    return r;
  };
})(spawnEnemy);
stepGhosts = (function (orig) {
  return function (dt) {
    const had = !!shade, w0 = wisps.length, s0 = soulsFreed, c0 = companions.length;
    orig(dt);
    if (soulsFreed > s0) ghSay(player, 'hero', ghPick(GH_VO.soul), { name: typeof voHero === 'function' ? voHero() : undefined });
    if (had && !shade && companions.length > c0) { const c = companions[companions.length - 1]; ghSay(c, 'ally', ghPick(GH_VO.shadeJoin), { name: 'Wandering Shade', force: true, pri: 3 }); }
    if (shade && !shade._said && shade.t > 1.5 && Math.hypot(player.x - shade.x, player.y - shade.y) < 420) { shade._said = true; ghSay({ x: shade.x, y: shade.y - 20, static: true }, 'ally', ghPick(GH_VO.shadeAsk), { name: 'Wandering Shade', force: true, pri: 3 }); }
  };
})(stepGhosts);
codexMovesHtml = (function (orig) {
  return function () {
    return orig.apply(this, arguments) + '<details class="cx-tips"><summary>THE DEAD</summary><ul class="tm-tips">' +
      '<li><b>Wraiths</b> haunt the night from wave 4. They flicker between solid and faded: faded, they take only a fifth of your blows, so strike when they turn solid.</li>' +
      '<li><b>Souls</b> slain wraiths sometimes loose a wisp. Walk into it for a heal and ultimate charge.</li>' +
      '<li><b>The Wandering Shade</b> drifts near your town on village waves once you reach wave 5 or free two souls. Walk up to it and it joins free: it rends foes, drains life back to you, wails to stun nearby foes and dodges a third of blows.</li></ul></details>';
  };
})(codexMovesHtml);
