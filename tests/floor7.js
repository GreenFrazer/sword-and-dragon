// The Living Floor: roaming and anchored traps in the Pit, lava's half-life blow, blame, share line, save code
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
run(`selectedWeapon='${W}';beginRun()`);for(let i=0;i<30;i++)step();
sb.btoa=s=>Buffer.from(s,'binary').toString('base64');sb.atob=s=>Buffer.from(s,'base64').toString('binary');
function fail(m){console.log('FAIL: '+m);process.exit(1);}
const ok=(c,m)=>{if(!c)fail(m);console.log('ok  '+m);};
run('meta.nemesis=null;meta.grave=null;meta.wind=0;meta.daily=null');
const tick=(n,dt)=>run(`for(let i=0;i<${n};i++){time+=${dt||0.05};stepFloor(${dt||0.05});}`);
const kinds=()=>run(`[...new Set(floorTraps.map(t=>t.k))].sort().join(",")`);
// ---------- only in the pit ----------
run('pitArm=false;resetGame();state="play";wave=5;startWave(5)');ok(run('floorTraps.length')===0,'no traps on a hunt wave');
// ---------- joining, wave by wave ----------
run('pitArm=true;resetGame();state="play"');
const at={};for(const w of [1,2,4,5,7,9,13]){run(`wave=${w};startWave(${w})`);at[w]=kinds();}
ok(at[1]==='burrow','wave 1: one roaming spike');
ok(at[2]==='burrow,wheel'&&at[4]==='burrow,sink,wheel'&&at[5]==='burrow,lava,sink,wheel'&&at[7]==='boulder,burrow,lava,sink,wheel','joins at 2, 4, 5, 7: '+at[7]);
ok(run('floorTraps.filter(t=>t.k==="burrow").length')===3&&run('floorTraps.filter(t=>t.k==="lava").length')===2,'roaming spikes grow to 3 by wave 9+, lava caps at 2');
run('wave=2;startWave(2)');ok(/THE FLOOR STIRS · Flame Wheel/.test(run('bannerSub')),'a join is announced: '+run('bannerSub'));
run('wave=3;startWave(3)');ok(!/FLOOR STIRS/.test(run('bannerSub')),'no join banner on a curse wave');
ok(run('floorTraps.every(t=>Math.hypot(t.x-pitHouse.x,t.y-pitHouse.y)>150)'),'traps keep away from the merchant');
// ---------- roamers move, anchors stay ----------
run('wave=1;startWave(1);enemies.length=0;player.invuln=999;__b=floorTraps[0];player.x=200;player.y=1250;__hz=JSON.stringify(hazards.map(h=>[h.x,h.y]))');
const spots=new Set();for(let i=0;i<80;i++){tick(2);spots.add(run('Math.round(__b.x)+","+Math.round(__b.y)+":"+__b.st').split(':')[0]);}
const stabbed=run('__b.st');ok(spots.size>3,'a roaming spike tunnels to new spots during the wave ('+spots.size+' places seen)');
run('waveQueue=Array(50).fill("grunt");spawnTimer=999');for(let i=0;i<120;i++)step();
ok(run('JSON.stringify(hazards.map(h=>[h.x,h.y]))===__hz'),'the anchored spike plates never move');
run('wave=2;startWave(2);__w=floorTraps.find(t=>t.k==="wheel");__wx=__w.x;__wy=__w.y');tick(200);ok(run('__w.x===__wx&&__w.y===__wy'),'the flame wheel stays where it appeared');
// ---------- burrow stabs ----------
run('player.invuln=0;state="play";player.hp=player.maxHp;__b=floorTraps.find(t=>t.k==="burrow");__b.st="stab";__b.t=0.5;__b.hit.clear();player.x=__b.x;player.y=__b.y;hurtLog.length=0');
let hp=run('player.hp');tick(1,0.016);ok(run('player.hp')<hp,'spikes stab the hero');ok(run('hurtLog[hurtLog.length-1].k')==='burrow'&&run('hurtLog[hurtLog.length-1].n')==='Burrowing Spikes','blame names the Burrowing Spikes');
run('enemies.length=0;spawnEnemy("grunt");__g=enemies[0];__g.x=__b.x;__g.y=__b.y;__g.hp=__g.maxHp;__b.hit.clear()');const gh=run('__g.hp');tick(1,0.016);ok(run('__g.hp')<gh||!run('enemies.includes(__g)'),'and foes');
// ---------- wheel ----------
run('floorTraps=[];player.invuln=0;player.hp=player.maxHp;__w=spawnTrap("wheel",900,700);__w.a=0;__w.dir=1;__w.st="lit";__w.t=5;__w.L=150;player.x=900+100;player.y=700;hurtLog.length=0');
hp=run('player.hp');tick(1,0.016);ok(run('player.hp')<hp&&run('hurtLog[hurtLog.length-1].k')==='wheel','the flame wheel burns a hero on its arm');
run('player.invuln=0;player.hp=player.maxHp;__w.st="gutter";__w.t=1.2;__w.hit.clear()');hp=run('player.hp');tick(1,0.016);ok(run('player.hp')===hp,'guttering, it is safe to cross');
tick(30,0.05);ok(run('__w.st')==='lit'&&run('__w.dir')===-1,'then it relights and turns the other way');
run('enemies.length=0;spawnEnemy("grunt");__g=enemies[0];__w.a=0;__w.st="lit";__w.t=5;__w.hit.clear();__g.x=900-100;__g.y=700;player.x=300;player.y=300');const g2=run('__g.hp');tick(1,0.016);ok(run('__g.hp')<g2||!run('enemies.includes(__g)'),'foes burn on it too');
run('player.x=905;player.y=702;pushOutOfHouses(player,12)');ok(run('Math.hypot(player.x-900,(player.y-700)/0.72)')>=33,'the brazier is solid');
// ---------- sinkhole ----------
run('floorTraps=[];floorKills=0;enemies.length=0;__s=spawnTrap("sink",900,700);__s.st="open";__s.t=5;player.x=300;player.y=300;spawnEnemy("grunt");__g=enemies[0];__g.x=905;__g.y=703');
tick(1,0.016);ok(!run('enemies.includes(__g)')&&run('floorKills')===1,'a grunt in a sinkhole falls (one floor kill)');
run('spawnEnemy("rare");__r=enemies[enemies.length-1];__r.x=900;__r.y=700;__r.flying=false');tick(1,0.016);ok(run('enemies.includes(__r)')&&run('Math.hypot(__r.x-900,(__r.y-700)/0.72)')>50,'a rare beast is pushed to the lip, not swallowed');
run('enemies.length=0;player.invuln=0;player.hp=player.maxHp;player.x=900;player.y=700;__s.hit.clear()');hp=run('player.hp');tick(1,0.016);
ok(run('player.hp')<hp&&run('gDist(player.x,player.y,900,700)')>run('SINK_R'),'the hero is hurt and hauled out to the lip');
// ---------- boulder ----------
run('floorTraps=[];enemies.length=0;__o=spawnTrap("boulder",0,0);__o.ax=200;__o.ay=700;__o.ux=1;__o.uy=0;__o.len=1400;__o.st="roll";__o.f=0;__o.spin=0;__o.wallT=0;player.burnT=0;player.invuln=0;player.hp=player.maxHp;player.x=600;player.y=704;player.vx=0;player.vy=0;hurtLog.length=0');
hp=run('player.hp');tick(20,0.05);ok(run('player.hp')<hp&&run('hurtLog[hurtLog.length-1].k')==='boulder','the boulder crushes a hero in its lane');
run('spawnEnemy("grunt");__g=enemies[0];__g.x=1300;__g.y=708;__g.vx=0;__g.vy=0;__g.hp=9999;__g.maxHp=9999;player.x=200;player.y=200');tick(40,0.05);ok(run('__g.hp')<9999&&run('Math.abs(__g.vy)+Math.abs(__g.vx)')>50,'and flings foes aside');
// ---------- lava ----------
const lava=(setup)=>{run('floorTraps=[];enemies.length=0;__l=spawnTrap("lava",0,0);__l.ax=200;__l.ay=700;__l.ux=1;__l.uy=0;__l.len=1400;__l.st="wash";__l.f=0;state="play";player.invuln=0;player.shieldT=0;player.x=700;player.y=700;player.vx=0;player.vy=0;player.burnT=0;hurtLog.length=0;'+(setup||''));};
lava('player.maxHp=200;player.hp=200');tick(30,0.05);ok(run('player.hp')===100,'lava takes exactly half of max HP (200 to '+run('player.hp')+')');
ok(run('player.burnT')>0&&run('hurtLog[hurtLog.length-1].n')==='Lava Wash','the hero burns, and the blame is the Lava Wash');
lava('player.maxHp=200;player.hp=200;player.armor=0.5;player.upg=player.upg||{};__up=Object.assign({},player.upg);player.upg.armor=99;player.ward=50');
ok(run('mastered("armor")'),'(Unbreakable mastered for this check)');tick(30,0.05);ok(run('player.hp')===100,'armour, the Unbreakable cap and the ward do not shrink it ('+run('player.hp')+')');
run('player.upg=__up;player.armor=0;player.ward=0');
lava('player.maxHp=200;player.hp=99;meta.wind=0;player.g&&(player.g.phoenix=false)');tick(30,0.05);ok(run('state')==='gameover','below half, lava kills');
run('state="play";endFall&&fall&&endFall()');run('state="play"');
lava('player.maxHp=200;player.hp=200;player.invuln=0.4;__l.f=480');tick(4,0.05);ok(run('laneAt(__l,player.x,player.y).s')<=run('__l.f')&&run('player.hp')===200,'dash i-frames carry you over the wave front');
run('player.invuln=0');tick(1,0.016);ok(run('player.hp')===100,'but end the dash in molten lava and it burns');
lava('player.maxHp=200;player.hp=200;player.x=300;player.y=300;floorKills=0;spawnEnemy("grunt");__g=enemies[0];__g.x=800;__g.y=700;spawnEnemy("rare");__r=enemies[1];__r.x=900;__r.y=700;__r.flying=false;__r.hp=__r.maxHp;__r.barrier=0');
const rmax=run('__r.maxHp');tick(30,0.05);ok(!run('enemies.includes(__g)')&&run('floorKills')>=1,'lava kills a grunt');
ok(Math.abs((rmax-run('__r.hp'))-Math.ceil(rmax/2))<=Math.ceil(rmax*0.02),'and takes half a rare\'s life ('+run('__r.hp')+' / '+rmax+')');
run('enemies.length=0;spawnEnemy("dragon");__d=enemies.find(e=>e.type==="dragon")');
if(run('!!__d')){lava('player.x=300;player.y=300;enemies.push(__d);__d.x=800;__d.y=700;__d.flying=false');const dh=run('__d.hp');tick(30,0.05);ok(run('__d.hp')===dh,'a dragon wades through unharmed');}
// ---------- lava is warned, and never aimed at your feet ----------
run('floorTraps=[];player.x=900;player.y=700;__l=spawnTrap("lava",0,0);__l.st="idle";__l.t=0');let near=true;
for(let i=0;i<40;i++){run('__l.st="idle";__l.t=0;stepLava(__l,0.01)');if(run('laneAt(__l,player.x,player.y).d')<LAVA_HW_()) near=false;}
function LAVA_HW_(){return run('LAVA_HW')+20;}
ok(near&&run('__l.st')==='warn'&&run('__l.t')>2,'each wash is warned for 2.2s in a lane beside the hero, not under them');
// ---------- the record and the share ----------
run('floorTraps=[];state="play";floorKills=7;wave=6;kills=40;meta.daily=null;pitRecord(true)');ok(run('meta.daily.f')===7,'the record keeps foes sent to the floor');
ok(/🪤 7 foes to the floor/.test(run('pitResultText()')),'the share text says so');
const cd=run('metaCode()');run('meta.daily=null');run(`loadCode(${JSON.stringify(cd)})`);ok(run('meta.daily&&meta.daily.f')===7,'and it travels in the save code');
// ---------- the descent card ----------
ok(/THE LIVING FLOOR/.test(run('pitPanelHtml()'))&&/Lava Wash/.test(run('pitPanelHtml()'))&&/STAYS/.test(run('pitPanelHtml()')),'the title card names the living floor');
const sim=(n,dt,clr)=>run(`for(let i=0;i<${n};i++){time+=${dt};stepSimulation(${dt});${clr?'enemies.length=0;':''}}`);
// ---------- fire, and shots that never pass through bodies ----------
run('pitHouse=null;floorTraps=[];enemies.length=0;projectiles.length=0;player.burnT=0;player.invuln=0;player.hp=player.maxHp;__w=spawnTrap("wheel",900,700);__w.a=0;__w.dir=1;__w.st="lit";__w.t=5;__w.L=150;player.x=1000;player.y=700');
tick(1,0.016);ok(run('player.burnT')>0,'the wheel sets the hero alight');
run('floorTraps=[];player.burnT=0;player.invuln=0;player.hp=player.maxHp;player.x=900;player.y=700;fires=[{x:900,y:700,life:20,tick:1}]');
run('hurtLog.length=0');sim(75,0.04);ok(run('player.burnT')>0&&run('hurtLog.some(h=>h.k==="burn")'),'standing on a campfire burns the hero');
run('fires=[];player.burnT=0;player.x=300;player.y=300;enemies.length=0;spawnEnemy("grunt");spawnEnemy("grunt");__a=enemies[0];__b=enemies[1];__a.x=1400;__a.y=900;__b.x=1500;__b.y=900;__b.hp=__b.maxHp=9999;__b.barrier=0;__b.hasShield=false;__b.elite=false;projectiles.length=0;shootProjectile("arrow",1410,900,0,300,20,2,6)');
hp=run('__b.hp');run('waveQueue.length=0');for(let i=0;i<60;i++){run('time+=0.016;stepSimulation(0.016);__b.x=1500;__b.y=900;__a.x=1400;__a.y=900');}ok(run('__b.hp')<hp,'an enemy arrow hits the foe in its path');
run('village=village||{houses:[],towns:[],villagers:[]};enemies.length=0;projectiles.length=0;__hs=village.houses;player.burnT=0;player.shieldT=0;player.invuln=0;village.houses=[{x:700,y:500,dead:false,hp:99,maxHp:99,town:0}];player.x=900;player.y=500;shootProjectile("arrow",500,500,0,400,20,3,6)');
hp=run('player.hp');sim(60,0.016,1);ok(run('player.hp')===hp&&run('projectiles.length')===0,'a house stops an arrow');
run('village.houses=__hs;player.burnT=0;player.shieldT=0;player.invuln=0;projectiles.length=0;player.x=900;player.y=900;shootProjectile("arrow",700,900,0,400,20,3,6)');
run('hurtLog.length=0');sim(60,0.016,1);ok(run('hurtLog.length')>0,'an open arrow still hurts the hero');
// ---------- a few seconds of a real pit wave with every trap ----------
run('pitArm=true;resetGame();state="play";wave=9;startWave(9);player.invuln=0;player.maxHp=99999;player.hp=99999');
for(let i=0;i<900;i++){step();if(run('state')!=='play'&&run('state')!=='pitshop')break;if(run('state')==='pitshop')run('closePitShop()');}
ok(run('floorTraps.length')>=5,'a full pit wave runs with the living floor ('+kinds()+')');
console.log('floor: all checks passed');
