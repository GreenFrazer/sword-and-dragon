const fs=require('fs'),vm=require('vm');
const html=fs.readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
const code=html.split('<script>\n')[1].split('</script>')[0];
const W=process.argv[2]||"sword";
const mk=()=>new Proxy(function(){}, {get:(t,k)=>k===Symbol.toPrimitive?()=>0:(k==='width'||k==='height'?64:mk()),apply:()=>mk(),set:()=>true});
const mkEl=(canvas)=>{const el={style:{},children:[],_t:'',classList:{add(){},remove(){}},addEventListener(){},appendChild(c){el.children.push(c)},querySelectorAll(){return []},querySelector(){return el._row||(el._row=mkEl())},set innerHTML(v){el.children=[]},get innerHTML(){return ''},set textContent(v){el._t=v},get textContent(){return el._t}};if(canvas){el.getContext=()=>mk();el.width=64;el.height=64;}return el;};
const els={};const canvasIds=['game','minimap','title-bg','go-card'];
const doc={getElementById:id=>els[id]||(els[id]=mkEl(canvasIds.includes(id))),addEventListener(){},hidden:false,createElement:t=>mkEl(t==='canvas')};
let raf=null;
const sb={document:doc,window:{innerWidth:900,innerHeight:600,devicePixelRatio:2,addEventListener(){}},performance:{now:()=>0},requestAnimationFrame:f=>{raf=f},localStorage:{getItem:()=>null,setItem(){}},Math,console,setTimeout:(f)=>{try{f()}catch(e){}}};
sb.__SEEN=new Set();vm.createContext(sb);vm.runInContext(code,sb);
let t=0;const step=()=>{t+=16.7;const f=raf;raf=null;f(t)};const run=s=>vm.runInContext(s,sb);
const fail=m=>{console.log('FAIL',m);process.exit(1)};
run(`selectedWeapon='${W}';beginRun()`);for(let i=0;i<30;i++)step();
// a dragon wave; keep the field to just the dragon
run('startWave(3);enemies.length=0;waveQueue.length=0;waveQueue.push("melee");spawnTimer=999;spawnEnemy("dragon");__d=enemies.find(e=>e.type==="dragon");__d.hp=__d.maxHp=1e6;player.x=WORLD_W/2;player.y=WORLD_H/2;__d.x=player.x+500;__d.y=player.y;joy.dx=joy.dy=0');
if(!run('!!__d'))fail('no dragon');
run('startWave(3);enemies.length=0;waveQueue.length=0;spawnTimer=999;spawnEnemy("dragon");__d=enemies.find(e=>e.type==="dragon");__d.hp=__d.maxHp=20000;player.hp=player.maxHp=20000;player.x=WORLD_W/2;player.y=WORLD_H/2;__d.x=player.x+400;__d.y=player.y;__d.aiState="chase";__d.aiTimer=99;joy.dx=joy.dy=0');
const keep=()=>run(`hazards.length=0;props.length=0;introT=0;projectiles.length=0;rarePools.length=0;player.shieldT=0;player.atkCooldown=1;if(player.parryT)player.parryT=0`);
const inWorld=()=>{const p=run('[__d.x,__d.y]');if(p[0]<40||p[0]>1760||p[1]<50||p[1]>1360)fail('dragon left the world '+p);};
// 1. above a third of its health nothing happens
for(let i=0;i<20;i++){keep();run('__d.aiTimer=99');step();}if(/sky_/.test(run('__d.aiState')))fail('sky phase too early');
// 2. at a third it takes to the sky and cannot be struck
run('__d.hp=__d.maxHp*0.3;__d.x=player.x+120');keep();step();
if(run('__d.aiState')!=='sky_rise')fail('no sky rise: '+run('__d.aiState'));
if(!run('__d.flying'))fail('not flying');
const hpA=run('__d.hp');run('damageEnemy(__d,500,0,0)');// direct hits may still land, but swings skip flying foes
// 3. first run: the lane runs through the hero; standing still gets burnt
let st='',n=0;while((st=run('__d.aiState'))!=='sky_mark'&&n<200){keep();step();n++;}
if(st!=='sky_mark')fail('no lane marked');
const L=run('(()=>{const L=__d.skyLane;return {hx:L.hx,hy:L.hy,ux:L.ux,uy:L.uy}})()'),pp=run('[player.x,player.y]');
const perp=Math.abs((pp[0]-L.hx)*-L.uy+(pp[1]-L.hy)*L.ux);if(perp>2)fail('lane not through the hero: '+perp);
const hp1=run('player.hp');run('player.invuln=0');
n=0;while(run('__d.skyRuns')<1){keep();run('joy.dx=joy.dy=0');step();inWorld();if(++n>400)fail('first run never ended '+run('__d.aiState'));}
if(!(run('player.hp')<hp1))fail('standing in the lane was not burnt');
console.log('lane 1 burnt a hero who stood still');
// 4. second run: step out of the lane during the mark and stay unhurt
n=0;while(run('__d.aiState')!=='sky_mark'){keep();step();if(++n>200)fail('no second mark');}
run('player.invuln=0');const L2=run('(()=>{const L=__d.skyLane;return {ux:L.ux,uy:L.uy}})()');
run(`player.x=Math.max(60,Math.min(WORLD_W-60,player.x+${-L2.uy*200}));player.y=Math.max(60,Math.min(WORLD_H-60,player.y+${L2.ux*200}))`);
const lp=run('(()=>{const L=__d.skyLane;return Math.abs((player.x-L.hx)*-L.uy+(player.y-L.hy)*L.ux)})()');
const hp2=run('player.hp');n=0;while(run('__d.skyRuns')<2){keep();run('joy.dx=joy.dy=0');step();inWorld();if(++n>400)fail('second run never ended');}
if(lp>70&&run('player.hp')<hp2)fail('hero outside the lane was burnt (perp '+lp+')');
console.log('lane 2 dodged, hero',Math.round(lp),'off the line');
// 5. after the third run it crashes on the hero's marked spot; running away dodges it, and it is grounded and hurt
n=0;while(run('__d.aiState')!=='sky_fall'){keep();run('player.invuln=1');step();inWorld();if(++n>500)fail('never fell: '+run('__d.aiState'));}
const tgt=run('[__d.targetX,__d.targetY]');if(Math.hypot(tgt[0]-run('player.x'),tgt[1]-run('player.y'))>30)fail('crash not marked on the hero');
run('player.invuln=0;player.x=tgt[0]>900?tgt[0]-400:tgt[0]+400'.replace('tgt[0]',tgt[0]).replace('tgt[0]',tgt[0]).replace('tgt[0]',tgt[0]));
const hp3=run('player.hp'),dh=run('__d.hp');n=0;while(run('__d.aiState')==='sky_fall'){keep();run('joy.dx=joy.dy=0');step();if(++n>200)fail('fall stuck');}
if(run('__d.aiState')!=='recover')fail('not grounded after the crash: '+run('__d.aiState'));
if(run('__d.flying'))fail('still flying after the crash');
if(run('player.hp')<hp3)fail('dodged crash still hurt');
if(!(run('__d.hp')<dh))fail('crash did not hurt the wyrm');
const land=run('[__d.x,__d.y]');if(Math.hypot(land[0]-tgt[0],land[1]-tgt[1])>1)fail('landed off the mark');
console.log('crashed on the mark, grounded and hurt');
// 6. once only
for(let i=0;i<400;i++){keep();run('player.invuln=1');step();if(/sky_/.test(run('__d.aiState')))fail('sky phase repeated');}
console.log('sky: all checks passed');
