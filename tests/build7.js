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

run('beginRun()');
const ok=(c,m)=>{if(m||!c)console.log(c?'ok  ':'FAIL',m);if(!c)process.exitCode=1};
// a quiet field to build in: no foes, barrels or village, hero can't die
const calm="state='play';clearTimer=null;hitStop=0;introT=0;slowT=0;enemies.length=0;waveQueue=[];spawnTimer=999;projectiles.length=0;props=[];pickups=[];village=null;companions.length=0;clearBuilds();player.mount=0;player.invuln=999;player.hp=player.maxHp=500;player.x=900;player.y=700;player.vx=player.vy=0;player.facing=0;";
const calmStep=n=>{for(let i=0;i<n;i++){run("spawnTimer=999;hitStop=0;state='play';clearTimer=null");step();}};
run(calm+"wave=4");

// --- barricade ---
run("wood=2");ok(!run('buildWall()')&&run('walls.length')===0&&run('wood')===2,'no barricade without 3 logs');
run("wood=7");ok(run('buildWall()')&&run('walls.length')===1&&run('wood')===4,'barricade costs 3 logs');
ok(Math.abs(run('walls[0].x')-958)<1&&Math.abs(run('walls[0].y')-700)<1,'barricade stands in front of the hero');
// a grunt walking at the hero from beyond the wall is held back, then hacks at it
run("spawnEnemy('grunt');const e=enemies[0];e.elite=false;e.eAff=null;e.barrier=0;e.x=1060;e.y=700;e.hp=e.maxHp=99999;e.damage=10");
let minX=1e9;for(let i=0;i<40;i++){run("player.x=900;player.y=700;player.facing=0;enemies[0].x=Math.max(enemies[0].x,0)");calmStep(1);minX=Math.min(minX,run('enemies[0].x'));}
ok(minX>958,'grunt cannot walk through the barricade (closest x '+Math.round(minX)+')');
const hp0=run('walls[0]&&walls[0].hp');run("for(const w of walls)w.hp=w.maxHp");
run("enemies[0].x=958+11+16;enemies[0].y=700;enemies[0].wallCd=0;enemies[0].stun=0");calmStep(3);ok(run('walls.length===0||walls[0].hp<walls[0].maxHp'),'a blocked grunt hacks at the barricade');
// it slides round the end given time
run("for(const w of walls)w.hp=99999");let round=false;for(let i=0;i<300&&!round;i++){run("player.x=900;player.y=700");calmStep(1);if(run('enemies[0].x')<950)round=true;}ok(round,'grunt finds its way round the end');
// arrows stop at the wall
run(calm+"wood=6;buildWall();shootProjectile('arrow',1040,700,Math.PI,300,20,2,6)");calmStep(25);ok(run('player.hp')===500&&run('projectiles.length')===0,'barricade stops an arrow');
// TNT tears it apart; dragons smash it
run("walls[0].hp=walls[0].maxHp;props=[{x:walls[0].x+30,y:walls[0].y+60,type:'tnt',r:22}];destroyProp(0)");ok(run('walls.length')===0,'TNT blast breaks a barricade');
run(calm+"wood=6;buildWall();spawnEnemy('dragon');enemies[0].x=walls[0].x+30;enemies[0].y=walls[0].y;enemies[0].flying=false;enemies[0].aiState='recover';enemies[0].aiTimer=5");calmStep(2);ok(run('walls.length')===0,'a dragon smashes through a barricade');
run(calm+"wood=12;for(let i=0;i<5;i++){player.x=300+i*200;buildWall()}");ok(run('walls.length')===4,'at most 4 barricades at once');
run("startWave(5)");ok(run('walls.length')===0,'barricades are cleared for the next wave');

