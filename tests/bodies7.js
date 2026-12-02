// Solid bodies: no walking through foes or the wyrm, weight decides who gives way, dash thuds on heavy bodies,
// reach is to the nearest part, the wyrm bites only from its jaws, slams and bowling, searing scales.
const fs=require('fs'),vm=require('vm');
const html=fs.readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
const code=html.split('<script>\n')[1].split('</script>')[0];
const W=process.argv[2]||"sword";
const mk=()=>new Proxy(function(){}, {get:(t,k)=>k===Symbol.toPrimitive?()=>0:(k==='width'||k==='height'?64:mk()),apply:()=>mk(),set:()=>true});
const mkEl=(canvas)=>{const el={style:{},children:[],_t:'',classList:{add(){},remove(){}},addEventListener(){},appendChild(c){el.children.push(c)},querySelectorAll(){return []},querySelector(){return el._row||(el._row=mkEl())},set innerHTML(v){el.children=[]},get innerHTML(){return ''},set textContent(v){el._t=v},get textContent(){return el._t}};if(canvas){el.getContext=()=>mk();el.width=64;el.height=64;}return el;};
const els={};const canvasIds=['game','minimap','title-bg','go-card','banner-cv'];
const doc={getElementById:id=>els[id]||(els[id]=mkEl(canvasIds.includes(id))),addEventListener(){},hidden:false,createElement:t=>mkEl(t==='canvas')};
let raf=null;
const sb={document:doc,window:{innerWidth:900,innerHeight:600,devicePixelRatio:2,addEventListener(){}},performance:{now:()=>0},requestAnimationFrame:f=>{raf=f},localStorage:{getItem:()=>null,setItem(){}},Math,console,setTimeout:(f)=>{try{f()}catch(e){}}};
sb.__SEEN=new Set();vm.createContext(sb);vm.runInContext(code,sb);
let t=0;const step=()=>{t+=16.7;const f=raf;raf=null;f(t)};const run=s=>vm.runInContext(s,sb);
const fail=m=>{console.log('FAIL',m);process.exit(1)};
run(`selectedWeapon='${W}';beginRun()`);for(let i=0;i<30;i++)step();
const clear=(w)=>run(`startWave(${w||1});enemies.length=0;waveQueue.length=0;waveQueue.push("melee");spawnTimer=999;projectiles.length=0;props.length=0;hazards.length=0;trees.length=0;companions.length=0;
  player.x=WORLD_W/2;player.y=WORLD_H/2;player.vx=player.vy=0;player.hp=player.maxHp=5000;player.invuln=0;player.dashTime=0;player.mount=0;joy.dx=joy.dy=0;introT=0`);
const foe=(type,dx,dy)=>run(`spawnEnemy("${type}");__e=enemies[enemies.length-1];__e.x=player.x+${dx};__e.y=player.y+${dy};__e.vx=__e.vy=0;__e.stun=99;__e.elite=false;__e`);
const walk=(dx,dy,n)=>{for(let i=0;i<n;i++){run(`joy.active=true;joy.dx=${dx};joy.dy=${dy};introT=0;player.atkCooldown=9;player.invuln=1`);step();}run('joy.active=false;joy.dx=joy.dy=0');};
const dragon=()=>{run(`spawnEnemy("dragon");__d=enemies.find(e=>e.type==="dragon");__d.hp=__d.maxHp=1e6;__d.x=player.x+200;__d.y=player.y;__d.facing=0;__d.aiState="recover";__d.aiTimer=99;__d.enraged=false;__d.flying=false;
  for(let i=0;i<__d.tail.length;i++){__d.tail[i].x=__d.x-28-i*15;__d.tail[i].y=__d.y}`);};
const inside=()=>run('wyrmParts(__d).some(p=>Math.hypot(player.x-p.x,(player.y-p.y)*BODY_YS)<p.r+HERO_R-1.5)');

