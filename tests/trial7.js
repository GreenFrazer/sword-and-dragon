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
sb.btoa=s=>Buffer.from(s,'binary').toString('base64');sb.atob=s=>Buffer.from(s,'base64').toString('binary');
function fail(m){console.log('FAIL: '+m);process.exit(1);}
const ok=(c,m)=>{if(!c)fail(m);console.log('ok  '+m);};
run('meta.nemesis=null;meta.grave=null;meta.daily=null');
const start=(w)=>{run(`pitRun=0;pitArm=false;resetGame();state="play";wave=${w};startWave(${w});enemies.length=0`);};
// ---------- when they come ----------
const kinds=[];for(let w=1;w<=25;w++)kinds.push(run(`waveKind(${w})`));
ok(kinds[6]==='bridge'&&kinds[12]==='ember'&&kinds[18]==='beacon'&&kinds[24]==='bridge','trials fall on waves 7, 13, 19, 25 and cycle: '+[6,12,18,24].map(i=>kinds[i]).join(','));
ok(kinds.filter(k=>k==='bridge'||k==='ember'||k==='beacon').length===4&&kinds[2]==='boss'&&kinds[5]==='boss'&&kinds[1]==='village'&&kinds[3]==='plain','only every sixth wave; dragons and villages untouched');
ok(run('pitRun=1;waveKind(7)')==='pit'&&run('pitRun=0;1')===1,'the pit never has trials');
// ---------- hold the bridge ----------
start(7);
ok(run('curKind')==='bridge'&&run('trial.kind')==='bridge'&&run('player.x')<run('RIVER_CX-RIVER_HW')&&Math.abs(run('player.y-trial.by'))<2,'hero starts on the west bank at the bridge');
ok(run('village')===null&&run('camp')===null&&run('herald')===null,'no village, camp or herald');
const tot=run('waveTotal');ok(tot===24&&run('trial.limit')===7,'wave 7: 24 foes, 7 may slip through');
run('spawnEnemy("grunt")');ok(run('enemies[0].x')>run('RIVER_CX+RIVER_HW+100')&&run('enemies[0].runner')===true,'foes spawn on the far bank and race for the gate');
run('enemies.length=0;spawnEnemy("archer")');ok(run('enemies[0].runner')!==true,'archers hold the far bank');
run('enemies.length=0;spawnEnemy("grunt");__g=enemies[0];__g.x=RIVER_CX+30;__g.y=trial.by+260;pushOutOfHouses(__g,18,0.016)');ok(run('__g.x')>=run('RIVER_CX+RIVER_HW')||run('__g.x')<=run('RIVER_CX-RIVER_HW'),'the river cannot be walked through');
run('__g.x=RIVER_CX-10;__g.y=trial.by+10;pushOutOfHouses(__g,18,0.016)');ok(Math.abs(run('__g.x')-run('RIVER_CX-10'))<1,'the bridge can');
run('player.x=RIVER_CX;player.y=trial.by+300;pushOutOfHouses(player,14,0.016)');ok(run('Math.abs(player.x-RIVER_CX)')>=run('RIVER_HW'),'the hero cannot swim either');
run('player.x=RIVER_CX-RIVER_HW-90;player.y=trial.by');
// funnel and breach
run('enemies.length=0;waveQueue.length=5;spawnEnemy("grunt");__g=enemies[0];__g.x=RIVER_CX+RIVER_HW+100;__g.y=trial.by+300;__y=__g.y;stepTrial(0.5)');ok(run('__g.y')<run('__y'),'foes crowd towards the planks');
run('enemies.length=0;trial.breach=0;spawnEnemy("grunt");__g=enemies[0];__g.x=GATE_X-5;__g.y=trial.by;stepTrial(0.016)');ok(run('trial.breach')===1&&run('enemies.length')===0,'a runner at the gate is a breach');
run('trial.breach=7;spawnEnemy("grunt");__g=enemies[0];__g.x=GATE_X-5;__g.y=trial.by;stepTrial(0.016)');ok(run('trial.over')==='fail','one more than the limit loses the trial');
run('__gold=gold;enemies.length=0;waveQueue.length=0;stepTrial(0.016)');ok(run('gold')===run('__gold')&&run('trialWins')===0,'a lost trial pays nothing');
start(7);run('__gold=gold;waveQueue.length=0;enemies.length=0;stepTrial(0.016)');
ok(run('trial.over')==='win'&&run('trialWins')===1&&run('gold')>run('__gold')+100&&run('pickups.some(p=>p.type==="loot")'),'beating the whole force wins gold and loot');
run('state="play"');for(let i=0;i<160&&run('state')==='play';i++)step();ok(run('state')==='upgrade','a won trial ends the wave in the usual way (blessing screen)');
ok(run('runEmbers().base')>=25,'a won trial pays embers');
start(25);ok(run('trial.limit')===4&&run('waveTotal')>tot+30,'the fourth trial is bigger and its gate stricter ('+run('trial.limit')+' may pass, '+run('waveTotal')+' foes)');
// ---------- ember run ----------
start(13);
ok(run('trial.kind')==='ember'&&run('trial.pyres.length')===4&&run('trial.tries')===3,'ember run: pyres to light, three tries');
ok(run('trial.pyres.every((p,i)=>i===0||Math.hypot(p.x-trial.pyres[i-1].x,p.y-trial.pyres[i-1].y)>300)'),'pyres are spread out');
run('enemies.length=0;waveQueue.length=0;stepSimulation(0.016)');ok(run('state')==='play'&&run('clearTimer')===null,'the wave cannot end while the objective stands');
run('player.x=trial.brand.x;player.y=trial.brand.y;stepTrial(0.1)');ok(run('trial.carry')===true,'touching the brand lifts it');
run('trial.fuse=5;__f=trial.fuse;stepTrial(1)');ok(run('trial.fuse')<run('__f')-0.9,'the fuse burns down');
run('__gold=gold;player.x=trial.pyres[0].x;player.y=trial.pyres[0].y;stepTrial(0.016)');ok(run('trial.lit')===1&&run('trial.fuse')===run('trial.fuseMax')&&run('gold')>run('__gold'),'lighting a pyre refills the fuse and pays gold');
run('spawnEnemy("grunt");__g=enemies[0];__g.x=trial.pyres[0].x+60;__g.y=trial.pyres[0].y;__g.vx=0;');
run('trial.pyres[0].lit=true;trialNova(trial.pyres[0].x,trial.pyres[0].y,240)');ok(run('Math.abs(__g.vx)')>100,'each pyre blasts nearby foes back');
run('trial.fuse=0.01;stepTrial(0.1)');ok(run('trial.carry')===false&&run('trial.tries')===2&&Math.hypot(run('trial.brand.x')-run('trial.pyres[0].x'),run('trial.brand.y')-run('trial.pyres[0].y'))<80,'a dead fuse drops the brand back at the last lit pyre and costs a try');
run('player.x=trial.brand.x;player.y=trial.brand.y;stepTrial(0.1);__h=trial.fuse;player.hp=100;player.maxHp=100;damagePlayer(5,player.x+30,player.y,true)');ok(run('trial.fuse')<run('__h')-1,'being struck shortens the fuse');
run('trial.tries=1;trial.fuse=0.01;stepTrial(0.1)');ok(run('trial.over')==='fail','out of tries loses the trial');
start(13);run('player.x=trial.brand.x;player.y=trial.brand.y;stepTrial(0.1)');for(let i=0;i<4;i++){run(`player.x=trial.pyres[${i}].x;player.y=trial.pyres[${i}].y;stepTrial(0.016)`);}
ok(run('trial.over')==='win'&&run('trialWins')===1,'lighting every pyre wins');
start(13);const fm=run('trial.fuseMax');start(31);ok(run('trial.kind')==='ember'&&run('trial.count')===5&&run('trial.fuseMax')<fm,'later embers run to more pyres on a shorter fuse');
// ---------- last beacon ----------
start(19);
ok(run('trial.kind')==='beacon'&&run('trial.need')===10&&run('trial.phase')==='fuel','last beacon: ten logs needed on wave 19');
ok(run('Math.hypot(trial.bx-player.x,trial.by-player.y)')>380,'the beacon stands away from you');
run('enemies.length=0;waveQueue.length=0;stepSimulation(0.016)');ok(run('state')==='play'&&run('clearTimer')===null,'the wave cannot end until the beacon has burned');
run('wood=0;player.x=trial.bx;player.y=trial.by+40;trial.fedT=0;stepTrial(0.3)');ok(run('trial.fuel')===0,'no logs, no fuel');
run('wood=4;trial.fedT=0;stepTrial(0.3)');ok(run('trial.fuel')===1&&run('wood')===3,'standing at it feeds one log at a time');
run('wood=12;for(let i=0;i<30;i++){trial.fedT=0;stepTrial(0.3)}');ok(run('trial.phase')==='burn'&&run('trial.fuel')===10&&run('wood')===3,'enough logs light it; the rest stay with you');
ok(run('trial.burn')<=run('trial.burnMax')&&run('trial.burnMax')===36,'it burns for 36 seconds on wave 19');
run('enemies.length=0;spawnEnemy("grunt");__g=enemies[0];__g.x=trial.bx+30;__g.y=trial.by;__b=trial.hp;stepTrial(1)');ok(run('trial.hp')<run('__b'),'foes at the beacon put it out');
run('enemies.length=0;trial.hp=50;stepTrial(1)');ok(run('trial.hp')>50,'it recovers when none are near');
run('trial.hp=3;spawnEnemy("grunt");__g=enemies[0];__g.x=trial.bx;__g.y=trial.by;stepTrial(1)');ok(run('trial.over')==='fail','snuffed out loses the trial');
start(19);run('trial.phase="burn";trial.burn=0.5;trial.hp=80;__gold=gold;stepTrial(1)');ok(run('trial.over')==='win'&&run('gold')>run('__gold'),'holding it to the end wins');
// the chip and the world draw
start(19);run('updateHUD()');ok(/LAST BEACON/.test(run('$("trial-chip").textContent')),'the chip names the trial');
for(let i=0;i<30;i++)step();ok(true,'frames run through a trial');
start(7);for(let i=0;i<200;i++)step();ok(run('enemies.length')>0&&run('enemies.every(e=>e.x>RIVER_CX-RIVER_HW-60||e.runner)'),'bridge foes cross only by the planks');
// ordinary waves are unchanged
start(5);ok(run('trial')===null&&run('curKind')==='village','a village wave is not a trial');
start(4);ok(run('trial')===null&&run('curKind')==='plain','nor is a plain wave');
console.log('trial: all checks passed');
