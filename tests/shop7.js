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
run('shopVaultOpen=true;renderShop()');
const FIND="const find=(el,k)=>{for(const c of el.children){if(c._key===k)return c;const r=find(c,k);if(r)return r;}return null};";
const tap=k=>run(`(()=>{${FIND}const g=gold;const card=find($('shop-box'),'${k}');if(!card)return 'missing';card.children[0].onclick();return gold<g})()`);
const buy=i=>tap('b'+o.buffs[i]);
ok(buy(0)===true,'first brew/charm bought');ok(buy(1)===false,'second brew/charm refused this visit');
run('closeMerchant()');run('openMerchant()');ok(run('shopOffer.buffBought')===false,'next visit allows another');
// hire the elf swordsman with a fixed contract and watch him fight and leave
run("shopOffer.hires=[{k:'elfblade',fixed:2}];renderShop()");
ok(run("hireWavesFor('elfblade')")===2,'fixed contract cannot be changed');run("hireSel.elfblade=3");ok(run("hireWavesFor('elfblade')")===2,'selector ignored on fixed contract');
run("recruitCompanion('elfblade',{hired:true,name:'Elf Swordsman',wavesLeft:hireWavesFor('elfblade')})");
ok(run("companions[0].type==='elfblade'&&companions[0].fem===false&&companions[0].maxHp>0"),'elf swordsman joins: '+run('companions[0].name'));
run("closeMerchant()");
run("enemies.length=0;waveQueue=[];spawnEnemy('grunt');const e=enemies[0];e.elite=false;e.eAff=null;e.barrier=0;e.x=companions[0].x+40;e.y=companions[0].y;e.hp=e.maxHp=9999");
const hp0=run('enemies[0].hp');for(let i=0;i<120;i++){run('player.hp=player.maxHp;spawnTimer=99');step();}
ok(run('enemies.length&&enemies[0].hp')<hp0,'elf swordsman cuts the enemy');
run('tickWaveTimers()');ok(run('companions.length')===1,'stays after 1 wave');run('tickWaveTimers()');ok(run('companions.length')===0,'leaves after the 2-wave contract');
// supplies
run('player.hp=1;player.maxHp=400;renderShop()');ok(run(`(()=>{${FIND}return find($('shop-box'),'s1')===$('shop-box').children[0]})()`),'counsel recommends the draught to a wounded hero');
tap('s1');ok(run('player.hp')===101,'healing draught heals 25%: '+run('player.hp'));
run('companions.length=0;recruitCompanion("squire");companions[0].down=true;gold=260;renderShop()');
run('player.hp=player.maxHp;renderShop()');ok(run(`(()=>{${FIND}return find($('shop-box'),'s2')===$('shop-box').children[0]})()`),'counsel recommends the field medic when an ally is down (the ware, not true)');
ok(run(`(()=>{const c=$('shop-box').children[0];return !!(c&&c._key==='s2')})()`),'counsel card carries the medic item');
tap('s2');ok(run('gold')===10&&!run('companions[0].down'),'field medic costs 250 gold and revives');
// a light purse: only what you can afford is laid out, the rest is locked in the vault
run('gold=0;player.hp=player.maxHp;companions.length=0;wood=0;openMerchant()');ok(run(`$('shop-box').children.some(c=>c.className==='shop-empty')`),'empty purse: merchant says so');
ok(run(`$('shop-box').children.some(c=>/shop-vault/.test(c.className))`),'empty purse: wares locked in the vault');
run('shopVaultOpen=true;renderShop()');ok(tap('sht')===false,'locked ware refuses to sell');
run("gold=60;shopOffer.hires=[{k:'squire',fixed:0}];hireSel={};renderShop()");ok(run("hireCost('squire')")<=60||run(`(()=>{${FIND}const c=find($('shop-box'),'hsquire');return !c||c.className==='sv-row'})()`),'flexible hire shortens to what the purse covers, or locks: '+run("hireWavesFor('squire')+' waves '+hireCost('squire')"));
run('wave=10;openMerchant()');
// blessings: always two cards, order varies
run('$("merchant-modal").style.display="none"');const firsts=new Set();
for(let i=0;i<40;i++){run('player.evo={};openUpgradeModal()');ok(run("$('card-container').children.length")===2,'');firsts.add(run("$('card-container').children[0].innerHTML"));}
ok(run("(()=>{const p0=player.damage;applyUpgrade('dmg');return player.damage<=Math.round(p0*1.15)})()"),'Sharpened Steel is +15% (was +10%, see docs/POWER_LEDGER.md)');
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
// blocks halve the hit
run("$('merchant-modal').style.display='none';state='play';enemies.length=0;projectiles.length=0;props=[];player.mount=0;player.spinTime=0;player.dashTime=0;player.shieldT=0;player.barrier=0;player.facing=0;player.weapon='sword';player.shieldLvl=5;activeBuffs={};player.armor=0;player.hp=player.maxHp=5000");
let half=0,unb=0;for(let i=0;i<300;i++){run('player.invuln=0');const h=run('player.hp');run('damagePlayer(200,player.x+50,player.y)');const t=h-run('player.hp');if(t<200)half=Math.max(half,t),unb=Math.min(unb||999,t);run('player.hp=5000')}
ok(half>0&&half<=110,'a block takes about half the hit: '+unb+'..'+half+' of 200');
// new shield power-ups
let side=0;run("activeBuffs={aegis:2}");for(let i=0;i<200;i++){run('player.invuln=0');const h=run('player.hp');run('damagePlayer(100,player.x-50,player.y)');if(h-run('player.hp')<100)side++;run('player.hp=5000')}ok(side>30,'Sunward Aegis blocks from behind: '+side);
run("activeBuffs={mend:2};player.hp=1000");let mended=false;for(let i=0;i<60&&!mended;i++){run('player.invuln=0;player.hp=1000');run('damagePlayer(10,player.x+50,player.y)');if(run('player.hp')>1000)mended=true}ok(mended,'Mending Boss heals on a block');
run("state='play';clearTimer=null;hitStop=0;activeBuffs={mirror:2,aegis:2};props=[];player.hp=5000;spawnEnemy('archer');enemies[0].x=player.x+300;enemies[0].y=player.y");let mir=false;for(let i=0;i<80&&!mir;i++){run("player.invuln=0;projectiles.length=0;hitStop=0;shootProjectile('arrow',player.x+15,player.y,Math.PI,10,20,2,6)");step();if(run('projectiles.some(p=>p.friendly)'))mir=true}ok(mir,'Mirror Polish sends a blocked shot back');
run("state='play';clearTimer=null;hitStop=0;enemies.length=0;projectiles.length=0;activeBuffs={quake:2};player.dashCd=0;player.dashTime=0;player.invuln=0;player.facing=0;for(let k=0;k<3;k++){spawnEnemy('grunt');const e=enemies[k];e.elite=false;e.eAff=null;e.barrier=0;e.x=player.x+40+k*40;e.y=player.y+(k?50:0);e.hp=e.maxHp=99999;e.stun=0}triggerDash()");step();ok(run('enemies.filter(e=>e.hp<99999).length')>=2,'Quaking Bash shockwave hurts foes around the first hit');
run("rollShopOffer()");ok(run("!!(shopOffer.sp&&shopOffer.sp2&&shopOffer.sp!==shopOffer.sp2)")&&run("shieldShopItems().length")===3,'two different shield power-ups on offer');
// twin daggers: parry from the flank, riposte crits, Shadow Step
run("enemies.length=0;projectiles.length=0;activeBuffs={};player.weapon='daggers';player.facing=0;player.riposte=0;player.hp=5000");
let flank=0;for(let i=0;i<300;i++){run('player.invuln=0');const h=run('player.hp');run('damagePlayer(100,player.x,player.y+50)');if(h-run('player.hp')<100)flank++;run('player.hp=5000')}ok(flank>40,'vambraces parry from the flank: '+flank);
ok(run('player.riposte>0&&critCh()===1'),'a parry opens a Riposte of certain crits');
run("player.spinTime=0.3;player.riposte=0");let spinP=0;for(let i=0;i<200;i++){run('player.invuln=0');const h=run('player.hp');run('damagePlayer(100,player.x+50,player.y)');if(h-run('player.hp')<100)spinP++;run('player.hp=5000')}ok(spinP>20,'daggers still parry mid-spin: '+spinP);run('player.spinTime=0');
run("state='play';clearTimer=null;hitStop=0;player.riposte=0;player.dashCd=0;player.dashTime=0;player.facing=0;spawnEnemy('grunt');enemies[0].elite=false;enemies[0].eAff=null;enemies[0].barrier=0;enemies[0].x=player.x+40;enemies[0].y=player.y;enemies[0].hp=enemies[0].maxHp=99999;triggerDash()");step();ok(run('enemies[0].hp<99999&&player.riposte>0'),'Shadow Step slashes and opens a Riposte');
run("player.weapon='sword';enemies.length=0;player.riposte=0");
// TNT: close strikes only, and dragon fire lights it
run("props=[{x:player.x+100,y:player.y,type:'tnt',r:22}];player.atkTimer=0;player.atkCooldown=0;checkPropsInRadius(player.x,player.y,player.range+10,true,TNT_TOUCH)");ok(run("props.length===1&&props[0].fuse===undefined"),'TNT at arm\'s length is not set off by a swing');
run("props=[{x:player.x+40,y:player.y,type:'tnt',r:22}];checkPropsInRadius(player.x,player.y,player.range+10,true,TNT_TOUCH)");ok(run("props.length===0"),'TNT right beside the hero goes off');
run("props=[{x:player.x+400,y:player.y,type:'tnt',r:22}];startWave(3);");
run("state='play';clearTimer=null;hitStop=0;enemies.length=0;spawnEnemy('dragon');const d=enemies[0];d.flying=false;d.x=player.x+200;d.y=player.y;d.facing=0;d.aiState='breath_fire';d.aiTimer=1;props=[{x:d.x+200,y:d.y,type:'tnt',r:22}];player.invuln=99");step();
ok(run("props.length===0||props[0].fuse!==undefined"),'dragon breath lights the TNT');
run("state='play';clearTimer=null;hitStop=0;props=[{x:player.x+300,y:player.y+300,type:'tnt',r:22}];projectiles.length=0;shootProjectile('fire',props[0].x-20,props[0].y,0,200,10,2,14)");step();step();ok(run("props.length===0||props[0].fuse!==undefined"),'a dragon fireball lights the TNT');
run("startWave(4);state='play';clearTimer=null;hitStop=0;enemies.length=0;spawnEnemy('grunt');enemies[0].stun=99;props=[{x:enemies[0].x+30,y:enemies[0].y,type:'tnt',r:22}];player.x=enemies[0].x+600;player.y=enemies[0].y");step();ok(run("props.length===0||props[0].fuse!==undefined"),'a foe walking up to TNT lights its fuse');
run("state='play';clearTimer=null;hitStop=0;enemies.length=0;props=[{x:player.x+30,y:player.y,type:'tnt',r:22}]");step();ok(run("props[0]&&props[0].fuse!==undefined"),'the hero walking up to TNT lights a short fuse');
run("state='play';clearTimer=null;hitStop=0;props=[{x:player.x+300,y:player.y,type:'tnt',r:22}]");step();ok(run("props[0].fuse===undefined"),'TNT left alone stays quiet');
// fuses burn at half time; timber sells for real gold and says so
run("props=[{x:5,y:5,type:'tnt',r:22}];lightFuse(props[0],1.1)");ok(Math.abs(run('props[0].fuse')-0.55)<1e-9,'walk-up fuse is halved to 0.55s');run('props=[]');
run("wood=7;gold=100");ok(run("timberShopItems().map(t=>t.earn).join()")==='28,12','timber rows show +28 (all 7) and +12 (half) gold');
run("timberShopItems()[1].fn()");ok(run('gold')===112&&run('wood')===4,'sell half: 3 logs for 12 gold, 4 kept');
run("timberShopItems()[0].fn()");ok(run('gold')===128&&run('wood')===0,'sell all: 4 logs for 16 gold');
run("$('merchant-modal').style.display='none';state='play'");
// provisions: an ember sink for after the Forge is mastered
run("meta.prov={};meta.embers=1000;buyProv(0);buyProv(1);buyProv(2);buyProv(3)");ok(run('meta.embers')===1000-60-90-70-120&&run('Object.keys(meta.prov).length')===4,'all four provisions packed for their ember price');
run("const e0=meta.embers;globalThis.__e0=e0;buyProv(0)");ok(run('meta.embers===__e0'),'a packed provision cannot be bought twice');
run("meta.embers=10;meta.prov={};buyProv(3)");ok(!run('meta.prov.sword')&&run('meta.embers')===10,'cannot pack without enough embers');
run("meta.prov={logs:true,chest:true,brew:true,sword:true}");
run("state='title';startGame()");ok(run('wood')===8&&run('gold')>=200&&run('hasBuff("brew")')&&run("companions.some(c=>/Sworn Sellsword/.test(c.name)&&c.wavesLeft===4)"),'a new hunt starts with the logs, gold, brew and sellsword');
ok(run('Object.keys(meta.prov).length')===0,'provisions are used up by that hunt');
run("restartGame()");ok(run('wood')===0&&!run("companions.some(c=>/Sworn Sellsword/.test(c.name))"),'the next hunt starts without them');
console.log(process.exitCode?'shop: FAILED':'shop: all checks passed');
