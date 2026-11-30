const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');const path=require('node:path');const ctx={module:{exports:{}},console};vm.createContext(ctx);for(let f of ['data.js','engine.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',f),'utf8'),ctx);const E=ctx.module.exports;let tests=0;
function check(name,fn){fn();tests++;console.log('OK',name);}
function battle(m='Tesla'){let s=E.newRun(m,123),b=E.createBattle(s,{type:'combate',l:0});b.enemies=[{...E.entity('Alvo',10000),kind:0,slot:0,step:0,phase:0},{...E.entity('Outro',10000),kind:0,slot:1,step:0,phase:0}];return [s,b];}
(async()=>{
check('126 modelos, IDs únicos, 42 por escola',()=>{assert.equal(E.CARDS.length,126);assert.equal(new Set(E.CARDS.map(c=>c.id)).size,126);for(let m of ['Tesla','Hefesto','Netuno'])assert.equal(E.CARDS.filter(c=>c.mago===m).length,42);});
check('100 mapas têm 20 andares, todas as garantias de rota e saídas válidas de serviços', () => {
  const serviceRooms = ['tesouro', 'descanso', 'loja'];
  for (let seed = 0; seed < 100; seed++) {
    const s = E.newRun('Tesla', seed);
    assert.equal(s.map.length, 20);
    assert.equal(s.map[0].length, 3);
    assert(s.map[0].every(node => node.type === 'combate'));
    let states = s.map[0].map(node => ({ id: node.id, t: false, r: false, e: false }));
    for (let l = 1; l < s.map.length; l++) {
      const next = [];
      for (const path of states) {
        const node = s.map[l - 1].find(item => item.id === path.id);
        assert(node.next.length);
        for (const id of node.next) {
          const destination = s.map[l].find(item => item.id === id);
          assert(destination);
          assert(!(node.type === 'elite' && destination.type === 'elite'));
          if (serviceRooms.includes(node.type))
            assert(['combate', 'elite'].includes(destination.type));
          next.push({
            id,
            t: path.t || destination.type === 'tesouro',
            r: path.r || destination.type === 'descanso',
            e: path.e || destination.type === 'elite',
          });
        }
      }
      states = [...new Map(next.map(state => [JSON.stringify(state), state])).values()];
      assert.equal(new Set(states.map(state => state.id)).size, s.map[l].length);
    }
    assert(states.every(state => state.id === 'boss' && state.t && state.r));
    assert(states.some(state => !state.e));
    assert(!E.enter(s, 'boss'));
  }
});
check('Cada escola começa com cinco cartas e a Vida correspondente', () => {
  for (const [mage, hp] of [['Tesla', 100], ['Hefesto', 90], ['Netuno', 80]]) {
    const s = E.newRun(mage, 1);
    assert.equal(s.max, hp);
    assert.equal(s.hp, hp);
    assert.equal(s.deck.length, 5);
    assert(s.deck.every(card => E.CARDS[card.i].mago === mage && E.CARDS[card.i].raridade === 'inicial'));
    assert.equal(new Set(s.deck.map(card => card.i)).size, 2);
  }
});
check('Elixir reinicia para 3 a partir de 0, 2 e 4',()=>{for(let n of [0,2,4]){let [s,b]=battle();b.energy=n;E.endTurn(s,b);assert.equal(b.energy,3);}});
check('Dano combinado 15; barreira 6; perda de vida 9',()=>{let [s,b]=battle();let a=b.p,t=b.enemies[0];a.strength=2;a.weak=1;t.vulnerable=2;t.barrier=6;assert.equal(E.damageValue(a,t,12),15);assert.equal(E.hit(s,b,a,t,12),9);assert.equal(t.barrier,0);});
check('Chama causa 2 de dano por carga, decai uma vez e inimigo derrotado não age', () => {
  const [s, b] = battle('Netuno');
  const target = b.enemies[0];
  target.flame = 5;
  assert.equal(E.flameDamage(2), 4);
  assert.equal(E.flameDamage(5), 10);
  E.burn(s, b, target);
  assert.equal(target.hp, 9990);
  E.decay(s, b, target, true);
  assert.equal(target.flame, 4);
  target.flame = 2;
  E.burn(s, b, target);
  assert.equal(target.hp, 9986);
  E.decay(s, b, target, true);
  assert.equal(target.flame, 1);
  b.p.flame = 5;
  const hp = b.p.hp;
  E.burn(s, b, b.p);
  assert.equal(b.p.hp, hp - 10);
  target.hp = 4;
  target.flame = 2;
  b.enemies[1].step = 1;
  b.p.flame = 0;
  E.endTurn(s, b);
  assert.equal(target.hp, 0);
  assert.equal(b.p.hp, hp - 10);
});
check('Loja com dez ofertas, aprimoramento e remoções pagas preservam um deck jogável', () => {
  const s = E.newRun('Tesla', 1);
  s.map[0][0].type = 'loja';
  assert(E.enter(s, s.map[0][0].id));
  assert.equal(s.room.offers.length, 10);
  assert(!E.buy(s, 0));
  assert(!E.removeCard(s, s.deck[0].uid));
  s.gold = 1000;
  const price = s.room.offers[0].price;
  assert(E.buy(s, 0));
  assert.equal(s.gold, 1000 - price);
  assert(!E.buy(s, 0));
  assert(E.upgrade(s, s.deck[0].uid));
  assert(!E.upgrade(s, s.deck[0].uid));
  let balance = s.gold;
  assert(!E.removeCard(s, -1));
  assert.equal(s.gold, balance);
  const count = s.deck.length;
  for (let i = 0; i < count - 1; i++) {
    const uid = s.deck[0].uid;
    assert(E.removeCard(s, uid));
    assert(!s.deck.some(card => card.uid === uid));
    balance -= 20;
    assert.equal(s.gold, balance);
  }
  assert(!E.removeCard(s, s.deck[0].uid));
  assert.equal(s.gold, balance);
  assert(E.finishRoom(s));
  s.room = { type: 'descanso' };
  s.hp = 1;
  assert(E.rest(s));
  assert.equal(s.hp, s.max);
});
check('Tesouro de dez cartas distintas salva escolhas e só concede ao confirmar', () => {
  const s = E.newRun('Tesla', 1);
  s.map[0][0].type = 'tesouro';
  assert(E.enter(s, s.map[0][0].id));
  assert.equal(new Set(s.room.offers.map(offer => offer.i)).size, 10);
  const count = s.deck.length;
  assert(E.treasure(s, 0));
  assert(E.treasure(s, 1));
  assert(!E.treasure(s, 2));
  assert(!E.treasure(s, -1));
  assert.equal(s.deck.length, count);
  const resumed = JSON.parse(JSON.stringify(s));
  assert.deepEqual(resumed.room.selected, [0, 1]);
  assert(E.treasure(resumed, 0));
  assert(E.treasure(resumed, 2));
  const expected = [resumed.room.offers[1].i, resumed.room.offers[2].i];
  assert(E.finishTreasure(resumed));
  assert.deepEqual(resumed.deck.slice(count).map(card => card.i), expected);
  assert(!E.finishTreasure(resumed));
  s.room = { type: 'tesouro', offers: E.offers(s, 3, 'tesouro') };
  assert(E.treasure(s, 0));
  assert(E.treasure(s, 0));
  assert(E.finishTreasure(s));
  assert.equal(s.deck.length, count);
});
check('Ouro da vitória é dobrado por inimigo e só pode ser recebido uma vez', () => {
  for (const [type, count, bounds] of [['combate', 3, [20, 30]], ['elite', 1, [45, 60]]]) {
    const [s, b] = battle();
    b.enemies = Array.from({ length: count }, () => E.entity('Derrotado', 0));
    b.result = 'win';
    s.room = { type, battle: b };
    let seed = s.seed;
    let expected = 0;
    for (let i = 0; i < count; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      expected += 2 * (bounds[0] + Math.floor(seed / 4294967296 * (bounds[1] - bounds[0] + 1)));
    }
    assert.equal(E.settle(s).reward, expected);
    assert.equal(s.gold, expected);
    assert.equal(s.seed, seed);
    assert.equal(E.settle(s), null);
    assert.equal(s.gold, expected);
  }
  for (const [type, outcome] of [['combate', 'loss'], ['boss', 'win']]) {
    const [s, b] = battle();
    s.room = { type, battle: b };
    b.result = outcome;
    assert.equal(E.settle(s).result, outcome);
    assert.equal(s.gold, 0);
  }
});
check('Progressão de magos',()=>{assert.equal(E.progression(1,'Tesla',false),1);assert.equal(E.progression(1,'Tesla',true),2);assert.equal(E.progression(2,'Hefesto',true),3);assert.equal(E.progression(3,'Tesla',true),3);});
for(let i=0;i<126;i++)for(let level of [0,1]){let d=E.CARDS[i];let [s,b]=battle(d.mago);let c=E.inst(s,i,level);b.hand=[c,E.inst(s,0),E.inst(s,0)];b.discard=[E.inst(s,0)];b.exhaust=[E.inst(s,0)];b.energy=10;b.p.barrier=20;b.p.strength=3;b.enemies[0].flame=5;b.enemies[0].vulnerable=2;b.enemies[0].weak=1;b.skills=2;assert(await E.play(s,b,c,b.enemies[0]),`${d.nome} ${level}`);assert(!b.hand.includes(c),d.nome);assert(Number.isFinite(b.p.hp));for(let x of b.enemies)assert(Number.isFinite(x.hp));tests++;}
console.log('OK execução sem exceções de 252 versões de cartas (teste de fumaça; não prova cada efeito).');
let [s,b]=battle();b.energy=0;let c=E.inst(s,2);b.hand=[c];assert(await E.play(s,b,c,b.enemies[0]));assert.equal(b.discard.length,2);assert.equal(b.energy,0);tests++;[s,b]=battle();b.energy=3;c=E.inst(s,24);b.hand=[c];await E.play(s,b,c,b.enemies[0]);assert.equal(b.energy,0);assert.equal(b.enemies[0].hp,9970);tests++;[s,b]=battle();c=E.inst(s,22,4);b.hand=[c];await E.play(s,b,c,b.enemies[0]);assert.equal(b.enemies[0].hp,9932);tests++;
console.log('OK custo zero, X, cópias e Raio Incandescente nível 4.');console.log(`${tests} verificações concluídas.`);
// Run simulations using a simple heuristic, not a proof of balance.
for(let mage of ['Tesla','Hefesto','Netuno']){let s=E.newRun(mage,12345);let turns=0;while(!s.outcome&&s.path.length<s.map.length){let ids=E.available(s),n=s.map.flat().filter(x=>ids.includes(x.id)).sort((a,b)=>({descanso:0,tesouro:1,loja:2,combate:3,elite:4,boss:5}[a.type]-({descanso:0,tesouro:1,loja:2,combate:3,elite:4,boss:5}[b.type])))[0];E.enter(s,n.id);if(n.type==='descanso'){E.rest(s);continue;}if(n.type==='tesouro'){E.treasure(s,0);E.treasure(s,1);E.finishTreasure(s);continue;}if(n.type==='loja'){for(let j=0;j<s.room.offers.length;j++)E.buy(s,j);if(s.gold>=50)E.upgrade(s,s.deck.find(c=>!c.level)?.uid);E.finishRoom(s);continue;}let b=s.room.battle;for(let t=0;t<160&&!b.result;t++){turns++;for(let q=0;q<25&&!b.result;q++){let target=E.alive(b).sort((a,c)=>a.hp-c.hp)[0];let hand=b.hand.filter(c=>E.canPlay(b,c)).sort((a,c)=>{let score=x=>{let d=E.CARDS[x.i];if(x.i===1)return target.vulnerable?1:20;if(x.i===43)return 18;if(x.i===85)return 20;if(x.i===84)return b.p.barrier<8?8:0;return d.type==='Poder'?40:d.type==='Ataque'?15:5;};return score(c)-score(a);});if(!hand.length)break;await E.play(s,b,hand[0],target);}if(!b.result)E.endTurn(s,b);}if(!b.result){console.log('SIM',mage,'limite de turnos',s.path.length);break;}E.settle(s);if(!s.outcome)E.finishRoom(s);}console.log('SIM',mage,s.outcome||'inconclusiva','salas resolvidas',s.path.length,'turnos',turns,'vida',s.hp);}
})().catch(e=>{console.error(e);process.exitCode=1});
