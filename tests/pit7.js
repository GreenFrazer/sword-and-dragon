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
run('meta.nemesis=null;meta.grave=null;meta.wind=0;meta.daily=null');
// ---------- streak freezes ----------
run('meta.streak=5;meta.freezes=1;meta.lastDay=dayNum()-2');ok(run('streakNow()')===5,'one missed day is mended by a freeze');
run('meta.freezes=0');ok(run('streakNow()')===0,'without a freeze it breaks');
run('meta.streak=5;meta.freezes=1;meta.lastDay=dayNum()-2;__b=claimDaily()');ok(run('meta.streak')===6&&run('meta.freezes')===0&&run('dailyNote.saved')===1,'claim spends the freeze');
run('meta.streak=6;meta.freezes=0;meta.lastDay=dayNum()-1;claimDaily()');ok(run('meta.streak')===7&&run('meta.freezes')===1,'7th day earns a freeze');
// ---------- entering the pit ----------
run('selectedWeapon="sword";meta.omenOn=true;meta.pact=0;state="title";pitArm=true;resetGame();state="play"');
ok(run('pitRun')===run('dayNum()')&&run('waveKind(1)')==='pit'&&run('waveKind(3)')==='pit'&&run('waveKind(5)')==='pit','every wave of the pit is a pit wave (no dragon, no village)');
ok(run('runPact')===0&&run('runOmen')===null&&run('meta.omenOn')===true,'no pact or omen in the pit; your omen choice comes back');
ok(run('village')===null&&run('camp')===null&&run('herald')===null,'no village, camp or herald');
ok(run('waveQueue.length')===8&&run('waveTotal')===8,'wave 1 has 8 foes');
ok(run('pitHouse!==null')&&run('Math.hypot(pitHouse.x-player.x,pitHouse.y-player.y)')>420,'the merchant\'s house stands far from you');
ok(run('pitBiome')===run('dayNum()%4')&&run('biomeIdx')===run('pitBiome'),'the arena is the day\'s biome and stays');
// ---------- it only gets bigger ----------
const sz=[];for(let w=1;w<=12;w++){run(`wave=${w};startWave(${w})`);sz.push(run('waveQueue.length'));}
ok(sz.every((v,i)=>i===0||v>sz[i-1]),'every wave is bigger than the last: '+sz.join(','));
run('wave=5;startWave(5)');ok(run('waveQueue.includes("rare")'),'a named beast every fifth wave');
run('wave=1;startWave(1);enemies.length=0;spawnEnemy("grunt")');const h1=run('enemies[0].maxHp'),d1=run('enemies[0].damage');
run('wave=12;startWave(12);enemies.length=0;spawnEnemy("grunt")');const h12=run('enemies[0].maxHp'),d12=run('enemies[0].damage');
ok(h12>h1*3&&d12>d1*2,'foes grow: hp '+h1+' to '+h12+', damage '+d1+' to '+d12);
ok(run('maxAlive()')>8&&run('spawnGap()')<1.2,'more at once and faster ('+run('maxAlive()')+' alive, gap '+run('spawnGap().toFixed(2)')+')');
// ---------- curses, the same for everyone ----------
const curses=()=>{run('pitArm=true;resetGame();state="play"');for(const w of [3,6,9,12])run(`wave=${w};startWave(${w})`);return run('pitCurses.join(",")');};
const c1=curses(),c2=curses();ok(c1===c2&&c1.split(',').length===4,'four curses by wave 12, identical on every attempt: '+c1);
ok(new Set(c1.split(',')).size===4,'no repeats while there are fresh curses');
run('pitCurses=["iron","iron"]');ok(Math.abs(run('pitMods().hp')-1.15*1.15)<1e-9,'curses stack');
run('wave=1;startWave(1);enemies.length=0;pitCurses=[];spawnEnemy("brute")');const b0=run('enemies[0].maxHp');
run('enemies.length=0;pitCurses=["iron"];spawnEnemy("brute")');ok(Math.abs(run('enemies[0].maxHp')/b0-1.15)<0.02,'Ironhide makes foes tougher');
run('pitCurses=[]');
// ---------- the merchant's house ----------
run('pitArm=true;resetGame();state="play";wave=1;startWave(1)');
const p1=[run('pitHouse.x'),run('pitHouse.y')];run('wave=2;startWave(2)');const p2=[run('pitHouse.x'),run('pitHouse.y')];
ok(Math.hypot(p1[0]-p2[0],p1[1]-p2[1])>300,'a new place every wave');
ok(run('pitHouse.dead')===false&&run('typeof damageHouse')==='function','it is not a village house (nothing can break it)');
run('player.x=pitHouse.x;player.y=pitHouse.y-4;pushOutOfHouses(player,14,0.016)');ok(run('Math.abs(player.x-pitHouse.x)>=36||player.y<pitHouse.y-20||player.y>pitHouse.y+8')===true,'it is solid');
run('enemies.length=0;spawnEnemy("grunt");__g=enemies[0];__g.x=pitHouse.x;__g.y=pitHouse.y;pushOutOfHouses(__g,20,0.016)');ok(run('Math.hypot(__g.x-pitHouse.x,__g.y-pitHouse.y)')>20,'foes are pushed out too');
// ---------- the shop ----------
run('enemies.length=0;waveQueue.length=0;pitHouse.armed=true;player.x=pitHouse.x+70;player.y=pitHouse.y+4');for(let i=0;i<4;i++)step();ok(run('state')==='play','the side or back of the house does not open the shop');run('player.x=pitHouse.x;player.y=pitHouse.y+24');for(let i=0;i<4;i++)step();
ok(run('state')==='pitshop'&&run('$("pit-shop").style.display')==='flex','walking to the door opens the shop and freezes the world');
run('gold=1000;player.hp=20;wood=0');ok(run('pitBuy("heal")')&&run('player.hp')>20&&run('gold')<1000,'draught heals');
const mh=run('player.maxHp');ok(run('pitBuy("fort")')&&run('player.maxHp')===mh+12,'fortify adds 12 max health (half)');
run('player.damage=100;player.upg.dmg=0;pitHalfUpgrade("dmg")');ok(run('player.damage')===108,'a pit blessing works at half strength (+15% becomes about +7.5%)');run('player.upg.arcane=0;player.ultGain=1;pitHalfUpgrade("arcane")');ok(Math.abs(run('player.ultGain')-1.05)<1e-9,'Arcane Surge charges 5% faster in the pit');run('wave=1;state="play"');ok(run('arcaneMeteors()')===1,'and drops one more meteor per rank (3 in the hunt)');run('pitRun=0');ok(run('arcaneMeteors()')===3,'the hunt keeps three');run('pitRun=dayNum()');run('player.swordTier=1;player.upg.dmg=0;pitHalfUpgrade("dmg");pitHalfUpgrade("dmg")');ok(run('player.swordTier')===2,'a sword tier on every other rank');
ok(run('pitHalfDesc("+15% Sword Damage")')==='+7.5% Sword Damage','descriptions show the halved numbers');
for(let i=0;i<8;i++){run('gold=5000');run('pitBuy("fort")');}ok(run('pitFort')===run('PIT_FORT_MAX'),'fortify is limited to '+run('PIT_FORT_MAX'));
run('pitOffer=[{id:"dmg",bought:false},{id:"cleave",bought:false}];gold=9000;player.upg={}');const dmg0=run('player.damage');
ok(run('pitBuy("b0")')&&run('player.upg.dmg')===1&&run('player.damage')>dmg0,'a low-level blessing can be bought');ok(run('pitBuy("b0")')===false,'but each only once');
run('pitBless=0;player.upg={dmg:3};pitOffer=[{id:"dmg",bought:false}]');ok(run('pitBuy("b0")')===false&&run('player.upg.dmg')===3,'never past rank 3');
run('pitBless=6;player.upg={};pitOffer=[{id:"dmg",bought:false}]');ok(run('pitBuy("b0")')===false,'six blessings a hunt at most');
run('pitBless=0;wood=5;gold=0');const lp=run('pitLogPrice()');ok(run('pitBuy("logs")')&&run('gold')===5*lp&&run('wood')===0,'logs sell for gold ('+lp+' each)');
run('renderPitShop()');ok(/THE PIT MERCHANT/.test(run('pitShopHtml()')),'shop renders');
run('closePitShop()');ok(run('state')==='play'&&run('$("pit-shop").style.display')==='none','back to the pit');
run('player.x=pitHouse.x;player.y=pitHouse.y+60');for(let i=0;i<4;i++)step();ok(run('state')==='play','does not reopen until you walk away');
run('player.x=pitHouse.x+400;player.y=pitHouse.y');for(let i=0;i<3;i++)step();run('player.x=pitHouse.x;player.y=pitHouse.y+24');for(let i=0;i<4;i++)step();ok(run('state')==='pitshop','opens again after you walk away and back');
run('closePitShop()');
// ---------- wave on wave: no blessing screen, no merchant, straight on ----------
run('wave=3;startWave(3);enemies.length=0;waveQueue.length=0;player.x=100;player.y=100;pitHouse.armed=false;pitHouse.x=1500;pitHouse.y=1200;clearTimer=null;state="play"');
for(let i=0;i<400&&run('wave')===3;i++)step();
ok(run('wave')===4&&run('state')==='play'&&run('$("upgrade-modal").style.display')!=='flex'&&run('$("merchant-modal").style.display')!=='flex','a cleared wave runs straight into the next: wave '+run('wave'));
ok(run('inscribeSaga(4),readSaga()===null||sagaIsThisRun()===false'),'a pit run is never saved at a waystone');
// ---------- a fall in the pit ----------
run('meta.line=3;meta.nemesis=null;meta.grave=null;meta.daily=null;wave=7;kills=33;gold=400;player.hp=1;player.invuln=0;state="play";damagePlayer(9999,player.x+30,player.y)');
ok(run('state')==='gameover','the pit can kill you');
ok(run('meta.nemesis')===null&&run('meta.grave')===null&&run('meta.line')===3,'no nemesis, grave or fallen hero from the pit');
ok(run('meta.daily&&meta.daily.w')===7&&run('meta.daily.k')===33&&/x$/.test(run('meta.daily.t')),'best of the day recorded: '+run('meta.daily.t'));
const txt=run('pitResultText()');ok(/The Pit/.test(txt)&&/Wave 7 · 33 slain/.test(txt)&&/💀/.test(txt),'result text:\n'+txt);
run('resetGame()');ok(run('pitRun')===0&&run('waveKind(3)')==='boss','an ordinary run is the hunt again');
// ---------- save codes ----------
run('meta.streak=9;meta.freezes=2;meta.lastDay=dayNum();meta.daily={d:dayNum(),w:11,k:77,c:3,t:"ggcggcggcx"};__c=metaCode()');
run('meta.streak=0;meta.freezes=0;meta.lastDay=0;meta.daily=null');ok(run('loadCode(__c)')&&run('meta.streak')===9&&run('meta.daily.w')===11,'streak, freezes and best travel');
run('__j=JSON.parse(atob(__c));__j.m.daily={d:1,w:2,k:3,t:"<img>"};__j.m.freezes=99;loadCode(btoa(JSON.stringify(__j)))');ok(run('meta.daily.w')===11&&run('meta.freezes')===2,'junk is refused or clamped');
// ---------- the title ----------
ok(run('MENU.some(m=>m.id==="pit")'),'menu has THE PIT');
run('state="title";menuIdx=MENU.findIndex(m=>m.id==="pit");renderMenu()');ok(/ENTER THE PIT/.test(run('pitPanelHtml()'))&&/curse/.test(run('pitPanelHtml()')),'panel explains the pit');
ok(/^\d+h \d\dm$/.test(run('pitCountdown()')),'countdown '+run('pitCountdown()'));
run('state="title";pitArm=false;menuIdx=0;enterPit()');for(let i=0;i<80;i++)step();ok(run('pitRun')===run('dayNum()')&&run('state')==='play','ENTER begins a pit run');
for(let i=0;i<500;i++)step();
// ---------- one life, and a way out ----------
run('pitArm=true;resetGame();state="play";wave=3;startWave(3);player.hp=0;damagePlayer(999,player.x+20,player.y,true)');for(let i=0;i<400&&run('state')!=='gameover';i++)step();
run('state="gameover";renderRiseBtn()');ok(/no rising again/.test(run('$("go-rise-note").textContent')),'no Rise Again in the pit');
run('__w=wave;__g=gold;riseAgain()');ok(run('state')==='play'&&run('pitRun')>0&&run('wave')===1&&run('rises')===0,'Enter starts a fresh pit, it does not revive');
run('state="play";pitHouse.armed=true;openPitShop()');ok(run('state')==='pitshop','pit shop open');
run('leaveToMenu()');ok(run('state')==='title','MAIN MENU leaves the pit shop');
run('resetGame();state="play";wave=1;startWave(1);openMerchant()');ok(run('$("mc-menu")!==null&&$("up-menu")!==null'),'merchant and blessing screens carry a MAIN MENU button');
// ---------- crowd favour ----------
run('resetGame();pitArm=true;resetGame();state="play";wave=3;startWave(3);enemies.length=0;pickups.length=0;player.hp=player.maxHp');
run('pitFav=0;favourAdd(30)');ok(run('Math.round(pitFav)')===30&&run('favTier().n')==='MURMURING','skill fills the crowd\'s favour and names its mood');
run('player.hp=player.maxHp;__f=pitFav;damagePlayer(5,player.x+30,player.y)');ok(run('pitFav')<run('__f'),'being hurt spills favour');
run('pitFav=90;favIdle=0;__n=gifts.length;favourAdd(20)');ok(run('gifts.length')>run('__n')&&run('pitFav')===35&&run('favRolls')===1,'a full crowd throws its gifts and settles');
run('pickups.length=0;for(let i=0;i<200;i++)stepGifts(0.05)');ok(run('gifts.length')===0&&run("pickups.filter(p=>p.type==='gold').length")>=5,'gifts land as gold in the arena');
run('pitRun=0;pitFav=0;favourAdd(50)');ok(run('pitFav')===0,'no favour outside the pit');run('pitRun=dayNum()');
console.log('pit: all checks passed');
