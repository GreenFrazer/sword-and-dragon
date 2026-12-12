// ======================= THE BENCH (#bench) =======================
// Opening the game with #bench at the end of the address plays a dragon wave by itself (the hero
// can't be hurt) on each renderer and quality rung in turn, a few seconds each, and then lists the
// real frame interval (average, median, 95th percentile, share of frames over 17ms) and where the
// time went inside a frame: simulation, drawing the world, the post passes (GPU: upload and copy back
// on their own), the HUD, and the rest (the browser's own work and waiting on the graphics chip).
// It saves nothing: the quality and renderer the player chose are put back afterwards. Local only.
var bench = null;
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
  gpu.off = gpu.dead = !gl; gpuLadder(!!gl);
  gov.mode = 'bench'; govSet(lv, 'bench'); resizeCanvas();
}
function benchRun() {
  const out = document.createElement('div'); out.id = 'bench-out';
  out.style.cssText = 'position:fixed;left:10px;top:10px;right:10px;z-index:99999;background:rgba(6,6,10,.92);color:#f2e6c4;font:600 15px/1.35 ui-monospace,Menlo,monospace;padding:12px 14px;border:1px solid #c9a24a;border-radius:8px;white-space:pre;overflow:auto;max-height:94vh;pointer-events:none';
  document.body.appendChild(out);
  const say = t => { out.textContent = t; };
  const ua = navigator.userAgent, br = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : /Firefox\//.test(ua) ? 'Firefox' : 'browser';
  const keep = { off: gpu.off, dead: gpu.dead, mode: gov.mode, lv: gov.lv };
  const plan = [];
  if (gpu.ok) for (let i = 0; i < 4; i++) plan.push([1, i]);
  plan.push([0, 0], [0, 3], [0, 4]);
  const head = [br + ' · window ' + innerWidth + '×' + innerHeight + ' · devicePixelRatio ' + devicePixelRatio + ' · WebGL2 ' + (gpu.ok ? 'yes' : 'no (' + (gpu.why || '?') + ')')];
  const rows = [];
  let refresh = 0;
  const table = () => head.concat(['', 'renderer  rung   canvas      avg   p50   p95  >17ms |  sim world  post (up  copy)  hud  rest'], rows).join('\n');
  const wait = ms => new Promise(r => setTimeout(r, ms));
  (async () => {
    say(head[0] + '\n\nmeasuring the display…');
    const iv = []; bench = { iv }; await wait(1200); bench = null;
    refresh = benchStats(iv.slice(5)).p50; head.push('display: a frame every ' + refresh.toFixed(1) + ' ms on the title (' + Math.round(1000 / refresh) + ' Hz)');
    try { localStorage.removeItem('swordDragonSaga'); } catch (e) {}
    meta.voices = 'off'; startGame(); await wait(1500);
    startWave(3); await wait(2500);
    for (const [g, lv] of plan) {
      benchSet(g, lv); player.invuln = 1e9; player.hp = player.maxHp; introT = 0;
      say(table() + '\n\nmeasuring ' + (g ? 'GPU ' : 'canvas ') + GOV_LV[lv].n + '…');
      await wait(900);
      const cur = { sim: 0, world: 0, post: 0, hud: 0, busy: 0 }, iv = [];
      bench = { cur, iv }; gpuProf = { up: 0, cp: 0, n: 0 };
      await wait(3500);
      const n = Math.max(1, iv.length), st = benchStats(iv), pr = gpuProf; bench = null; gpuProf = null;
      const f = x => (x / n).toFixed(1).padStart(5);
      const rest = st.avg - cur.busy / n;
      rows.push((g ? 'GPU     ' : 'canvas  ') + '  ' + GOV_LV[lv].n.padEnd(5) + '  ' + (canvas.width + '×' + canvas.height).padEnd(10) +
        st.avg.toFixed(1).padStart(5) + st.p50.toFixed(1).padStart(6) + st.p95.toFixed(1).padStart(6) + (Math.round(st.over * 100) + '%').padStart(6) + ' |' +
        f(cur.sim) + f(cur.world - cur.post) + f(cur.post) + (g ? ' (' + (pr.up / n).toFixed(1).padStart(4) + (pr.cp / n).toFixed(1).padStart(5) + ')' : '   ·    · ') + f(cur.hud) + rest.toFixed(1).padStart(6));
    }
    gpu.off = keep.off; gpu.dead = keep.dead; gpuLadder(!gpu.dead); gov.mode = keep.mode; govSet(keep.lv, 'bench'); resizeCanvas();
    say(table() + '\n\nms per frame. world = drawing the scene; post = bloom, tilt, light (GPU: up = sending the frame to the\ngraphics chip, copy = bringing it back); rest = the browser\'s own work and waiting on the graphics chip.\nDone: nothing was saved. Reload without #bench to play.');
    try { console.log('[bench]\n' + table()); } catch (e) {}
    state = 'paused';
  })();
}
if (typeof location !== 'undefined' && /(^|#)bench\b/.test(location.hash || '') && typeof document !== 'undefined' && document.body) {
  benchWrap('stepSimulation', 'sim'); benchWrap('render', 'world'); benchWrap('bloomPass', 'post'); benchWrap('updateHUD', 'hud');
  update = (function (orig) {
    let prev = 0;
    return function (now) {
      if (bench && prev && typeof now === 'number') bench.iv.push(now - prev);
      if (typeof now === 'number') prev = now;
      if (!bench || !bench.cur) return orig.apply(this, arguments);
      const t = performance.now(); try { return orig.apply(this, arguments); } finally { bench.cur.busy += performance.now() - t; }
    };
  })(update);
  setTimeout(benchRun, 1500);
}
