const fs=require('fs'),vm=require('vm');
const html=fs.readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
const code=html.split('<script>\n')[1].split('</script>')[0];
const W=process.argv[2]||"sword";
const mk=()=>new Proxy(function(){}, {get:(t,k)=>k===Symbol.toPrimitive?()=>0:(k==='width'||k==='height'?64:mk()),apply:()=>mk(),set:()=>true});
const mkEl=(canvas)=>{const el={style:{},children:[],_t:'',classList:{add(){},remove(){}},addEventListener(){},appendChild(c){el.children.push(c)},querySelectorAll(){return []},querySelector(){return el._row||(el._row=mkEl())},set innerHTML(v){el.children=[]},get innerHTML(){return ''},set textContent(v){el._t=v},get textContent(){return el._t}};if(canvas){el.getContext=()=>mk();el.width=64;el.height=64;}return el;};
const els={};const canvasIds=['game','minimap','title-bg','go-card','banner-cv'];
const doc={getElementById:id=>els[id]||(els[id]=mkEl(canvasIds.includes(id))),addEventListener(){},hidden:false,createElement:t=>mkEl(t==='canvas')};
let raf=null;
const sb={document:doc,window:{innerWidth:900,innerHeight:600,devicePixelRatio:2,addEventListener(){}},performance:{now:()=>0},requestAnimationFrame:f=>{raf=f},localStorage:{getItem:()=>null,setItem(){}},Math,console,setTimeout:(f)=>{try{f()}catch(e){}},btoa:s=>Buffer.from(s,'binary').toString('base64'),atob:s=>Buffer.from(s,'base64').toString('binary')};
sb.__SEEN=new Set();vm.createContext(sb);vm.runInContext(code,sb);
let t=0;const step=()=>{t+=16.7;const f=raf;raf=null;f(t)};const run=s=>vm.runInContext(s,sb);
run(`selectedWeapon='${W}';beginRun()`);for(let i=0;i<30;i++)step();
let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++;};
run("runOmen=null;runPact=0;bloodMoon=false;state='play';enemies.length=0;projectiles.length=0");
ok(run('armsRank("sender")')===0&&run('armsProg("sender")')===0,'a new hero starts with no feats');
// Return to Sender: parried shots
run("var g0=gold, e0=meta.embers; for(let i=0;i<5;i++){ shootProjectile('arrow',player.x+30,player.y,Math.PI,100,10,2,6); player.parryT=0.3; stepParry(0.016); }");
ok(run('armsRank("sender")')===1,'five shots parried back: Return to Sender rank 1');
ok(run('gold-g0')>0&&run('meta.embers-e0')===0,'rank 1 pays gold');
ok(run('armsNeed(ARMS[0],1)')===10,'rank 2 asks for ten');
run("var e1=meta.embers; armsEvent('sender',10)");
ok(run('armsRank("sender")')===2&&run('meta.embers-e1')===15,'rank 2 pays 15 embers');
// a spin's sweep is not a parry
run("var s0=armsProg('sender'); projectiles.length=0; shootProjectile('arrow',player.x+30,player.y,Math.PI,100,10,2,6); deflectProjectiles(player.x,player.y,80,false)");
ok(run('armsProg("sender")')===run('s0'),'a spin reflection is not counted as a parry');
ok(run('projectiles[projectiles.length-1].refl')===true,'reflected shots are marked');
// Turned Aside
run("player.parryT=0.3; player.facing=0; for(let i=0;i<3;i++) parryBlock(player.x+40,player.y)");
ok(run('armsRank("turned")')===1,'three blows parried: Turned Aside');
// A Taste of Their Own
run("enemies.length=0; for(let i=0;i<3;i++){ spawnEnemy('grunt'); const e=enemies[enemies.length-1]; e.hp=1; damageEnemy(e,50,0,0,true,false,{refl:true,x:0,y:0}); }");
ok(run('armsRank("taste")')===1,'three foes slain by their own shots');
// Reaping Whirl
run("enemies.length=0; for(let k=0;k<2;k++){ for(let i=0;i<4;i++){ spawnEnemy('grunt'); const e=enemies[enemies.length-1]; e.x=player.x+20+i*5; e.y=player.y; e.hp=1; e.hasShield=false; } player.spinCd=0; player.mount=null; triggerSpin(); }");
ok(run('armsRank("reap")')===1,'two spins that slay three or more: Reaping Whirl');
// Combo Artist: only named combos count
run("for(let i=0;i<6;i++) comboMove('SHIELD BASH'); for(let i=0;i<4;i++) comboMove('Arcane Fan')");
ok(run('armsRank("chain")')===1&&run('armsProg("chain")')===0,'four named combos (shield bashes do not count)');
// Skewer
run("for(let i=0;i<3;i++) boltBurst({x:0,y:0,cap:3,hit:[1,2,3]}); boltBurst({x:0,y:0,cap:3,hit:[1]})");
ok(run('armsRank("skewer")')===1&&run('armsProg("skewer")')===0,'three bolts through three foes (a short bolt does not count)');
// Shieldbreaker and Stampede through the quest hooks
run("for(let i=0;i<5;i++) questEvent('shield'); for(let i=0;i<4;i++) questEvent('charge')");
ok(run('armsRank("breaker")')===1&&run('armsRank("stampede")')===1,'shields broken and cavalry charges count');
// Untouchable
run("startWave(4); wave=4; armsWave=-1; openUpgradeModal()");
ok(run('armsRank("clean")')===1,'a clean wave: Untouchable');
run("state='play'; startWave(5); wave=5; player.invuln=0; player.parryT=0; player.shieldT=0; damagePlayer(5,player.x-40,player.y,true); openUpgradeModal()");
ok(run('armsRank("clean")')===1,'a scratched wave does not count');
run("openUpgradeModal()");ok(run('armsRank("clean")')===1,'a wave is judged once');
// list
ok(/Return to Sender/.test(run('movesHtml()'))&&/RANK 2/.test(run('movesHtml()')),'the feats are listed with their ranks');
// saga keeps them
run("var sg=sagaSnapshot(6)");
ok(JSON.stringify(run('sg.fa.sender'))==='[0,2]','the waystone records the feats');
run("resumeSaga(JSON.parse(JSON.stringify(sg)))");
ok(run('armsRank("sender")')===2&&run('armsRank("clean")')===1,'a resumed saga keeps them');
run("state='play';resetGame()");ok(run('armsRank("sender")')===0,'a new hero starts afresh');
for(let i=0;i<200;i++)step();
console.log(bad?'feats: '+bad+' FAILED':'feats: all checks passed');
