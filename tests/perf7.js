// perf: an efficiency test for every speed-up. It runs the built game in a stub that counts what costs
// time in a browser (layout reads, DOM writes, full-frame copies, world draws, rebuilt tables) and
// checks each budget, so a later change that brings the old cost back fails here.
const fs = require('fs'), vm = require('vm'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const code = html.split('<script>\n')[1].split('</script>')[0];
const W = process.argv[2] || 'sword';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok ', m); };

// ---- a stub that counts ----
const C = { rect: 0, gcs: 0, off: 0, cls: 0, style: 0, text: 0 };
const mk = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : (k === 'width' || k === 'height' ? 64 : mk()), apply: () => mk(), set: () => true });
function mkClassList() {
  const s = new Set();
  return {
    add(...a) { for (const c of a) { C.cls++; s.add(c); } }, remove(...a) { for (const c of a) { C.cls++; s.delete(c); } },
    toggle(c, f) { const on = f === undefined ? !s.has(c) : !!f; if (on !== s.has(c)) { C.cls++; on ? s.add(c) : s.delete(c); } return on; },
    contains(c) { return s.has(c); }, get value() { return [...s].join(' '); }, _s: s,
  };
}
function mkStyle() {
  const o = {};
  return new Proxy(o, { set(t, k, v) { C.style++; t[k] = v; return true; }, get(t, k) { if (k === 'setProperty') return (p, v) => { C.style++; t[p] = v; }; if (k === 'getPropertyValue') return p => t[p] || ''; if (k === 'removeProperty') return p => { if (p in t) C.style++; delete t[p]; }; return t[k] === undefined ? '' : t[k]; } });
}
const mkEl = (canvas, id) => {
  const el = {
    id: id || '', style: mkStyle(), children: [], _t: '', classList: mkClassList(),
    get className() { return el.classList.value; }, set className(v) { C.cls++; el.classList._s.clear(); String(v).split(/\s+/).filter(Boolean).forEach(c => el.classList._s.add(c)); },
    firstChild: null, addEventListener() {}, removeEventListener() {}, setAttribute() {}, getAttribute() { return null; }, appendChild(c) { el.children.push(c); return c; }, remove() {},
    insertAdjacentHTML() {}, closest() { return null; }, contains() { return false; }, focus() {}, scrollIntoView() {},
    querySelectorAll() { return []; }, querySelector(q) { const m = el._q || (el._q = {}); return m[q] || (m[q] = mkEl()); }, // one element per selector, as a real page has
    set innerHTML(v) { C.text++; el.children = []; }, get innerHTML() { return ''; },
    set textContent(v) { C.text++; el._t = v; }, get textContent() { return el._t; },
    getBoundingClientRect() { C.rect++; return { left: 10, top: 10, right: 120, bottom: 60, width: 110, height: 50 }; },
    get offsetHeight() { C.off++; return 50; }, get offsetWidth() { C.off++; return 110; }, get offsetTop() { C.off++; return 10; },
  };
  if (canvas) { el.getContext = () => mk(); el.width = 64; el.height = 64; }
  return el;
};
const els = {}; const canvasIds = ['game', 'minimap', 'title-bg', 'go-card', 'banner-cv', 'pz-cv', 'mc-cv', 'ps-cv', 'up-cv', 'go-cv', 'ws-cv', 'rp-cv', 'muster-cv', 'fg-cv'];
const body = mkEl(false, 'body');
const doc = { getElementById: id => els[id] || (els[id] = mkEl(canvasIds.includes(id), id)), addEventListener() {}, hidden: false, visibilityState: 'visible', body, head: mkEl(), createElement: t => mkEl(t === 'canvas'), querySelector: () => null, querySelectorAll: () => [] };
let raf = null, now = 0, roCb = [];
const store = {};
const sb = {
  btoa: s => Buffer.from(s, 'binary').toString('base64'), atob: s => Buffer.from(s, 'base64').toString('binary'), document: doc,
  window: { innerWidth: 900, innerHeight: 600, devicePixelRatio: 2, _l: {}, addEventListener(t, f) { (this._l[t] = this._l[t] || []).push(f); }, dispatchEvent(e) { (this._l[e.type] || []).forEach(f => f(e)); } }, innerWidth: 900, innerHeight: 600,
  performance: { now: () => now }, requestAnimationFrame: f => { raf = f; },
  localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
  getComputedStyle: el => { C.gcs++; return { display: (el.style && el.style.display) || 'block', visibility: 'visible' }; },
  ResizeObserver: function (cb) { this.observe = el => { roCb.push(() => cb([{ target: el, borderBoxSize: [{ blockSize: 44 }] }])); }; },
  Math, console, setTimeout: f => { try { f(); } catch (e) {} }, Event: function (t) { this.type = t; },
};
sb.window.document = doc; sb.__SEEN = new Set(); vm.createContext(sb); vm.runInContext(code, sb);
const step = () => { now += 16.7; const f = raf; raf = null; f(now); roCb.forEach(f => f()); };
const run = s => vm.runInContext(s, sb);
const zero = () => { for (const k in C) C[k] = 0; };
const frames = (n) => { for (let i = 0; i < n; i++) step(); };

