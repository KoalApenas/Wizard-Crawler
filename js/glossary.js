/* Visible texts are independent of catalog source and numerical combat rules. */
const PLUS_TEXT = {
  44: 'Cause 4 de dano. Se o alvo já estiver com Chama, aplique 3 de Chama adicionais.',
  47: 'Aplique 2 de Chama a um inimigo aleatório 4 vezes. O alvo pode ser o mesmo em mais de uma aplicação.',
  53: 'Devolva uma carta da pilha de descarte à sua mão. Ela custa 0 Elixir neste turno.',
  54: 'Seus próximos 3 Ataques neste turno aplicam +1 de Chama ao alvo.',
  55: 'Cause 7 de dano. Se o alvo já tiver Chama, cause 7 de dano adicional.',
  59: 'Aplique 3 de Chama a um inimigo aleatório 4 vezes.',
  60: 'No início de cada um dos seus turnos, aplique 3 de Chama a todos os inimigos.',
  61: 'Sempre que jogar uma carta de Poder, aplique 2 de Chama a todos os inimigos.',
  62: 'Cause 3 de dano para cada 5 cargas completas de Chama no alvo. Arredonde para baixo.',
  63: 'Retém. Aplique 5 de Chama. Para cada turno em que esta carta permaneceu retida na mão, aplique +3 de Chama ao jogá-la.',
  64: 'No início do seu turno, aplique 2 de Chama ao inimigo que tiver a maior quantidade de Chama.',
  65: 'Sempre que você aplicar Chama a um inimigo que já estava em chamas, aplique +2 de Chama adicional. O bônus ocorre uma vez por carta.',
  67: 'Aplique Chama a um inimigo em quantidade igual ao dobro do número de cartas que você já jogou neste turno, incluindo esta.',
  69: 'Aplique a todos os outros inimigos uma quantidade de Chama igual à Chama do alvo. O alvo original mantém suas cargas.',
  70: 'No fim do seu turno, aplique 3 de Chama ao inimigo com menos Chama. Se houver empate, escolha aleatoriamente entre eles.',
  71: 'Ganhe 3 de Força pelo restante do combate. Exaure.',
  72: 'Escolha um inimigo. A Chama dele não diminui nas próximas 3 ativações de dano de Chama. Exaure.',
  74: 'Sempre que uma carta sua for exaurida, aplique 2 de Chama a um inimigo aleatório.',
  76: 'Pelo restante do combate, sempre que jogar um Ataque, aplique 2 de Chama ao inimigo atingido.',
  77: 'No início de cada um dos seus turnos, aplique 3 de Chama a todos os inimigos.',
  78: 'Sempre que um inimigo sofrer dano de Chama, aplique 2 de Chama a um outro inimigo aleatório. O efeito ocorre uma vez por ativação de Chama.',
  80: 'Aplique 9 de Chama a todos os inimigos. Pelo restante do combate, depois que a Chama de um inimigo causar dano e diminuir, aplique +2 de Chama a ele.',
  81: 'As próximas 3 cartas que você jogar que aplicarem Chama repetem apenas a aplicação de Chama uma segunda vez. Os demais efeitos não se repetem.',
  82: 'Sempre que um inimigo morrer enquanto estiver com Chama, aplique aos outros inimigos todas as cargas restantes dele e compre 2 cartas.',
  83: 'Aplique X+1 de Chama a todos os inimigos duas vezes. Exaure. X é a quantidade de Elixir gasta.',
  89: 'Ganhe 4 de Espinhos e 5 de Barreira. Os Espinhos permanecem até o fim do combate.',
  99: 'Ganhe 7 de Barreira e 3 de Espinhos. Os Espinhos permanecem até o fim do combate.',
  102: 'Poder. Ao fim do seu turno, até 6 de Barreira não utilizada permanecem para o próximo turno.',
  103: 'Poder. A primeira vez em cada turno que uma carta sua conceder Barreira, aumente essa concessão em 5.',
  104: 'Poder. No início de cada um dos seus turnos, ganhe 2 de Espinhos. Os Espinhos permanecem até o fim do combate.',
  109: 'Ganhe 7 de Barreira e 4 de Espinhos. Os Espinhos permanecem até o fim do combate.',
  110: 'Descarte 1 carta da sua mão. Ganhe 9 de Barreira e compre 1 carta.',
  112: 'Ganhe 11 de Barreira e 7 de Espinhos. Os Espinhos permanecem até o fim do combate.',
  114: 'Poder. Ao fim do seu turno, se você tiver pelo menos 8 de Barreira, ganhe 3 de Espinhos. O efeito pode ocorrer uma vez por turno.',
  116: 'Compre 2 cartas. Ganhe 4 de Barreira para cada Habilidade que você já jogou neste turno, até um máximo de 12.',
  117: 'Poder. Sempre que você aplicar Fraqueza a um inimigo, ganhe 5 de Barreira por aplicação.',
  118: 'Ganhe 7 de Barreira X vezes. Exaure. X é a quantidade de Elixir gasta.',
  119: 'Poder. Sua Barreira não desaparece ao fim do turno. No início de cada turno, ganhe 5 de Barreira.',
  120: 'Poder. A primeira vez em cada turno que um ataque inimigo atingir sua Barreira, ganhe 4 de Espinhos.',
  121: 'Ganhe 26 de Barreira, 4 de Espinhos e aplique 3 turnos de Fraqueza a todos os inimigos. Exaure.',
  122: 'Poder. A primeira vez em cada turno que você ganhar 10 ou mais de Barreira de uma só vez, cause 7 de dano a todos os inimigos.',
  124: 'Ganhe Barreira igual à sua Barreira atual e 3 de Espinhos. Os Espinhos permanecem até o fim do combate.',
};
function cardText(c) {
  const d = CARDS[c.i],
    plus = !!c.level;
  if (c.i === 7) return `Causa 28 de dano + ${plus ? 10 : 6}x sua Força.`;
  if (c.i === 22)
    return `Causa ${24 + c.level * (c.level + 7)} de dano. Aprimoramentos ilimitados.`;
  if (c.i === 39) return `Dobra sua Força atual.${plus ? '' : ' Exaure.'}`;
  if (d.efeito_e_aprimoramento)
    return d.efeito_e_aprimoramento
      .replace(/(\d+)\s*\(\s*(\d+)\s*\)/g, (_, a, b) => (plus ? b : a))
      .replace(
        /(\d+) (carta|cópia)\(s\)/g,
        (_, n, w) => n + ' ' + w + (n === '1' ? '' : 's')
      );
  return plus ? PLUS_TEXT[c.i] || d.aprimoramento : d.efeito;
}
const GLOSSARY = {
  barrier: {
    name: 'Barreira',
    color: '#83caff',
    desc: 'Absorve dano antes da Vida. Normalmente desaparece no início do próximo turno de quem a possui; certas cartas preservam parte ou toda a Barreira.',
    aliases: ['Barreiras?'],
  },
  strength: {
    name: 'Força',
    color: '#f3bd72',
    desc: 'Cada ponto aumenta em 1 o dano de cada golpe de Ataque. Cargas temporárias diminuem; bônus explicitamente permanentes duram até o fim do combate.',
    aliases: ['Força'],
  },
  thorns: {
    name: 'Espinhos',
    color: '#a9db85',
    desc: 'Ao receber um golpe de Ataque, devolve dano igual à quantidade de Espinhos, mesmo se o golpe for bloqueado. Cargas concedidas pelas cartas de Netuno duram pelo combate.',
    aliases: ['Espinhos?'],
  },
  flame: {
    name: 'Chama',
    color: '#ff9b68',
    desc: 'No início do turno do afetado, causa 2 de dano por carga, ignorando Barreira. Duas cargas causam 4 de dano. Perde 1 carga no fim do turno, salvo efeitos que impeçam isso.',
    aliases: ['Chamas?', 'em chamas'],
  },
  vulnerable: {
    name: 'Vulnerável',
    color: '#e7a2ef',
    desc: 'Recebe 50% a mais de dano de Ataques. A duração é medida em turnos e diminui em 1 ao fim do turno do afetado.',
    aliases: ['Vulnerável', 'Vulneráveis', 'Vulnerabilidade'],
  },
  weak: {
    name: 'Fraqueza',
    color: '#d7cf91',
    desc: 'Causa 25% a menos de dano de Ataques. A duração diminui em 1 ao fim do turno do afetado.',
    aliases: ['Fraqueza', 'Fraco', 'Fraca', 'Fracos', 'Fracas'],
  },
  exhaust: {
    name: 'Exaustão',
    color: '#c2b0f6',
    desc: 'Uma carta exaurida é removida do ciclo normal de compra e descarte até o fim do combate. Alguns efeitos podem recuperá-la. Ela não é removida permanentemente do deck.',
    aliases: ['Exaustão', 'Exaur(?:e|ir|a|ida|idas|ido|idos)'],
  },
  retain: {
    name: 'Retém',
    color: '#8ce1c8',
    desc: 'A carta permanece na mão ao encerrar o turno, em vez de ir para o descarte.',
    aliases: ['Retém', 'Retenção', 'Retid[ao]s?', 'Reter'],
  },
  ethereal: {
    name: 'Etérea',
    color: '#c6afea',
    desc: 'Se não for jogada e permanecer na mão ao fim do turno, a carta é exaurida.',
    aliases: ['Etére[ao]s?'],
  },
  attack: {
    name: 'Ataque',
    color: '#ff9e8e',
    desc: 'Tipo de carta que causa dano por golpes. Força, Fraqueza e Vulnerável modificam o dano de Ataques. Ataques inimigos também podem ser bloqueados por Barreira.',
    aliases: ['Ataques?'],
  },
  skill: {
    name: 'Habilidade',
    color: '#a3d4ff',
    desc: 'Tipo de carta voltado a efeitos como defesa, compra, aplicação de estados e manipulação do deck. Normalmente vai para o descarte após o uso.',
    aliases: ['Habilidades?'],
  },
  power: {
    name: 'Poder',
    color: '#f5d58d',
    desc: 'Tipo de carta que permanece ativo até o fim do combate após ser jogado. Seu efeito pode ser imediato ou recorrente; a carta sai do ciclo normal de compra e descarte.',
    aliases: ['Poder(?:es)?'],
  },
  energy: {
    name: 'Elixir',
    color: '#81e7ed',
    desc: 'Recurso gasto para jogar cartas. É restaurado para 3 no início de cada turno, e algumas cartas concedem Elixir adicional.',
    aliases: ['Elixir'],
  },
  xcost: {
    name: 'Custo X',
    color: '#81e7ed',
    desc: 'Consome todo o Elixir disponível ao jogar a carta. X representa a quantidade gasta, inclusive zero.',
    aliases: ['Custo X', 'X'],
  },
  life: {
    name: 'Vida',
    color: '#ffaca7',
    desc: 'Pontos de vida restantes. Ao chegar a zero, o combatente é derrotado. Perda direta de Vida não é bloqueada por Barreira.',
    aliases: ['Vida'],
  },
  draw: {
    name: 'Compra',
    color: '#9dc4ef',
    desc: 'Cartas saem da pilha de compra e entram na mão, até o limite de 10. Se a pilha estiver vazia, o descarte é embaralhado para formar uma nova pilha.',
    aliases: ['(?:baralho|pilha) de compra', 'compr(?:a|e|ar)'],
  },
  discard: {
    name: 'Descarte',
    color: '#b8c3e5',
    desc: 'Cartas descartadas retornam ao ciclo de compra quando a pilha de compra acaba. Diferente de Exaustão, elas podem ser compradas novamente no mesmo combate.',
    aliases: ['(?:pilha de )?descarte', 'descartar'],
  },
  hand: {
    name: 'Mão',
    color: '#c0c9db',
    desc: 'Cartas disponíveis para jogar. O limite é 10. Ao fim do turno, as cartas que não retêm são descartadas ou exauridas se forem Etéreas.',
    aliases: ['mão'],
  },
  deck: {
    name: 'Deck',
    color: '#c0c9db',
    desc: 'Conjunto de cartas da expedição. Cartas compradas ou recebidas em tesouros entram no deck; cópias criadas por efeitos de combate duram apenas naquele combate.',
    aliases: ['deck', 'baralho'],
  },
  upgrade: {
    name: 'Aprimoramento',
    color: '#e6cf9b',
    desc: 'Melhoria permanente da carta nesta expedição. Normalmente só pode ocorrer uma vez; Raio Incandescente permite aprimoramentos ilimitados.',
    aliases: ['Aprimoramentos?(?: ilimitados)?', 'Aprimorada', 'Aprimorado'],
  },
  workshop: {
    name: 'Oficina',
    color: '#e6cf9b',
    desc: `Aprimora uma carta por ${CONFIG.precos.aprimoramento} ouro. A versão mais forte permanece no seu deck pelo resto da expedição.`,
    aliases: ['Oficina'],
  },
  cauldron: {
    name: 'Caldeirão',
    color: '#ffb19b',
    desc: `Remove uma carta do seu deck pelo resto da expedição por ${CONFIG.precos.remocao} ouro. É preciso manter pelo menos uma carta.`,
    aliases: ['Caldeirão(?: da Bruxa)?'],
  },
  inertia: {
    name: 'Inércia Térmica',
    color: '#ffbc85',
    desc: 'A Chama do inimigo não perde cargas durante o número indicado de ativações de dano de Chama.',
    aliases: [],
  },
  heat: {
    name: 'Temperatura Crescente',
    color: '#ffbc85',
    desc: 'Os próximos Ataques deste turno aplicam 1 Chama adicional aos alvos atingidos.',
    aliases: [],
  },
  echo: {
    name: 'Ecos de Ignição',
    color: '#ffbc85',
    desc: 'As próximas cartas que aplicarem Chama repetem a aplicação de Chama, sem repetir os outros efeitos.',
    aliases: [],
  },
  cap: {
    name: 'Cúpula de Pressão',
    color: '#83caff',
    desc: 'Até o número indicado de pontos de Barreira residual podem passar para o próximo turno.',
    aliases: [],
  },
};
const keywordAlternatives = Object.entries(GLOSSARY)
  .flatMap(([key, g]) => g.aliases.map((pattern) => ({ key, pattern })))
  .sort((a, b) => b.pattern.length - a.pattern.length);
