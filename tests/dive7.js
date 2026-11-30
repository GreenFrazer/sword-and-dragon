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
const fail=m=>{console.log('FAIL',m);process.exit(1)};
run(`selectedWeapon='${W}';beginRun()`);for(let i=0;i<30;i++)step();
// a dragon wave; keep the field to just the dragon
run('startWave(3);enemies.length=0;waveQueue.length=0;waveQueue.push("melee");spawnTimer=999;spawnEnemy("dragon");__d=enemies.find(e=>e.type==="dragon");__d.hp=__d.maxHp=1e6;player.x=WORLD_W/2;player.y=WORLD_H/2;__d.x=player.x+500;__d.y=player.y;joy.dx=joy.dy=0');
if(!run('!!__d'))fail('no dragon');
// force the dive pick
run('__d.aiState="chase";__d.aiTimer=0;__r=Math.random;Math.random=()=>0.95');step();run('Math.random=__r');
if(run('__d.aiState')!=='fly_telegraph')fail('dragon did not take off: '+run('__d.aiState'));
const tgt=run('({x:__d.targetX,y:__d.targetY})'),p0=run('({x:player.x,y:player.y})');
if(Math.hypot(tgt.x-p0.x,tgt.y-p0.y)>40)fail('target not on the hero at take-off '+JSON.stringify([tgt,p0]));
// hero runs away: the mark must stay put
run('joy.dx=-1;joy.dy=0');let landed=false,hp0=run('player.hp');
for(let i=0;i<120;i++){run('introT=0;player.invuln=0;player.shieldT=0;projectiles.length=0');step();
  const t=run('({x:__d.targetX,y:__d.targetY})');if(Math.abs(t.x-tgt.x)>0.01||Math.abs(t.y-tgt.y)>0.01)fail('dive target followed the hero');
  if(run('__d.aiState')!=='fly_telegraph'){landed=true;break;}}
if(!landed)fail('never landed');
const dl=run('({x:__d.x,y:__d.y})');if(Math.abs(dl.x-tgt.x)>1||Math.abs(dl.y-tgt.y)>1)fail('landed off the mark');
const gap=run('Math.hypot(player.x-__d.x,player.y-__d.y)');if(gap<115)fail('hero did not outrun the mark, gap '+gap);
if(run('player.hp')<hp0)fail('dodged dive still hurt the hero');
console.log('landed on the old spot, hero',Math.round(gap),'away, unhurt');
// standing still on the mark still gets hit
run('joy.dx=0;__d.aiState="chase";__d.aiTimer=0;__d.x=player.x+500;player.invuln=0;Math.random=()=>0.95');step();run('Math.random=__r');
const hp1=run('player.hp');for(let i=0;i<120;i++){run('introT=0;projectiles.length=0');step();if(run('__d.aiState')!=='fly_telegraph')break;}
if(!(run('player.hp')<hp1||run('player.hp<=0||state!=="play"')))fail('standing on the mark was not hit');
console.log('dive: all checks passed');
