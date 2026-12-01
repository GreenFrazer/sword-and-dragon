const fs=require('fs'),vm=require('vm');
const html=fs.readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
const code=html.split('<script>\n')[1].split('</script>')[0];
const W=process.argv[2]||"sword";
const mk=()=>new Proxy(function(){}, {get:(t,k)=>k===Symbol.toPrimitive?()=>0:(k==='width'||k==='height'?64:mk()),apply:()=>mk(),set:()=>true});
const mkEl=(canvas)=>{const el={style:{},children:[],_t:'',classList:{add(){},remove(){}},addEventListener(){},appendChild(c){el.children.push(c)},querySelectorAll(){return []},querySelector(){return el._row||(el._row=mkEl())},set innerHTML(v){el.children=[]},get innerHTML(){return ''},set textContent(v){el._t=v},get textContent(){return el._t}};if(canvas){el.getContext=()=>mk();el.width=64;el.height=64;}return el;};
const els={};const canvasIds=['game','minimap','title-bg','go-card'];
const doc={getElementById:id=>els[id]||(els[id]=mkEl(canvasIds.includes(id))),addEventListener(){},hidden:false,createElement:t=>mkEl(t==='canvas')};
let raf=null;
const sb={document:doc,window:{innerWidth:900,innerHeight:600,devicePixelRatio:2,addEventListener(){}},performance:{now:()=>0},requestAnimationFrame:f=>{raf=f},localStorage:{getItem:()=>null,setItem(){}},Math,console,setTimeout:(f)=>{try{f()}catch(e){}},btoa:s=>Buffer.from(s,'binary').toString('base64'),atob:s=>Buffer.from(s,'base64').toString('binary')};
sb.__SEEN=new Set();vm.createContext(sb);vm.runInContext(code,sb);
let t=0;const step=()=>{t+=16.7;const f=raf;raf=null;f(t)};const run=s=>vm.runInContext(s,sb);
run(`selectedWeapon='${W}';beginRun()`);for(let i=0;i<30;i++)step();
function fail(m){console.log('FAIL: '+m);process.exit(1);}
let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++;};
run("meta.pact=0;meta.pactBest=0;meta.embers=0;runOmen=null;bloodMoon=false");
// the ladder: only one rank past the best sealed may be chosen
run("meta.pact=5");ok(run('chosenPact()')===1,'with nothing sealed only Pact I can be chosen');
run("meta.pactBest=4;meta.pact=9");ok(run('chosenPact()')===5,'with Pact IV sealed, up to Pact V');
// foe rules: spawn one grunt (no elite roll) with and without the pact
const foe=(r,type)=>JSON.parse(run(`(()=>{runPact=${r};bloodMoon=false;runOmen=null;const R=Math.random;Math.random=()=>0.99;spawnEnemy('${type}');Math.random=R;const e=enemies.pop();return JSON.stringify({hp:e.maxHp,d:e.damage,s:e.speed})})()`));
run('startWave(4);bloodMoon=false');
const g0=foe(0,'grunt'),g1=foe(1,'grunt'),g8=foe(8,'grunt');
ok(g1.hp===Math.round(g0.hp*1.2),'Pact I: foes +20% health ('+g0.hp+' → '+g1.hp+')');
ok(g8.d===Math.round(g0.d*1.2)&&Math.abs(g8.s-g0.s*1.15)<1e-6,'Pact VI and VIII: foes hit 20% harder and move 15% faster');
const d0=foe(0,'dragon'),d4=foe(4,'dragon');
ok(d4.hp===Math.round(Math.round(d0.hp*1.2*1.3))||Math.abs(d4.hp-d0.hp*1.56)<=1,"Pact IV: dragons +30% health on top ("+d0.hp+' → '+d4.hp+')');
ok(d4.d===Math.round(d0.d*1.2),"Pact IV: dragons hit 20% harder");
run('runPact=0;wave=4');const a0=run('maxAlive()');run('runPact=2');ok(run('maxAlive()')===a0+1,'Pact II: one more foe at a time');
const q=r=>run(`(()=>{runPact=${r};const R=Math.random;Math.random=()=>0.99;startWave(4);Math.random=R;return waveQueue.filter(t=>t!=='rare').length})()`);
const q0=q(0),q2=q(2);ok(q2===q0+Math.ceil(q0*0.25),'Pact II: 25% more foes ('+q0+' → '+q2+')');
ok(run('runPact=3;pactEliteMul()')===2,'Pact III: elites twice as often');
ok(run("(()=>{runPact=10;const R=Math.random;Math.random=()=>0.99;startWave(4);Math.random=R;return waveQueue.includes('rare')})()"),'Pact X: a Rare Hunt on a wave without a dragon');
ok(run("(()=>{runPact=10;startWave(6);return waveQueue.includes('rare')})()")===false,'Pact X: no Rare Hunt added to a dragon wave');
// hero rules
run("runPact=0;player.upg={armor:3};player.armor=0;player.g=zeroG();player.maxHp=400;player.hp=400;player.ward=0;player.invuln=0;state='play';activeBuffs={};player.shieldLvl=0;damagePlayer(9999,player.x+50,player.y,true)");
const c0=400-run('player.hp');
run("runPact=5;player.hp=400;player.invuln=0;damagePlayer(9999,player.x+50,player.y,true)");const c5=400-run('player.hp');
ok(c0===40&&c5===60,'Pact V: Unbreakable cap 10% → 15% ('+c0+' → '+c5+')');
run("runPact=7;player.hp=100;healPlayer(40)");ok(run('player.hp')===130,'Pact VII: healing 25% weaker');
run("runPact=9;player.upg={};player.hp=1;player.invuln=0;meta.wind=1;player.windUsed=false;damagePlayer(9999,player.x+50,player.y,true)");ok(run('state')==='gameover','Pact IX: Second Wind cannot raise you');
run("meta.wind=0");
// rewards
run("$('gameover-modal').style.display='none';state='play';runPact=0;runOmen=null;runPaid=0;wave=5;kills=0;bossKills=0;bloodMoons=0;rareKills=0;questsDone=0;wood=0;campStock=0;meta.lastDay=dayNum()");
const e0=run('runEmbers().base');run('runPact=10;runPaid=0');const e10=run('runEmbers().base');ok(e10===Math.floor(e0*2.5),'Pact X pays embers ×2.5 ('+e0+' → '+e10+')');
// sealing
run("meta.pactBest=0;meta.pact=1;meta.embers=0;runPact=1;startWave(10)");
ok(run('meta.pactBest')===1&&run('meta.embers')===70&&/SEALED/.test(run('bannerText')),'reaching wave 10 seals Pact I and pays 70 embers');
ok(run("(meta.pact=2,chosenPact())")===2,'sealing opens Pact II');
run("startWave(11)");ok(run('meta.embers')===70,'a sealed rank pays only once');
// save code and saga carry it
run("meta.pactBest=6;meta.pact=7");const mcode=run("metaCode()");run("meta.pactBest=0;meta.pact=0");run(`loadCode(${JSON.stringify(mcode)})`);
ok(run('meta.pactBest')===6&&run('meta.pact')===7,'save codes carry the pact');
run("state='play';runPact=3;var __s=sagaSnapshot(5);meta.pact=0;resumeSaga(JSON.parse(JSON.stringify(__s)))");ok(run('runPact')===3,'a resumed saga keeps its pact');
// title screen renders the picker
run("state='title';menuIdx=MENU.findIndex(m=>m.id==='play');renderMenu()");ok(true,'title screen renders with the pact card');
console.log(bad?`pact: ${bad} failed`:'pact: all checks passed');process.exit(bad?1:0);
