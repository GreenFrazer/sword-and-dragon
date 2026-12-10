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
const ok=(c,m)=>{if(!c){console.log('FAIL: '+m);process.exitCode=1;throw new Error(m)}};
const tick=n=>{for(let i=0;i<n;i++)step()};
run(`selectedWeapon='${W}';beginRun()`);tick(30);
run('meta.grave=null;meta.nemesis=null;meta.voices=undefined');
// a plain wave: say(), one scroll per mouth, typing, expiry
run('startWave(4);enemies.length=0;waveQueue.length=0;waveQueue.push("grunt");spawnTimer=999;spawnEnemy("grunt");__e=enemies[0];__e.x=player.x+300;__e.speed=0;talks.length=0;talkQ.length=0;voKindT={}');
ok(run('say(__e,"foe","Fresh meat!")')===true,'a foe speaks');
ok(run('talks.length')===1&&run('talks[0].shout')===true,'a short foe shout is jagged');
ok(run('say(__e,"foe","Again!")')===false,'the kind cooldown holds a second bark');
tick(30);ok(run('talks[0].shown')>3,'the line types in');
tick(400);ok(run('talks.filter(b=>b.who===__e).length')===0,'the scroll fades once read');
// a dead speaker's scroll goes
run('waveQueue.length=0;waveQueue.push("grunt");spawnTimer=999;talks.length=0;say(__e,"foe","Hold!",{force:true});killEnemy(__e)');tick(40);ok(run('talks.filter(b=>b.who===__e).length')===0,'scroll of a slain foe fades');
// at most VO_MAX scrolls
run('talks.length=0;for(let i=0;i<6;i++){spawnEnemy("grunt");say(enemies[enemies.length-1],"foe","Line "+i,{force:true})}');
ok(run('talks.length')===run('VO_MAX'),'never more than VO_MAX scrolls');
// conversation: queued lines speak in turn
run('talks.length=0;talkQ.length=0;converse([[player,"hero","First."],[player,"hero","Second line."]])');
tick(3);ok(run('talks.length')===1&&run('talks[0].text')==='First.','first line of an exchange');
tick(200);ok(run('talks.some(b=>b.text==="Second line.")'),'second line follows');
// herald: calls, briefs on accept, hero answers
run('enemies.length=0;waveQueue.length=0;waveQueue.push("grunt");spawnTimer=999;talks.length=0;talkQ.length=0;voKindT={};spawnHerald(4)');
if(run('!!herald')){
  run('herald.x=player.x+600;herald.y=player.y;herald._voNag=0');tick(3);ok(run('talks.some(b=>b.kind==="herald")'),'the herald calls you over');
  run('talks.length=0;herald.x=player.x+10;herald.y=player.y;acceptQuest()');tick(25);ok(run('talks.some(b=>b.kind==="herald"&&b.name==="THE HERALD")'),'the herald briefs the bounty');
  let ans=false;for(let i=0;i<600&&!ans;i++){step();ans=run('talks.some(b=>b.who===player)');}ok(ans,'the hero answers');
}
// raid: a villager cries out when a house is first struck
run('startWave(5);enemies.length=0;waveQueue.length=0;spawnTimer=999;talks.length=0;talkQ.length=0;voKindT={}');
ok(run('!!village'),'village on wave 5');
run('damageHouse(village.houses[0],1)');ok(run('talks.some(b=>b.kind==="folk")'),'villager cries a raid');
run('talks.length=0;voKindT={};damageHouse(village.houses[0],1)');ok(run('talks.length')===0,'only the first blow on a house');
// clear: folk cheer
run('waveQueue.length=0;talks.length=0;voKindT={};voWave.clear=false');tick(3);ok(run('talks.some(b=>b.kind==="folk")'),'folk cheer the clear');
// ally down and up
run('recruitCompanion("squire");__c=companions[companions.length-1];talks.length=0;voKindT={};__c.invuln=0;damageComp(__c,9999,__c.x,__c.y)');
ok(run('talks.some(b=>b.who===__c&&b.kind==="ally")'),'an ally cries out when it falls');
// wyrm: answers its title card from its record, the hero replies; tail cut and death lines
run('meta.wyrms=null;startWave(3);enemies.length=0;waveQueue.length=0;spawnTimer=999;talks.length=0;talkQ.length=0;spawnEnemy("dragon");__d=enemies.find(e=>e.type==="dragon")');
let spoke=false;for(let i=0;i<900&&!spoke;i++){step();spoke=run('talks.some(b=>b.kind==="wyrm")');}
ok(spoke,'the wyrm speaks after its title card');ok(run('talks.find(b=>b.kind==="wyrm").name')==='IGNAROTH','named on its scroll');
ok(/Kneel/.test(run('talks.find(b=>b.kind==="wyrm").text')),'first meeting line: '+run('talks.find(b=>b.kind==="wyrm").text'));
let hero=false;for(let i=0;i<600&&!hero;i++){step();hero=run('talks.some(b=>b.who===player)');}ok(hero,'the hero answers the wyrm');
run('talks.length=0;killEnemy(__d)');ok(run('talks.some(b=>b.kind==="wyrm"&&b.who.static)'),'the wyrm\'s last words');
// nemesis taunts with the gear it took
run('__it=makeItem(1);__it.name="Ember Blade";meta.nemesis={type:"grunt",name:NEM_NAMES[0],rank:1,w:4,purse:20,relic:__it,wins:1};startWave(4);enemies.length=0;waveQueue.length=0;talks.length=0;talkQ.length=0;spawnEnemy("nemesis")');
ok(run('talkQ.some(q=>q.kind==="nemesis"&&/Ember Blade/.test(q.text))'),'the nemesis taunts with what it took');
// rarity: an ambient line needs an empty screen, a quiet spell and no crowd
run('startWave(4);enemies.length=0;waveQueue.length=0;waveQueue.push("grunt");spawnTimer=999;talks.length=0;talkQ.length=0;voKindT={};spawnEnemy("grunt");__a=enemies[0];__a.x=player.x+400;__a.speed=0;spawnEnemy("grunt");__b=enemies[1];__b.x=player.x-400;__b.speed=0');
ok(run('say(__a,"foe","One!")')===true,'first ambient line');
ok(run('voKindT.foe=0;say(__b,"foe","Two!")')===false,'no ambient line while another shows');
run('talks.length=0;voKindT.foe=0');ok(run('say(__b,"foe","Two!")')===false,'no ambient line inside the quiet spell');
run('voKindT={};for(let i=0;i<3;i++){spawnEnemy("grunt");const e=enemies[enemies.length-1];e.x=player.x+40;e.y=player.y;e.speed=0}');
ok(run('say(__b,"foe","Crowd!")')===false,'no ambient line with a crowd round the hero');
run('talks.length=0;voKindT={};enemies.length=2;say(__a,"foe","A!",{force:true});say(__b,"foe","B!",{force:true});spawnEnemy("grunt");__c=enemies[2]');
ok(run('say(__c,"foe","C!",{force:true})')===false,'a full screen refuses an ordinary forced line');
ok(run('say(__c,"foe","C!",{force:true,pri:3})')===true&&run('talks.length')===2,'a story line takes a place');
// a voice line draws (render path) without error, and OFF silences
run('talks.length=0;say(player,"hero","Drawn line.",{force:true})');tick(20);
run('meta.voices="off";talks.length=0');ok(run('say(player,"hero","x",{force:true})')===false,'OFF says nothing');
run('meta.voices=undefined');
console.log('voices: all checks passed');
