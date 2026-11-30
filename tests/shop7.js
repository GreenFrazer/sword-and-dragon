const fs=require('fs'),vm=require('vm');
const html=fs.readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
const code=html.split('<script>\n')[1].split('</script>')[0];
const W=process.argv[2]||'sword', FRAMES=+process.argv[3]||30000;
const mk=()=>new Proxy(function(){}, {get:(t,k)=>k===Symbol.toPrimitive?()=>0:(k==='width'||k==='height'?64:mk()),apply:()=>mk(),set:()=>true});
const mkEl=(canvas)=>{const el={style:{},children:[],_t:'',classList:{add(){},remove(){}},addEventListener(){},appendChild(c){el.children.push(c)},querySelectorAll(){return []},querySelector(){return el._row||(el._row=mkEl())},set innerHTML(v){el.children=[]},get innerHTML(){return ''},set textContent(v){el._t=v},get textContent(){return el._t}};if(canvas){el.getContext=()=>mk();el.width=64;el.height=64;}return el;};
const els={};const canvasIds=['game','minimap','title-bg','go-card'];
const doc={getElementById:id=>els[id]||(els[id]=mkEl(canvasIds.includes(id))),addEventListener(){},hidden:false,createElement:t=>mkEl(t==='canvas')};
let raf=null;
const sb={document:doc,window:{innerWidth:900,innerHeight:600,devicePixelRatio:2,addEventListener(){}},performance:{now:()=>0},requestAnimationFrame:f=>{raf=f},localStorage:{getItem:()=>null,setItem(){}},Math,console,setTimeout:(f)=>{try{f()}catch(e){}}};
sb.__SEEN=new Set();vm.createContext(sb);vm.runInContext(code,sb);
let t=0;const step=()=>{t+=16.7;const f=raf;raf=null;f(t)};const run=s=>vm.runInContext(s,sb);
run(`meta.embers=9999;meta.unlocked={sword:true,greatsword:true,daggers:true,spear:true};meta.vit=2;meta.wind=1;selectedWeapon='${W}';renderTitleMenu()`);
for(let i=0;i<120;i++)step();
for(const k of ['ArrowDown','ArrowDown','Enter','ArrowRight','Enter','ArrowLeft','Escape','ArrowDown','Enter','ArrowDown','Enter','Escape','ArrowUp','ArrowUp','ArrowUp','ArrowUp'])run(`menuKey({code:'${k}'})`);
for(let i=0;i<60;i++)step();

run('beginRun()');
const ok=(c,m)=>{if(m||!c)console.log(c?'ok  ':'FAIL',m);if(!c)process.exitCode=1};
// hire offers are random, 2-3 distinct types, some on fixed contracts
const kinds=new Set();let fixed=0,flex=0,elfb=0;
for(let i=0;i<400;i++){run(`wave=${1+i%12};rollShopOffer()`);const o=JSON.parse(run('JSON.stringify(shopOffer)'));
  ok(o.hires.length===(1+i%12>=6?3:2)&&new Set(o.hires.map(h=>h.k)).size===o.hires.length||false,'') ;
  o.hires.forEach(h=>{kinds.add(h.k);h.fixed?fixed++:flex++;if(h.k==='elfblade')elfb++;if(h.fixed)ok(run(`hireWavesFor('${h.k}')`)===h.fixed,'');});
  ok(o.buffs.length===2&&o.buffs[0]!==o.buffs[1],'');}
