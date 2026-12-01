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
function fail(m){console.log('FAIL: '+m);process.exit(1);}
let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++;};
const setup='startWave(1);enemies.length=0;waveQueue.length=0;spawnTimer=999;player.x=WORLD_W/2;player.y=WORLD_H/2;player.upg={};player.evo={};player.ward=0;player.invuln=0;player.armor=0;player.g=zeroG();activeBuffs={};player.shieldLvl=0;introT=0;projectiles.length=0;props=[];player.mount=null;player.dashTime=0;player.spinTime=0;player.atkCooldown=0;';
run(setup);
// per-rank boosts
const d0=run('player.damage');run("applyUpgrade('dmg')");ok(run('player.damage')===Math.round(d0*1.15),'Sharpened Steel gives +15% a rank');
run("player.vamp=0;applyUpgrade('vamp')");ok(run('player.vamp')===2,'Vampiric Edge heals 2 a hit');
const h0=run('player.maxHp');run("applyUpgrade('armor')");ok(run('player.maxHp')===h0+30&&Math.abs(run('player.armor')-0.08)<1e-9,'Knight Plate gives 30 HP and 8% reduction');
// mastery checks
run(setup);ok(run("mastered('crit')")===false&&run('critMul()')===2,'crits double before Deathmark');
for(let i=0;i<4;i++)run("applyUpgrade('crit')");ok(run("mastered('crit')")&&run('critMul()')===3,'Deathmark: crits triple at rank 4');
run('state="play";bannerT=0');step();ok(/DEATHMARK/.test(run('bannerText')),'mastery is announced with a banner once play resumes');
// Unbreakable
run(setup+"for(let i=0;i<3;i++)applyUpgrade('armor');player.hp=player.maxHp;player.invuln=0");
const mh=run('player.maxHp');run('damagePlayer(500,player.x+50,player.y,true)');
ok(mh-run('player.hp')<=Math.round(mh*0.1),'Unbreakable caps a 500 blow at 10% max HP (lost '+(mh-run('player.hp'))+')');
ok(run("state")==='play','hero survives the giant blow');
// Blood Tide
run(setup+"for(let i=0;i<5;i++)applyUpgrade('vamp');player.hp=player.maxHp;healPlayer(40)");
ok(run('player.ward')===40,'Blood Tide turns overflow healing into a ward');
run('healPlayer(9999)');ok(run('player.ward')===Math.round(run('player.maxHp')*0.3),'ward is capped at 30% max HP');
const hp1=run('player.hp'),w1=run('player.ward');run('player.invuln=0;damagePlayer(20,player.x+50,player.y,true)');
ok(run('player.hp')===hp1&&run('player.ward')<w1,'the ward soaks a hit before HP');
// Phantom Stride
run(setup+"for(let i=0;i<3;i++)applyUpgrade('swift');player.dashCd=0;player.spinCd=2;triggerDash()");
ok(run('player.invuln')>=0.6&&run('player.spinCd')<=1.01,'Phantom Stride: dash is untouchable and halves Spin');
// Skyfall
run(setup+"for(let i=0;i<3;i++)applyUpgrade('arcane');player.ult=0");for(let i=0;i<60;i++)step();
ok(run('player.ult')>1,'Skyfall: meteor charges by itself ('+run('player.ult').toFixed(2)+')');
run('player.ult=100;player.invuln=0;triggerUlt()');ok(run('player.invuln')>=1.9,'Skyfall: casting makes you untouchable');
// Kingsblade + Colossus + Thunderlord on a real swing
run(setup+"for(let i=0;i<5;i++)applyUpgrade('dmg');for(let i=0;i<4;i++)applyUpgrade('cleave');spawnEnemy('melee');__e=enemies[enemies.length-1];__e.elite=false;__e.x=player.x+40;__e.y=player.y;__e.hp=__e.maxHp=1e5;__e.stun=0;player.atkCooldown=0;player.swings=0");
for(let i=0;i<40&&run('player.swings')<1;i++){run('hitStop=0');step();}
ok(run('__e.stun')>0,'Colossus staggers what a swing hits');
run("__e.hp=Math.round(__e.maxHp*0.1);__e.stun=0;player.atkCooldown=0");for(let i=0;i<40&&run('enemies.includes(__e)');i++){run('hitStop=0;player.atkCooldown=0;__e.x=player.x+40;__e.y=player.y');step();}
ok(!run('enemies.includes(__e)'),'Kingsblade executes a foe below 15%');
run(setup+"for(let i=0;i<3;i++)applyUpgrade('lightning');spawnEnemy('melee');__e=enemies[enemies.length-1];__e.x=player.x+40;__e.y=player.y;__e.hp=__e.maxHp=1e6;player.swings=3;player.atkCooldown=0;bolts.length=0");
for(let i=0;i<40;i++){run('hitStop=0;__e.x=player.x+40;__e.y=player.y');step();if(run('player.swings')>=4)break;}
ok(run('player.swings')>=4&&run('bolts.length')>0,'Thunderlord calls lightning on the 4th swing');
// Sworn Brotherhood
run(setup+"companions=[];recruitCompanion('squire');for(let i=0;i<3;i++)applyUpgrade('squad');companions[0].hp=1");for(let i=0;i<30;i++)step();
ok(run('companions[0].hp')>1,'Sworn Brotherhood regenerates companions');
// dragons still scale with masteries
ok(run('masteryCount()')>=0&&run("(player.upg={dmg:5,crit:4},dragonPowerMul())")>run("(player.evo={},player.upg={dmg:5,crit:3},dragonPowerMul())")+0.12,'each mastery toughens dragons');