// 1. a goblin is shouldered aside, never walked through
clear();foe('grunt',60,0);const gx0=run('__e.x');
walk(1,0,70);
if(run('Math.abs(player.y-__e.y)<4 && player.x>__e.x'))fail('walked straight through a goblin');
if(run('Math.hypot(player.x-__e.x,player.y-__e.y)')<run('HERO_R+__e.r*FOE_R')-1.5)fail('hero overlaps the goblin');
if(!(run('__e.x')>gx0+20))fail('goblin not shoved: '+(run('__e.x')-gx0));
console.log('goblin shouldered aside',Math.round(run('__e.x')-gx0));

// 2. a brute does not budge
clear();foe('brute',60,0);const bx0=run('__e.x');
walk(1,0,60);
if(run('player.x>__e.x'))fail('walked through a brute');
const bm=run('__e.x')-bx0;if(bm>40)fail('brute shoved too far: '+bm);
if(run('Math.hypot(player.x-__e.x,player.y-__e.y)')<run('HERO_R+__e.r*FOE_R')-1.5)fail('hero overlaps the brute');
console.log('brute holds its ground, moved',Math.round(bm));

// 3. the wyrm's body and tail are solid: walk into its flank, walk across its tail
clear(3);dragon();run('player.x=__d.x;player.y=__d.y-120');
for(let i=0;i<80;i++){walk(0,1,1);if(inside())fail('inside the wyrm body at frame '+i);}
if(run('player.y>__d.y'))fail('walked under the wyrm');
console.log('blocked by the flank at',Math.round(run('__d.y-player.y')),'px above');
run('player.x=__d.tail[3].x;player.y=__d.tail[3].y-80');
for(let i=0;i<80;i++){walk(0,1,1);if(inside())fail('inside the tail at frame '+i);}
if(run('player.y>__d.tail[3].y+2 && player.x>__d.tail[7].x-10'))fail('walked through the tail');
console.log('blocked by the tail', run('player.y>__d.tail[3].y')?'(slid round its tip)':'');

// 4. a dash into the wyrm stops dead (THUD); a dash through goblins ploughs on
clear(3);dragon();run('__d.x=player.x+130;__d.y=player.y;for(let i=0;i<__d.tail.length;i++){__d.tail[i].x=__d.x-28-i*15+400;__d.tail[i].y=__d.y+300}');
run('player.facing=0;player.dashCd=0;joy.dx=1;joy.dy=0;triggerDash()');let thud=false;
for(let i=0;i<20;i++){run('introT=0;player.invuln=1');step();if(inside())fail('dashed into the wyrm');if(run('player.dashTime')<=0){thud=true;break;}}
if(!thud||run('player.x>__d.x'))fail('dash went through the wyrm');
console.log('dash thuds on the wyrm');
clear();foe('grunt',60,0);foe('grunt',60,18);run('player.facing=0;player.dashCd=0;joy.dx=1;joy.dy=0;triggerDash()');
for(let i=0;i<20;i++){run('introT=0;player.invuln=1');step();}
if(run('player.x')<run('WORLD_W/2')+100)fail('dash stopped by goblins: '+(run('player.x')-run('WORLD_W/2')));
console.log('dash ploughs through goblins');

// 5. reach is to the nearest part: a swing lands on the tail tip and counts as a blow from behind
clear(3);dragon();run('__d.tailDmg=0');
run('player.x=__d.tail[7].x-60;player.y=__d.tail[7].y;player.facing=0;player.atkCooldown=0;player.spinTime=0');
if(run('Math.hypot(player.x-__d.x,player.y-__d.y)')<=run('player.range+__d.r+14'))fail('test setup: tail tip too close to the centre');
const hp0=run('__d.hp');for(let i=0;i<40;i++){run('introT=0;player.invuln=1;joy.dx=joy.dy=0;__d.aiTimer=99;__d.aiState="recover"');step();}
if(!(run('__d.hp')<hp0))fail('swing did not reach the tail tip');
if(!(run('__d.tailDmg')>0))fail('a blow on the tail did not crack it');
console.log('swing lands on the tail tip; tail damage',run('__d.tailDmg'));

