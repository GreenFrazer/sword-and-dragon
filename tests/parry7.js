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
// one archer far off; the hero stands still with no foe in reach
run('startWave(1);enemies.length=0;waveQueue.length=0;spawnTimer=999;player.x=WORLD_W/2;player.y=WORLD_H/2;spawnEnemy("ranged");__a=enemies[enemies.length-1];__a.x=player.x+420;__a.y=player.y;__a.hp=__a.maxHp=1e6;__a.stun=99;introT=0');
const shot=()=>run('projectiles.length=0;shootProjectile("arrow",player.x+300,player.y,Math.PI,540,10,1.7,10)');
const fly=(n,pre)=>{for(let i=0;i<n;i++){run('introT=0;__a.stun=99;'+(pre||''));step();}};
// 1. no parry: the arrow strikes home, auto-swings don't reflect it
let hp=run('player.hp=player.maxHp;player.shieldLvl=0;player.hp');shot();fly(50,'player.invuln=0');
if(run('player.hp')>=hp)fail('unparried arrow did not hit');
if(run('projectiles.some(p=>p.friendly)'))fail('arrow was reflected without a parry');
console.log('no parry: hit');
// 2. parry too early: the guard drops before the arrow arrives, full cooldown
run('player.parryCd=0;player.hp=player.maxHp;player.invuln=0');shot();run('triggerParry()');
if(!(run('player.parryT')>0))fail('parry did not raise guard');
hp=run('player.hp');fly(50,'player.invuln=0');
if(run('player.hp')>=hp)fail('early parry still blocked');
console.log('early parry: hit, cooldown',run('player.parryCd').toFixed(2));
// 3. timed parry: arrow comes back as a friendly shot, cooldown refunded
run('player.parryCd=0;player.hp=player.maxHp;player.invuln=0');shot();
let reflected=false;hp=run('player.hp');
for(let i=0;i<60;i++){const d=run('projectiles.length?Math.hypot(projectiles[0].x-player.x,projectiles[0].y-player.y):0');if(d&&d<130){run('triggerParry()');}
  run('introT=0;__a.stun=99');step();if(run('projectiles.some(p=>p.friendly)')){reflected=true;break;}}
if(!reflected)fail('timed parry did not reflect');
if(run('player.hp')<hp)fail('parried arrow still hurt');
if(!(run('player.parryCd')<=0.31))fail('cooldown not refunded: '+run('player.parryCd'));
console.log('timed parry: reflected, cooldown',run('player.parryCd').toFixed(2));
// 4. mashing on cooldown does nothing
run('player.parryT=0;player.parryCd=1');run('triggerParry()');if(run('player.parryT')>0)fail('parry on cooldown');
// 5. a frontal melee blow is turned aside during the guard
run('player.parryT=0;player.parryCd=0;player.invuln=0;player.hp=player.maxHp;player.facing=0;triggerParry();player.facing=0');hp=run('player.hp');
run('damagePlayer(30,player.x+30,player.y)');if(run('player.hp')<hp)fail('frontal blow not parried');
console.log('parry: all checks passed');
