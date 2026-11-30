const fs=require('fs'),vm=require('vm');
const html=fs.readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
const code=html.split('<script>\n')[1].split('</script>')[0];
const W=process.argv[2]||'sword', FRAMES=+process.argv[3]||30000;
const mk=()=>new Proxy(function(){}, {get:(t,k)=>k===Symbol.toPrimitive?()=>0:(k==='width'||k==='height'?64:mk()),apply:()=>mk(),set:()=>true});
const mkEl=(canvas)=>{const el={style:{},children:[],_t:'',classList:{add(){},remove(){}},addEventListener(){},appendChild(c){el.children.push(c)},querySelectorAll(){return []},querySelector(){return el._row||(el._row=mkEl())},set innerHTML(v){el.children=[]},get innerHTML(){return ''},set textContent(v){el._t=v},get textContent(){return el._t}};if(canvas){el.getContext=()=>mk();el.width=64;el.height=64;}return el;};
const els={};const canvasIds=['game','minimap','title-bg','go-card'];
const doc={getElementById:id=>els[id]||(els[id]=mkEl(canvasIds.includes(id))),addEventListener(){},hidden:false,createElement:t=>mkEl(t==='canvas')};
let raf=null;
const sb={document:doc,window:{innerWidth:900,innerHeight:600,devicePixelRatio:2,addEventListener(){}},performance:{now:()=>0},requestAnimationFrame:f=>{raf=f},localStorage:{getItem:()=>null,setItem(){}},Math,console,setTimeout:(f)=>{try{f()}catch(e){}}};
sb.__SEEN=new Set();vm.createContext(sb);vm.runInContext(code,sb);
let t=0;const step=()=>{t+=16.7;const f=raf;raf=null;f(t)};const run=s=>vm.runInContext(s,sb);
run(`meta.embers=9999;meta.unlocked={sword:true,greatsword:true,daggers:true,spear:true};meta.vit=2;meta.wind=1;selectedWeapon='${W}';renderTitleMenu()`);
for(let i=0;i<120;i++)step();
for(const k of ['ArrowDown','ArrowDown','Enter','ArrowRight','Enter','ArrowLeft','Escape','ArrowDown','Enter','ArrowDown','Enter','Escape','ArrowUp','ArrowUp','ArrowUp','ArrowUp'])run(`menuKey({code:'${k}'})`);
for(let i=0;i<60;i++)step();
console.log('menu',run('menuIdx'),run('selectedWeapon'),run('state'));
run(`selectedWeapon='${W}'`);
run('beginRun()');console.log('after begin',run('state'));
// ---- timber scenario: chop, pile, collect, villager haul, repair, rebuild, regrow ----
// ---- solid houses and dragon fire ----
const ok=(c,m)=>{console.log(c?'ok  ':'FAIL',m);if(!c)process.exitCode=1};
// 'inside' = overlapping a footprint by more than 3px (knockback can nudge 1-2px in for a frame)
const inside=(o,r)=>`village.houses.some(h=>{if(h.dead)return false;const cx=Math.max(h.x-HOUSE_HW,Math.min(h.x+HOUSE_HW,${o}.x)),cy=Math.max(h.y+HOUSE_TOP,Math.min(h.y+HOUSE_BOT,${o}.y));return Math.hypot(${o}.x-cx,${o}.y-cy)<(${r})-3})`;
const hold=()=>run('player.hp=player.maxHp;player.invuln=1;if(state!=="play")state="play";waveQueue.length=0;spawnTimer=99');
run('wave=2;startWave(2)');ok(run('!!village&&village.houses.length>0'),'village wave');
run("trees.length=0;props.length=0;hazards.length=0;enemies.length=0;waveQueue.length=0;spawnTimer=99;herald=null");
// 1. walking straight up into a house: blocked at the front wall
run('(()=>{const h=village.houses[0];player.x=h.x;player.y=h.y+70;player.vx=player.vy=0;joy.dx=0;joy.dy=-1})()');
let through=false;for(let i=0;i<150;i++){hold();step();if(run(inside('player',12)))through=true;}
ok(!through,'player never enters a house footprint');
ok(run('player.y>village.houses[0].y+HOUSE_BOT'),'player is stopped in front of the house');
// 2. walking round the side gets you behind it
run('(()=>{const h=village.houses[0];player.x=h.x+HOUSE_HW+30;player.y=h.y+70;joy.dx=0;joy.dy=-1})()');
for(let i=0;i<120;i++){hold();step();}
ok(run('player.y<village.houses[0].y+HOUSE_TOP'),'walking round the side reaches behind the house');
run('joy.dx=joy.dy=0');
// 3. an enemy chasing the hero hidden behind a house finds its way round
run('(()=>{const h=village.houses[0];player.x=h.x;player.y=h.y-60;player.vx=player.vy=0;spawnEnemy("grunt");const e=enemies[enemies.length-1];e.x=h.x+2;e.y=h.y+70;e.elite=false;e.hp=e.maxHp=1e6;e.tgt={kind:"player",obj:player};e.tgtT=99})()');
let eIn=false,reached=false;for(let i=0;i<600&&!reached;i++){hold();run('enemies.forEach(e=>{e.tgt={kind:"player",obj:player};e.tgtT=99})');step();if(run(inside('enemies[0]','enemies[0].r*0.6')))eIn=true;if(run("enemies[0]&&Math.hypot(enemies[0].x-player.x,enemies[0].y-player.y)<70"))reached=true;}
ok(!eIn,'enemy never walks through the house');
ok(reached,'enemy walks round the house to reach the hero');
// 4. villagers do not live inside walls
ok(!run(`village.villagers.some(v=>${inside('v',7)})`),'no villager inside a house');
// 5. dragon breath: longer, harder, leaves the ground burning
run('wave=3;startWave(3)');run('enemies.length=0;waveQueue.length=0;spawnTimer=99;trees.length=0;rarePools.length=0;spawnEnemy("dragon")');
run('(()=>{const d=enemies.find(e=>e.type==="dragon");d.x=800;d.y=600;player.x=1000;player.y=600;d.facing=0;d.aiState="breath_telegraph";d.aiTimer=0;introT=0})()');
ok(run('enemies.find(e=>e.type==="dragon").damage')>=30,'dragon hits harder');
let hp0;run('player.hp=player.maxHp=1000;player.invuln=0;player.armor=0');hp0=run('player.hp');
let fireF=0;for(let i=0;i<200;i++){run('if(state!=="play")state="play";player.x=1000;player.y=600;player.vx=player.vy=0');step();if(run('(enemies.find(e=>e.type==="dragon")||{}).aiState')==='breath_fire')fireF++;}
ok(fireF>=70,'breath lasts longer ('+fireF+' frames)');
ok(run('player.hp')<hp0,'breath burns the hero at range 200');
ok(run('rarePools.length')>=3,'breath leaves burning ground ('+run('rarePools.length')+' pools)');
console.log(process.exitCode?'HOUSE TEST FAILED':'house: all checks passed');