// 6. the wyrm bites only from its jaws
clear(3);dragon();
run('player.x=__d.x+80;player.y=__d.y');if(!run('wyrmBite(__d)'))fail('no bite in front of the jaws');
run('player.x=__d.x;player.y=__d.y-50');if(run('wyrmBite(__d)'))fail('bit a hero at its flank');
run('player.x=__d.x-80;player.y=__d.y');if(run('wyrmBite(__d)'))fail('bit a hero behind it');
console.log('bites only from the jaws');

// 7. slams: a goblin flung into a tree is slammed; one flung into another bowls it over
clear();run('trees.push({x:player.x+200,y:player.y,r:30,sway:0,hp:TREE_HP,fell:0,regrow:0,grow:1,shake:0,dir:1})');
foe('grunt',165,0);run('__e.stun=0;__e.hp=__e.maxHp=500;__s0=bodySlams;damageEnemy(__e,1,0,330,true)');
for(let i=0;i<10;i++){run('introT=0;player.invuln=1;player.atkCooldown=9');step();}
if(run('bodySlams')<=run('__s0'))fail('no slam against the tree');
if(!(run('__e.hp')<499))fail('slam did no damage');
console.log('slammed into a tree for',500-run('__e.hp'));
clear();foe('grunt',150,0);run('__a=__e;__a.hp=__a.maxHp=500;__a.stun=0');foe('grunt',180,0);run('__b=__e;__b.hp=__b.maxHp=500;__s0=bodySlams;damageEnemy(__a,1,0,330,true)');
for(let i=0;i<10;i++){run('introT=0;player.invuln=1;player.atkCooldown=9');step();}
if(run('bodySlams')<=run('__s0'))fail('no bowling between goblins');
if(!(run('__b.hp')<500))fail('the bowled goblin was not hurt');
if(!(run('__b.x')>run('player.x')+184))fail('the bowled goblin was not knocked on');
console.log('bowled over: both hurt');
if(!run('ARMS.some(a=>a.id==="slam")')||!(run('armsProg("slam")+armsRank("slam")')>0))fail('Bowled Over feat not counted');

// 8. searing scales: only an enraged wyrm, only its body, never its tail
clear(3);dragon();run('player.x=__d.x;player.y=__d.y-60');
let h=run('player.hp');for(let i=0;i<90;i++){walk(0,1,1);}
if(run('player.hp')<h)fail('a calm wyrm burned the hero');
run('__d.enraged=true');h=run('player.hp');
for(let i=0;i<90;i++){run('joy.active=true;joy.dx=0;joy.dy=1;introT=0;player.atkCooldown=9;player.invuln=0;__d.aiTimer=99;__d.aiState="recover"');step();}
if(!(run('player.hp')<h))fail('enraged scales did not sear');
console.log('searing scales burned',h-run('player.hp'));
run('player.x=__d.tail[5].x;player.y=__d.tail[5].y-50');h=run('player.hp');
for(let i=0;i<90;i++){run('joy.active=true;joy.dx=0;joy.dy=1;introT=0;player.atkCooldown=9;player.invuln=0;__d.aiTimer=99;__d.aiState="recover"');step();}
if(run('player.hp')<h)fail('the tail seared the hero');
console.log('the tail stays cool');

// 9. foes cannot stand inside the wyrm
clear(3);dragon();foe('grunt',200,0);run('__e.x=__d.x;__e.y=__d.y');
for(let i=0;i<5;i++){run('introT=0;player.invuln=1');step();}
if(run('wyrmParts(__d).some(p=>Math.hypot(__e.x-p.x,(__e.y-p.y)*BODY_YS)<p.r+__e.r*FOE_R-2)'))fail('a goblin stands inside the wyrm');
console.log('foes are pushed out of the wyrm');
console.log('bodies: all checks passed');
