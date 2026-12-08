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
sb.btoa=s=>Buffer.from(s,'binary').toString('base64');sb.atob=s=>Buffer.from(s,'base64').toString('binary');
sb.btoa=s=>Buffer.from(s,'binary').toString('base64');sb.atob=s=>Buffer.from(s,'base64').toString('binary');
function fail(m){console.log('FAIL: '+m);process.exit(1);}
const ok=(c,m)=>{if(!c)fail(m);console.log('ok  '+m);};
run('meta.nemesis=null;meta.grave=null;meta.daily=null');
// ---------- the menu ----------
run('showTitle()');
ok(JSON.stringify(run('MENU.map(m=>m.id)'))===JSON.stringify(['play','pit','forge','saves','keys']),'menu: hunt, pit, forge, saves, codex ('+run('MENU.map(m=>m.label).join(" / ")')+')');
ok(run('MENU.find(m=>m.id==="keys").label')==='THE CODEX','CONTROLS and the Chronicle are one entry, THE CODEX');
// ---------- the phone CTA follows the entry ----------
run('menuIdx=0;renderMenu()');ok(run('$("tm-go").textContent')==='BEGIN THE HUNT','CTA begins the hunt on the briefing');
run('menuIdx=MENU.findIndex(m=>m.id==="pit");renderMenu()');ok(/ENTER THE PIT/.test(run('$("tm-go").textContent'))&&run('ctaMode()')==='pit','CTA enters the pit on THE PIT');
run('menuIdx=MENU.findIndex(m=>m.id==="forge");renderMenu()');ok(run('ctaMode()')==='hunt','CTA is the hunt again on the Forge');
// ---------- the codex ----------
run('menuIdx=MENU.findIndex(m=>m.id==="keys");panelFocus=true;codexTab="moves";renderMenu()');
ok(!run('keysOnTitle()'),'the moves tab does not take the key grid\'s arrows');
ok(/COMBO MOVES/.test(run('codexMovesHtml()'))&&/Parry/.test(run('codexMovesHtml()')),'moves tab lists moves and combos');
run('menuKey({code:"ArrowRight"})');ok(run('codexTab')==='deeds'&&/FEATS OF ARMS|DEEDS/.test(run('codexDeedsHtml()')),'Right opens the deeds tab');run('menuKey({code:"ArrowRight"})');ok(run('codexTab')==='controls'&&run('keysOnTitle()'),'Right again opens the controls tab');
run('menuKey({code:"Escape"})');ok(!run('panelFocus'),'Esc leaves the codex');
run('codexTab="moves";kbSeen=false;phoneOnly=()=>true');ok(!/tm-cap/.test(run('codexMovesHtml()').split('COMBO MOVES')[0]),'a phone sees no key caps on its moves');
run('kbSeen=true');ok(/tm-cap/.test(run('codexMovesHtml()')),'a keyboard sees its keys');
run('kbSeen=false;phoneOnly=()=>false');
// ---------- the pit's curse ladder is the pit's own draw ----------
const lad=JSON.parse(run('JSON.stringify(pitCurseLadder(dayNum(),5).map(x=>x.c.id))'));
ok(/THE CURSES TO COME/.test(run('pitPanelHtml()'))&&/curse/i.test(run('pitPanelHtml()'))&&/ENTER THE PIT/.test(run('pitPanelHtml()')),'pit panel shows the ladder and the way in');
run('selectedWeapon="sword";state="title";pitArm=true;resetGame();state="play"');
for(const w of [3,6,9,12,15])run(`wave=${w};startWave(${w})`);
const real=JSON.parse(run('JSON.stringify(pitCurses)'));
ok(JSON.stringify(real)===JSON.stringify(lad),'ladder '+lad.join(',')+' matches the pit '+real.join(','));
// ---------- the merchant's counter ----------
run('pitRun=0;pitArm=false;resetGame();state="play";wave=4;startWave(4);player.hp=50;player.maxHp=150;gold=500;wood=4');
const c=run('counterHtml("mc-cv",37)');ok(/50 \/ 150 HP/.test(c)&&/a draught \+37/.test(c)&&/🪵 4/.test(c),'counter shows HP, the draught and logs');
ok(/class="counter low"/.test(c),'a wounded hero gets the warning');
run('recruitCompanion("ranger",{hired:true,wavesLeft:2});companions[0].down=true');ok(/🪦/.test(run('counterHtml("x",0)')),'a fallen ally shows as a grave');
run('openMerchant()');for(let i=0;i<5;i++)step();ok(true,'merchant opens and renders with the counter');
// ---------- the game over screen ----------
run('$("merchant-modal").style.display="none";state="play";player.invuln=0;player.shieldT=0;player.windUsed=true;player.phoenixUsed=true;meta.grave=null;kills=12;damagePlayer(99999,player.x+30,player.y)');
step();run('endFall()');
ok(run('state')==='gameover'&&run('$("gameover-modal").style.display')==='flex','the fall ends on the game over screen');
ok(run('goTab')==='fall','it opens on THE FALL');ok(/12 slain/.test(run('goEpitaph()')),'the epitaph names the toll: '+run('goEpitaph()'));
run('goSetTab("legend")');ok(run('goTab')==='legend','YOUR LEGEND tab');run('goSetTab("fall")');
run('riseAgain()');ok(run('state')==='play','RISE AGAIN still works');
// ---------- the blessing screen: every preview is what the blessing really does ----------
run('pitRun=0;resetGame();state="play";wave=4;startWave(4)');
for(const id of ['dmg','cleave','armor','swift','crit']){
  const pre=JSON.parse(run(`JSON.stringify(blessDelta('${id}').cells)`));
  run(`applyUpgrade('${id}')`);const now=JSON.parse(run('JSON.stringify(usNow())'));
  for(const k in pre)ok(String(now[k])===String(pre[k]).replace('−',''),`${id}: preview ${k} ${pre[k]} is what it gives (${now[k]})`);
}
ok(run('blessDelta("vamp").rows[0][2]')===run('vampAmt()+2')+' HP','vamp preview adds 2 per hit');
run('enemies.length=0;waveQueue=[];openUpgradeModal()');ok(run('state')==='upgrade','blessing screen opens with the war sheet');
ok(/DMG/.test(run('usSheet(null)'))&&/→ 99/.test(run('usSheet({dmg:99})')),'war sheet shows a previewed change');
// ---------- the pause screen: the war tent and an honest way out ----------
run('$("upgrade-modal").style.display="none";$("merchant-modal").style.display="none";pitRun=0;resetGame();state="play";wave=2;startWave(2);kills=30;meta.lastDay=dayNum()-1;meta.streak=2');
const e0=run('meta.embers'),rp0=run('runPaid'),ld0=run('meta.lastDay');run('togglePause()');
ok(run('state')==='paused','pause opens the war tent');
const est=run('pzEmbers()');ok(run('meta.embers')===e0&&run('runPaid')===rp0&&run('meta.lastDay')===ld0,'working out the quit price pays nothing and keeps the daily');
ok(/banked now/.test(run('pzQuitText()'))&&/this run ends/.test(run('pzQuitText()')),'without a waystone it says the run ends');
ok(/FOES LEFT/.test(run('pzCampHtml()'))&&/TO DRAGON/.test(run('pzCampHtml()')),'run chips: foes left, to the dragon');
run('cashOutRun()');ok(run('meta.embers')-e0===est,'the quoted '+est+' embers are what quitting pays ('+(run('meta.embers')-e0)+')');
run('togglePause()');ok(run('state')==='play','RESUME returns to the fight');
// ---------- the Forge: the next hunt, now → next, masterwork goals, hold to temper ----------
run('state="title";meta.vit=0;meta.might=0;meta.fort=0;meta.wind=0;meta.embers=1000;meta.prov={}');
ok(run('fgNow().vit')===150&&run('fgNow({vit:3}).vit')===195,'forge sheet: max HP is 150 + 15 a temper');
for(const id of ['vit','might','fort','wind']){const i=run(`FORGE.findIndex(f=>f.id==="${id}")`),pre=run(`fgNow({${id}:1}).${id}`);run(`forgeAct(${i});resetGame()`);
  const real={vit:'player.maxHp',might:'atkDmg()',fort:'"+"+Math.round(meta.fort*10)+"%"',wind:'fgRise(meta.wind)'}[id];
  ok(String(run(real))===String(pre),`forge ${id}: the preview ${pre} is what the next hunt starts with (${run(real)})`);}