// ---- round 2: shield mastery, Forge masterworks, legendaries ----
run(setup+"player.shieldLvl=1");ok(Math.abs(run('blockChance()')-0.15)<1e-9,'shield level 1 blocks 15% (was 12%)');
run("player.shieldLvl=5");ok(Math.abs(run('blockChance()')-0.43)<1e-9,'shield level 5 blocks 43% (was 36%)');
run(setup+"player.shieldLvl=5;player.weapon='sword';player.facing=0;player.blocks=0;spawnEnemy('melee');__e=enemies[enemies.length-1];__e.elite=false;__e.x=player.x+60;__e.y=player.y;__e.hp=__e.maxHp=1e6;__e.stun=0;const r=Math.random;Math.random=()=>0;for(let i=0;i<4;i++)shieldBlock(player.x+50,player.y);Math.random=r");
ok(run('__e.stun')>=0.8&&run('__e.hp')<1e6,'Retribution: the 4th block blasts and staggers nearby foes');
run("meta.vit=10;meta.might=10;meta.fort=10;meta.wind=2");
ok(run("forgeMastered('vit')&&forgeMastered('might')&&goldenTouch()"),'Forge level 10 forges masterworks');
run(setup+"player.hp=10;enemies.length=0");for(let i=0;i<60;i++)step();ok(run('player.hp')>10,'Heartwood mends the hero out of the fray');
run("state='title';meta.prov={};startGame()");ok(run('player.upg.dmg')===2,"Forgemaster's Edge: a new hunt starts with Sharpened Steel II");
run(setup+"player.windUsed=false;player.phoenixUsed=true;player.hp=1;player.invuln=0;spawnEnemy('melee');__e=enemies[enemies.length-1];__e.x=player.x+80;__e.y=player.y;__e.hp=__e.maxHp=1e6;damagePlayer(9999,player.x+50,player.y,true)");
ok(run('state')==='play'&&run('player.hp')>=Math.round(run('player.maxHp')*0.7)-1&&run('__e.stun')>=1,'Phoenix Wind: rise at 70% and blast foes back');
run("meta.vit=0;meta.might=0;meta.fort=0;meta.wind=0");
console.log(bad?`mastery: ${bad} failed`:'mastery: all checks passed');process.exit(bad?1:0);
