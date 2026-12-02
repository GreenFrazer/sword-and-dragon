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
run("runOmen=null;runPact=0;bloodMoon=false");
ok(run('dread')===0,'a new run starts unmeasured');
// the verdict: how hard the wave pushed the hero
ok(run('dreadVerdict(0.05,0.95,6)')===2,'barely scratched: +2');
ok(run('dreadVerdict(0.2,0.8,6)')===1,'lightly hurt: +1');
ok(run('dreadVerdict(0.5,0.6,6)')===0,'a real fight: no change');
ok(run('dreadVerdict(0.9,0.5,6)')===-1&&run('dreadVerdict(0.3,0.35,6)')===-1,'heavy losses or below 40%: -1');
ok(run('dreadVerdict(0.5,0.1,6)')===-2,'a close call: -2');
ok(run('dreadVerdict(0.0,1,2)')===0,'no rise in the first waves');
ok(run('dreadCeil(5)')===3&&run('dreadCeil(10)')===6&&run('dreadCeil(40)')===16,'the ceiling grows with the run');
run("state='play';dread=3;wave=5;dreadDone=0;player.hp=player.maxHp;dreadResetWave();dreadSettle()");ok(run('dread')===3,'Dread cannot outrun the wave (stays III on wave 5)');run('dread=0;dreadEmb=0');
// settling a wave from real hits
run("state='play';wave=6;startWave(6);player.hp=player.maxHp;dreadResetWave();dreadDone=0;dreadSettle()");
ok(run('dread')===2,'an untouched wave raises Dread by two');
run("dreadSettle()");ok(run('dread')===2,'a wave is only settled once');
run("wave=7;startWave(7);player.hp=player.maxHp;player.invuln=0;player.shieldT=0;player.armor=0;dreadResetWave();damagePlayer(Math.round(player.maxHp*0.85),player.x+Math.cos(player.facing)*40,player.y+Math.sin(player.facing)*40,true)");
ok(run('dreadLow')<0.2,'hits are tracked (lowest HP '+run('dreadLow').toFixed(2)+')');
run("dreadSettle()");ok(run('dread')===0,'a close call lowers it again');
ok(run('dreadEmb')===8,'embers banked per level per wave ('+run('dreadEmb')+')');
// foes scale with Dread
const foe=(l,type)=>JSON.parse(run(`(()=>{dread=${l};bloodMoon=false;runOmen=null;const R=Math.random;Math.random=()=>0.99;spawnEnemy('${type}');Math.random=R;const e=enemies.pop();return JSON.stringify({hp:e.maxHp,d:e.damage,el:!!e.elite})})()`));
run('wave=7;startWave(7);bloodMoon=false');
const g0=foe(0,'grunt'),g5=foe(5,'grunt');
ok(g5.hp===Math.round(g0.hp*Math.pow(1.12,5))&&g5.d===Math.round(g0.d*Math.pow(1.07,5)),'Dread V: foes x1.76 health, x1.40 damage ('+g0.hp+' → '+g5.hp+')');
ok(!g5.el,'no extra elite when the roll misses');
const d0=foe(0,'dragon'),d5=foe(5,'dragon');
ok(Math.abs(d5.hp-d0.hp*Math.pow(1.07,5))<=1,'dragons scale more gently ('+d0.hp+' → '+d5.hp+')');
run('dread=0');const a0=run('maxAlive()'),gm=run('goldMul()');run('dread=6');
ok(run('maxAlive()')===a0+2,'two more foes at a time at Dread VI');
ok(Math.abs(run('goldMul()')-gm*1.3)<1e-9,'gold +30% at Dread VI');
run('dread=4');const el=JSON.parse(run(`(()=>{let n=0;for(let i=0;i<400;i++){spawnEnemy('grunt');if(enemies.pop().elite)n++}return n})()`));
ok(el>60,'more elites at Dread IV ('+el+'/400)');
// the wave banner names it, and a road's subtitle keeps its place
run("dread=3;dreadMove=1;startWave(8)");ok(/Dread III/.test(run('bannerSub')),'the banner names the Dread ('+run('bannerSub')+')');
// it travels with the saga
run('dread=7;dreadPeak=9;dreadEmb=123');const snap=run('JSON.stringify(sagaSnapshot(10))');
run(`resumeSaga(JSON.parse(${JSON.stringify(snap)}))`);
ok(run('dread')===7&&run('dreadPeak')===9&&run('dreadEmb')===123,'the waystone keeps Dread, its peak and its embers');
run(`resumeSaga(Object.assign(JSON.parse(${JSON.stringify(snap)}),{dr:99,de:-5}))`);ok(run('dread')===16&&run('dreadEmb')===0,'bad saga values are clamped');
run('resetGame()');ok(run('dread')===0&&run('dreadEmb')===0,'a new run forgets it');
for(let i=0;i<600;i++)step();
if(bad){console.log('dread: '+bad+' FAILED');process.exit(1);}console.log('dread: all checks passed');