run(`Date.now=()=>1e12;meta.grave=null;selectedWeapon='${W}';beginRun()`); frames(30);
ok(run('state') === 'play', 'run started');
run('player.hp=player.maxHp=1e9;enemies.length=0;waveQueue.length=0;introT=0'); frames(5);

// ---- 1. one layout a frame: the HUD in play measures almost nothing ----
run(`body.classList.add('rib')`.replace('body', 'document.body'));
for (let i = 0; i < 6; i++) run(`spawnEnemy('grunt')`);
run('waveQueue.length=0;enemies.forEach(e=>{e.speed=0})'); frames(10);
zero(); frames(120);
ok(C.rect / 120 < 1, `layout reads under 1 a frame (${(C.rect / 120).toFixed(2)}; was ~30)`);
ok(C.gcs / 120 < 0.5, `getComputedStyle under 0.5 a frame (${(C.gcs / 120).toFixed(2)}; was ~10)`);
ok(C.off / 120 < 0.5, `offset reads under 0.5 a frame (${(C.off / 120).toFixed(2)})`);
// ---- 2. no DOM write without a change: a quiet field writes (almost) nothing ----
run('enemies.forEach(e=>{e.vx=e.vy=0;e.atkTimer=99})');
frames(30); zero(); frames(120);
const writes = (C.cls + C.style + C.text) / 120;
ok(writes < 0.5, `no DOM writes on a quiet frame (${writes.toFixed(1)}: class ${(C.cls / 120).toFixed(1)}, style ${(C.style / 120).toFixed(1)}, text ${(C.text / 120).toFixed(1)})`);
ok(C.cls / 120 < 1, `class writes under 1 a frame (${(C.cls / 120).toFixed(2)})`);
// setClassOn and the favour chip leave an unchanged element alone
run(`__e=document.createElement('div');__e.classList.add('off')`); zero(); run(`setClassOn(__e,'off',true);setClassOn(__e,'on',false)`);
ok(C.cls === 0, 'setClassOn writes nothing when the class is already right');
run(`__f=document.createElement('div');favPaint(__f,true,'X',50,'#fff')`); zero(); run(`favPaint(__f,true,'X',50,'#fff')`);
ok(C.style + C.text === 0, 'the favour chip repaints nothing when nothing changed');

// ---- 3. the wind field: one table a frame however many ask ----
run('__wb=0;windBuild=(function(o){return function(){__wb++;return o.apply(this,arguments)}})(windBuild)');
run('__wb=0;time+=0.016;for(let i=0;i<600;i++)windAt(player.x+i,player.y+i*0.3)');
ok(run('__wb') === 1, `600 wind questions build 1 table (${run('__wb')})`);
run('gusts=[{p:player.x*windDX+player.y*windDY,w:150,a:0.9,v:0}];time+=0.016');
const werr = run('(()=>{let m=0;for(let i=-400;i<400;i+=3){const x=player.x+i,y=player.y;m=Math.max(m,Math.abs(windAt(x,y)-windGust(x*windDX+y*windDY,windBase())))}return m})()');
ok(werr < 0.005, `wind table matches the direct sum (max error ${werr.toFixed(5)})`);

