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
sb.btoa=s=>Buffer.from(s,"binary").toString("base64");sb.atob=s=>Buffer.from(s,"base64").toString("binary");sb.__SEEN=new Set();vm.createContext(sb);vm.runInContext(code,sb);
let t=0;const step=()=>{t+=16.7;const f=raf;raf=null;f(t)};const run=s=>vm.runInContext(s,sb);
const ok=(c,m)=>{if(!c)fail(m)};
run(`selectedWeapon='${W}';beginRun()`);for(let i=0;i<30;i++)step();
run('meta.wyrms=null;meta.grave=null');
// first sighting: a named wyrm, a title card and a clean record
run('startWave(3);enemies.length=0;waveQueue.length=0;spawnTimer=999;spawnEnemy("dragon");__d=enemies.find(e=>e.type==="dragon")');
ok(run('introT')===run('ARR_T'),'intro timer set to ARR_T');
ok(run('arrival&&arrival.name')==='IGNAROTH','meadow wyrm is Ignaroth: '+run('arrival&&arrival.name'));
ok(/No heir/.test(run('arrival.rec.t')),'first sighting line');
ok(run('__d.wName')==='Ignaroth, the Ash-Crowned','full name on the wyrm');
for(let i=0;i<40;i++){step();} // the card draws without error through its timeline
ok(run('arrival.drum')===true,'drum struck when the name burns in');
// slaying it counts on the line
run('killEnemy(__d)');ok(run('meta.wyrms[0].s')===1,'slain count');
run('killEnemy(__d)');ok(run('meta.wyrms[0].s')===1,'a second kill call does not double count');
// it returns in the same run: risen again
run('spawnEnemy("dragon");__d=enemies.find(e=>e.type==="dragon")');ok(/Risen again/.test(run('arrival.rec.t')),'risen again in the same run');
// a new run: slain line
run('resetGame();startWave(3);enemies.length=0;waveQueue.length=0;spawnTimer=999;spawnEnemy("dragon");__d=enemies.find(e=>e.type==="dragon")');
ok(/Slain 1 time\. It always returns/.test(run('arrival.rec.t')),'slain record: '+run('arrival.rec.t'));
// burned by the wyrm
run('player.hp=1;player.invuln=0;player.shieldT=0;damagePlayer(999,__d.x,__d.y,true)');
ok(run('meta.wyrms[0].b')===1,'a fall to the wyrm is counted: '+run('JSON.stringify(meta.wyrms)'));
// save codes carry it, junk is cleaned
const sv=run("metaCode()");run("meta.wyrms=null");run(`loadCode(${JSON.stringify(sv)})`);
ok(run('meta.wyrms[0].s')===1&&run('meta.wyrms[0].b')===1,'save code carries the record');
run(`loadCode(btoa(JSON.stringify({m:Object.assign({},meta,{wyrms:[{s:-4,b:'x'},null,{s:1e9}]}),b:1})))`);
ok(run('meta.wyrms[0].s')===0&&run('meta.wyrms[2].s')===9999&&run('meta.wyrms.length')===4,'junk cleaned');
// other skins
run('resetGame();startWave(9);enemies.length=0;waveQueue.length=0;spawnEnemy("dragon")');ok(run('arrival.name')==='GLACIARIS','tundra wyrm is Glaciaris');
console.log('arrival: all checks passed');
