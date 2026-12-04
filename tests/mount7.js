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
// clear the field, then walk: the warhorse is called and arrives
run('enemies.length=0;waveQueue.length=0;waveQueue.push("melee");spawnTimer=999;player.mountCd=0;joy.dx=1;joy.dy=0;player.x=600;player.y=WORLD_H/2');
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
console.log('mount: all checks passed');
