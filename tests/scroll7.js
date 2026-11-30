// The Save Scroll: one file carries progress and the waiting saga to another device; old codes and links still load.
const fs=require('fs'),vm=require('vm');
const html=fs.readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
const code=html.split('<script>\n')[1].split('</script>')[0];
const W=process.argv[2]||'sword';
const mk=()=>new Proxy(function(){}, {get:(t,k)=>k===Symbol.toPrimitive?()=>0:(k==='width'||k==='height'?64:mk()),apply:()=>mk(),set:()=>true});
const mkEl=(canvas)=>{const el={style:{},children:[],_t:'',value:'',classList:{add(){},remove(){}},addEventListener(){},appendChild(c){el.children.push(c)},querySelectorAll(){return []},querySelector(){return el._row||(el._row=mkEl())},set innerHTML(v){el.children=[]},get innerHTML(){return ''},set textContent(v){el._t=v},get textContent(){return el._t}};if(canvas){el.getContext=()=>mk();el.width=64;el.height=64;}return el;};
const fail=m=>{console.log('FAIL',m);process.exit(1)};
let confirms=0;
function boot(store,hash,answer){
  const els={},canvasIds=['game','minimap','title-bg','go-card'];
  const doc={getElementById:id=>els[id]||(els[id]=mkEl(canvasIds.includes(id))),addEventListener(){},hidden:false,createElement:t=>mkEl(t==='canvas')};
  let raf=null;
  const ls={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
  const sb={document:doc,window:{innerWidth:900,innerHeight:600,devicePixelRatio:2,addEventListener(){}},performance:{now:()=>0},requestAnimationFrame:f=>{raf=f},localStorage:ls,Math,console,setTimeout:(f)=>{try{f()}catch(e){}},
    confirm:()=>{confirms++;return answer!==false},
    location:{hash:hash||'',protocol:'https:',origin:'https://example.test',pathname:'/',search:''},history:{replaceState(){sb.location.hash=''}},btoa:s=>Buffer.from(s,'binary').toString('base64'),atob:s=>Buffer.from(s,'base64').toString('binary'),escape,unescape};
  vm.createContext(sb);vm.runInContext(code,sb);
  let t=0;
  return {els,run:s=>vm.runInContext(s,sb),step(n){for(let i=0;i<(n||1);i++){t+=16.7;const f=raf;raf=null;f(t);}}};
}
const ok=(c,m)=>{if(!c)fail(m);console.log('ok  ',m)};

// ---- the home device: progress, then a run that reaches a waystone
const home=new Map(),a=boot(home);
ok(a.run("MENU.some(m=>m.id==='saves')"),'title menu has SAVE & LOAD');
a.run(`meta.embers=321;meta.vit=2;meta.unlocked={sword:true,spear:true};bestWave=9;selectedWeapon='${W}';saveMeta();renderMenu()`);
a.run('beginRun()');a.step(30);
a.run(`applyUpgrade('dmg');gold=555;kills=33;recruitCompanion('cleric');inscribeSaga(4)`);
a.run('showTitle()');
const fileText=a.run("JSON.stringify(Object.assign({note:'x'},scrollBundle()),null,1)");
const fileObj=JSON.parse(fileText);
ok(fileObj.game==='sword-and-dragon'&&fileObj.code&&fileObj.saga,'scroll holds progress and saga');
console.log('     scroll file',fileText.length,'bytes, name',a.run('scrollName()'));
ok(/^sword-and-dragon-wave4-\d{8}\.json$/.test(a.run('scrollName()')),'file named after the saga wave');

// ---- a fresh device loads the file: no confirm needed, everything arrives
confirms=0;const phone=new Map(),b=boot(phone);b.step(3);
b.run(`var __m='';applyScroll(readScroll(${JSON.stringify(fileText)}),t=>{__m=t})`);
ok(confirms===0,'fresh device loads without asking');
ok(b.run('meta.embers')===321&&b.run('meta.vit')===2&&b.run('!!meta.unlocked.spear')&&b.run('bestWave')===9,'progress arrived');
ok(b.run("MENU[0].id")==='cont'&&b.run('readSaga().w')===4,'saga arrived: CONTINUE · WAVE 4');
ok(/SAVE LOADED/.test(b.els['title-best'].textContent),'title says save loaded');
b.run('continueSaga()');
ok(b.run('state')==='play'&&b.run('wave')===4&&b.run('gold')===555&&b.run('companions.length')===1&&b.run('player.upg.dmg')===1,'saga resumes with gold, party and blessings');

// ---- a device with its own progress asks first, and keeps it on No
confirms=0;const own=new Map(),c=boot(own,'',false);c.run('meta.embers=50;saveMeta()');
c.run(`applyScroll(readScroll(${JSON.stringify(fileText)}),()=>{})`);
ok(confirms===1&&c.run('meta.embers')===50&&!c.run('readSaga()'),'existing progress kept when the player declines');

// ---- every other form loads too
const sd2=a.run('scrollCode()');ok(/^SD2:/.test(sd2),'copyable SD2 code');
const r1=JSON.parse(a.run(`JSON.stringify(readScroll(${JSON.stringify(sd2)}))`));ok(r1&&r1.code&&r1.saga&&r1.saga.w===4,'SD2 code reads back');
const oldMeta=a.run('metaCode()');ok(JSON.parse(a.run(`JSON.stringify(readScroll(${JSON.stringify(oldMeta)}))`)).code===oldMeta,'old save code still loads');
const oldFile=JSON.stringify({game:'sword-and-dragon',code:oldMeta});ok(a.run(`!!readScroll(${JSON.stringify(oldFile)})`),'old save file still loads');
const oldLink='https://x.test/#save='+encodeURIComponent(oldMeta);ok(a.run(`!!readScroll(${JSON.stringify(oldLink)}).code`),'pasted old save link loads');
const runLink=a.run('sagaLink(readSaga())');ok(a.run(`readScroll(${JSON.stringify(runLink)}).saga.w`)===4,'pasted run link loads');
const sLink=a.run('scrollLink()');ok(/#scroll=/.test(sLink),'scroll link');
const d=boot(new Map(),sLink.slice(sLink.indexOf('#')));d.step(3);
ok(d.run('meta.embers')===321&&d.run('readSaga().w')===4,'#scroll= link loads everything');
for(const bad of ['','hello','{"game":"other","code":"x"}','{broken','SD2:@@@','#run=garbage',JSON.stringify({game:'sword-and-dragon',code:'bm9wZQ=='})])
  if(a.run(`readScroll(${JSON.stringify(bad)})`)!==null)fail('accepted junk: '+bad);
ok(true,'junk, other games and damaged codes refused');
// a refused scroll changes nothing
const e0=a.run('meta.embers');a.run(`applyScroll(readScroll('junk'),t=>{})`);ok(a.run('meta.embers')===e0,'refused scroll leaves progress alone');
// the panel renders on the title and exporting in a viewer without files does not throw
a.run("menuIdx=MENU.findIndex(m=>m.id==='saves');renderMenu()");
ok(!!a.els['scr-save'].onclick&&!!a.els['scr-load'].onclick&&!!a.els['scr-paste-go'].onclick,'SAVE & LOAD panel wired');
a.run("var __x='';exportScroll(t=>{__x=t})");ok(typeof a.run('__x')==='string','export without file support fails gently');
a.run("meta.prov={logs:true,sword:true}");const pvc=a.run('metaCode()');a.run("meta.prov={}");a.run(`loadCode('${pvc}')`);ok(a.run('!!(meta.prov.logs&&meta.prov.sword&&!meta.prov.chest)'),'save codes carry packed provisions');
a.run("meta.prov={}");
console.log('scroll: all checks passed');
