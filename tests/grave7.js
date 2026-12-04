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
run('meta.nemesis=null');
run('meta.nemesis=null;meta.grave=null;meta.wind=0');
const die=(w,g,upg)=>{run(`state='play';wave=${w};gold=${g};player.upg=${JSON.stringify(upg||{})};player.hp=1;player.invuln=0;damagePlayer(9999,player.x+30,player.y)`);};
// a fall on wave 1 buries no one
run('resetGame()');die(1,100);ok(run('meta.grave')===null,'no grave for a fall on wave 1');
// a fall on wave 5
run('resetGame()');die(5,500,{cleave:3,dmg:2,vamp:5});
ok(run('state')==='gameover'&&run('meta.grave&&meta.grave.w')===5,'death on wave 5 leaves a grave');
ok(run('meta.grave.gold')===150,'30% of 500 gold: '+run('meta.grave.gold'));
ok(run('meta.grave.echo')==='cleave','echo is the finest blessing with a rank left (vamp is maxed): '+run('meta.grave.echo'));
ok(run('meta.grave.name.length')>3,'the fallen are named: '+run('meta.grave.name'));
// rising again in the same run does not let you collect your own grave
run('wave=5;startWave(5)');ok(run('grave')===null,'your own run cannot take its grave');
// a lesser fall does not bury the deeper one; a deeper or equal fall replaces it
run('resetGame()');die(3,50);ok(run('meta.grave.w')===5,'an earlier, lesser fall keeps the deeper grave');
run('resetGame()');die(8,900,{vamp:2});ok(run('meta.grave.w')===8&&run('meta.grave.echo')==='vamp','a deeper fall replaces it');
// not on other waves, only the one reached
run('resetGame()');run('wave=7;startWave(7)');ok(run('grave')===null,'no grave on wave 7');
run('state="play";wave=8;startWave(8)');ok(run('grave&&grave.w')===8,'grave stands on wave 8');
const gx=run('grave.x'),gy=run('grave.y');ok(gx>=80&&gx<=1720&&gy>=80&&gy<=1320,'inside the world ('+Math.round(gx)+','+Math.round(gy)+')');
// walking to it
run('gold=0;player.hp=10;player.upg={};player.x=grave.x+300;player.y=grave.y');for(let i=0;i<5;i++)step();ok(run('grave')!==null,'far away: not claimed');
run('player.x=grave.x+20;player.y=grave.y');for(let i=0;i<3;i++)step();
ok(run('grave')===null&&run('meta.grave')===null,'walking onto it claims it');
ok(run('gold')>=900*0.3-1,'gold paid ('+run('gold')+')');
ok(run('player.upg.vamp')===1,'one rank of the echo blessing: '+run('player.upg.vamp'));
ok(run('player.hp')>10,'mended to '+run('player.hp'));
ok(run('meta.graves')===1,'counted');
// claimed once
run('wave=8;startWave(8)');ok(run('grave')===null,'it is gone once taken');
// a maxed echo gives gold only
run('meta.grave={w:4,x:300,y:300,gold:80,echo:"vamp",name:"Test",killer:"",run:"old"}');run('state="play";wave=4;startWave(4);player.upg.vamp=5;gold=0;player.x=grave.x;player.y=grave.y');for(let i=0;i<3;i++)step();
ok(run('gold')>=80&&run('player.upg.vamp')===5,'a maxed blessing is not pushed past its end');
// dailies have no graves
run('meta.grave={w:4,x:300,y:300,gold:80,echo:"",name:"Test",killer:"",run:"old"};dailyArm=true;resetGame()');run('wave=4;startWave(4)');ok(run('grave')===null,'no grave in the daily');
run('wave=9;player.hp=1;player.invuln=0;state="play";damagePlayer(9999,player.x+30,player.y)');ok(run('meta.grave.w')===4,'a daily fall buries no one');
// save codes
run('meta.grave={w:6,x:400,y:500,gold:120,echo:"cleave",name:"Cedric the Brief",killer:"a Brute",run:"x"};meta.graves=2;__c=metaCode()');
run('meta.grave=null;meta.graves=0');ok(run('loadCode(__c)')&&run('meta.grave.w')===6&&run('meta.graves')===2,'grave travels in the save code');
run('__j=JSON.parse(atob(__c));__j.m.grave={w:9e9,x:-5,y:9e9,gold:-1,echo:"<b>",name:"<script>alert(1)</script>",killer:"&\\"",run:7};loadCode(btoa(JSON.stringify(__j)))');
ok(run('meta.grave&&meta.grave.w')===9999&&run('meta.grave.echo')===''&&!/[<>&"]/.test(run('meta.grave.name+meta.grave.killer'))&&run('meta.grave.x')===80&&run('meta.grave.y')===1320,'junk is clamped and stripped');
run('__j.m.grave={w:1};loadCode(btoa(JSON.stringify(__j)))');ok(run('meta.grave')===null,'a wave-1 grave is refused');
// the title card
run('meta.grave={w:6,x:400,y:500,gold:120,echo:"cleave",name:"Cedric the Brief",killer:"a Brute",run:"x"}');ok(/A FALLEN HERO WAITS/.test(run('graveCard()'))&&/Titan Reach/.test(run('graveCard()')),'title card names the grave and the echo');
run('state="title";menuIdx=0;renderMenu()');
for(let i=0;i<120;i++)step();
console.log('grave: all checks passed');
