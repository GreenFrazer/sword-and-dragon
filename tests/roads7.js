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
const plain='waveQueue.filter(t=>t!=="rare"&&t!=="dragon"&&t!=="nemesis").length';
// go to wave w by the road k (forcing it into the offer)
const go=(w,k)=>{run(`wave=${w-1};state='upgrade';openMerchant();`+(k?`roadOffer=['${k}'];takeRoad('${k}')`:'closeMerchant()'));};
// the offer fits the wave
run('wave=1;openMerchant()');ok(run('roadOffer.length')===2&&run('roadOffer.every(k=>WAYS[k].ok(2))'),'two roads that fit wave 2: '+run('roadOffer.join(",")'));
run('wave=2;openMerchant()');ok(run('roadOffer.every(k=>WAYS[k].ok(3))')&&run('roadOffer.every(k=>k==="scar"||k==="hoard"||k==="timber")'),'dragon wave gets dragon roads: '+run('roadOffer.join(",")'));
run('closeMerchant()');
// the King's Road changes nothing
go(2,null);const base=run(plain);ok(run('roadNow')===null,'king\'s road: no road ('+base+' foes)');
const g0=run('goldMul()');
// gilded: more foes, more gold
go(2,'gilded');ok(run('roadNow')==='gilded'&&run(plain)===base+Math.round(base*0.4),'gilded: '+run(plain)+' foes');
ok(Math.abs(run('goldMul()')/g0-1.75)<1e-9,'gilded: gold ×1.75');
ok(/Gilded/.test(run('bannerSub')),'banner names the road');
// the road lasts one wave
go(3,null);ok(run('roadNow')===null&&Math.abs(run('goldMul()')-g0)<1e-9,'next wave is back to normal');
// quiet: fewer foes, healed
run('player.hp=10');go(2,'quiet');ok(run(plain)===base-Math.round(base*0.35),'quiet: '+run(plain)+' foes');ok(run('player.hp')>10,'quiet: healed to '+run('player.hp'));
// hunt: a rare for sure
for(let i=0;i<5;i++){go(2,'hunt');if(!run('waveQueue.includes("rare")'))fail('hunt without a rare');}ok(true,'hunter\'s trail always has a rare');
// crimson: blood moon
go(4,'crimson');ok(run('bloodMoon')===true,'crimson road raises the Blood Moon');
// proving: elites ×3, and they drop loot
go(5,'proving');ok(run('pactEliteMul()')===3,'proving: elite rate ×3');
run('enemies.length=0;spawnEnemy("grunt");__e=enemies[enemies.length-1];makeElite(__e);__e.eAff="swift";pickups.length=0;__e.hp=0;killEnemy(__e)');ok(run('pickups.filter(p=>p.type==="loot").length')>=1,'proving: elite dropped loot');
// timber
run('wood=0');go(2,'timber');ok(run('wood')===12,'woodcutter\'s way: +12 logs');
// dragon roads
go(6,null);run('enemies.length=0;spawnEnemy("dragon")');const dh=run('enemies[enemies.length-1].maxHp');
go(6,'scar');run('enemies.length=0;spawnEnemy("dragon")');ok(run('enemies[enemies.length-1].hp')===Math.round(dh*0.75),'scorched pass: wyrm at 75%');
go(6,'hoard');run('enemies.length=0;spawnEnemy("dragon")');ok(run('enemies[enemies.length-1].maxHp')===Math.round(dh*1.25)&&Math.abs(run('goldMul()')/g0-3)<1e-9,'hoard trail: wyrm +25% HP, gold ×3');
// a road not on offer is refused
run('wave=3;openMerchant();roadOffer=["quiet","timber"];takeRoad("hoard")');ok(run('pendingRoad')===null&&run('$("merchant-modal").style.display')==='flex','road not offered is refused');
// the saga keeps the chosen road
run('pendingRoad="gilded";__s=sagaSnapshot(4)');ok(run('__s.road')==='gilded','saga keeps the road');
run('resumeSaga(JSON.parse(JSON.stringify(__s)))');ok(run('roadNow')==='gilded'&&run('wave')===4,'resumed saga takes the road');
for(let i=0;i<60;i++)step();
console.log('roads: all checks passed');
