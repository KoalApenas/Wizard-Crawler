const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');const ctx={module:{exports:{}},console};vm.createContext(ctx);for(let f of ['data.js','engine.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',f),'utf8'),ctx);const E=ctx.module.exports;let checks=0;
const eq=(a,b)=>assert.equal(a,b);
function setup(i,level=0){let s=E.newRun(E.CARDS[i].mago,123),b=E.createBattle(s,{type:'combate',l:0});b.enemies=[{...E.entity('Alvo',10000),kind:0,slot:0,step:0,phase:0},{...E.entity('Outro',10000),kind:0,slot:1,step:0,phase:0}];let c=E.inst(s,i,level);b.hand=[c,E.inst(s,0),E.inst(s,0)];b.energy=10;return {s,b,c};}
(async()=>{
let {s,b,c}=setup(0);let a=b.enemies[0],z=b.enemies[1];z.vulnerable=2;z.barrier=5;eq((await E.previewDamage(s,b,c,a)).total,12);let p=await E.previewDamage(s,b,c,z);eq(p.total,18);eq(p.blocked,5);eq(p.life,13);b.p.strength=2;b.p.permanentStrength=3;b.p.weak=1;eq((await E.previewDamage(s,b,c,a)).total,12);eq((await E.previewDamage(s,b,c,z)).total,19);checks++;
({s,b,c}=setup(12));b.enemies[0].barrier=15;let p2=await E.previewDamage(s,b,c,b.enemies[0]);eq(p2.total,20);eq(p2.blocked,15);eq(p2.life,5);eq(p2.hits.length,2);checks++;
({s,b,c}=setup(24,1));b.energy=3;eq((await E.previewDamage(s,b,c,b.enemies[1])).total,48);b.energy=0;eq((await E.previewDamage(s,b,c,b.enemies[1])).total,0);checks++;
({s,b,c}=setup(10));b.enemies[1].vulnerable=1;let pr=await E.previewDamage(s,b,c,b.enemies[0]);eq(pr.random,true);eq(pr.min,6);eq(pr.max,9);eq(pr.count,3);checks++;
({s,b,c}=setup(7));b.p.strength=3;eq((await E.previewDamage(s,b,c,b.enemies[0])).total,46);checks++;
({s,b,c}=setup(55));b.enemies[1].flame=1;eq((await E.previewDamage(s,b,c,b.enemies[0])).total,5);eq((await E.previewDamage(s,b,c,b.enemies[1])).total,10);checks++;
({s,b,c}=setup(21));c.uses=2;eq((await E.previewDamage(s,b,c,b.enemies[0])).total,36);checks++;
({s,b,c}=setup(3));b.p.barrier=12;eq((await E.previewDamage(s,b,c,b.enemies[0])).total,24);checks++;
({s,b,c}=setup(19));b.p.hp=2;eq((await E.previewDamage(s,b,c,b.enemies[0])).total,0);checks++;
({s,b,c}=setup(1));let order=[];const off=E.observeCombat(b,(event,state)=>{order.push([event.type,state.enemies[0].hp,state.enemies[0].vulnerable]);});await E.play(s,b,c,b.enemies[0]);off();let damage=order.findIndex(x=>x[0]==='damage'),vuln=order.findIndex(x=>x[2]===2);assert(damage>=0&&vuln>damage);checks++;
{
  const { s, b, c } = setup(85);
  const target = b.enemies[0];
  b.p.strength = 3;
  b.p.weak = 1;
  target.vulnerable = 1;
  target.barrier = 4;
  const forecast = await E.previewDamage(s, b, c, target);
  eq(forecast.total, 11);
  eq(forecast.blocked, 4);
  eq(forecast.life, 7);
  assert(await E.play(s, b, c, target));
  eq(target.hp, 9993);
  checks++;
}
{
  const { s, b, c } = setup(88);
  const forecast = await E.previewDamage(s, b, c, b.enemies[1]);
  eq(forecast.all, true);
  eq(forecast.total, 4);
  assert(await E.play(s, b, c, null));
  for (const enemy of b.enemies) eq(enemy.hp, 9996);
  checks++;
}
{
  const { s, b, c } = setup(125);
  b.p.barrier = 20;
  const target = b.enemies[0];
  eq((await E.previewDamage(s, b, c, target)).total, 12);
  assert(await E.play(s, b, c, target));
  eq(target.hp, 9988);
  checks++;
}
{
  const { s, b, c } = setup(111);
  const target = b.enemies[0];
  target.barrier = 3;
  eq((await E.previewDamage(s, b, c, target)).life, 6);
  assert(await E.play(s, b, c, target));
  eq(b.p.barrier, 3);
  checks++;
}
{
  const { s, b, c } = setup(108);
  b.powers = [E.inst(s, 122)];
  b.p.permanentThorns = 3;
  assert(await E.play(s, b, c, null));
  for (const enemy of b.enemies) eq(enemy.hp, 9993);
  E.hit(s, b, b.enemies[0], b.p, 11);
  eq(b.enemies[0].hp, 9990);
  eq(b.p.hp, 79);
  checks++;
}
// Every deterministic attack, both upgrades, each of two targets, three different states.
let compares=0;
for(let d of E.CARDS.filter(x=>x.type==='Ataque'&&x.index!==10))for(let level of [0,1])for(let target of [0,1])for(let scenario of [0,1,2]){let {s,b,c}=setup(d.index,level);b.p.strength=scenario*2;b.p.permanentStrength=scenario===2?3:0;b.p.weak=scenario===2?1:0;b.p.barrier=5+scenario*9;b.enemies[0].vulnerable=scenario;b.enemies[0].barrier=scenario*7;b.enemies[1].flame=scenario*5;b.enemies[1].thorns=scenario===2?4:0;c.uses=scenario;b.energy=4;let old=JSON.stringify({s,b});let forecast=await E.previewDamage(s,b,c,b.enemies[target]);eq(JSON.stringify({s,b}),old);let real=[];let unwatch=E.observeCombat(b,event=>{if(event.type==='damage'&&event.source==='player'&&event.attack&&event.target===String(target))real.push(event);});assert(await E.play(s,b,c,b.enemies[target]),`${d.nome}`);unwatch();eq(forecast.total,real.reduce((n,e)=>n+e.damage,0));eq(forecast.life,real.reduce((n,e)=>n+e.loss,0));eq(forecast.blocked,real.reduce((n,e)=>n+e.blocked,0));compares++;}
console.log(`OK ${checks} casos específicos e ${compares} comparações de previsão/ataque real; estado, Elixir e RNG preservados nas prévias.`);
})().catch(e=>{console.error(e);process.exitCode=1});
