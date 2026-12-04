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
// waves 1-3 are on foot: no whistle at all
run('enemies.length=0;waveQueue.length=0;waveQueue.push("melee");spawnTimer=999;player.mountCd=0;joy.dx=1;joy.dy=0;player.x=600;player.y=WORLD_H/2');
for(let i=0;i<90;i++){run('player.invuln=1');step();if(run('player.mount||player.mountCast>0'))fail('horse before the first wyrm');}
if(run('stableRank(1)')!==0||run('stableRank(3)')!==0||run('stableRank(4)')!==1||run('stableRank(16)')!==5)fail('stable ranks by wave');
console.log('on foot until wave 4 ok');
// clear the field, then walk: the warhorse is called and arrives
run('wave=4;enemies.length=0;waveQueue.length=0;waveQueue.push("melee");spawnTimer=999;player.mountCd=0;joy.dx=1;joy.dy=0;player.x=600;player.y=WORLD_H/2');
let castSeen=false;for(let i=0;i<90;i++){run('player.invuln=1');step();if(run('player.mountCast>0'))castSeen=true;}
if(!castSeen)fail('no summon cast');if(!run('player.mount'))fail('did not mount');
const v0=run('Math.hypot(player.vx,player.vy)');for(let i=0;i<20;i++)step();const v1=run('Math.hypot(player.vx,player.vy)');
if(v1<run('player.speed*1.5'))fail('mounted speed too low '+v1);console.log('mounted, speed',Math.round(v1));
// gallop into a foe: Cavalry Charge
run('spawnEnemy("melee");const e=enemies[enemies.length-1];e.x=player.x+90;e.y=player.y;e.hp=e.maxHp=99999;__e=e;');
let charged=false;for(let i=0;i<40;i++){step();if(!run('player.mount')){charged=true;break;}}
if(!charged)fail('no charge');const e=run('({hp:__e.hp,stun:__e.stun})');if(e.hp>=99999||!(e.stun>0))fail('charge did not hit/stun '+JSON.stringify(e));
if(run('player.mountCd')<=0)fail('no cooldown');console.log('charge ok, dmg',99999-e.hp,'steeds',run('steeds.length'));
// remount, then a hit throws the hero off
run('enemies.length=0;player.mountCd=0;player.x=WORLD_W/2');for(let i=0;i<90;i++){run('player.invuln=1');step();}if(!run('player.mount'))fail('no remount '+run('JSON.stringify({s:state,cd:player.mountCd,c:player.mountCast,x:player.x,at:player.atkTimer,sp:player.spinTime,d:player.dashTime,n:nearestFoeDist(),j:joy.dx})'));
run('player.invuln=0;player.shieldT=0;damagePlayer(10,player.x+50,player.y)');if(run('player.mount'))fail('not dazed off');
const qstep=()=>{run('player.invuln=1;enemies.length=0;projectiles.length=0;spawnTimer=999;if(!waveQueue.length)waveQueue.push("melee")');step()};
// trees: riding past keeps you mounted; reining in beside one hops off to chop; chopping keeps the horse away
run('enemies.length=0;player.mountCd=0;player.invuln=0;__t=trees.find(treeAlive);trees.length=0;trees.push(__t);__t.hp=__t.maxHp||__t.hp;joy.dx=1;joy.dy=0;player.x=600;player.y=WORLD_H/2');
for(let i=0;i<90;i++)qstep();if(!run('player.mount'))fail('no mount before tree ride');run('player.x=WORLD_W/2-200');
run('__t.x=player.x+160;__t.y=player.y+40');for(let i=0;i<30;i++)qstep();
if(!run('player.mount'))fail('riding past a tree threw the hero off');
run('__t.x=player.x+40;__t.y=player.y+10;joy.dx=0;joy.dy=0');let off=-1;for(let i=0;i<60;i++){qstep();if(!run('player.mount')){off=i;break;}}
if(off<0)fail('stopping beside a tree did not dismount');console.log('reined in, off after',off,'frames');
run('__chops=0;__ct=chopTree;chopTree=(t,d,f)=>{__chops++;__ct(t,d,f)}');for(let i=0;i<120;i++){run('if(__t.hp<50)__t.hp=9999');qstep();}if(!run('__chops>0'))fail('did not chop after dismount '+run('JSON.stringify({d:Math.hypot(__t.x-player.x,__t.y-player.y),r:player.range,hp:__t.hp,cd:player.atkCooldown,st:state,ne:enemies.map(e=>[e.type,Math.round(Math.hypot(e.x-player.x,e.y-player.y)),e.flying]),m:player.mount,inp:getInput().mag})'));
// walking on through the grove (a tree still close) keeps the axe out and the horse away
run('joy.dx=-1;joy.dy=0');let early=false;for(let i=0;i<40;i++){run('__t.x=player.x-60;__t.y=player.y+70');qstep();if(run('player.mount||player.mountCast>0'))early=true;}
if(early)fail('horse came back while still in the grove');
// stepping out of the trees calls the horse at once (about the whistle's length, not the axe hold)
run('__t.x=player.x+400');let back=-1;for(let i=0;i<120;i++){qstep();if(run('player.mount')){back=i;break;}}
if(back<0||back>75)fail('no prompt remount after leaving the trees '+back);console.log('left the grove, mounted after',back,'frames');
// a short pause facing a tree (a thumb lifted) does not throw the hero off
run('joy.dx=1;joy.dy=0');for(let i=0;i<20;i++)qstep();run('__t.x=player.x+50;__t.y=player.y;joy.dx=0');for(let i=0;i<30;i++)qstep();
if(!run('player.mount'))fail('a half-second pause by a tree dismounted');run('__t.x=player.x+900');
// a tree beside or behind a halted rider is not a reason to dismount
run('joy.dx=1;joy.dy=0');for(let i=0;i<20;i++)qstep();run('joy.dx=0;__t.x=player.x-50;__t.y=player.y');for(let i=0;i<80;i++)qstep();
if(!run('player.mount'))fail('a tree behind the rider dismounted');run('__t.x=player.x+900');
// a brief lift of the thumb pauses the whistle rather than restarting it
run('dismount("hop");player.mountCd=0;player.axeT=0;joy.dx=1;joy.dy=0');for(let i=0;i<40;i++)qstep();const c0=run('player.mountCast');
run('joy.dx=0');for(let i=0;i<12;i++)qstep();run('joy.dx=1');qstep();if(!(run('player.mountCast')>=c0))fail('whistle reset by a brief stop '+c0+' '+run('player.mountCast'));
for(let i=0;i<40;i++)qstep();if(!run('player.mount'))fail('whistle did not finish after a brief stop');
console.log('tree dismount ok');run('joy.dx=1');
// render path with horse (stub canvas)
run('player.mountCd=0;player.invuln=0');for(let i=0;i<90;i++)step();run('player.dashTime=0.1;ghosts.push({x:player.x,y:player.y,facing:0,walkPhase:1,life:0.2});render()');
// ---------- the Stable ----------
const calm='state="play";enemies.length=0;projectiles.length=0;waveQueue.length=0;waveQueue.push("melee");spawnTimer=999;clearTimer=null;player.invuln=1;player.hp=player.maxHp=5000;player.atkCooldown=9;';
const ride=(w)=>{run(calm+`wave=${w};if(player.mount)dismount("hop");player.mountCd=0;player.axeT=0;trees.length=0;player.x=500;player.y=WORLD_H/2;joy.dx=1;joy.dy=0`);for(let i=0;i<90;i++){run('player.invuln=1');step();if(run('player.mount'))break;}if(!run('player.mount'))fail('no mount at wave '+w);run('player.x=500');for(let i=0;i<25;i++){run('player.invuln=1');step();}};
const foe=(type,dx,hp)=>run(`spawnEnemy("${type}");__f=enemies[enemies.length-1];if(__f.elite){__f.elite=false;}__f.x=player.x+${dx};__f.y=player.y;__f.hp=__f.maxHp=${hp};__f.speed=0;__f`)&&0;
// announcement: a new rank raises its banner after the wave's own, once
run('resetGame();state="play";wave=4;startWave(4);bannerT=0;introT=0');for(let i=0;i<5;i++)step();if(!run('/WARHORSE/.test(bannerText)'))fail('no stable banner at wave 4: '+run('bannerText'));
if(!run('steeds.some(s=>s.arr)'))fail('no horse galloping in');run('wave=5;startWave(5);bannerT=0');for(let i=0;i<5;i++)step();if(run('stablePend'))fail('re-announced');
run('__cc=critCh;critCh=()=>0');
// momentum: a short gallop charges weakly, a long one hard
ride(4);run(calm+'player.mom=0.1');foe('grunt',40,99999);step();const weak=99999-run('__f.hp');
ride(4);run(calm+'player.mom=1');foe('grunt',40,99999);step();const hard=99999-run('__f.hp');
if(!(weak>0&&hard>weak*1.5))fail('momentum does not scale the charge '+weak+' '+hard);console.log('momentum: weak',weak,'full',hard);
ride(4);for(let i=0;i<100;i++){run('player.invuln=1');step();}if(!(run('player.mom')>0.9))fail('momentum did not build on a straight gallop '+run('player.mom'));
run('joy.dx=-1');let mlo=1;for(let i=0;i<20;i++){step();mlo=Math.min(mlo,run('player.mom'));}if(!(mlo<0.3))fail('a sharp turn kept momentum '+mlo);
// wave 4: a grunt still takes the charge (no trample yet)
ride(4);run(calm+'player.mom=1');foe('grunt',40,99999);step();if(run('player.mount'))fail('charge kept the saddle at rank 1');
// wave 7: Courser tramples light foes and rides on; a brute still takes the charge
ride(7);run(calm+'player.mom=1');foe('grunt',40,99999);step();if(!run('player.mount'))fail('trample unhorsed');if(!(run('__f.hp')<99999))fail('trample missed');
run(calm);foe('brute',40,99999);for(let i=0;i<4;i++)step();if(run('player.mount'))fail('brute did not take the charge at rank 2');
ride(7);run(calm+'player.mom=0.2');foe('grunt',40,99999);step();if(run('player.mount'))fail('slow trot trampled');console.log('trample ok');
// wave 10: Destrier rides through three charges
ride(10);let rode=0;for(let k=0;k<3;k++){run(calm);for(let i=0;i<40;i++){run('player.invuln=1');step();}run(calm+'player.mom=1;player.x=600');foe('brute',40,99999);step();if(run('player.mount'))rode++;run('enemies.length=0');}
if(rode!==2)fail('ride through count '+rode);if(run('player.mount'))fail('fourth charge kept saddle');console.log('ride through ok');
// a halted Destrier does not instantly hop off while rearing
// wave 13: barding soaks one blow
ride(13);if(!(run('player.bard')>0))fail('no barding');run('player.invuln=0;player.shieldT=0;player.barrier=0;__h=player.hp;damagePlayer(40,player.x+50,player.y)');
if(!run('player.mount'))fail('barding did not hold');run('player.invuln=0;damagePlayer(40,player.x+50,player.y)');if(run('player.mount'))fail('second blow did not unhorse');
if(!(run('mountSafe()')<340&&run('mountCastT()')<1))fail('barded whistle not quicker');console.log('barding ok');
// wave 16: Thunderhoof splits the ground ahead
ride(16);run(calm+'player.mom=1;player.vx=500;player.vy=0;player.momDir=0');foe('brute',40,99999);run('__g=__f');foe('grunt',260,99999);step();
if(!(run('__f.hp')<99999))fail('thunder did not reach the cone');run(calm+'player.mom=0.5;player.mount=1;player.vx=500;player.vy=0');foe('grunt',260,99999);run('cavalryCharge(enemies[0])');if(run('__f.hp')<99999)fail('half-momentum thunder');
console.log('thunder ok');
run('render()');
if(!run('/THE STABLE/.test(movesHtml())'))fail('stable missing from the moves list');
console.log('mount: all checks passed');
