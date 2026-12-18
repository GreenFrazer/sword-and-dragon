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
// queue: wave 4 plain wave gets a wraith
run('startWave(4)');
if(run('waveQueue.filter(x=>x==="wraith").length')<1)fail('no wraith queued on wave 4');
if(run('(function(){startWave(5);return waveQueue.includes("wraith")})()'))fail('wraith in village wave');
// spawn, phase, damage
run('startWave(4);enemies.length=0;waveQueue.length=0;spawnTimer=999;player.x=WORLD_W/2;player.y=WORLD_H/2;spawnEnemy("wraith");__w=enemies[0];__w.x=player.x+400;__w.y=player.y;__w.stun=99');
if(run('__w.type')!=='wraith')fail('not a wraith');
run('__w.faded=false;__w.hp=__w.maxHp;damageEnemy(__w,100,0,0)');const solid=run('__w.maxHp-__w.hp');
run('__w.hp=__w.maxHp;__w.faded=true;damageEnemy(__w,100,0,0)');const faded=run('__w.maxHp-__w.hp');
console.log('solid dmg',solid,'faded dmg',faded);if(!(solid>faded*3))fail('faded wraith not resistant');
for(let i=0;i<400;i++){run('introT=0;__w.stun=0');step();}
// kill => soul handling, no throw
run('killEnemy(__w)');step();
// shade offer
run('soulsFreed=0;startWave(5);');
console.log('shade present',run('!!shade'));if(!run('!!shade'))fail('no shade at wave 5 village');
run('state="play";player.x=shade.x;player.y=shade.y');for(let i=0;i<5;i++)step();
console.log(run("state+\" \"+companions.length+\" \"+!!shade"));if(run("companions.some(c=>c.type==\"spectre\")")!==true)fail('shade did not join');
run('state="play";startWave(6);enemies.length=0;waveQueue.length=0;spawnTimer=999;spawnEnemy("grunt");enemies[0].x=player.x+100;enemies[0].y=player.y;');
for(let i=0;i<300;i++){run('introT=0');step();}
console.log('spectre hp',run('companions.find(c=>c.type==="spectre").hp'));
console.log('ghosts: all checks passed');
