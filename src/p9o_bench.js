// ======================= THE BENCH (#bench) =======================
// Opening the game with #bench at the end of the address plays a dragon wave by itself (the hero
// can't be hurt) on each renderer and quality rung in turn, a few seconds each, and then lists the
// real frame interval (average, median, 95th percentile, share of frames over 17ms) and where the
// time went inside a frame: simulation, drawing the world, the post passes (GPU: upload and copy back
// on their own), the HUD, and the rest (the browser's own work and waiting on the graphics chip).
// It saves nothing: the quality and renderer the player chose are put back afterwards. Local only.
var bench = null, benchHold = false;
function benchWrap(name, key) {
  const f = window[name]; if (typeof f !== 'function') return;
  window[name] = function () { if (!bench || !bench.cur) return f.apply(this, arguments);
    const t = performance.now(); try { return f.apply(this, arguments); } finally { bench.cur[key] += performance.now() - t; } };
}
function benchStats(a) {
  const s = a.slice().sort((x, y) => x - y), n = s.length || 1, avg = a.reduce((x, y) => x + y, 0) / n;
  return { avg, p50: s[Math.floor(n * 0.5)] || 0, p95: s[Math.floor(n * 0.95)] || 0, over: a.filter(x => x > 17.5).length / n };
}
function benchSet(gl, lv) {
  gpu.off = gpu.dead = !gl; gpuLadder(!!gl); gpu.split = gl === 2; gpu.splitSet = true; gpu.trial = null;
  gov.mode = 'bench'; govSet(lv, 'bench'); resizeCanvas();
}
function benchRun() {
  const out = document.createElement('div'); out.id = 'bench-out';
  out.style.cssText = 'position:fixed;left:10px;top:10px;right:10px;z-index:99999;background:rgba(6,6,10,.92);color:#f2e6c4;font:600 15px/1.35 ui-monospace,Menlo,monospace;padding:12px 14px;border:1px solid #c9a24a;border-radius:8px;white-space:pre;overflow:auto;max-height:94vh;pointer-events:none';
  document.body.appendChild(out);
  const say = t => { out.textContent = t; };
  const ua = navigator.userAgent, br = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : /Firefox\//.test(ua) ? 'Firefox' : 'browser';
  const keep = { off: gpu.off, dead: gpu.dead, mode: gov.mode, lv: gov.lv, split: gpu.split, splitSet: gpu.splitSet };
  const plan = [];
  if (gpu.ok) { for (let i = 0; i < 4; i++) plan.push([1, i]); for (let i = 0; i < 4; i++) plan.push([2, i]); }
  plan.push([0, 0], [0, 3], [0, 4]);
  const head = [br + ' · window ' + innerWidth + '×' + innerHeight + ' · devicePixelRatio ' + devicePixelRatio + ' · WebGL2 ' + (gpu.ok ? 'yes' : 'no (' + (gpu.why || '?') + ')')];
  const rows = [];
  let refresh = 0;
  const table = () => head.concat(['', 'renderer   rung   canvas      avg   p50   p95  >17ms |  sim world  post (up  copy)  hud  rest'], rows).join('\n');
  const wait = ms => new Promise(r => setTimeout(r, ms));
  (async () => {
    say(head[0] + '\n\nmeasuring the display…');
    const iv = []; bench = { iv }; await wait(1200); bench = null;
    refresh = benchStats(iv.slice(5)).p50; head.push('title screen: a frame every ' + refresh.toFixed(1) + ' ms (' + Math.round(1000 / refresh) + ' fps) while the page starts up');
    try { localStorage.removeItem('swordDragonSaga'); } catch (e) {}
    meta.voices = 'off'; startGame(); await wait(1500);
    startWave(3); await wait(2500);
    benchHold = true; // Safari losing focus (a screenshot, another window) pauses the game: not during the bench
    for (const [g, lv] of plan) {
      if (state !== 'play') { state = 'play'; for (const id of ['pause-modal', 'upgrade-modal', 'merchant-modal']) { const m = $(id); if (m) m.style.display = 'none'; } }
      benchSet(g, lv); player.invuln = 1e9; player.hp = player.maxHp; introT = 0;
      say(table() + '\n\nmeasuring ' + (g === 2 ? 'GPU split ' : g ? 'GPU ' : 'canvas ') + GOV_LV[lv].n + '…');
      await wait(900);
      const cur = { sim: 0, world: 0, post: 0, hud: 0, busy: 0, off: 0, hid: 0 }, iv = [];
      bench = { cur, iv }; gpuProf = { up: 0, cp: 0, n: 0 };
      await wait(3500);
      const n = Math.max(1, iv.length), st = benchStats(iv), pr = gpuProf; bench = null; gpuProf = null;
      const f = x => (x / n).toFixed(1).padStart(5);
      const rest = st.avg - cur.busy / n;
      rows.push((g === 2 ? 'GPU split' : g ? 'GPU      ' : 'canvas   ') + '  ' + GOV_LV[lv].n.padEnd(5) + '  ' + (canvas.width + '×' + canvas.height).padEnd(10) +
        st.avg.toFixed(1).padStart(5) + st.p50.toFixed(1).padStart(6) + st.p95.toFixed(1).padStart(6) + (Math.round(st.over * 100) + '%').padStart(6) + ' |' +
        (cur.off || cur.hid ? ' !' : '  ') + f(cur.sim).slice(1) + f(cur.world - cur.post) + f(cur.post) + (g ? ' (' + (pr.up / n).toFixed(1).padStart(4) + (pr.cp / n).toFixed(1).padStart(5) + ')' : '   ·    · ') + f(cur.hud) + rest.toFixed(1).padStart(6));
    }
    benchHold = false;
    if (rows.some(r => / !/.test(r))) rows.push('', '! the game left play or the window was hidden during that row: its numbers are not a fight');
    // The probe: one still frame drawn again and again with one layer switched off at a time, timed to
    // the end of the browser's own drawing (a one-pixel read waits for it), on the canvas at LOW.
    say(table() + '\n\nprobing what the browser is slow to draw…');
    benchSet(0, 4); await wait(600);
    const upd = update; update = function () {}; await wait(100);
    const st0 = state; state = 'play';
    const flush = () => ctx.getImageData(0, 0, 1, 1);
    const time = n => { flush(); const t = performance.now(); for (let i = 0; i < n; i++) { render(); flush(); } return (performance.now() - t) / n; };
    const off = (names, fn) => { const k = {}; for (const nm of names) if (typeof window[nm] === 'function') { k[nm] = window[nm]; window[nm] = function () {}; } try { return fn(); } finally { for (const nm in k) window[nm] = k[nm]; } };
    const sb = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'shadowBlur');
    const probes = [
      ['nothing (whole frame)', []], ['lighting (the dark)', ['lightingPass']], ['fire shadows', ['drawLightShadows']], ['sun shadows', ['drawSunShadows']],
      ['grass', ['drawGrass']], ['falling leaves', ['drawLeaves']], ['trees', ['drawTree', 'drawTreeBody']], ['heroes and foes', ['drawHumanoid']],
      ['the wyrm', ['drawDragon']], ['sky layer (grade, fog)', ['drawSkyLayer']], ['colour grade', ['colorGrade']], ['ponds and puddles', ['drawPonds']],
      ['glows', ['drawGlow']], ['minimap', ['drawMinimap']], ['houses and props', ['drawHouse', 'drawProp']], ['ground effects', ['drawArtsGround']],
    ];
    const base = time(12), lines = ['', 'canvas LOW ' + canvas.width + '×' + canvas.height + ': a whole frame, drawn to the end, takes ' + base.toFixed(1) + ' ms. Switching off:'];
    for (const [label, names] of probes.slice(1)) { const t = off(names, () => time(8)); lines.push('  ' + label.padEnd(24) + ('-' + Math.max(0, base - t).toFixed(1)).padStart(7) + ' ms'); }
    if (sb && sb.set) { Object.defineProperty(CanvasRenderingContext2D.prototype, 'shadowBlur', { configurable: true, get: sb.get, set() {} }); const t = time(8); Object.defineProperty(CanvasRenderingContext2D.prototype, 'shadowBlur', sb); lines.push('  ' + 'blurred shadows'.padEnd(24) + ('-' + Math.max(0, base - t).toFixed(1)).padStart(7) + ' ms'); }
    // the GPU hand-over on its own, after the frame is already drawn
    if (gpu.ok) { benchSet(1, 3); await wait(300); const gl = gpu.gl; render(); flush();
      const F = gpu.tex.frame; let up = 0, cp = 0;
      for (let i = 0; i < 8; i++) { ctx.fillStyle = 'rgba(' + i + ',0,0,0.01)'; ctx.fillRect(0, 0, 2, 2); flush();
        let t = performance.now(); gl.bindTexture(gl.TEXTURE_2D, F.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); up += performance.now() - t;
        t = performance.now(); ctx.drawImage(gpu.cv, 0, 0); flush(); cp += performance.now() - t; }
      lines.push('', 'GPU LEAN ' + canvas.width + '×' + canvas.height + ', frame already drawn: sending it to the graphics chip ' + (up / 8).toFixed(1) + ' ms, bringing it back ' + (cp / 8).toFixed(1) + ' ms'); }
    state = st0; update = upd; requestAnimationFrame(update);
    rows.push.apply(rows, lines);
    gpu.off = keep.off; gpu.dead = keep.dead; gpu.split = keep.split; gpu.splitSet = keep.splitSet; gpuLadder(!gpu.dead); gov.mode = keep.mode; govSet(keep.lv, 'bench'); resizeCanvas();
    say(table() + '\n\n' + (gpu.upM ? 'this browser sends a frame to the graphics chip at ' + gpu.upM.toFixed(1) + ' ms per million pixels' + (gpu.trialMs ? '; in play the full path ran ' + gpu.trialMs[0].toFixed(1) + ' ms a frame, the split ' + gpu.trialMs[1].toFixed(1) : '') + ': it plays on the ' + (keep.split ? 'split' : 'full') + ' GPU path\n' : '') + 'ms per frame. world = drawing the scene; post = bloom, tilt, light (GPU: up = sending the frame to the\ngraphics chip, a quarter-size copy when split; copy = bringing the result back); rest = the browser\'s own work and waiting on the graphics chip.\nDone: nothing was saved. Reload without #bench to play.');
    try { console.log('[bench]\n' + table()); } catch (e) {}
    state = 'paused';
  })();
}
if (typeof location !== 'undefined' && /(^|#)bench\b/.test(location.hash || '') && typeof document !== 'undefined' && document.body) {
  togglePause = (function (orig) { return function () { if (benchHold) return; return orig.apply(this, arguments); }; })(togglePause);
  benchWrap('stepSimulation', 'sim'); benchWrap('render', 'world'); benchWrap('bloomPass', 'post'); benchWrap('updateHUD', 'hud');
  update = (function (orig) {
    let prev = 0;
    return function (now) {
      if (bench && prev && typeof now === 'number') bench.iv.push(now - prev);
      if (bench && bench.cur) { if (state !== 'play') bench.cur.off++; if (document.hidden) bench.cur.hid++; }
      if (typeof now === 'number') prev = now;
      if (!bench || !bench.cur) return orig.apply(this, arguments);
      const t = performance.now(); try { return orig.apply(this, arguments); } finally { bench.cur.busy += performance.now() - t; }
    };
  })(update);
  setTimeout(benchRun, 1500);
}