process.stdout.write('');
ok(kinds.size===5,'every hire type turns up: '+[...kinds]);ok(fixed>50&&flex>50,`fixed ${fixed} / flexible ${flex} contracts`);ok(elfb>20,'elf swordsman offered '+elfb);
// open the merchant for real, buy one brew then try a second
run('wave=4;gold=5000;companions.length=0;rebuildParty();openMerchant()');
const o=JSON.parse(run('JSON.stringify(shopOffer)'));
// click the real shop buttons: [hire header, hire cards..., brew header, brew card, brew card, ...]
const buy=i=>run(`(()=>{const g=gold;const card=$('shop-box').children[${o.hires.length}+2+${i}];card.children[0].onclick();return gold<g})()`);
ok(buy(0)===true,'first brew/charm bought');ok(buy(1)===false,'second brew/charm refused this visit');
run('closeMerchant()');run('openMerchant()');ok(run('shopOffer.buffBought')===false,'next visit allows another');
// hire the elf swordsman with a fixed contract and watch him fight and leave
run("shopOffer.hires=[{k:'elfblade',fixed:2}];renderShop()");
ok(run("hireWavesFor('elfblade')")===2,'fixed contract cannot be changed');run("hireSel.elfblade=3");ok(run("hireWavesFor('elfblade')")===2,'selector ignored on fixed contract');
run("recruitCompanion('elfblade',{hired:true,name:'Elf Swordsman',wavesLeft:hireWavesFor('elfblade')})");
ok(run("companions[0].type==='elfblade'&&companions[0].fem===false&&companions[0].maxHp>0"),'elf swordsman joins: '+run('companions[0].name'));
run("closeMerchant()");
run("enemies.length=0;waveQueue=[];spawnEnemy('grunt');const e=enemies[0];e.x=companions[0].x+40;e.y=companions[0].y;e.hp=e.maxHp=9999");
const hp0=run('enemies[0].hp');for(let i=0;i<120;i++){run('player.hp=player.maxHp;spawnTimer=99');step();}
ok(run('enemies.length&&enemies[0].hp')<hp0,'elf swordsman cuts the enemy');
run('tickWaveTimers()');ok(run('companions.length')===1,'stays after 1 wave');run('tickWaveTimers()');ok(run('companions.length')===0,'leaves after the 2-wave contract');
// supplies
const n=()=>run('$("shop-box").children.length');run('player.hp=1;player.maxHp=400;renderShop()');
run(`$('shop-box').children[${n()-2}].children[0].onclick()`);ok(run('player.hp')===101,'healing draught heals 25%: '+run('player.hp'));
run('companions.length=0;recruitCompanion("squire");companions[0].down=true;gold=260;renderShop()');
run(`$('shop-box').children[${n()-1}].children[0].onclick()`);ok(run('gold')===10&&!run('companions[0].down'),'field medic costs 250 gold and revives');
run('wave=10;openMerchant()');
// blessings: always two cards, order varies
run('$("merchant-modal").style.display="none"');const firsts=new Set();
for(let i=0;i<40;i++){run('player.evo={};openUpgradeModal()');ok(run("$('card-container').children.length")===2,'');firsts.add(run("$('card-container').children[0].innerHTML"));}
ok(run("(()=>{const p0=player.damage;applyUpgrade('dmg');return player.damage<=Math.round(p0*1.1)})()"),'Sharpened Steel is +10%');
// armoury: locked by best wave, then by embers
run("meta.unlocked={sword:true};meta.embers=99999;bestWave=5;pickWeapon('greatsword')");ok(!run('meta.unlocked.greatsword'),'greatsword refused before wave 20');
run("bestWave=20;meta.embers=100;pickWeapon('greatsword')");ok(!run('meta.unlocked.greatsword'),'greatsword refused without 900 embers');
run("meta.embers=900;pickWeapon('greatsword')");ok(run('meta.unlocked.greatsword')&&run('meta.embers')===0,'greatsword unlocked at wave 20 for 900 embers');
// combat tuning: spikes bite the hero, blood moon brutes and dragons hit harder
run("state='play';$('upgrade-modal').style.display='none';enemies.length=0;waveQueue=[];hazards=[{x:player.x,y:player.y,r:34,timer:2.05}];player.invuln=0;player.shieldT=0;player.mount=null;player.hp=player.maxHp=500");
step();ok(run('player.hp')<500,'spikes hurt the hero: -'+(500-run('player.hp')));run('hazards=[]');
run("wave=7;bloodMoon=false;enemies.length=0;spawnEnemy('brute');spawnEnemy('grunt');spawnEnemy('shield')");const nb=JSON.parse(run('JSON.stringify(enemies.map(e=>[e.maxHp,e.damage,!!e.elite]))'));
run("bloodMoon=true;enemies.length=0;spawnEnemy('brute')");const bb=JSON.parse(run('JSON.stringify(enemies.map(e=>[e.maxHp,e.damage,!!e.elite]))'));
if(!nb[0][2]&&!bb[0][2])ok(bb[0][0]>=nb[0][0]*2&&bb[0][1]>=nb[0][1]*1.7,`blood moon champion ${bb[0]} vs brute ${nb[0]}`);
if(!nb[1][2]&&!nb[2][2])ok(nb[1][1]<nb[2][1]/2,`grunt ${nb[1][1]} dmg vs shield ${nb[2][1]}`);
run("bloodMoon=false;wave=9;enemies.length=0;spawnEnemy('dragon')");ok(run('enemies[0].damage')>=60,'wave 9 dragon hits for '+run('enemies[0].damage')+' with '+run('enemies[0].maxHp')+' HP');
let lt=0;for(let i=0;i<2000;i++){run('wave=10');lt+=run('makeItem(0).rarity===3?1:0');}ok(lt<160,'legendaries from plain drops at wave 10: '+lt+'/2000');
// TNT hurts the hero
run("state='play';enemies.length=0;player.invuln=0;player.shieldT=0;player.hp=player.maxHp=500;props=[{x:player.x+60,y:player.y,type:'tnt',r:22}];destroyProp(0)");ok(run('player.hp')<500,'TNT hurts the hero: -'+(500-run('player.hp')));
// brews last 1 or 2 waves
const bws=new Set();for(let i=0;i<40;i++){run('rollShopOffer()');for(const v of Object.values(JSON.parse(run('JSON.stringify(shopOffer.bw)'))))bws.add(v);}ok(bws.has(1)&&bws.has(2)&&bws.size===2,'brews come as 1 or 2 waves');
// ruined houses are billed
run("wave=5;makeVillage();gold=1000;village.houses[0].dead=true;village.houses[1].dead=true;settleVillage()");ok(run('village.repairs')===2*(25+5*6),'two ruined houses cost '+run('village.repairs'));
// rise again: pay gold, or rise weakened
run("state='play';player.invuln=0;player.shieldT=0;player.windUsed=true;player.phoenixUsed=true;rises=0;gold=1000;damagePlayer(99999,0,0)");ok(run('state')==='gameover','hero falls');
const w0=run('wave'),c0=run('riseCost()');run('riseAgain()');ok(run('state')==='play'&&run('wave')===w0&&run('gold')===1000-c0&&run('player.hp')>0,`rose in place on wave ${w0} for ${c0} gold`);
run("player.invuln=0;gold=0;const d0=player.damage;globalThis.__d0=d0;damagePlayer(99999,0,0)");const d0=run('__d0');run('riseAgain()');ok(run('state')==='play'&&run('player.damage')<d0&&run('player.weak')===1,'broke hero rises weakened');
// the hero's shield: frontal blocks, no blocks from behind, tempering, power-ups, combos
run("state='play';enemies.length=0;player.mount=0;player.spinTime=0;player.shieldT=0;player.facing=0;player.shieldLvl=5;activeBuffs={};player.hp=player.maxHp=5000");
let blocks=0;for(let i=0;i<400;i++){run('player.invuln=0');const h=run('player.hp');run('damagePlayer(100,player.x+50,player.y)');if(h-run('player.hp')<100)blocks++;run('player.hp=5000')}
ok(blocks>90&&blocks<200,'level 5 shield blocks about 36% from the front: '+blocks+'/400');
let back=0;for(let i=0;i<200;i++){run('player.invuln=0');const h=run('player.hp');run('damagePlayer(100,player.x-50,player.y)');if(h-run('player.hp')<100)back++;run('player.hp=5000')}
ok(back===0,'no blocks from behind');
run("activeBuffs.bulwark=2;player.shieldLvl=5");let full=0;for(let i=0;i<200;i++){run('player.invuln=0');const h=run('player.hp');run('damagePlayer(100,player.x+50,player.y)');if(run('player.hp')===h)full++;run('player.hp=5000')}ok(full>40,'Bulwark Oil blocks stop the whole hit: '+full);run('activeBuffs={}');
run("wave=3;gold=99999;player.shieldLvl=1;openMerchant()");const off=JSON.parse(run('JSON.stringify(shopOffer)'));ok(!off.buffs.some(k=>run(`!!BUFFS['${k}'].shield`))&&!!run(`!!BUFFS['${off.sp}'].shield`),'shield power-up sold apart from brews: '+off.sp);
for(let i=0;i<8;i++)run("shieldShopItems()[0].ok()&&(gold-=shieldTemperCost(),shieldShopItems()[0].fn())");ok(run('player.shieldLvl')===5,'shield tempers up to level 5 and no further');
run("$('merchant-modal').style.display='none';state='play';enemies.length=0;player.mount=0;player.dashCd=0;player.spinCd=0;player.cast=3;player.castT=0;time=100;player.lastMove='';spawnEnemy('grunt');enemies[0].x=player.x+60;enemies[0].y=player.y;enemies[0].hp=enemies[0].maxHp=99999");
run("triggerDash();time+=0.2;triggerSpin()");ok(run('player.combosDone')>=1,'Dash then Spin fires Whirlwind Rush');
run("time+=0.3;const n0=projectiles.length;globalThis.__n0=n0;triggerCast()");ok(run('projectiles.length-__n0')===3,'Spin then Cast fires a three-bolt Arcane Fan');
run("time+=5;player.lastMove='';const n1=projectiles.length;globalThis.__n1=n1;player.castT=0;player.cast=3;triggerCast()");ok(run('projectiles.length-__n1')===1,'a lone Cast is one bolt');
run("state='play';enemies.length=0;spawnEnemy('grunt');enemies[0].x=player.x+40;enemies[0].y=player.y;enemies[0].hp=enemies[0].maxHp=99999;player.facing=0;player.dashCd=0;player.x-=0;triggerDash()");for(let i=0;i<8;i++)step();ok(run('enemies[0]&&enemies[0].hp<99999'),'Shield Bash hurts a foe in the dash path');
run("pickups=[{x:player.x,y:player.y,type:'potion',bob:0}];player.hp=player.maxHp");step();ok(run("pickups.some(p=>p.type==='potion')"),'potion stays on the ground at full health');
run("player.hp=player.maxHp-60");step();ok(!run("pickups.some(p=>p.type==='potion')"),'potion taken when hurt');
console.log(process.exitCode?'shop: FAILED':'shop: all checks passed');