// ---- 4. collisions and loops ----
run('__ta=0;treeAlive=(function(o){return function(t){__ta++;return o(t)}})(treeAlive)');
run('trees.forEach((t,i)=>{t.x=50+i*3;t.y=50})'); run('__ta=0;player.x=1500;player.y=1200;pushOutOfTrees(player,10)');
ok(run('__ta') === 0, `far trees are skipped before treeAlive (${run('__ta')} checks for ${run('trees.length')} trees)`);
run(`enemies.length=0;for(let i=0;i<300;i++)spawnEnemy('grunt');waveQueue.length=0`);
run('__ix=0;const __io=Array.prototype.indexOf;enemies.indexOf=function(){__ix++;return __io.apply(this,arguments)}');
run('__n=0;forEachEnemy(e=>{__n++})'); ok(run('__n') === run('enemies.length') && run('__ix') === 0, `forEachEnemy over 300 foes: no search while the list is unchanged (${run('__ix')})`);
run('__s0=feeSnaps[0];forEachEnemy(()=>{});forEachEnemy(()=>forEachEnemy(()=>{}))');
ok(run('feeSnaps[0]===__s0') && run('feeSnaps.length') <= 2, 'forEachEnemy reuses its snapshot arrays');
run('__n=0;__all=enemies.length;forEachEnemy(e=>{__n++;const j=enemies.indexOf(e);if(j>=0&&j+1<enemies.length)enemies.splice(j+1,1)})');
ok(run('__n') === Math.ceil(run('__all') / 2), `foes removed mid-loop are skipped (${run('__n')} of ${run('__all')})`);
run('delete enemies.indexOf;enemies.length=0');

// ---- 4b. foe spacing is a sweep, not every pair, and still separates every touching pair ----
run(`enemies.length=0;companions.length=0;for(let i=0;i<120;i++)spawnEnemy('grunt');waveQueue.length=0;
  const order=enemies.slice().sort(()=>Math.random()-0.5);
  order.forEach((e,k)=>{const p=k>>1,gx=p%10,gy=(p/10)|0;e.flying=false;e.r=12;e.x=200+gx*90+(k&1)*14;e.y=200+gy*90+(k&1)*3;e.vx=e.vy=0;});
  player.x=5;player.y=5;
  __bp=0;bodyPush=(function(o){return function(){__bp++;return o.apply(this,arguments)}})(bodyPush);separateEnemies(1/60)`);
const bp = run('__bp'), all = 120 * 119 / 2;
ok(bp < all / 5, `120 foes test ${bp} pairs (hero included), not all ${all}`);
const worst = run(`(()=>{let m=1e9;const by={};enemies.forEach(e=>{const k=Math.round((e.x-200)/90)+','+Math.round((e.y-200)/90);(by[k]=by[k]||[]).push(e)});
  for(const k in by){const [a,b]=by[k];if(!b)continue;m=Math.min(m,Math.hypot(a.x-b.x,a.y-b.y)-(a.r+b.r)*FOE_SEP)}return m})()`);
ok(worst > -0.01, `every touching pair is pushed apart (closest ${worst.toFixed(3)})`);
run('enemies.length=0');

// ---- 5. post passes copy only what they read ----
run('__pg=[];postGrab=(function(o){return function(){__pg.push([...arguments]);return o.apply(this,arguments)}})(postGrab)');
run('canvas.width=1600;canvas.height=1200;fxDirty=true;state="play";govSet(0,"test");meta.haze=true');
run('fires=[{x:camCX()+40,y:camCY(),life:20,tick:1}];__pg=[];hazePass()'); // at the centre of the view
const hz = run('__pg[0]||null');
ok(hz && hz.length === 4 && hz[2] * hz[3] < 1600 * 1200 * 0.5, `heat haze copies a region, not the frame (${hz ? hz.map(Math.round).join('×') : 'none'})`);
run('fires=[];refWaves=[{x:camCX(),y:camCY(),maxR:200,life:0.5,max:1,str:1,col:"#fff"}];__pg=[];refractPass()');
const rf = run('__pg[0]||null');
ok(rf && rf.length === 4 && rf[2] * rf[3] < 1600 * 1200 * 0.5, `refraction copies a region, not the frame (${rf ? rf.map(Math.round).join('×') : 'none'})`);
run('refWaves=[]');