const keywordRegex = new RegExp(
  '(?<![\\p{L}\\p{N}_])(' +
    keywordAlternatives
      .map((a) => `(?<${a.key}_${keywordAlternatives.indexOf(a)}>${a.pattern})`)
      .join('|') +
    ')(?![\\p{L}\\p{N}_])',
  'giu'
);
function keywordSpan(text, key, extra = '') {
  const g = GLOSSARY[key];
  return `<span class="keyword" tabindex="0" data-keyword="${key}"${extra ? ` data-extra="${esc(extra)}"` : ''} style="--keyword-color:${g.color}">${esc(text)}</span>`;
}
function keywordAction(key) {
  return `data-keyword="${esc(key)}" data-keyword-action`;
}
function keywordHTML(text) {
  text = String(text ?? '');
  let out = '',
    last = 0;
  for (const m of text.matchAll(keywordRegex)) {
    let k = Object.keys(m.groups)
      .find((k) => m.groups[k] !== undefined)
      .split('_')[0];
    out += esc(text.slice(last, m.index)) + keywordSpan(m[0], k);
    last = m.index + m[0].length;
  }
  return out + esc(text.slice(last));
}
let activeKeyword = null,
  tip = null;
function hideKeyword() {
  if (activeKeyword) activeKeyword.removeAttribute('aria-describedby');
  tip?.remove();
  tip = null;
  activeKeyword = null;
}
function showKeyword(el) {
  if (!el?.isConnected) return;
  if (activeKeyword === el && tip) return;
  hideKeyword();
  const g = GLOSSARY[el.dataset.keyword];
  if (!g) return;
  activeKeyword = el;
  tip = document.createElement('div');
  tip.id = 'keyword-tooltip';
  tip.className = 'keyword-tooltip';
  tip.setAttribute('role', 'tooltip');
  tip.style.setProperty('--keyword-color', g.color);
  tip.innerHTML = `<strong>${esc(g.name)}</strong><div>${esc(g.desc)}${el.dataset.extra ? ' ' + esc(el.dataset.extra) : ''}</div>`;
  (el.closest('dialog') || document.body).append(tip);
  el.setAttribute('aria-describedby', tip.id);
  const r = el.getBoundingClientRect(),
    w = tip.offsetWidth,
    h = tip.offsetHeight;
  tip.style.left =
    Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) +
    'px';
  tip.style.top =
    Math.max(
      8,
      r.top - h - 10 >= 8
        ? r.top - h - 10
        : Math.min(innerHeight - h - 8, r.bottom + 10)
    ) + 'px';
}
document.addEventListener('pointerover', (e) => {
  let el = e.target.closest?.('[data-keyword]');
  if (el && e.pointerType !== 'touch') showKeyword(el);
});
document.addEventListener('pointerout', (e) => {
  if (
    activeKeyword &&
    e.target.closest?.('[data-keyword]') === activeKeyword &&
    !activeKeyword.contains(e.relatedTarget)
  )
    hideKeyword();
});
document.addEventListener('focusin', (e) => {
  if (e.target.matches?.('[data-keyword]')) showKeyword(e.target);
});
document.addEventListener('focusout', (e) => {
  if (e.target === activeKeyword) hideKeyword();
});
document.addEventListener(
  'click',
  (e) => {
    let el = e.target.closest?.('[data-keyword]');
    if (el) {
      if (!el.hasAttribute('data-keyword-action')) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
      showKeyword(el);
    } else hideKeyword();
  },
  true
);
document.addEventListener(
  'keydown',
  (e) => {
    if (e.key === 'Escape' && activeKeyword) {
      hideKeyword();
      e.preventDefault();
      e.stopImmediatePropagation();
    } else if (
      e.target.matches?.('[data-keyword]:not([data-keyword-action])') &&
      ['Enter', ' '].includes(e.key)
    ) {
      e.preventDefault();
      e.stopImmediatePropagation();
      showKeyword(e.target);
    }
  },
  true
);
document.addEventListener('scroll', (event) => {
  if (event.target.matches?.('.carddesc-viewport') && !event.target.contains(activeKeyword)) return;
  hideKeyword();
}, true);
window.addEventListener('resize', hideKeyword);