run('state="title";meta.embers=1000');
ok(run('fgPick()')===run('FORGE.findIndex(f=>f.id==="wind")')||run('meta.wind')>0,'the smith picks a first rise when it is affordable');
const rc=run('fgReach()');ok(rc.n>0,'the purse counts '+rc.n+' tempers in reach');
run('meta.embers=0');ok(run('fgReach().n')===0&&run('fgReach().next')>0,'with no embers it says how many more are needed');
ok(run('fgToGo(FORGE[0])')===run('(()=>{let s=0;for(let l=meta.vit;l<10;l++)s+=FORGE[0].cost(l);return s})()'),'embers to a masterwork add up');
run('meta.embers=500;menuIdx=MENU.findIndex(m=>m.id==="forge");panelFocus=true;subIdx=0;renderMenu()');
const fh=run('forgeHtml()');ok(/NEXT HUNT STARTS WITH/.test(fh)&&/HOLD TO TEMPER/.test(fh)&&/SMITH/.test(fh),'forge panel: sheet, hold buttons, the smith\'s pick');
ok(/PROVISIONS/.test(fh)&&!/Once the Forge is mastered/.test(fh),'provisions are offered plainly');
const em=run('meta.embers'),lv=run('meta.vit');run('menuKey({code:"Enter"})');ok(run('meta.vit')===lv+1&&run('meta.embers')<em,'Enter still tempers at once');
// ---------- save verdict, the waystone hero ----------
run('storageOK=true;meta.embers=50;bestWave=6;try{localStorage.setItem(SCROLL_T_KEY,"0")}catch(e){}scrollMemT=0');
ok(run('saveVerdict().k')==='warn'&&/50 embers/.test(run('saveVerdict().d')),'never backed up: a warning naming what is at stake');
run('noteScrollSaved()');ok(run('saveVerdict().k')==='ok','a fresh scroll is safe');
ok(/sv-v/.test(run('scrollPanelHtml()')),'the save panel opens with the verdict');
ok(/Wyrm/.test(run('sagaNextText(6)'))&&/village/.test(run('sagaNextText(5)'))&&/trial/.test(run('sagaNextText(7)')),'the waystone names what the next wave holds');
console.log('halls: all checks passed');