// ---- 6. the governor: steps down under load, undoes a display cap, climbs back, remembers ----
run('gov.mode="auto";govSet(0,"test");gov.ceil=0;gov.capT=null;gov.check=null;gov.log=[]');
run('for(let i=0;i<400;i++)govFrame(33.3)');
ok(run('gov.lv') === 0 && run('gov.log.some(l=>l.why==="cap")'), 'a steady 30 fps cap is recognised and undone (lv ' + run('gov.lv') + ')');
run('gov.capT=null;gov.ceil=0;__cost=[30,24,21,18,15];for(let i=0;i<3000;i++)govFrame(__cost[gov.lv])');
ok(run('gov.lv') === 3, 'real load settles on the first rung that holds (' + run('GOV_LV[gov.lv].n') + ')');
ok(run('Math.min(govDpr(),window.devicePixelRatio)') === 1.5 && run('canvas.width') === Math.round(900 * 1.5), `LEAN draws at 1.5× (canvas ${run('canvas.width')})`);
ok(JSON.parse(store.swordDragonGov || '{}').lv === 3, 'the rung is remembered for this device');
run('for(let i=0;i<3000;i++)govFrame(12)');
ok(run('gov.lv') === 0, 'a smooth stretch climbs back to HIGH');
run('govCycle()'); ok(run('gov.mode') === 'high' && run('gov.lv') === 0, 'QUALITY → HIGH'); run('for(let i=0;i<400;i++)govFrame(40)'); ok(run('gov.lv') === 0, 'HIGH holds under load');
run('govCycle()'); ok(run('gov.mode') === 'low' && run('gov.lv') === 4 && !run('govOn("haze")') && !run('govOn("bloom")'), 'QUALITY → LOW turns the passes off');
run('govCycle()'); ok(run('gov.mode') === 'auto' && run('gov.lv') === 0, 'QUALITY → AUTO starts from the top');
run('govSet(2,"test");bloomTick=0'); const bt = run('(()=>{const r=[];for(let i=0;i<4;i++){bloomPass();r.push(bloomTick)}return r.join("")})()');
ok(bt === '1010', 'SWIFT refreshes the bloom every other frame (' + bt + ')'); run('govSet(0,"test")');
ok(run('gpu.ok') === false && run('gpuOn()') === false && run('GOV_LV.every(l => !l.gl)'), 'without WebGL2 the GPU compositor stays off and the canvas ladder is kept');
run('gpuLadder(true)'); ok(run('GOV_LV.slice(0,3).every(l => l.gl && l.haze && l.tilt && l.bloom === 1)') && run('GOV_LV[0].dpr') === 2 && run('GOV_LV[2].dpr') === 1.25 && run('GOV_LV[3].gl') === 1 && run('GOV_LV[3].dpr') === 1 && !run('GOV_LV[4].gl'), 'the GPU ladder keeps every effect on its top three rungs, LEAN stays on the GPU at 1×, LOW is canvas');
run('gpuLadder(false)'); ok(run('GOV_LV[1].n') === 'FINE' && run('GOV_LV[1].haze') === 0 && run('GOV_LV[3].dpr') === 1.5 && !run('GOV_LV[0].gl'), 'a lost context puts the canvas ladder back exactly');
// fire-cast shadows: on every rung but LOW, bounded, only from lights that cast them, never on the title
ok(run('GOV_LV.every(l => !!l.shade === (l.n !== "LOW")) && GOV_GPU.every(l => !!l.shade === (l.n !== "LOW"))'), 'fire shadows are on every rung but LOW, on both ladders');
run('__st=state;state="play";bloodMoon=false;govSet(0,"test");fires=[{x:camCX(),y:camCY(),life:20,maxLife:20,tick:1}];trees.push({x:camCX()+80,y:camCY()-40,r:CANOPY_R,hp:5,sway:0,fell:0,regrow:0});drawLightShadows()');
ok(run('shadeN') > 0 && run('shadeN') <= run('SHADE_MAX'), `a campfire throws shadows from what stands near it (${run('shadeN')})`);
run('fires=[];drawLightShadows()'); ok(run('shadeN') === 0, 'no shadow light, no fire shadows');
run('__n=0;gatherLights((x,y,r,i,c,sh)=>{if(sh)__n++})'); ok(run('__n') === 0, 'the hero\'s lantern and pickups cast no shadows');
run('__sky=0;__ds=drawSkyLayer;drawSkyLayer=function(){__sky++;return __ds.apply(this,arguments)};render();drawSkyLayer=__ds;trees.pop();state=__st');
ok(run('__sky') === 1, 'without the GPU the sky layer is drawn once, in place');
run('__st=state;state="play";spawnBurst(camCX(),camCY(),"#ff9a3c",12,"spark");fires=[{x:camCX(),y:camCY(),life:20,maxLife:20,tick:1}];embStep(0.05);fires=[];state=__st');
ok(!run('embOn()') && run('emb.n') === 0 && !run('emb.ok'), 'without the GPU no embers are made and the canvas sparks are untouched');
{ const r = run('(()=>{const st=state, md=gov.mode; state="play"; gov.mode="auto"; govSet(0,"t"); gov.hold=0; gov.check=null; gov.capT=null; gov.upAt=-1; gov.sum=0; gov.n=0; gov.miss=0; gov.log=[]; for (let i=0;i<200;i++) govFrame(i%4===3?30:16); const r=gov.log.filter(l=>/^slow/.test(l.why)).length; govSet(0,"t"); gov.mode=md; state=st; return r;})()');
  ok(r > 0, 'the Governor steps down when a quarter of frames miss although the mean (19.5 ms) is under its limit (' + r + ' steps)'); }
