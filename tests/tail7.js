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
const setup=(behind)=>run(`startWave(3);enemies.length=0;waveQueue.length=0;waveQueue.push("melee");spawnTimer=999;spawnEnemy("dragon");__d=enemies.find(e=>e.type==="dragon");__d.hp=__d.maxHp=20000;
  player.x=WORLD_W/2;player.y=WORLD_H/2;__d.x=player.x+(${behind}?90:110);__d.y=player.y;__d.facing=${behind}?0:Math.PI;__d.aiState="chase";__d.aiTimer=99;__d.tailCd=0;joy.dx=joy.dy=0;
  for(let i=0;i<__d.tail.length;i++){__d.tail[i].x=__d.x-28-i*15;__d.tail[i].y=__d.y}player.hp=player.maxHp=5000;player.invuln=0`);
const hold=()=>run('introT=0;projectiles.length=0;player.x=WORLD_W/2;player.y=WORLD_H/2;player.vx=player.vy=0;__d.x=player.x+90;__d.y=player.y;__d.facing=0;__d.aiTimer=Math.max(__d.aiTimer,0)');
// 1. the chase wheels heavily: the dragon does not snap round
run(`startWave(3);enemies.length=0;waveQueue.length=0;spawnTimer=999;spawnEnemy("dragon");__d=enemies.find(e=>e.type==="dragon");__d.x=player.x+300;__d.y=player.y;__d.facing=0;__d.aiState="chase";__d.aiTimer=99;introT=0`);
step();if(Math.abs(run('__d.facing'))>0.1)fail('dragon snapped round: '+run('__d.facing'));
console.log('chase turns gradually');
// 2. a hero loitering behind gets swept and flung
setup(true);let wound=false,swept=false;const hp0=run('player.hp');let moved=0;
for(let i=0;i<90;i++){const st=run('__d.aiState');if(st==='tail_wind')wound=true;if(st==='tail_sweep')swept=true;
  if(!swept)hold();else run('introT=0;projectiles.length=0');const px=run('player.x');step();moved+=Math.abs(run('player.x')-px)+0;if(swept&&run('__d.aiState')==='recover')break;}
if(!wound)fail('no tail wind-up');if(!swept)fail('no tail sweep');
if(!(run('player.hp')<hp0))fail('sweep missed a hero standing behind');
for(let i=0;i<25;i++){run('introT=0;player.invuln=1;projectiles.length=0;__d.aiTimer=Math.max(__d.aiTimer,0.5)');step();}
const fl=run('Math.hypot(player.x-WORLD_W/2,player.y-WORLD_H/2)');if(fl<40)fail('hero not flung: '+fl);
console.log('rear sweep hit and flung the hero',Math.round(fl));
// 3. dashing through the sweep (grace frames) is safe
setup(true);for(let i=0;i<90;i++){hold();if(run('__d.aiState')==='tail_sweep')break;step();}
if(run('__d.aiState')!=='tail_sweep')fail('no second sweep');
const hp2=run('player.hp');for(let i=0;i<30;i++){run('player.invuln=0.3;introT=0');step();if(run('__d.aiState')!=='tail_sweep')break;}
if(run('player.hp')<hp2)fail('dash grace did not save the hero');
console.log('grace frames dodge the sweep');
// 4. standing in front never triggers it
setup(false);for(let i=0;i<60;i++){run('introT=0;player.invuln=1;projectiles.length=0;__d.aiTimer=99');step();if(/tail/.test(run('__d.aiState')))fail('tail sweep at a hero in front');}
console.log('no sweep at a hero in front');
// 5. blows from the front do not crack the tail; blows from behind sever it
setup(true);run('__d.aiTimer=99');run('for(let i=0;i<40;i++)damageEnemy(__d,200,__d.facing+Math.PI,0)');
if(run('__d.tailDmg')>0)fail('frontal blows cracked the tail');
const cuts0=run('tailCuts');let n=0;while(!run('__d.tailCut')&&n<200){run('damageEnemy(__d,150,__d.facing,0)');n++;}
if(!run('__d.tailCut'))fail('tail never severed');
if(run('__d.tail.length')!==3)fail('tail not shortened: '+run('__d.tail.length'));
if(run('tailBits.length')!==1)fail('no severed tail on the ground');
if(run('tailCuts')!==cuts0+1)fail('tailCuts not counted');
if(run('__d.aiState')!=='recover')fail('wyrm did not reel');
console.log('tail severed after',n,'rear blows; wyrm reels');
// 6. a severed wyrm never sweeps again, and the severed tail thrashes then fades
for(let i=0;i<400;i++){hold();run('player.invuln=1');step();if(/tail/.test(run('__d.aiState')))fail('a tailless wyrm swept');}
for(let i=0;i<1200&&run('tailBits.length');i++){run('player.invuln=1');step();}
if(run('tailBits.length')!==0)fail('severed tail never faded');
// 7. a new wave clears tail bits and resets nothing that breaks the next dragon
setup(true);if(run('__d.tailCut'))fail('new dragon spawned tailless');
console.log('tail: all checks passed');