// --- campfire ---
run(calm+"wave=4;wood=1");ok(!run('buildFire()')&&run('fires.length')===0,'no campfire without 2 logs');
run("wood=5");ok(run('buildFire()')&&run('fires.length')===1&&run('wood')===3,'campfire costs 2 logs');
run("player.hp=100");calmStep(60);const healed=run('player.hp');ok(healed>101&&healed<106,'campfire heals about 3 HP a second: '+healed.toFixed(1));
run("player.x=fires[0].x+400;player.hp=100");calmStep(30);ok(run('player.hp')===100,'no healing away from the fire');
// a grunt is scared off; one standing in it burns
run("spawnEnemy('grunt');{const e=enemies[0];e.elite=false;e.eAff=null;e.barrier=0;e.hp=e.maxHp=99999;e.x=fires[0].x+90;e.y=fires[0].y;}player.x=fires[0].x-10;player.y=fires[0].y");
const d0=run('Math.hypot(enemies[0].x-fires[0].x,enemies[0].y-fires[0].y)');calmStep(20);const d1=run('Math.hypot(enemies[0].x-fires[0].x,enemies[0].y-fires[0].y)');
ok(d1>d0+25,`a grunt is driven away from the fire (${Math.round(d0)} → ${Math.round(d1)})`);
calmStep(60);const d2=run('Math.hypot(enemies[0].x-fires[0].x,enemies[0].y-fires[0].y)');ok(d2>125,'and kept near the edge of the ring while the hero sits by the fire: '+Math.round(d2));
run("enemies[0].x=fires[0].x+30;enemies[0].y=fires[0].y;enemies[0].burnCd=0");const ehp=run('enemies[0].hp');calmStep(2);ok(run('enemies[0].hp')<ehp,'a foe too close to the fire burns');
run("enemies.length=0;spawnEnemy('dragon');enemies[0].x=fires[0].x+100;enemies[0].y=fires[0].y;enemies[0].flying=false;enemies[0].aiState='recover';enemies[0].aiTimer=5");const dx0=run('enemies[0].x');calmStep(5);ok(Math.abs(run('enemies[0].x')-dx0)<30,'dragons are not afraid of the fire');
run("enemies.length=0;props=[{x:fires[0].x+30,y:fires[0].y,type:'tnt',r:22}]");calmStep(1);ok(run('props.length===0||props[0].fuse!==undefined'),'a campfire beside TNT lights it');
run("introT=0;slowT=0;fires[0].life=0.05");calmStep(10);ok(run('fires.length')===0,'the campfire burns out');
run(calm+"wood=8;buildFire();player.x+=300;buildFire();player.x+=300;buildFire()");ok(run('fires.length')===2,'at most 2 campfires at once');
// touch buttons dim without enough logs
run("wood=0;updateBuildHud()");ok(true,'build HUD updates without error');
// --- watchtower (village waves) ---
run(calm+"wood=12");ok(!run('buildTower()')&&run('towers.length')===0&&run('wood')===12,'no tower outside a village');
run("startWave(2);"+calm.replace('village=null;','')+"wood=5;player.x=village.towns[0].x;player.y=village.towns[0].y+150");
ok(run('!!village&&!!towerTown()'),'standing by the village offers a tower');
ok(!run('buildTower()')&&run('towers.length')===0,'no tower without 6 logs');
run("wood=8");ok(run('buildTower()')&&run('towers.length')===1&&run('wood')===2,'tower costs 6 logs');
ok(run('!towerTown()'),'only one tower per town');
const tp=JSON.parse(run('JSON.stringify({x:towers[0].x,y:towers[0].y})'));ok(run(`Math.hypot(player.x-${tp.x},player.y-${tp.y})`)>=39,'the hero is moved off the tower');
// the archer shoots a foe in range, not one out of range
run(`spawnEnemy('grunt');{const e=enemies[0];e.elite=false;e.eAff=null;e.barrier=0;e.hp=e.maxHp=99999;e.x=${tp.x}+500;e.y=${tp.y};e.stun=99}`);
calmStep(90);ok(run('enemies[0].hp')===99999,'a foe out of range is not shot');
run(`enemies[0].x=${tp.x}+220;enemies[0].y=${tp.y};enemies[0].stun=99`);calmStep(120);ok(run('enemies[0].hp')<99999,'the tower archer shoots a foe in range: -'+(99999-run('enemies[0].hp')));
// foes hack at it; a bomber blast batters it; it falls when its hp runs out
run(`enemies[0].x=${tp.x}+30;enemies[0].y=${tp.y};enemies[0].stun=0;enemies[0].towerCd=0;towers[0].hp=towers[0].maxHp`);calmStep(3);ok(run('towers[0].hp<towers[0].maxHp'),'a foe next to the tower hacks at it');
run(`enemies.length=0;towers[0].hp=towers[0].maxHp;blastWalls(${tp.x}+40,${tp.y},110,60)`);ok(run('towers[0].maxHp-towers[0].hp')===60,'a bomber blast batters the tower');
run("towers[0].hp=1;hurtTower(towers[0],5)");ok(run('towers.length')===0,'a tower falls when broken');
run("wood=6;buildTower()");ok(run('towers.length')===1,'a fallen tower can be rebuilt');
run("startWave(3)");ok(run('towers.length')===0,'towers are cleared with the village');
// logs left at run's end become Forge embers (and are never paid twice)
run("wood=5;campStock=3");ok(run('logEmbers()')===13,'5 carried logs and 3 at camp burn to 13 embers');
run("runPaid=0");const eA=run('runEmbers().base');run("wood=0;campStock=0");const eB=run('runEmbers().base');ok(eB===0,'a resumed or later payout does not pay the same logs again');
run("runPaid=0;wood=0;campStock=0");const e0=run('runEmbers().base');run("runPaid=0;wood=4");const e4=run('runEmbers().base');ok(e4-e0===8,'each carried log adds 2 embers to the run ('+e0+' → '+e4+')');
console.log(process.exitCode?'build: FAILED':'build: all checks passed');