ok(run('GOV_GPU.map(l => l.parts || 0).join()') === '1,0.7,0.45,0.35,0' && run('GOV_GPU.map(l => l.relief || 0).join()') === '1,1,0,0,0', 'embers and relief light scale down the GPU rungs (LEAN keeps the GPU at 1×) and stop on LOW');
// the wyrm unleashed: motion is worked out on both renderers, the flame falls back to the canvas, the renderer line says why
run(`__st=state;state='play';__w=enemies.find(e=>e.type==='dragon')||(spawnEnemy('dragon'),enemies.find(e=>e.type==='dragon'));__w.aiState='breath_telegraph';__w._mt=null;
for(let i=0;i<40;i++){time+=1/60;wyrmMotion(__w);updateFx(1/60);} __r1=__w._pose.rear; __w.aiState='breath_fire'; for(let i=0;i<20;i++){time+=1/60;wyrmMotion(__w);updateFx(1/60);} __l1=__w._pose.lunge; __b=__w._brT;
__ok=true; try{ drawDragon(__w); }catch(e){ __ok=String(e); } __w.aiState='chase'; for(let i=0;i<30;i++){time+=1/60;updateFx(1/60);} __b2=__w._brT; state=__st;`);
ok(run('__r1') > 0.8 && run('__l1') > 0.8, 'the wyrm rears back to charge and thrusts its head forward to breathe (' + run('__r1').toFixed(2) + ', ' + run('__l1').toFixed(2) + ')');
ok(run('__b') > 0.25 && run('__b2') === 0 && run('__ok') === true && !run('wfxGpu()') && !run('wfx.ok'), 'the breath has a clock that ends after it, and without the GPU the flame is drawn on the canvas');
ok(run('gpuWhy()').indexOf('no WebGL2') === 0 && run('gpuFireDue()') === false, 'without WebGL2 the renderer reads CANVAS with the reason, and no GPU fire is due');
// the wyrm's mark: clawprints, burnt ground, molten drips, a blast through the wind, all cleared on a new wave
run(`__st=state;state='play';scorch=[];wyrmBlasts=[];wyrmDrips=[];__w.aiState='chase';__w.enraged=true;__w.flying=false;__w._mstep=null;
for(let i=0;i<60;i++){time+=1/60;__w.walkPhase=(__w.walkPhase||0)+0.25;markStep(1/60);} __cl=scorch.filter(m=>m.k==='claw').length;
__w.aiState='breath_fire';__w._brT=0.5;__w._brOut=null;for(let i=0;i<30;i++){time+=1/60;__w._brT+=1/60;markStep(1/60);} __bu=scorch.filter(m=>m.k==='burn').length;
for(let i=0;i<60;i++){time+=1/60;markStep(1/60);} __dr=scorch.filter(m=>m.k==='drip').length;
__w._brT=0; wyrmBlasts=[]; __wa=windAt(__w.x+260,__w.y)-windAt(__w.x-260,__w.y); wyrmBlast(__w.x,__w.y,2.4,900); for(let i=0;i<17;i++) markStep(1/60);
__wb=(windAt(__w.x+260,__w.y)-windAt(__w.x-260,__w.y))*(windDX>=0?1:-1); __mk=true; try{ drawMarks(); drawHeraldGlyph(); }catch(e){ __mk=String(e); } state=__st;`);
ok(run('__cl') >= 3 && run('__bu') >= 8 && run('__dr') >= 1, 'the wyrm leaves clawprints at its footfalls, burns the ground along its breath and drips molten scale when enraged (' + run('__cl') + ', ' + run('__bu') + ', ' + run('__dr') + ')');
ok(run('__wb') > 2 && run('__mk') === true, 'a blast ring flings the wind outward on both sides of the wyrm (' + run('__wb').toFixed(2) + ') and the marks draw without the GPU');
run('startWave(wave)'); ok(run('scorch.length') === 0 && run('wyrmBlasts.length') === 0, 'a new wave clears the marks and blasts');
run('canvas.width=1800;canvas.height=1200');

