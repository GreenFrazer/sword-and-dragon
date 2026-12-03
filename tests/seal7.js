// The Bound Scroll: one save file, picked once, overwritten without asking, sealed after every wave.
const fs=require('fs'),vm=require('vm');
const html=fs.readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
const code=html.split('<script>\n')[1].split('</script>')[0];
const W=process.argv[2]||'sword';
const mk=()=>new Proxy(function(){}, {get:(t,k)=>k===Symbol.toPrimitive?()=>0:(k==='width'||k==='height'?64:mk()),apply:()=>mk(),set:()=>true});
const mkEl=(canvas)=>{const el={style:{},children:[],_t:'',_h:'',value:'',classList:{_s:new Set(),add(c){this._s.add(c)},remove(c){this._s.delete(c)},toggle(c,f){f?this._s.add(c):this._s.delete(c)},contains(c){return this._s.has(c)}},addEventListener(){},appendChild(c){el.children.push(c)},querySelectorAll(){return []},querySelector(){return el._row||(el._row=mkEl())},set innerHTML(v){el._h=v},get innerHTML(){return el._h},set textContent(v){el._t=v},get textContent(){return el._t}};if(canvas){el.getContext=()=>mk();el.width=64;el.height=64;}return el;};
const fail=m=>{console.log('FAIL',m);process.exit(1)};
const ok=(c,m)=>{if(!c)fail(m);console.log('ok  ',m)};
const tick=()=>new Promise(r=>setImmediate(r));
async function flush(){for(let i=0;i<12;i++)await tick();}
// a fake disk: one file handle per pick
let picks=0,perm='granted',asks=0,abortNext=false;
function fakeHandle(name){const h={name,data:'',writes:0,queryPermission:async()=>perm,requestPermission:async()=>{asks++;perm='granted';return perm},createWritable:async()=>{let buf='';return{write:async t=>{buf+=t},close:async()=>{h.data=buf;h.writes++}}}};return h;}
let last=null;
function boot(store,withPicker){
  const els={},canvasIds=['game','minimap','title-bg','go-card'];
  const doc={getElementById:id=>els[id]||(els[id]=mkEl(canvasIds.includes(id))),addEventListener(){},hidden:false,createElement:t=>mkEl(t==='canvas')};
  let raf=null;
  const ls={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
  const sb={document:doc,window:{innerWidth:900,innerHeight:600,devicePixelRatio:2,addEventListener(){}},performance:{now:()=>0},requestAnimationFrame:f=>{raf=f},localStorage:ls,Math,console,setTimeout:()=>0,clearTimeout(){},Promise,Date,
    confirm:()=>true,location:{hash:'',protocol:'https:',origin:'https://example.test',pathname:'/',search:''},history:{replaceState(){}},btoa:s=>Buffer.from(s,'binary').toString('base64'),atob:s=>Buffer.from(s,'base64').toString('binary'),escape,unescape};
  if(withPicker) sb.showSaveFilePicker=async o=>{if(abortNext){abortNext=false;const e=new Error('x');e.name='AbortError';throw e;}picks++;if(o.suggestedName!=='sword-and-dragon-save.json')fail('picker suggests the one name');last=fakeHandle(o.suggestedName);return last;};
  vm.createContext(sb);vm.runInContext(code,sb);
  let t=0;
  return {els,sb,run:s=>vm.runInContext(s,sb),step(n){for(let i=0;i<(n||1);i++){t+=16.7;const f=raf;raf=null;if(f)f(t);}}};
}
(async()=>{
  const a=boot(new Map(),true);
  a.run(`selectedWeapon='${W}';beginRun()`);a.step(30);
  a.run("var __m='';");
  // first save: asks where, once
  a.run("exportScroll(t=>{__m=t})");await flush();
  ok(picks===1&&last.writes===1,'first SAVE TO FILES asks where, and writes');
  ok(/Bound to sword-and-dragon-save\.json/.test(a.run('__m')),'message names the bound file');
  ok(JSON.parse(last.data).game==='sword-and-dragon','file holds a real save scroll');
  ok(/SCROLL BOUND/.test(a.els['seal-stamp'].innerHTML),'wax seal stamps BOUND');
  const h1=last;
  // second save: no picker, same file overwritten
  a.run("exportScroll(t=>{__m=t})");await flush();
  ok(picks===1&&h1.writes===2&&/Overwrote/.test(a.run('__m')),'second save overwrites the same file without asking');
  // after a wave: autosave
  a.run('gold=4321;inscribeSaga(wave+1);openMerchant()');await flush();
  ok(h1.writes===3&&JSON.parse(h1.data).saga,'cleared wave seals the file by itself');
  ok(/SAGA SEALED/.test(a.els['seal-stamp'].innerHTML),'wax seal stamps SAGA SEALED');
  ok(/SEALED/.test(a.els['ws-carry'].textContent),'waystone shows the file is sealed');
  // autosave off: nothing written
  a.run('sealInfo.auto=false;openMerchant()');await flush();
  ok(h1.writes===3,'autosave off writes nothing');
  a.run('sealInfo.auto=true');
  // the browser forgets permission: autosave waits, start-of-run tap asks once
  perm='prompt';a.run('openMerchant()');await flush();
  ok(h1.writes===3&&a.run('sealPend')===true,'no permission: autosave waits instead of prompting mid-fight');
  a.run('closeMerchant();showTitle();sealAsked=false;continueSaga()');await flush();
  ok(asks===1&&perm==='granted'&&a.run('sealPend')===false,'CONTINUE tap asks the browser once');
  a.run('openMerchant()');await flush();
  ok(h1.writes>=4,'and autosave resumes');
  // change location
  a.run("sealChange(t=>{__m=t})");await flush();
  ok(picks===2&&last!==h1&&last.writes===1&&/Now saving to/.test(a.run('__m')),'CHANGE LOCATION picks a new file');
  const h2=last;a.run('openMerchant()');await flush();
  ok(h2.writes===2,'autosave follows the new file');
  abortNext=true;a.run("sealChange(t=>{__m=t})");await flush();
  ok(a.run('sealH')===h2||a.run('sealH.writes')===h2.writes,'cancelled change keeps the old file');
  // panel shows the bound card
  a.run("showTitle();menuIdx=MENU.findIndex(m=>m.id==='saves');renderMenu()");
  const p=a.els['menu-panel'].innerHTML;
  ok(/BOUND SCROLL/.test(p)&&/seal-move/.test(p)&&/seal-auto/.test(p),'SAVE & LOAD shows the bound file, autosave and change location');
  a.run('sealForget()');a.run('renderMenu()');
  ok(/CHOOSE SAVE FILE/.test(a.els['menu-panel'].innerHTML),'UNBIND returns to choose a file');
  // the bound file loads back
  const b=boot(new Map(),false);b.step(3);
  b.run(`applyScroll(readScroll(${JSON.stringify(h2.data)}),()=>{})`);
  ok(b.run('readSaga()&&readSaga().gold')===4321,'the sealed file loads on another device');
  // no picker (iPhone, Firefox): one name, a nudge after unsaved waves
  ok(b.run('scrollName()')==='sword-and-dragon-save.json','no picker: still the one name');
  b.run(`selectedWeapon='${W}';beginRun()`);b.step(20);b.run('sealInfo.last=1;wave=4;openMerchant()');
  ok(/4 WAVES UNSAVED/.test(b.els['ws-carry'].textContent),'waystone nudges after unsaved waves');
  b.run("menuIdx=MENU.findIndex(m=>m.id==='saves');showTitle();menuIdx=MENU.findIndex(m=>m.id==='saves');renderMenu()");
  ok(/ONE SAVE FILE/.test(b.els['menu-panel'].innerHTML),'no picker: panel explains Replace');
  console.log('seal: all checks passed');
})().catch(e=>fail(e.stack));
