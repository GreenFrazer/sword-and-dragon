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
sb.btoa=s=>Buffer.from(s,'binary').toString('base64');sb.atob=s=>Buffer.from(s,'base64').toString('binary');
function fail(m){console.log('FAIL: '+m);process.exit(1);}
const ok=(c,m)=>{if(!c)fail(m);console.log('ok  '+m);};
const die=(fx,fy,unb)=>run(`state='play';player.invuln=0;player.shieldT=0;player.hp=1;player.windUsed=true;player.phoenixUsed=true;meta.wind=0;player.ward=0;damagePlayer(99999,${fx},${fy},${unb?'true':'false'})`);
const brute=()=>run('enemies.length=0;waveQueue.length=0;spawnTimer=999;spawnEnemy("brute");__b=enemies[enemies.length-1];__b.x=player.x+40;__b.y=player.y;__b.elite=false;0');
// 1. a brute kills the hero on wave 4: it becomes the nemesis, taking the best gear and half the gold
run('meta.nemesis=null;wave=4;startWave(4);gear.weapon=makeItem(1);gear.weapon.name="Test Fang";recalcGear();gold=400');
brute();die('__b.x','__b.y');
ok(run('state')==='gameover','hero falls');
const n=JSON.parse(run('JSON.stringify(meta.nemesis)'));
ok(n&&n.type==='brute'&&n.rank===1&&n.w===4,'brute became the nemesis on wave 4');
ok(n.relic&&n.relic.name==='Test Fang'&&n.purse===200,'it took the Test Fang and 200 gold');
ok(/NEMESIS/.test(run('fall.nem')),'the Killing Blow card announces it');
// 2. dying to something else leaves it waiting, unchanged
run('showTitle();beginRun()');for(let i=0;i<5;i++)step();
run('wave=4;startWave(4);enemies.length=0;waveQueue.length=0');die('player.x+300','player.y-20',true);
ok(run('meta.nemesis.name')===n.name&&run('meta.nemesis.rank')===1,'a spike/blast death keeps the old nemesis');
ok(/still holds/.test(run('fall.nem')),'card says it still waits');
// 3. a new run: no nemesis before its wave, one on it, never on a dragon wave
run('showTitle();beginRun()');for(let i=0;i<5;i++)step();
for(const w of [2,3])run(`wave=${w};startWave(${w})`),ok(!run('waveQueue.includes("nemesis")'),`no nemesis on wave ${w}`);
run('wave=4;startWave(4)');ok(run('waveQueue.filter(t=>t==="nemesis").length')===1,'nemesis queued on wave 4');
run('wave=5;startWave(5)');ok(!run('waveQueue.includes("nemesis")'),'only once per run');
ok(run('nemWave({w:6})')===5&&run('nemWave({w:1})')===2,'dragon and first waves shift');
// 4. it spawns strong and named; slaying it pays and returns the relic and purse
run('enemies.length=0;spawnEnemy("nemesis");__n=enemies[enemies.length-1];0');
ok(run('__n.nemesis&&__n.type==="brute"&&__n.maxHp>145*3')===true,'nemesis is a big named brute: '+run('__n.nName')+' hp '+run('__n.maxHp'));
const e0=run('meta.embers'),g0=run('gold');run('pickups.length=0;__n.hp=0;killEnemy(__n)');
ok(run('meta.nemesis')===null,'nemesis cleared');
ok(run('meta.embers')>e0,'bounty embers paid');
ok(run('pickups.filter(p=>p.type==="gold").reduce((a,p)=>a+p.val,0)')>=200&&run('pickups.filter(p=>p.type==="gold").length')>=4&&run('gold')===g0,'the 200 gold purse spills out as coins');
ok(run('pickups.some(p=>p.type==="relic"&&p.item.name==="Test Fang")'),'Test Fang planted as a relic shrine');
// 4b. the Reclaiming: the relic is never magnetised, the wave waits for it, and the hero chooses
run('gear.weapon=gear.armor=gear.trinket=null;recalcGear();enemies.length=0;waveQueue.length=0;state="play";__r=pickups.find(p=>p.type==="relic");__r.x=player.x+500;__r.y=player.y;0');
for(let i=0;i<300;i++)step();
ok(run('state')==='play'&&run('pickups.includes(__r)')&&run('Math.round(__r.x-player.x)')===500,'5s after the clear the relic still waits where it lies (no magnet, no upgrade screen)');
ok(run('clearTimer')!==null,'the wave is held open');
run('__r.x=player.x+10;__r.y=player.y;0');step();
ok(run('state')==='relic'&&!run('pickups.includes(__r)'),'walking onto it starts the reclaiming');
for(let i=0;i<60;i++)step();
ok(run('relicFx&&relicFx.shown')===true&&run('$("relic-modal").style.display')==='flex','the Reclaiming card opens');
const __sl=run('relicFx.item.slot');run('resolveRelic(true)');
ok(run(`gear.${__sl}&&gear.${__sl}.name`)==='Test Fang'&&run('state')==='play','WIELD IT AGAIN equips the relic');
for(let i=0;i<200&&run('state')==='play';i++)step();
ok(run('state')==='upgrade','then the wave ends');
// 4c. keeping a stronger piece sells the relic instead of losing it
run('meta.grave=null;state="play";wave=4;startWave(4);enemies.length=0;waveQueue.length=0;gear.weapon=makeItem(3);gear.weapon.name="Better Blade";recalcGear();dropRelic({x:player.x+5,y:player.y},{type:"brute",name:"Vexra",rank:1,w:4,purse:0,relic:{slot:"weapon",rarity:1,aff:[{k:"dmg",v:2}],power:1,name:"Old Fang"},wins:1});0');
const g1=run('gold');for(let i=0;i<80;i++)step();
ok(run('state')==='relic'&&run('relicFx.shown')===true,'card shown with a stronger piece in hand');
run('resolveRelic(false)');
ok(run('gear.weapon.name')==='Better Blade'&&run('gold')===g1+run('relicSell({rarity:1})'),'KEEP sells the relic for gold');
// 5. if it wins again it ranks up
run('meta.nemesis={type:"archer",name:"Vexra",rank:1,w:4,purse:0,relic:null,wins:1};wave=4;startWave(4);enemies.length=0;spawnEnemy("nemesis");__n=enemies[enemies.length-1];__n.x=player.x+30;__n.y=player.y;0');
die('__n.x','__n.y');
ok(run('meta.nemesis.rank')===2&&run('meta.nemesis.wins')===2,'nemesis ranked up to II');
ok(run('fall.last.n')==='Vexra Deadeye','Killing Blow names it: '+run('fall.last.n'));
// 6. it rides in save codes and junk is refused
const sc=run('metaCode()');run('meta.nemesis=null');run(`loadCode(${JSON.stringify(sc)})`);
ok(run('meta.nemesis&&meta.nemesis.name')==='Vexra','nemesis survives a save code');
ok(run('cleanNemesis({type:"dragon"})')===null&&run('cleanNemesis({type:"brute",name:"x",rank:99}).rank')===6,'bad nemeses cleaned');
// 7. any wave: the clear waits for far-off loot to fly in before the next screen
run('state="play";wave=4;startWave(4);enemies.length=0;waveQueue.length=0;pickups.length=0;player.x=120;player.y=120;pickups.push({x:1750,y:1350,type:"gold",val:5,bob:0},{x:1700,y:200,type:"loot",item:makeItem(1),bob:0});0');
{let f=0,inAt=-1;while(run('state')==='play'&&f<1000){step();f++;if(inAt<0&&run('homingPickups()')===0)inAt=f;}
ok(inAt>0&&run('pickups.length')===0&&f>inAt+30,'far loot reaches the hero and is seen landing before the blessing screen');}
for(let i=0;i<60;i++)step();
// 8. Rise Again after the nemesis is made: the relic and the purse are really gone, so slaying it is no duplication
run('showTitle();beginRun()');for(let i=0;i<5;i++)step();
run('meta.nemesis=null;wave=4;startWave(4);gear.weapon=makeItem(1);gear.weapon.slot="weapon";gear.weapon.name="Twin Fang";recalcGear();gold=1000');
brute();die('__b.x','__b.y');
ok(run('meta.nemesis.relic.name')==='Twin Fang'&&run('meta.nemesis.purse')===500,'nemesis took the Twin Fang and 500 gold');
ok(/keeps your Twin Fang and 500 gold/.test(run('$("go-rise-note").textContent')),'rise note: '+run('$("go-rise-note").textContent'));
const rc=run('(()=>{const g=gold;gold-=500;const c=riseCost();gold=g;return c})()');
run('fall=null;riseAgain()');
ok(run('state')==='play'&&run('gear.weapon')===null,'the risen hero no longer holds the Twin Fang');
ok(run('gold')===500-rc,'the rise is paid from what the nemesis left: '+run('gold'));
run('wave=5;startWave(5);enemies.length=0;spawnEnemy("nemesis");__n=enemies[enemies.length-1];pickups.length=0;__n.hp=0;killEnemy(__n)');
ok(run('pickups.filter(p=>p.type==="relic").length')===1&&run('gear.weapon')===null,'slaying it later gives back the one Twin Fang');
console.log('nemesis: all checks passed');