// ---- 7. still frames: no world behind a full-screen page ----
run('__dh=0;drawHumanoid=(function(o){return function(){__dh++;return o.apply(this,arguments)}})(drawHumanoid)');
run('__lp=0;lightingPass=(function(o){return function(){__lp++;return o.apply(this,arguments)}})(lightingPass)');
for (let i = 0; i < 4; i++) run(`spawnEnemy('grunt')`); run('waveQueue.length=0'); frames(5);
run('__lp=0'); frames(10); const lpPlay = run('__lp');
ok(lpPlay >= 10, `the world is drawn every frame in play (${lpPlay} lighting passes in 10)`);
run('togglePause()'); ok(run('state') === 'paused' && run('$("pause-modal").style.display') !== 'none', 'paused, war tent shown');
frames(3); run('__lp=0;__dh=0;__hp=0;heroPortrait=(function(o){return function(){__hp++;return o.apply(this,arguments)}})(heroPortrait)'); frames(60);
ok(run('still.on') && run('__lp') === 0, `behind the war tent the world is not redrawn (${run('__lp')} lighting passes in 60 frames)`);
ok(run('__hp') > 0, `the tent's hero still animates (${run('__hp')} portraits)`);
run('canvas.width=1700'); run('__lp=0'); frames(1); ok(run('__lp') === 1, 'a resize draws the world once more');
run('togglePause()'); run('__lp=0'); frames(5); ok(run('__lp') === 5 && !run('still.on'), 'resuming draws every frame again');

