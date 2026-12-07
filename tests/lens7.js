const fs=require('fs'),vm=require('vm');
const html=fs.readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
const code=html.split('<script>\n')[1].split('</script>')[0];
const W=process.argv[2]||"sword";
const mk=()=>new Proxy(function(){}, {get:(t,k)=>k===Symbol.toPrimitive?()=>0:(k==='width'||k==='height'?64:mk()),apply:()=>mk(),set:()=>true});
const mkEl=(canvas)=>{const el={style:{},children:[],_t:'',classList:{add(){},remove(){}},addEventListener(){},appendChild(c){el.children.push(c)},querySelectorAll(){return []},querySelector(){return el._row||(el._row=mkEl())},set innerHTML(v){el.children=[]},get innerHTML(){return ''},set textContent(v){el._t=v},get textContent(){return el._t}};if(canvas){el.getContext=()=>mk();el.width=64;el.height=64;}return el;};
const els={};const canvasIds=['game','minimap','title-bg','go-card'];
const doc={getElementById:id=>els[id]||(els[id]=mkEl(canvasIds.includes(id))),addEventListener(){},hidden:false,createElement:t=>mkEl(t==='canvas')};
let raf=null;
const sb={btoa:s=>Buffer.from(s,'binary').toString('base64'),atob:s=>Buffer.from(s,'base64').toString('binary'),document:doc,window:{innerWidth:900,innerHeight:600,devicePixelRatio:2,addEventListener(){}},performance:{now:()=>0},requestAnimationFrame:f=>{raf=f},localStorage:{getItem:()=>null,setItem(){}},Math,console,setTimeout:(f)=>{try{f()}catch(e){}}};
sb.__SEEN=new Set();vm.createContext(sb);vm.runInContext(code,sb);
let t=0;const step=()=>{t+=16.7;const f=raf;raf=null;f(t)};const run=s=>vm.runInContext(s,sb);
// lens: the Battle Camera, House Heraldry, the Wyrm's Hoard, Photo Mode and the Last Stand Replay
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL',m)}};
run(`Date.now=()=>1e12`); // a fixed clock for the hoard
run(`meta.grave=null;selectedWeapon='${W}';beginRun()`);for(let i=0;i<30;i++)step();
ok(run('state')==='play','run started');
// --- camera: quiet field holds 1, a ring of foes pulls back, never below the floor, fixed mode holds 1
run('enemies.length=0;waveQueue.length=0;camZ=1');for(let i=0;i<20;i++)step();
ok(Math.abs(run('camZ')-1)<0.01,'quiet camera stays at 1: '+run('camZ'));
run(`for(let i=0;i<8;i++){spawnEnemy('grunt');const e=enemies[enemies.length-1];const a=i/8*6.283;e.x=player.x+Math.cos(a)*420;e.y=player.y+Math.sin(a)*320;e.speed=0;e.vx=e.vy=0}`);
ok(run('camWant()')<0.99,'a crowd pulls the camera back: '+run('camWant()'));
ok(run('camWant()')>=run('camZMin()')-1e-9,'never below the floor');
run('meta.camAuto=false');ok(run('camWant()')===1,'fixed camera holds 1');run('meta.camAuto=true');
// --- heraldry: cape follows arms, code round trip, junk cleaned
run('meta.arms=null');ok(run('armsCape()')===null,'plain cape without arms');
run('meta.arms={f:1,c:6,m:1}');ok(run('armsCape()')==='#1f4f9e','azure cape');ok(/Azure, a Sword Argent/.test(run('armsBlazon()')),'blazon: '+run('armsBlazon()'));
const mcode=run('metaCode()');run('meta.arms=null');run(`loadCode(${JSON.stringify(mcode)})`);ok(run('JSON.stringify(meta.arms)')==='{"f":1,"c":6,"m":1}','arms carried by the save code');
ok(run('JSON.stringify(armsClean({f:99,c:-4,m:"x"}))')==='{"f":5,"c":0,"m":0}','junk arms clamped');
run('openArms();armsDraft.f=2;closeArms(true)');ok(run('meta.arms.f')===2,'herald table saves');
run('drawHeroShield(0,0,0,false);armsBack(0)'); // draws without throwing
// --- hoard: closed for a new player, gift on first sight, accrues, caps, claim pays once
run('bestWave=1;meta.line=0;meta.hoardT=0');ok(!run('hoardOpen()'),'no hoard before a first run');
run('bestWave=10;hoardRender(true)');ok(Math.abs(run('hoardHours()')-2)<0.01,'first sight gifts two hours');
const g=run('hoardAmt()');ok(g===Math.floor(2*run('hoardRate()')),'gift amount '+g);
run('meta.hoardT=Date.now()-100*3.6e6');ok(run('hoardAmt()')===run('hoardCap()'),'hoard caps when full');
const e0=run('meta.embers'),cap=run('hoardCap()');run('claimHoard()');ok(run('meta.embers')===e0+cap,'claim pays the hoard');
run('claimHoard()');ok(run('meta.embers')===e0+cap,'claim pays once');
run('meta.hoardT=Date.now()+5e9;hoardRender(true)');ok(run('meta.hoardT')<=1e12,'a future stamp is reset');
// --- photo: identity grade, grayscale matrix, enter/exit restores the pause
ok(run('JSON.stringify(phMatrix(PH_GRADES[0]))')==='[1,0,0,0,0,1,0,0,0,0,1,0]','true grade is the identity');
const M=run('phMatrix({f:[["grayscale",1]]})');ok(Math.abs(M[0]-0.213)<1e-9&&Math.abs(M[4]-0.213)<1e-9,'grayscale matrix');
run('togglePause()');ok(run('state')==='paused','paused');run('photoEnter()');ok(run('photoOn'),'photo mode on');
run('photo.cx=500;photo.cy=400;photo.z=1.5');for(let i=0;i<200;i++)run('updateCamera(0.05,false)');ok(Math.abs(run('camCX()')-500)<1&&Math.abs(run('camZ')-1.5)<0.01,'hand-held camera follows');
run('photoZoom(100)');ok(run('photo.z')===run('PH_ZMAX'),'zoom clamps');
run('togglePause()');ok(!run('photoOn')&&run('state')==='play','resume leaves photo mode');
// --- replay: frames grabbed while playing, frozen at the end of the fall
run('rpReset()');for(let i=0;i<200;i++)step();ok(run('rp.n')>20,'frames recorded: '+run('rp.n'));ok(run('rp.n')<=run('RP_FPS*RP_SECS'),'ring stays bounded');
ok(run('rpIndex(0,96).i')===0&&run('rpIndex(rpLen(96)-0.1,96).hold'),'timeline ends in a hold');
for(let k=0;k<20&&run('state')!=='gameover';k++){run('player.invuln=0;player.barrier=0;player.shieldT=0;player.hp=1;damagePlayer(999,player.x+30,player.y,true)');for(let i=0;i<5;i++)step();}
ok(run('state')==='gameover','fell '+run('JSON.stringify({s:state,hp:player.hp,inv:player.invuln,dash:player.dashTime,mount:!!player.mount,parry:player.parryT,fx:typeof fall!="undefined"&&fall&&fall.shown})'));run('endFall()');ok(run('rp.frozen&&rp.frozen.length')>20,'replay frozen on the game over screen');
const n0=run('rp.n');for(let i=0;i<30;i++)step();ok(run('rp.n')===n0,'no recording after the fall');
run('resetGame()');ok(run('rp.n')===0&&run('rp.frozen')===null,'new run clears the replay');
console.log(fails?`lens: ${fails} FAILED`:'lens: all checks passed');
