/* Wizard Crawler — deterministic rules. Catalog index is stable, instance uid is distinct. */
const ATTACKS = new Set([
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 16, 17, 18, 19, 20, 21, 22, 23, 24,
  35, 36, 37, 42, 44, 46, 48, 50, 55, 62, 68, 85, 88, 91, 93, 97, 106, 111, 125,
]);
const POWERS = new Set([
  32, 33, 34, 41, 49, 60, 61, 64, 65, 66, 70, 74, 76, 77, 78, 80, 82, 102, 103,
  104, 114, 117, 119, 120, 122,
]);
const TARGETS = new Set([
  0, 1, 2, 3, 4, 6, 7, 8, 9, 12, 16, 17, 18, 19, 20, 21, 22, 23, 27, 31, 35, 36,
  42, 43, 44, 45, 46, 48, 51, 55, 57, 58, 62, 63, 67, 68, 69, 72, 73, 75, 85,
  91, 92, 93, 97, 105, 106, 111, 125,
]);
const EXHAUST = new Set([
  15, 20, 26, 27, 29, 30, 36, 37, 38, 40, 58, 71, 72, 73, 79, 83, 115, 118, 121,
]);
CARDS.forEach((c, i) =>
  Object.assign(c, {
    index: i,
    type: ATTACKS.has(i) ? 'Ataque' : POWERS.has(i) ? 'Poder' : 'Habilidade',
    target: TARGETS.has(i),
  })
);
const WIZARDS = {
  Tesla: { title: 'Mago de Energia', color: '#19B7D4', icon: 'zap' },
  Hefesto: { title: 'Mago de Fogo', color: '#D78B3E', icon: 'flame' },
  Netuno: { title: 'Mago de Água', color: '#4FBAB5', icon: 'shield' },
};
const BEASTS = [
  [
    'Sentinela de Cinza',
    35,
    [
      ['attack', 8],
      ['barrier', 8],
      ['attack', 12],
    ],
  ],
  [
    'Rastejante Rúnico',
    24,
    [
      ['attack', 5, 2],
      ['weak', 1],
      ['attack', 8],
    ],
  ],
  [
    'Acólito do Vazio',
    42,
    [
      ['strength', 2],
      ['attack', 10],
      ['attack', 7, 2],
    ],
  ],
  [
    'Carapaça de Sal',
    50,
    [
      ['barrier', 12],
      ['attack', 14],
      ['thorns', 3],
    ],
  ],
  [
    'Tecelã de Brasas',
    38,
    [
      ['flame', 2],
      ['attack', 9],
      ['vulnerable', 1],
    ],
  ],
  [
    'Guardião do Selo',
    120,
    [
      ['barrier', 18],
      ['attack', 16],
      ['vulnerable', 2],
      ['attack', 22],
    ],
  ],
  [
    'Carrasco de Obsidiana',
    140,
    [
      ['strength', 3],
      ['attack', 8, 2],
      ['attack', 18],
      ['barrier', 12],
    ],
  ],
  [
    'Arquimago do Eclipse',
    270,
    [
      ['attack', 16],
      ['barrier', 20],
      ['weak', 2],
      ['attack', 10, 2],
    ],
    [
      ['strength', 3],
      ['attack', 20],
      ['flame', 2],
      ['attack', 12, 2],
    ],
  ],
];
const NAMES = {
  attack: 'Ataque',
  barrier: 'Barreira',
  strength: 'Força',
  thorns: 'Espinhos',
  flame: 'Chama',
  vulnerable: 'Vulnerável',
  weak: 'Fraqueza',
};
const RULES = {
  barrier: 'Absorve dano antes da Vida. Dura até seu próximo turno.',
  strength: 'Cada carga acrescenta 1 ao dano de cada golpe de Ataque.',
  thorns: 'Reflete dano por golpe recebido, mesmo bloqueado.',
  flame: 'Causa 2 de dano por carga no início do turno. Perde 1 carga no fim.',
  vulnerable: 'Recebe 50% mais dano de Ataques.',
  weak: 'Causa 25% menos dano de Ataques.',
};
const clone = (x) => JSON.parse(JSON.stringify(x));
function rng(s) {
  s.seed = (Math.imul(1664525, s.seed) + 1013904223) >>> 0;
  return s.seed / 4294967296;
}
function pick(s, a) {
  return a.length ? a[Math.floor(rng(s) * a.length)] : null;
}
function int(s, a, b) {
  return a + Math.floor(rng(s) * (b - a + 1));
}
function shuffle(s, a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = int(s, 0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function weighted(s, keys, weights) {
  let r = rng(s) * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < keys.length; i++) {
    r -= weights[i];
    if (r < 0) return keys[i];
  }
  return keys.at(-1);
}
function inst(s, i, level = 0) {
  return { uid: ++s.uid, i, level, uses: 0, retained: 0, free: false };
}
function entity(name, hp) {
  return {
    name,
    hp,
    max: hp,
    barrier: 0,
    strength: 0,
    permanentStrength: 0,
    thorns: 0,
    permanentThorns: 0,
    flame: 0,
    vulnerable: 0,
    weak: 0,
    inertia: 0,
  };
}
const isServiceRoom = (type) => ['tesouro', 'descanso', 'loja'].includes(type);

function createMap(s) {
  const layers = [];
  const cfg = CONFIG.mapa;
  const reserved = new Map([
    [int(s, 1, 6), 'tesouro'],
    [int(s, 8, 15), 'descanso'],
  ]);
  for (let l = 0; l < cfg.camadas_antes_boss; l++) {
    const count = l === 0 ? cfg.primeira_camada : int(s, ...cfg.nos_por_camada);
    const layer = [];
    for (let n = 0; n < count; n++) {
      let type =
        l === 0
          ? 'combate'
          : reserved.get(l) ??
            weighted(s, Object.keys(cfg.pesos), Object.values(cfg.pesos));
      if ((l < 4 || n === 0) && type === 'elite') type = 'combate';
      layer.push({ id: `${l}-${n}`, l, n, type, next: [] });
    }
    layers.push(layer);
  }
  layers.push([{ id: 'boss', l: layers.length, n: 0, type: 'boss', next: [] }]);
  for (let l = 0; l < layers.length - 1; l++) {
    let a = layers[l],
      b = layers[l + 1];
    for (let n of a) {
      let k = Math.round((n.n * (b.length - 1)) / Math.max(1, a.length - 1));
      let dest = [b[k]];
      if (b.length > 1) {
        let j =
          k === 0
            ? 1
            : k === b.length - 1
              ? k - 1
              : k + (rng(s) < 0.5 ? -1 : 1);
        dest.push(b[j]);
      }
      n.next = [...new Set(dest.map((x) => x.id))];
    }
    for (let x of b)
      if (!a.some((n) => n.next.includes(x.id))) pick(s, a).next.push(x.id);
    if (!a[0].next.includes(b[0].id)) a[0].next.push(b[0].id);
    for (const node of a) {
      const destinations = b.filter((room) => node.next.includes(room.id));
      // Keep the guaranteed service floors and the boss. On other floors, a
      // service room that follows another service room becomes a combat room.
      if (isServiceRoom(node.type)) {
        if (reserved.has(l + 1) || b[0].type === 'boss') node.type = 'combate';
        else {
          for (const room of destinations)
            if (isServiceRoom(room.type)) room.type = 'combate';
        }
      }
      if (node.type === 'elite') {
        for (const room of destinations)
          if (room.type === 'elite') room.type = 'combate';
      }
    }
  }
  return layers;
}
function newRun(mage, seed = Date.now() >>> 0) {
  let s = {
    mage,
    seed: seed >>> 0,
    initialSeed: seed >>> 0,
    uid: 0,
    gold: CONFIG.ouro_inicial,
    deck: [],
    path: [],
    current: null,
    room: null,
    outcome: null,
  };
  let m = CONFIG.magos[mage];
  s.hp = s.max = m.vida;
  for (let [name, n] of Object.entries(m.deck)) {
    const i = CARDS.findIndex((c) => c.mago === mage && c.nome === name);
    for (let k = 0; k < n; k++) s.deck.push(inst(s, i));
  }
  s.map = createMap(s);
  return s;
}
function available(s) {
  if (s.outcome || s.room) return [];
  if (!s.path.length) return s.map[0].map((x) => x.id);
  return s.map.flat().find((x) => x.id === s.path.at(-1)).next;
}
function offers(s, n, kind) {
  let pool = CARDS.filter((c) => c.mago === s.mage && c.raridade !== 'inicial');
  let result = [];
  for (let j = 0; j < n; j++) {
    let rar = weighted(
      s,
      CONFIG.ordem_pesos,
      kind === 'loja' ? CONFIG.pesos_loja : CONFIG.pesos_tesouro
    );
    let c =
      pick(
        s,
        pool.filter((c) => c.raridade === rar)
      ) || pick(s, pool);
    result.push({ i: c.index, price: CONFIG.precos[c.raridade], sold: false });
    if (kind === 'tesouro') pool = pool.filter((x) => x !== c);
  }
  return result;
}
function enter(s, id) {
  if (!available(s).includes(id)) return false;
  const n = s.map.flat().find((x) => x.id === id);
  s.current = id;
  s.room = { type: n.type };
  if (n.type === 'loja')
    s.room.offers = offers(s, CONFIG.ofertas_loja, n.type);
  if (n.type === 'tesouro') {
    s.room.offers = offers(s, CONFIG.ofertas_tesouro, n.type);
    s.room.selected = [];
  }
  if (['combate', 'elite', 'boss'].includes(n.type))
    s.room.battle = createBattle(s, n);
  return true;
}
function finishRoom(s) {
  if (!s.room) return false;
  s.path.push(s.current);
  s.current = null;
  s.room = null;
  return true;
}
function buy(s, j) {
  let o = s.room?.offers?.[j];
  if (s.room?.type !== 'loja' || !o || o.sold || s.gold < o.price) return false;
  s.gold -= o.price;
  o.sold = true;
  s.deck.push(inst(s, o.i));
  return true;
}
function upgrade(s, uid) {
  let c = s.deck.find((x) => x.uid === uid);
  if (
    s.room?.type !== 'loja' ||
    !c ||
    s.gold < CONFIG.precos.aprimoramento ||
    (c.level && c.i !== 22)
  )
    return false;
  s.gold -= CONFIG.precos.aprimoramento;
  c.level++;
  return true;
}
function removeCard(s, uid) {
  if (
    s.room?.type !== 'loja' ||
    s.deck.length < 2 ||
    s.gold < CONFIG.precos.remocao
  )
    return false;
  const index = s.deck.findIndex((card) => card.uid === uid);
  if (index < 0) return false;
  s.deck.splice(index, 1);
  s.gold -= CONFIG.precos.remocao;
  return true;
}
function treasure(s, j) {
  if (s.room?.type !== 'tesouro') return false;
  if (!Number.isInteger(j) || !s.room.offers[j]) return false;
  const selected = s.room.selected ??= [];
  const previous = selected.indexOf(j);
  if (previous >= 0) selected.splice(previous, 1);
  else {
    if (selected.length >= CONFIG.escolhas_tesouro) return false;
    selected.push(j);
  }
  return true;
}
function finishTreasure(s) {
  if (s.room?.type !== 'tesouro') return false;
  const selected = s.room.selected ?? [];
  if (!selected.length && !CONFIG.recusar_tesouro) return false;
  for (const j of selected) s.deck.push(inst(s, s.room.offers[j].i));
  return finishRoom(s);
}
function rest(s) {
  if (s.room?.type !== 'descanso') return false;
  s.hp = s.max;
  return finishRoom(s);
}
function progression(unlocked, mage, win) {
  return win && mage === 'Tesla'
    ? Math.max(unlocked, 2)
    : win && mage === 'Hefesto'
      ? Math.max(unlocked, 3)
      : unlocked;
}
function createBattle(s, node) {
  const progress = node.l / (s.map.length - 1);
  let ids =
    node.type === 'boss'
      ? [7]
      : node.type === 'elite'
        ? [int(s, 5, 6)]
        : progress < 1 / 3
          ? pick(s, [[0], [1, 1], [0], [1]])
          : progress < 2 / 3
            ? pick(s, [[2, 0], [0, 1], [2], [1, 1]])
            : pick(s, [[3, 4], [1, 1, 1], [2, 4], [3]]);
  let b = {
    p: entity(s.mage, s.max),
    enemies: ids.map((i, k) => ({
      ...entity(BEASTS[i][0], BEASTS[i][1]),
      kind: i,
      slot: k,
      step: 0,
      phase: 0,
    })),
    draw: shuffle(
      s,
      s.deck.map((c) => ({ ...c, uses: 0, retained: 0, free: false }))
    ),
    hand: [],
    discard: [],
    exhaust: [],
    powers: [],
    turn: 0,
    energy: 0,
    losses: 0,
    played: 0,
    skills: 0,
    temporaryStrength: 0,
    heat: 0,
    echo: 0,
    cap: 0,
    firstBarrier: false,
    leviathan: false,
    throne: false,
    log: [],
    result: null,
  };
  b.p.hp = s.hp;
  startTurn(s, b);
  return b;
}
const alive = (b) => b.enemies.filter((e) => e.hp > 0);
// Optional observation channel: no timers, RNG, or serialized fields in the rules engine.
const combatObservers = new WeakMap();
function observeCombat(b, fn) {
  combatObservers.set(b, fn);
  return () => combatObservers.delete(b);
}
function entityKey(b, e) {
  return e === b.p || e.slot === undefined ? 'player' : String(e.slot);
}
function combatSnapshot(b) {
  return {
    p: { ...b.p },
    enemies: b.enemies.map((e) => ({ ...e })),
    powers: b.powers.map((x) => ({ ...x })),
    turn: b.turn,
    energy: b.energy,
    heat: b.heat,
    echo: b.echo,
    cap: b.cap,
    log: b.log.slice(-12),
  };
}
function combatEvent(b, type, details = {}) {
  const fn = combatObservers.get(b);
  if (fn) fn({ type, ...details }, b);
}
function combatChange(b) {
  combatEvent(b, 'change');
}

function log(b, t) {
  b.log.push(t);
  if (b.log.length > 100) b.log.shift();
}
const strength = (e) => e.strength + e.permanentStrength,
  thorns = (e) => e.thorns + e.permanentThorns;
function power(b, i) {
  return b.powers.filter((c) => c.i === i);
}
function sumPower(b, i, a, c) {
  return power(b, i).reduce((n, x) => n + (x.level ? c : a), 0);
}
function intention(e) {
  const arr = BEASTS[e.kind][e.phase ? 3 : 2];
  return arr[e.step % arr.length];
}
function cardDamageMultiplier(mage) {
  return CONFIG.magos[mage]?.multiplicador_dano ?? 1;
}
function damageValue(from, to, n, noStrength = false, multiplier = 1) {
  return Math.max(
    0,
    Math.floor(
      (n + (noStrength ? 0 : strength(from))) *
        (from.weak ? 0.75 : 1) *
        (to.vulnerable ? 1.5 : 1) *
        multiplier
    )
  );
}
function check(b) {
  if (b.p.hp <= 0) b.result = 'loss';
  else if (!alive(b).length) b.result = 'win';
  return b.result;
}
function hpLoss(s, b, e, n, byCard = false, impact = null) {
  if (e.hp <= 0 || n <= 0) {
    if (impact)
      combatEvent(b, 'damage', { ...impact, target: entityKey(b, e), loss: 0 });
    return 0;
  }
  let old = e.hp;
  e.hp = Math.max(0, e.hp - n);
  let loss = old - e.hp;
  if (e === b.p) {
    b.losses++;
    if (byCard) e.strength += sumPower(b, 34, 1, 2);
  }
  log(b, `${e.name} perde ${loss} de Vida.`);
  if (e.kind === 7 && !e.phase && e.hp <= e.max / 2 && e.hp > 0) {
    e.phase = 1;
    e.step = 0;
    log(b, 'O Arquimago entra na segunda fase.');
  }
  combatEvent(b, 'damage', {
    ...(impact || { source: null, damage: n, blocked: 0, attack: false }),
    target: entityKey(b, e),
    loss,
  });
  if (!e.hp && e !== b.p) {
    log(b, `${e.name} foi derrotado.`);
    if (e.flame)
      for (let c of power(b, 82)) {
        for (let x of alive(b))
          applyFlame(s, b, x, c.level ? e.flame : Math.ceil(e.flame / 2));
        draw(s, b, c.level ? 2 : 1);
      }
  }
  return loss;
}
function hit(
  s,
  b,
  from,
  to,
  n,
  attack = true,
  noStrength = false,
  byCard = false,
  bypass = false
) {
  if (!to || to.hp <= 0 || from.hp <= 0) return 0;
  const multiplier = byCard && from === b.p ? cardDamageMultiplier(s.mage) : 1;
  let d = attack
    ? damageValue(from, to, n, noStrength, multiplier)
    : Math.max(0, Math.floor(n * multiplier));
  let blocked = bypass ? 0 : Math.min(to.barrier, d);
  to.barrier -= blocked;
  log(
    b,
    `${from.name}: ${d} de dano${blocked ? ` (${blocked} bloqueado)` : ''} a ${to.name}.`
  );
  if (attack && to === b.p && blocked && !b.throne && power(b, 120).length) {
    b.throne = true;
    b.p.permanentThorns += sumPower(b, 120, 3, 4);
  }
  let reflected = attack ? thorns(to) : 0;
  let dealt = hpLoss(s, b, to, d - blocked, byCard, {
    source: entityKey(b, from),
    damage: d,
    blocked,
    attack,
  });
  if (reflected && from.hp > 0)
    hit(s, b, to.hp > 0 ? to : { ...to, hp: 1 }, from, reflected, false);
  return dealt;
}
function heal(b, n) {
  b.p.hp = Math.min(b.p.max, b.p.hp + n);
  combatChange(b);
}
function addHand(b, c) {
  if (b.hand.length < CONFIG.limite_mao) b.hand.push(c);
  else b.discard.push(c);
}
function pullTop(s, b) {
  if (!b.draw.length && b.discard.length) {
    b.draw = shuffle(s, b.discard.splice(0));
  }
  return b.draw.pop();
}
function draw(s, b, n) {
  for (let j = 0; j < n; j++) {
    if (b.hand.length >= CONFIG.limite_mao) break;
    let c = pullTop(s, b);
    if (!c) break;
    b.hand.push(c);
  }
}
function remove(a, c) {
  let i = a.indexOf(c);
  if (i >= 0) a.splice(i, 1);
}
function exhaust(s, b, c) {
  b.exhaust.push(c);
  log(b, `${CARDS[c.i].nome} foi exaurida.`);
  let e = pick(s, alive(b));
  if (e) applyFlame(s, b, e, sumPower(b, 74, 1, 2));
}
function applyFlame(s, b, e, n, ctx = null) {
  if (!e || e.hp <= 0 || n <= 0) return;
  let bonus = 0;
  if (ctx && e.flame && !ctx.cinder) {
    bonus = sumPower(b, 65, 1, 2);
    if (bonus) ctx.cinder = true;
  }
  if (ctx && b.echo > 0 && !ctx.echoUsed) {
    b.echo--;
    ctx.echoUsed = true;
  }
  e.flame += n * (ctx?.echoUsed ? 2 : 1) + bonus;
  combatChange(b);
}
function applyWeak(s, b, e, n, ctx = null) {
  if (!e || e.hp <= 0) return;
  e.weak += n;
  combatChange(b);
  if (ctx) {
    let amount = power(b, 117).reduce(
      (t, c) => t + (c.level ? 5 : ctx.weakUsed ? 0 : 3),
      0
    );
    ctx.weakUsed = true;
    if (amount) barrier(s, b, amount, ctx);
  }
}
function barrier(s, b, n, ctx = null) {
  if (n <= 0) return;
  if (ctx && !b.firstBarrier) {
    b.firstBarrier = true;
    n += sumPower(b, 103, 3, 5);
  }
  b.p.barrier += n;
  combatChange(b);
  if (n >= 10 && !b.leviathan && power(b, 122).length) {
    b.leviathan = true;
    let dmg = sumPower(b, 122, 5, 7);
    for (let e of alive(b)) hit(s, b, b.p, e, dmg, false, false, true);
  }
}
function flameDamage(stacks) {
  return CONFIG.multiplicador_chama * stacks;
}
function burn(s, b, e) {
  if (e.flame <= 0 || e.hp <= 0) return false;
  const n = flameDamage(e.flame);
  log(b, `${e.name}: Chama causa ${n}.`);
  hit(s, b, e, e, n, false, false, false, CONFIG.chama_ignora_barreira);
  if (e !== b.p) {
    for (let c of power(b, 78)) {
      let t = pick(
        s,
        alive(b).filter((x) => x !== e)
      );
      applyFlame(s, b, t, c.level ? 2 : 1);
    }
  }
  return true;
}
function decay(s, b, e, burned) {
  e.strength = Math.max(0, e.strength - 1);
  e.thorns = Math.max(0, e.thorns - 1);
  e.weak = Math.max(0, e.weak - 1);
  e.vulnerable = Math.max(0, e.vulnerable - 1);
  if (burned && e.flame) {
    if (e.inertia) e.inertia--;
    else {
      e.flame--;
      if (e !== b.p && e.hp > 0) applyFlame(s, b, e, sumPower(b, 80, 1, 2));
    }
  }
}
function startTurn(s, b) {
  b.turn++;
  b.energy = 3;
  b.played = 0;
  b.skills = 0;
  b.heat = 0;
  b.firstBarrier = false;
  b.leviathan = false;
  b.throne = false;
  if (!power(b, 119).length)
    b.p.barrier = Math.min(b.p.barrier, sumPower(b, 102, 4, 6) + b.cap);
  b.cap = 0;
  b.playerBurned = burn(s, b, b.p);
  if (check(b)) return;
  b.p.strength += sumPower(b, 41, 2, 3);
  combatChange(b);
  for (let e of alive(b))
    applyFlame(s, b, e, sumPower(b, 60, 2, 3) + sumPower(b, 77, 2, 3));
  let hottest = alive(b).sort((a, c) => c.flame - a.flame)[0];
  applyFlame(s, b, hottest, sumPower(b, 64, 1, 2));
  b.p.permanentThorns += sumPower(b, 104, 1, 2);
  combatChange(b);
  barrier(s, b, sumPower(b, 119, 3, 5));
  draw(s, b, CONFIG.compra_por_turno);
  log(b, `Turno ${b.turn}: 3 Elixir.`);
  check(b);
  combatEvent(b, 'turn');
}
function endTurn(s, b) {
  if (b.result) return;
  combatEvent(b, 'enemyTurn');
  for (let c of power(b, 32)) {
    hpLoss(s, b, b.p, 1, true);
    for (let e of alive(b))
      hit(s, b, b.p, e, c.level ? 14 : 10, false, false, true);
  }
  let cold = alive(b);
  if (cold.length) {
    let min = Math.min(...cold.map((e) => e.flame));
    applyFlame(
      s,
      b,
      pick(
        s,
        cold.filter((e) => e.flame === min)
      ),
      sumPower(b, 70, 2, 3)
    );
  }
  if (b.p.barrier >= 8) b.p.permanentThorns += sumPower(b, 114, 2, 3);
  b.p.strength = Math.max(0, b.p.strength - b.temporaryStrength);
  b.temporaryStrength = 0;
  decay(s, b, b.p, b.playerBurned);
  for (let c of b.hand.splice(0)) {
    c.free = false;
    if (c.i === 63) {
      c.retained++;
      b.hand.push(c);
    } else if (c.i === 17) exhaust(s, b, c);
    else b.discard.push(c);
  }
  for (let c of [...b.draw, ...b.discard, ...b.exhaust]) c.free = false;
  if (check(b)) return;
  for (let e of alive(b)) {
    if (check(b)) break;
    e.barrier = 0;
    let burned = burn(s, b, e);
    if (e.hp <= 0) continue;
    let [kind, n, m = 1] = intention(e);
    combatEvent(b, 'enemyAction', { source: entityKey(b, e), kind });
    if (kind === 'attack') {
      for (let j = 0; j < m && e.hp > 0 && b.p.hp > 0; j++)
        hit(s, b, e, b.p, n);
    } else if (kind === 'barrier') e.barrier += n;
    else if (kind === 'strength') e.strength += n;
    else if (kind === 'thorns') e.thorns += n;
    else b.p[kind] += n;
    combatChange(b);
    e.step++;
    decay(s, b, e, burned);
  }
  if (!check(b)) startTurn(s, b);
}
function cost(b, c) {
  let d = CARDS[c.i];
  if (d.custo === 'X') return b.energy;
  if (c.free) return 0;
  return Math.max(
    0,
    (c.level ? d.custo_aprimorado : d.custo) - (c.i === 16 ? b.losses : 0)
  );
}
function canPlay(b, c) {
  return (
    !b.result &&
    b.hand.includes(c) &&
    cost(b, c) <= b.energy &&
    (c.i !== 4 || b.hand.every((x) => ATTACKS.has(x.i)))
  );
}
const autoChoose = async (list) => list[0] || null;
async function play(
  s,
  b,
  c,
  target,
  choose = autoChoose,
  forced = false,
  depth = 0,
  forceExhaust = false,
  preview = false
) {
  if (depth > 15 || b.result || !c || (!preview && !forced && !canPlay(b, c)))
    return false;
  const d = CARDS[c.i];
  if (d.target && (!target || target.hp <= 0)) return false;
  let X = forced ? b.energy : cost(b, c);
  if (!forced) b.energy -= X;
  const countDischarge = [
    ...b.hand,
    ...b.draw,
    ...b.discard,
    ...(forced ? [c] : []),
  ].filter((x) => CARDS[x.i].nome.includes('Descarga')).length;
  remove(b.hand, c);
  c.free = false;
  b.played++;
  const ctx = {
    weakUsed: false,
    cinder: false,
    echoUsed: false,
    targets: new Set(),
  };
  let u = (a, z) => (c.level ? z : a),
    A = () => alive(b),
    e = target,
    p = b.p,
    i = c.i;
  const dmg = (n, t = e, noStrength = false) => {
    if (t && t.hp > 0) {
      ctx.targets.add(t);
      return hit(s, b, p, t, n, true, noStrength, true);
    }
    return 0;
  };
  const all = (n) => {
    for (let t of A()) dmg(n, t);
  };
  const fire = (n, t = e) => applyFlame(s, b, t, n, ctx);
  const fireAll = (n) => {
    for (let t of A()) fire(n, t);
  };
  const weak = (n, t = e) => applyWeak(s, b, t, n, ctx);
  const weakAll = (n) => {
    for (let t of A()) weak(n, t);
  };
  const vuln = (n, t = e) => {
    if (t && t.hp > 0) {
      t.vulnerable += n;
      combatChange(b);
    }
  };
  const shield = (n) => barrier(s, b, n, ctx);
  const thorn = (n) => {
    p.permanentThorns += n;
    combatChange(b);
  };
  const str = (n, perm = false) => {
    p[perm ? 'permanentStrength' : 'strength'] += n;
    combatChange(b);
  };
  const lose = (n) => hpLoss(s, b, p, n, true);
  const get = (n) => draw(s, b, n);
  const repeat = (n, fn) => {
    for (let j = 0; j < n; j++) fn();
  };
  const select = async (a, label) => (a.length ? await choose(a, label) : null);
  const move = (from, to, x) => {
    if (x && from.includes(x)) {
      remove(from, x);
      if (to === b.hand) addHand(b, x);
      else to.push(x);
    }
  };
  const exh = (x) => {
    if (x && b.hand.includes(x)) {
      remove(b.hand, x);
      exhaust(s, b, x);
    }
  };
  let n = 0,
    k = null;
  log(b, `${d.nome}${c.level ? '+' : ''} jogada.`);
  switch (i) {
    case 0:
      dmg(u(12, 18));
      break;
    case 1:
      dmg(u(16, 20));
      vuln(u(2, 3));
      break;
    case 2:
      dmg(u(12, 16));
      b.discard.push(inst(s, i, c.level));
      break;
    case 3:
      dmg(2 * p.barrier);
      break;
    case 4:
      dmg(u(28, 36));
      break;
    case 5:
      all(u(16, 22));
      break;
    case 6:
      dmg(u(18, 24));
      move(
        b.discard,
        b.draw,
        await select(b.discard, 'Escolha uma carta do descarte para o topo')
      );
      break;
    case 7:
      dmg(28 + u(6, 10) * strength(p), e, true);
      break;
    case 8:
      dmg(12 + u(4, 6) * countDischarge);
      break;
    case 9:
      dmg(u(18, 20));
      get(u(1, 2));
      break;
    case 10:
      repeat(u(3, 4), () => dmg(6, pick(s, A())));
      break;
    case 11:
      for (let t of A()) {
        dmg(u(8, 14), t);
        vuln(1, t);
      }
      break;
    case 12:
      repeat(2, () => dmg(u(10, 14)));
      break;
    case 13:
      str(u(2, 4));
      b.temporaryStrength += u(2, 4);
      break;
    case 14:
      k = pullTop(s, b);
      if (k) {
        let t = pick(s, A());
        if (!(await play(s, b, k, t, choose, true, depth + 1, true)))
          exhaust(s, b, k);
      }
      break;
    case 15:
      get(u(1, 2));
      move(
        b.hand,
        b.draw,
        await select(b.hand, 'Coloque uma carta da mão no topo')
      );
      break;
    case 16:
      dmg(u(36, 44));
      break;
    case 17:
      dmg(u(40, 56));
      break;
    case 18:
      n = e.vulnerable;
      dmg(u(10, 16));
      if (n) {
        b.energy++;
        get(1);
      }
      break;
    case 19:
      lose(2);
      dmg(u(30, 40));
      break;
    case 20:
      repeat(u(4, 5), () => dmg(4));
      break;
    case 21:
      dmg(16 + c.uses * u(10, 16));
      c.uses++;
      break;
    case 22:
      dmg(24 + c.level * (c.level + 7));
      break;
    case 23:
      for (let x of [...b.hand]) if (!ATTACKS.has(x.i)) exh(x);
      dmg(u(32, 44));
      break;
    case 24:
      repeat(X, () => all(u(10, 16)));
      break;
    case 25:
      lose(3);
      b.energy += u(2, 3);
      break;
    case 26:
      exh(await select(b.hand, 'Exaure uma carta da mão'));
      get(u(2, 3));
      break;
    case 27:
      n = u(2, 3);
      k = Math.min(n, e.strength);
      e.strength -= k;
      e.permanentStrength = Math.max(0, e.permanentStrength - (n - k));
      break;
    case 28:
      k = await select(
        b.hand.filter((x) => ATTACKS.has(x.i) || POWERS.has(x.i)),
        'Escolha um Ataque ou Poder para copiar'
      );
      if (k) repeat(u(1, 2), () => addHand(b, inst(s, k.i, k.level)));
      break;
    case 29:
      k = pick(
        s,
        CARDS.filter((x) => x.mago === s.mage && x.type === 'Ataque')
      );
      if (k) {
        let cc = inst(s, k.index);
        cc.free = true;
        addHand(b, cc);
      }
      break;
    case 30:
      b.energy += 2;
      break;
    case 31:
      if (intention(e)[0] === 'attack') str(u(3, 4));
      break;
    case 33:
      str(u(2, 3));
      break;
    case 35:
      dmg(u(64, 84));
      break;
    case 36:
      n = b.hand.length;
      for (let x of [...b.hand]) exh(x);
      dmg(n * u(14, 20));
      break;
    case 37:
      n = 0;
      for (let t of A()) n += dmg(u(8, 10), t);
      heal(b, n);
      break;
    case 38:
      move(
        b.exhaust,
        b.hand,
        await select(b.exhaust, 'Recupere uma carta exaurida')
      );
      break;
    case 39:
      p.strength *= 2;
      p.permanentStrength *= 2;
      break;
    case 40:
      lose(6);
      b.energy += 2;
      get(u(3, 5));
      break;
    case 42:
      dmg(u(3, 4));
      fire(u(1, 2));
      break;
    case 43:
      fire(u(3, 4));
      break;
    case 44:
      n = e.flame;
      dmg(u(3, 4));
      if (n) fire(u(2, 3));
      break;
    case 45:
      fire(u(5, 7));
      break;
    case 46:
      dmg(u(5, 7));
      vuln(u(1, 2));
      fire(u(2, 3));
      break;
    case 47:
      repeat(u(3, 4), () => fire(2, pick(s, A())));
      break;
    case 48:
      dmg(u(5, 7));
      get(1);
      break;
    case 49:
      str(u(2, 3), true);
      break;
    case 50:
      for (let t of A()) {
        dmg(u(4, 6), t);
        fire(u(1, 2), t);
      }
      break;
    case 51:
      fire(u(4, 5) + (e.vulnerable ? u(2, 3) : 0));
      break;
    case 52:
      get(u(1, 2));
      move(b.hand, b.discard, await select(b.hand, 'Descarte uma carta'));
      break;
    case 53:
      k = await select(b.discard, 'Recupere uma carta do descarte');
      if (k) {
        k.free = true;
        move(b.discard, b.hand, k);
      }
      break;
    case 54:
      b.heat += u(2, 3);
      break;
    case 55:
      dmg(u(5, 7) * (e.flame ? 2 : 1));
      break;
    case 56:
      fireAll(u(2, 3));
      break;
    case 57:
      fire(u(2, 3) + (e.flame ? 0 : 2));
      break;
    case 58:
      fire(e.flame * u(1, 2));
      break;
    case 59:
      repeat(u(3, 4), () => fire(3, pick(s, A())));
      break;
    case 62:
      dmg(Math.floor(e.flame / 5) * u(2, 3));
      break;
    case 63:
      fire(u(4, 5) + c.retained * u(2, 3));
      c.retained = 0;
      break;
    case 66:
      thorn(u(3, 5));
      break;
    case 67:
      fire(b.played * u(1, 2));
      break;
    case 68:
      n = Math.min(e.flame, u(3, 4));
      e.flame -= n;
      dmg(n * u(3, 4));
      break;
    case 69:
      for (let t of A().filter((x) => x !== e))
        fire(c.level ? e.flame : Math.ceil(e.flame / 2), t);
      break;
    case 71:
      str(u(2, 3), true);
      break;
    case 72:
      e.inertia += u(2, 3);
      break;
    case 73:
      fire(u(8, 12));
      break;
    case 75:
      get(2);
      fire(u(2, 3));
      break;
    case 79:
      for (let t of A()) fire(t.flame * u(1, 2), t);
      break;
    case 80:
      fireAll(u(6, 9));
      break;
    case 81:
      b.echo += u(2, 3);
      break;
    case 83:
      repeat(2, () => fireAll(X + u(0, 1)));
      break;
    case 84:
      shield(u(6, 8));
      break;
    case 85:
      dmg(u(4, 5));
      shield(u(3, 4));
      break;
    case 86:
      shield(u(8, 11));
      break;
    case 87:
      shield(u(3, 5));
      break;
    case 88:
      all(u(3, 4));
      weakAll(u(1, 2));
      break;
    case 89:
      thorn(u(3, 4));
      shield(u(3, 5));
      break;
    case 90:
      shield(p.barrier ? u(9, 12) : u(6, 8));
      break;
    case 91:
      dmg(u(4, 6));
      shield(u(5, 7));
      break;
    case 92:
      weak(u(1, 2));
      get(1);
      break;
    case 93:
      dmg(u(4, 5));
      vuln(u(1, 2));
      break;
    case 94:
      repeat(2, () => shield(u(5, 6)));
      break;
    case 95:
      shield(u(3, 4) * (b.skills ? 2 : 1));
      break;
    case 96:
      weakAll(u(1, 2));
      break;
    case 97:
      n = e.vulnerable;
      dmg(u(6, 8));
      if (n) shield(u(4, 6));
      break;
    case 98:
      shield(u(7, 9));
      get(1);
      break;
    case 99:
      shield(u(5, 7));
      thorn(u(2, 3));
      break;
    case 100:
      shield(u(15, 19));
      break;
    case 101:
      shield(u(9, 12));
      weakAll(u(1, 2));
      break;
    case 105:
      weak(u(2, 3));
      shield(u(5, 7));
      break;
    case 106:
      dmg(u(3, 4));
      vuln(u(2, 3));
      break;
    case 107:
      repeat(2, () => shield(u(6, 8)));
      break;
    case 108:
      shield(A().some((x) => x.weak) ? u(14, 19) : u(10, 13));
      break;
    case 109:
      shield(u(5, 7));
      thorn(u(3, 4));
      break;
    case 110:
      move(b.hand, b.discard, await select(b.hand, 'Descarte uma carta'));
      shield(u(7, 9));
      get(1);
      break;
    case 111:
      shield(Math.ceil(dmg(u(6, 8)) / 2));
      break;
    case 112:
      shield(u(8, 11));
      thorn(u(5, 7));
      break;
    case 113:
      shield(u(12, 16));
      b.cap += u(4, 6);
      break;
    case 115:
      weakAll(u(2, 3));
      break;
    case 116:
      get(2);
      shield(Math.min(u(9, 12), b.skills * u(3, 4)));
      break;
    case 118:
      repeat(X, () => shield(u(5, 7)));
      break;
    case 121:
      shield(u(20, 26));
      thorn(u(3, 4));
      weakAll(u(2, 3));
      break;
    case 123:
      shield(u(10, 13));
      for (let t of A()) vuln(u(1, 2), t);
      break;
    case 124:
      shield(p.barrier);
      thorn(u(2, 3));
      break;
    case 125:
      dmg(Math.min(u(20, 24), Math.floor(p.barrier / 5) * u(2, 3)));
      vuln(u(1, 2));
      break;
    case 32:
    case 34:
    case 41:
    case 60:
    case 61:
    case 64:
    case 65:
    case 70:
    case 74:
    case 76:
    case 77:
    case 78:
    case 82:
    case 102:
    case 103:
    case 104:
    case 114:
    case 117:
    case 119:
    case 120:
    case 122:
      break;
    default:
      throw new Error('Carta sem implementação: ' + i);
  }
  if (d.type === 'Ataque') {
    const extra = sumPower(b, 76, 1, 2) + (b.heat ? 1 : 0);
    if (b.heat) b.heat--;
    for (let t of ctx.targets) fire(extra, t);
  }
  if (d.type === 'Habilidade') b.skills++;
  if (d.type === 'Poder') {
    let extra = sumPower(b, 61, 1, 2);
    if (extra) for (let t of A()) applyFlame(s, b, t, extra, ctx);
    b.powers.push(c);
  }
  if (forceExhaust) {
    remove(b.powers, c);
    exhaust(s, b, c);
  } else if (d.type !== 'Poder') {
    if (EXHAUST.has(i) || (i === 39 && !c.level) || (i === 53 && !c.level))
      exhaust(s, b, c);
    else b.discard.push(c);
  }
  check(b);
  combatChange(b);
  return true;
}
// Calculate direct attack damage using exactly the same play/hit rules on an isolated copy.
// For random hits, never reveal the actual RNG sequence: show the range of possible damage per hit.
async function previewDamage(s, b, c, target) {
  if (!c || !ATTACKS.has(c.i) || !target || target.hp <= 0) return null;
  if (c.i === 10 && alive(b).length > 1) {
    const multiplier = cardDamageMultiplier(s.mage);
    const perEnemyDamage = (enemy) =>
      damageValue(b.p, enemy, 6, false, multiplier);
    const vals = alive(b).map(perEnemyDamage);
    return {
      random: true,
      min: Math.min(...vals),
      max: Math.max(...vals),
      count: c.level ? 4 : 3,
      perHit: perEnemyDamage(target),
    };
  }
  const q = { seed: s.seed, uid: s.uid, mage: s.mage };
  const v = clone(b),
    cc = v.hand.find((x) => x.uid === c.uid),
    ee = v.enemies.find((x) => x.slot === target.slot);
  if (!cc || !ee) return null;
  if (CARDS[c.i].custo !== 'X') v.energy = Math.max(v.energy, cost(v, cc));
  const strikes = [];
  const off = observeCombat(v, (event) => {
    if (
      event.type === 'damage' &&
      event.source === 'player' &&
      event.attack &&
      event.target === String(ee.slot)
    )
      strikes.push(event);
  });
  try {
    await play(q, v, cc, ee, async () => null, false, 0, false, true);
  } finally {
    off();
  }
  const hits = strikes.map((x) => x.damage),
    total = hits.reduce((n, x) => n + x, 0);
  return {
    random: false,
    all: [5, 11, 24, 37, 50, 88].includes(c.i),
    hits,
    total,
    perHit: hits.length && hits.every((x) => x === hits[0]) ? hits[0] : null,
    blocked: strikes.reduce((n, x) => n + x.blocked, 0),
    life: strikes.reduce((n, x) => n + x.loss, 0),
  };
}
function settle(s) {
  let b = s.room?.battle;
  if (!b?.result || s.room.settled) return null;
  s.room.settled = true;
  s.hp = b.p.hp;
  if (b.result === 'loss') {
    s.outcome = 'loss';
    return { result: 'loss' };
  }
  if (s.room.type === 'boss') {
    s.outcome = 'win';
    return { result: 'win' };
  }
  const range = s.room.type === 'elite' ? CONFIG.ouro_elite : CONFIG.ouro_combate;
  const reward = b.enemies.reduce(
    (total) => total + CONFIG.multiplicador_ouro_por_inimigo * int(s, ...range),
    0
  );
  s.gold += reward;
  s.room.reward = reward;
  return { result: 'room', reward };
}
if (typeof module !== 'undefined')
  module.exports = {
    CARDS,
    CONFIG,
    newRun,
    createMap,
    available,
    enter,
    finishRoom,
    buy,
    upgrade,
    removeCard,
    treasure,
    finishTreasure,
    rest,
    progression,
    createBattle,
    settle,
    inst,
    entity,
    play,
    endTurn,
    startTurn,
    cost,
    canPlay,
    damageValue,
    hit,
    flameDamage,
    burn,
    decay,
    draw,
    alive,
    intention,
    offers,
    previewDamage,
    observeCombat,
    combatSnapshot,
  };
