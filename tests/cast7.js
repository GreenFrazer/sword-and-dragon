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
// five sturdy foes in a row to the east; one cast bolt should stop at the third
run('startWave(1);enemies.length=0;waveQueue.length=0;spawnTimer=999;player.x=WORLD_W/2;player.y=WORLD_H/2;__f=[];for(let i=0;i<5;i++){spawnEnemy("melee");const e=enemies[enemies.length-1];e.x=player.x+120+i*70;e.y=player.y;e.hp=e.maxHp=1e6;e.stun=99;e.elite=false;__f.push(e)}introT=0;player.cast=3;player.upg={};noteMove("none");projectiles.length=0;rings.length=0');
run('triggerCast()');
if(run('projectiles.filter(p=>p.cap).length')!==1)fail('cast did not fire one capped bolt');
for(let i=0;i<70;i++){run('introT=0;__f.forEach(e=>{e.stun=99;e.x=player.x+120+__f.indexOf(e)*70;e.y=player.y})');step();}
const dmg=JSON.parse(run('JSON.stringify(__f.map(e=>e.maxHp-e.hp))'));
console.log('damage per foe:',dmg.join(', '));
if(dmg.slice(0,3).some(d=>d<=0))fail('first three foes not all hit');
if(dmg.slice(3).some(d=>d>0))fail('bolt went past the third foe');
if(run('projectiles.some(p=>p.cap)'))fail('bolt still flying after its third foe');
console.log('cast: all checks passed');
