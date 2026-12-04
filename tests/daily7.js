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
run('meta.nemesis=null');
const DAY='dayNum()';
// ---------- streak freezes ----------
run('meta.streak=5;meta.freezes=1;meta.lastDay=dayNum()-1');ok(run('streakNow()')===5,'yesterday keeps the streak');
run('meta.lastDay=dayNum()-2');ok(run('streakNow()')===5,'one missed day is mended by a freeze');
run('meta.freezes=0');ok(run('streakNow()')===0,'one missed day with no freeze breaks it');
run('meta.freezes=1;meta.lastDay=dayNum()-3');ok(run('streakNow()')===0,'two missed days outlast one freeze');
run('meta.freezes=2;meta.lastDay=dayNum()-3');ok(run('streakNow()')===5,'two freezes mend two days');
run('meta.streak=5;meta.freezes=1;meta.lastDay=dayNum()-2;__b=claimDaily()');
ok(run('meta.streak')===6&&run('meta.freezes')===0&&run('dailyNote.saved')===1&&run('__b')>30,'claim spends the freeze and grows the streak (bonus '+run('__b')+')');
ok(run('claimDaily()')===0,'only one claim a day');
run('meta.streak=6;meta.freezes=0;meta.lastDay=dayNum()-1;claimDaily()');ok(run('meta.streak')===7&&run('meta.freezes')===1&&run('dailyNote.earned')===true,'7th day earns a freeze');
run('meta.streak=13;meta.freezes=2;meta.lastDay=dayNum()-1;claimDaily()');ok(run('meta.freezes')===2,'freezes are capped at '+run('FREEZE_MAX'));
run('meta.streak=4;meta.freezes=0;meta.lastDay=dayNum()-9;claimDaily()');ok(run('meta.streak')===1,'a long absence restarts at 1');
// ---------- rules of the daily run ----------
run('meta.unlocked.daggers=true;selectedWeapon="daggers";meta.omenOn=false;meta.pact=0;meta.pactBest=3;meta.pact=2;meta.prov={logs:true};pactOpen&&0');
run('state="title";dailyArm=true;resetGame()');
ok(run('dailyRun')===run(DAY),'daily run carries today\'s seed');
ok(run('player.weapon||selectedWeapon')&&run('runOmen&&runOmen.id')===run('todaysOmen().id'),'today\'s omen is taken');
ok(run('runPact')===0,'no Pact in the daily');
ok(run('selectedWeapon')==='daggers'&&run('meta.omenOn')===false,'your own choices come back afterwards');
run('applyProvisions()');ok(run('meta.prov.logs')===true,'provisions are not spent by the daily');
ok(run('dailyTrail.length')===1,'trail has wave 1');
// ordinary run is untouched
run('resetGame()');ok(run('dailyRun')===0&&run('runPact')===run('chosenPact()'),'ordinary run is not a daily');
// ---------- the same road for everyone ----------
const fp=()=>run('JSON.stringify([waveQueue, shopOffer.hires, shopOffer.buffs, shopOffer.bw, shopOffer.sp])');
const roll=(w)=>{run(`wave=${w};startWave(${w});rollShopOffer()`);return fp();};
const realRandom=Math.random;
run('dailyArm=true;resetGame()');
const a=[2,3,4,5,6,9].map(roll);
Math.random=()=>0.37;const b=[2,3,4,5,6,9].map(roll);Math.random=()=>0.91;const c=[2,3,4,5,6,9].map(roll);Math.random=realRandom;
ok(a.every((x,i)=>x===b[i]&&x===c[i]),'waves, merchant stock and brews do not depend on chance in a daily run');
ok(new Set(a).size>1,'but different waves differ');
// real chance is restored
let spy=()=>0.5;Math.random=spy;run('wave=3;openUpgradeModal()');ok(Math.random===spy,'Math.random is restored after the blessing roll');
run('rollRoads&&rollRoads(3)');ok(Math.random===spy,'... and after the roads');Math.random=realRandom;
// ordinary runs still vary
run('resetGame()');const o=new Set();for(let i=0;i<12;i++)o.add(roll(3));ok(o.size>1,'an ordinary run still varies ('+o.size+' distinct rolls of wave 3)');
// a new day gives a different road
run('dailyArm=true;resetGame()');const d1=roll(5);run('dailyRun=dailyRun+1');const d2=roll(5);
let diff=d1!==d2;for(let w of [6,9,12]){run('dailyRun=dayNum()');const x=roll(w);run('dailyRun=dayNum()+1');if(roll(w)!==x)diff=true;}
ok(diff,'tomorrow\'s seed gives a different road');
run('dailyRun=dayNum()');
// ---------- the trail and the record ----------
run('dailyArm=true;resetGame()');for(const w of [2,3,4,5,6])run(`wave=${w};startWave(${w})`);
const tr=run('dailyTrail.join("")');ok(/^g[gvr]?[d]/.test(tr)||tr.length>=6,'trail grows with the waves: '+tr);
ok(run('dailyTrail[2]')==='d'&&run('dailyTrail[1]')==='v','village on wave 2, dragon on wave 3');
run('meta.daily=null;wave=7;kills=40;bossKills=2');ok(run('dailyRecord()')===true&&run('meta.daily.w')===7,'first death sets the best of the day');
run('wave=5;kills=99');ok(run('dailyRecord()')===false&&run('meta.daily.w')===7,'a worse run does not replace it');
run('wave=7;kills=50');ok(run('dailyRecord()')===true&&run('meta.daily.k')===50,'same wave, more kills does');
run('wave=9;kills=10');ok(run('dailyRecord()')===true&&run('meta.daily.w')===9,'a higher wave does');
ok(/x$/.test(run('meta.daily.t'))&&run('meta.daily.t.length')===9,'trail ends in the fall: '+run('meta.daily.t'));
const txt=run('dailyResultText()');ok(/Wave 9 · 10 slain/.test(txt)&&/💀/.test(txt)&&/Daily Hunt/.test(txt)&&txt.split('\n').length>=4,'result text:\n'+txt);
run('meta.daily.d=dayNum()-1');ok(run('dailyBestToday()')===null,'yesterday\'s best is not today\'s');
run('wave=2;kills=1');ok(run('dailyRecord()')===true&&run('meta.daily.d')===run(DAY),'a new day replaces the old record');
run('wave=40;dailyTrail.length=0;dailyRecord()');ok(run('dailyResultText().split("\\n").length')<=12,'long trail stays short enough to share');
// ordinary run records nothing
run('resetGame();meta.daily=null;wave=9;dailyRecord()');ok(run('meta.daily')===null,'ordinary runs do not touch the daily record');
// ---------- the saga carries the hunt ----------
run('dailyArm=true;resetGame()');for(const w of [2,3])run(`wave=${w};startWave(${w})`);
run('__s=JSON.parse(JSON.stringify(sagaSnapshot(4)))');ok(run('__s.dy')===run(DAY)&&/^[grdv]{3}/.test(run('__s.dt')),'saga keeps the hunt ('+run('__s.dt')+')');
run('resetGame();dailyRun=0;resumeSaga(__s)');ok(run('dailyRun')===run(DAY)&&run('dailyTrail.length')>=3,'resumed saga is still the daily');
run('__s.dy=0;__s.dt="";resumeSaga(__s)');ok(run('dailyRun')===0,'an ordinary saga resumes as ordinary');
run('__s.dy="junk";__s.dt="<script>";resumeSaga(__s)');ok(run('dailyRun')===0,'junk is refused');
// ---------- save codes ----------
run('meta.streak=9;meta.freezes=2;meta.lastDay=dayNum();meta.daily={d:dayNum(),w:11,k:77,b:2,t:"ggdgvdgrdgx"};__c=metaCode()');
run('meta.streak=0;meta.freezes=0;meta.lastDay=0;meta.daily=null');ok(run('loadCode(__c)')===true,'code loads');
ok(run('meta.streak')===9&&run('meta.freezes')===2&&run('meta.daily.w')===11,'streak, freezes and best travel in the save code');
run('__j=JSON.parse(atob(__c));__j.m.freezes=99;__j.m.streak=-4;__j.m.lastDay=9e9;__j.m.daily={d:1,w:2,k:3,t:"<img onerror>"};loadCode(btoa(JSON.stringify(__j)))');
ok(run('meta.freezes')===2&&run('meta.streak')===0&&run('meta.lastDay')<=run('dayNum()')&&run('meta.daily.w')===11,'junk values are clamped or refused');
// ---------- the title ----------
ok(run('MENU.some(m=>m.id==="daily")'),'menu has THE DAILY HUNT');
run('state="title";menuIdx=MENU.findIndex(m=>m.id==="daily");renderMenu()');
ok(/RIDE THE DAILY HUNT/.test(run('dailyPanelHtml()'))&&/FROST FREEZES/.test(run('dailyPanelHtml()')),'daily panel shows the ride button and freezes');
run('dailyCountdown()');ok(/^\d+h \d\dm$/.test(run('dailyCountdown()')),'countdown reads '+run('dailyCountdown()'));
run('meta.daily=null;state="title";dailyArm=false;menuIdx=0;rideDaily()');for(let i=0;i<80;i++)step();
ok(run('dailyRun')===run(DAY)&&run('state')==='play','the hunt is under way');
for(let i=0;i<400;i++)step();
console.log('daily: all checks passed');