// ---- 7b. the land is baked ahead in slices, never inside a wave start ----
run('for(const k in landCache)delete landCache[k];landJob=null;__lr=0;landRow=(function(o){return function(j){__lr++;return o(j)}})(landRow)');
// a clock that moves 0.05ms per reading, so a slice can run out of time
let tick = false; sb.performance.now = () => tick ? (now += 0.05) : now;
run('wave=3;enemies.length=0;waveQueue.length=0;state="play"'); tick = true;
run('__lr=0;landAhead(4)'); const rows1 = run('__lr'); tick = false;
ok(rows1 > 0 && !run('!!landCache[TERRAIN[1].lo]'), `one slice bakes part of the land and stops (${rows1} rows)`);
run('openUpgradeModal()'); frames(400);
ok(run('!!landCache[TERRAIN[1].lo]'), 'the next land is ready while the blessing page is open');
run('__lr=0;state="play";startWave(4)');
ok(run('__lr') === 0, `the wave into a new land bakes no land rows (${run('__lr')})`);
run('__g=ground;for(const k in landCache)delete landCache[k];landJob=null;startWave(7)');
ok(run('ground===__g'), 'the world-sized ground canvas is reused, not made again for each land');
ok(run('__lr') > 0 && run('!!landCache[TERRAIN[2].lo]'), 'a land not baked ahead is still finished in time');

// ---- 8. the service worker: quick launch, offline, old caches dropped ----
(function swTest() {
  const src = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  const caches = {}, timers = [], L = {};
  const mkCache = n => (caches[n] = caches[n] || { m: new Map(), match(r) { return Promise.resolve(this.m.get(r.url || r)); }, put(r, v) { this.m.set(r.url || r, v); return Promise.resolve(); }, addAll(fs) { fs.forEach(f => this.m.set(f, { ok: true, from: 'install' })); return Promise.resolve(); } });
  let net = 'slow';
  const env = {
    self: { location: { origin: 'https://x.test' }, addEventListener: (t, f) => { L[t] = f; }, skipWaiting() {}, clients: { claim() {} } },
    caches: { open: n => Promise.resolve(mkCache(n)), keys: () => Promise.resolve(Object.keys(caches)), delete: n => { delete caches[n]; return Promise.resolve(true); } },
    fetch: () => net === 'fast' ? Promise.resolve({ ok: true, from: 'net', clone() { return this; } }) : net === 'off' ? Promise.reject(new Error('offline')) : new Promise(() => {}),
    setTimeout: (f, ms) => { timers.push({ f, ms }); }, URL, Promise, console,
  };
  vm.createContext(env); vm.runInContext(src, env);
  const ev = (t, x) => new Promise(res => { let p = null; L[t](Object.assign({ waitUntil: q => { p = q; }, respondWith: q => { p = q; } }, x || {})); Promise.resolve(p).then(res); });
  mkCache('sword-dragon-v1'); mkCache('other-app');
  return ev('install').then(() => ev('activate')).then(() => {
    const names = Object.keys(caches);
    ok(!names.includes('sword-dragon-v1') && names.includes('other-app') && names.some(n => /^sword-dragon-v\d+$/.test(n)), 'activation drops old game caches only (' + names.join(', ') + ')');
    const cur = names.find(n => /^sword-dragon-v\d+$/.test(n)); caches[cur].m.set('https://x.test/index.html', { ok: true, from: 'cache' });
    const req = { method: 'GET', url: 'https://x.test/index.html' };
    net = 'slow'; const p1 = ev('fetch', { request: req });
    return new Promise(r => setImmediate(r)).then(() => {
      const t = timers.find(t => t.ms > 0 && t.ms <= 3000); ok(!!t, 'a slow network has a time limit (' + (t ? t.ms : 'none') + ' ms)');
      if (t) t.f(); return p1;
    }).then(r => { ok(r && r.from === 'cache', 'a slow network launches from the cached copy'); net = 'off'; return ev('fetch', { request: req }); })
      .then(r => { ok(r && r.from === 'cache', 'offline launches from the cached copy'); net = 'fast'; return ev('fetch', { request: req }); })
      .then(r => { ok(r && r.from === 'net', 'a quick network serves the fresh page'); });
  });
})().then(() => {
  console.log(fails ? `perf: ${fails} FAILED` : 'perf: all checks passed');
  process.exitCode = fails ? 1 : 0;
}).catch(e => { console.log('FAIL sw test threw', e); console.log('perf: FAILED'); process.exitCode = 1; });
