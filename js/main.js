/* Interface: state lives in engine.js. All assets are local. */
const app = document.getElementById('app'),
  topbar = document.getElementById('top'),
  modal = document.getElementById('modal'),
  modalContent = document.getElementById('modal-content');
const STORE = 'wizard-crawler-v1';
let profile = {
  unlocked: 1,
  wins: 0,
  losses: 0,
  motionMode: 'system',
  mute: true,
};
let run = null;
try {
  let d = JSON.parse(localStorage.getItem(STORE));
  if (d) {
    const { reduced, motionMode, ...savedProfile } = d.profile ?? {};
    profile = { ...profile, ...savedProfile };
    profile.motionMode = Object.hasOwn(motionModes, motionMode)
      ? motionMode
      : reduced === true
        ? 'reduced'
        : 'system';
    run = d.run;
  }
} catch (e) {}
let screen = 'home',
  selected = null,
  locked = false,
  chooser = null,
  toastId = 0;
const roomNames = {
  combate: 'Combate',
  elite: 'Elite',
  boss: 'Boss',
  loja: 'Loja',
  tesouro: 'Tesouro',
  descanso: 'Descanso',
};
const roomIcons = {
  combate: 'swords',
  elite: 'skull',
  boss: 'crown',
  loja: 'store',
  tesouro: 'sparkles',
  descanso: 'flame',
};
const statusIcons = {
  barrier: 'shield',
  strength: 'zap',
  thorns: 'wand',
  flame: 'flame',
  vulnerable: 'alert',
  weak: 'down',
  attack: 'swords',
};
const mageNames = Object.keys(WIZARDS);
const esc = (x) =>
  String(x ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]
  );
const btn = (label, action, opts = {}) =>
  `<button data-action="${action}" ${opts.value !== undefined ? `data-value="${esc(opts.value)}"` : ''} class="${opts.cls || ''}" ${opts.disabled ? 'disabled' : ''}>${opts.icon ? ic(opts.icon) : ''}${esc(label)}</button>`;
const status = (icon, text, cls = '', title = '') =>
  `<span class="status ${cls}" title="${esc(title)}">${ic(icon)}${keywordHTML(text)}</span>`;
function save() {
  try {
    localStorage.setItem(STORE, JSON.stringify({ profile, run }));
  } catch (e) {
    notify('Armazenamento local indisponível.');
  }
}
function notify(msg) {
  let t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('visible');
  clearTimeout(toastId);
  toastId = setTimeout(() => t.classList.remove('visible'), 2600);
}
function head() {
  const inRun = run && screen === 'run';
  let b = run?.room?.battle;
  topbar.innerHTML = `<div class="topbar"><div class="brand">WIZARD CRAWLER</div>${inRun ? `<div class="stats">${status('heart', `${b?.p.hp ?? run.hp}/${run.max} Vida`, 'life')}${status('coins', `${run.gold} ouro`, 'gold')}${status('map', `${run.path.length}/13`)}<span>${esc(run.mage)}</span></div>` : ''}<nav class="nav" aria-label="Menu">${inRun ? btn('Deck', 'deck', { icon: 'book', value: 'run' }) : ''}${btn('Grimório', 'catalog', { icon: 'book' })}${btn('Regras', 'help')}${btn('Configurações', 'settings', { icon: 'settings' })}${screen !== 'home' ? btn('Menu', 'home') : ''}</nav></div>`;
}
function cardHTML(
  c,
  action = '',
  value = c.uid,
  disabled = false,
  b = null,
  footer = ''
) {
  const d = CARDS[c.i],
    co =
      d.custo === 'X'
        ? 'X'
        : b
          ? cost(b, c)
          : c.level
            ? d.custo_aprimorado
            : d.custo;
  const rare =
    d.raridade === 'rara' ? 'rare' : d.raridade === 'incomum' ? 'uncommon' : '';
  const name = d.nome + (c.level ? (c.i === 22 ? ' +' + c.level : '+') : '');
  const tag = action ? 'button' : 'article';
  const special =
    EXHAUST.has(c.i) || (c.i === 39 && !c.level) || (c.i === 53 && !c.level)
      ? ' · Exaure'
      : c.i === 63
        ? ' · Retém'
        : c.i === 17
          ? ' · Etérea'
          : '';
  const icon =
    d.type === 'Ataque'
      ? 'swords'
      : d.type === 'Poder'
        ? 'sparkles'
        : WIZARDS[d.mago].icon;
  const preview = b && action === 'play' && d.type === 'Ataque';
  const content = `<div class="cardtitle">
      <span>${esc(name)}</span>
      <span class="cardcost">${keywordSpan(co, d.custo === 'X' ? 'xcost' : 'energy')}</span>
    </div>
    <div class="cardart">${ic(icon)}</div>
    <div class="cardtype">${keywordHTML(d.type)} · ${esc(d.raridade)}</div>
    ${
      preview
        ? `<div class="damage-preview" aria-live="off">
      <span class="preview-head">Dano: …</span><span class="preview-detail">Calculando</span>
    </div>`
        : ''
    }
    <div class="carddesc">${keywordHTML(cardText(c))}</div>
    <div class="cardfoot">${keywordHTML(footer || d.mago + special)}</div>`;
  const inHand = action === 'play';
  const marked = inHand && selected === c.uid;
  return `<${tag} class="card ${rare} ${marked ? 'selected' : ''}"
      style="--cardaccent:${WIZARDS[d.mago].color}"
      ${inHand && d.target ? `aria-pressed="${marked}"` : ''}
      ${action ? `data-action="${action}" data-value="${esc(value)}" ${disabled ? 'aria-disabled="true"' : ''}` : ''}>
    ${inHand ? `<div class="card-face">${content}</div>` : content}
  </${tag}>`;
}
function render() {
  handControls.reset();
  stopArenaMotion();
  hideKeyword();
  syncMotionPreference();
  document.documentElement.style.setProperty(
    '--accent',
    run && screen === 'run' ? WIZARDS[run.mage].color : '#19B7D4'
  );
  head();
  if (screen === 'home') renderHome();
  else if (screen === 'select') renderSelect();
  else if (screen === 'run') {
    if (!run) {
      screen = 'home';
      return render();
    }
    if (run.outcome) renderOutcome();
    else if (!run.room) renderMap();
    else if (run.room.battle) renderBattle();
    else renderRoom();
  }
}
function renderHome() {
  app.innerHTML = `<section class="hero"><div class="sigil">${ic('book')}</div><div class="kicker">Roguelike deckbuilder / Edição 0.2.2</div><h1>WIZARD<br>CRAWLER</h1><div class="sub">O grimório das três escolas</div><p>Domine as artes arcanas. Escolha seu caminho.<br>Enfrente o Arquimago do Eclipse.</p><div class="actions">${run && !run.outcome ? btn('Continuar expedição', 'resume', { cls: 'primary', icon: 'arrow' }) : ''}${btn('Nova expedição', 'select', { cls: run && !run.outcome ? '' : 'primary' })}${btn('Consultar grimório', 'catalog', { icon: 'book' })}</div><div class="fine">${profile.unlocked}/3 escolas disponíveis · ${profile.wins} vitórias · ${profile.losses} derrotas</div></section>`;
}
function renderSelect() {
  let desc = [
    'Ataques elétricos, Força e sacrifício de Vida.',
    'Chama acumulativa, propagação e incêndios devastadores.',
    'Barreira, Espinhos e controle do ritmo do combate.',
  ];
  app.innerHTML = `<section class="shell"><div class="kicker">01 / O despertar</div><h2>Escolha sua escola</h2><p>Cada mago tem uma identidade própria e 42 cartas exclusivas.</p><div class="schoolgrid">${mageNames.map((m, j) => `<article class="school ${j >= profile.unlocked ? 'locked' : ''}" style="--school:${WIZARDS[m].color}"><div class="school-emblem">${ic(WIZARDS[m].icon)}</div><h2>${m}</h2><div class="kicker">${WIZARDS[m].title}</div><p>${keywordHTML(desc[j])}</p><div class="stats">${status('heart', CONFIG.magos[m].vida + ' Vida')}${status('book', '10 cartas iniciais')}</div><br>${btn(j < profile.unlocked ? 'Iniciar expedição' : `Vença com ${mageNames[j - 1]}`, 'start', { value: m, disabled: j >= profile.unlocked, icon: j >= profile.unlocked ? 'lock' : 'arrow', cls: j < profile.unlocked ? 'primary' : '' })}</article>`).join('')}</div></section>`;
}
function renderMap() {
  let avail = available(run),
    rows = run.map.length,
    H = rows * 88 + 30;
  let coords = {};
  run.map.forEach((row, j) =>
    row.forEach(
      (n, k) =>
        (coords[n.id] = {
          x: 100 + ((k + 1) * 560) / (row.length + 1),
          y: 45 + j * 88,
        })
    )
  );
  let lines = '';
  for (let n of run.map.flat())
    for (let id of n.next) {
      let a = coords[n.id],
        b = coords[id];
      let active =
        run.path.includes(n.id) &&
        (run.path.includes(id) || avail.includes(id));
      lines += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${active ? '#bca16c' : '#435069'}" stroke-width="${active ? 2.6 : 1.2}" stroke-dasharray="${active ? '0' : '5 5'}"/>`;
    }
  app.innerHTML = `<section class="shell"><div class="sectionhead"><div><div class="kicker">02 / Cartografia</div><h2>O labirinto arcano</h2><p>Escolha uma sala iluminada. Os demais caminhos ficam bloqueados.</p></div><div class="pill">${ic('map')} Seed ${run.initialSeed}</div></div><div class="legend">${Object.keys(
    roomNames
  )
    .map((k) => `<span>${ic(roomIcons[k])}${roomNames[k]}</span>`)
    .join(
      ''
    )}</div><div class="mapwrap" id="mapwrap"><div class="mapboard" style="height:${H}px"><svg class="maplines" viewBox="0 0 760 ${H}" preserveAspectRatio="none">${lines}</svg>${run.map.map((row, l) => `<span class="layerlabel" style="top:${45 + l * 88}px">${l + 1}</span>${row.map((n) => `<button class="node ${avail.includes(n.id) ? 'available' : run.path.includes(n.id) ? 'done' : ''}" style="left:${(coords[n.id].x / 760) * 100}%;top:${coords[n.id].y}px" data-action="enter" data-value="${n.id}" ${avail.includes(n.id) ? '' : 'disabled'} aria-label="Camada ${l + 1}: ${roomNames[n.type]}">${ic(roomIcons[n.type])}<span>${roomNames[n.type]}</span></button>`).join('')}`).join('')}</div></div><p class="fine">${run.path.length} salas resolvidas · ${run.map.length} no percurso · Vida e ouro persistem entre salas.</p></section>`;
  document.getElementById('mapwrap').scrollTop = Math.max(
    0,
    run.path.length * 88 - 90
  );
}
function statusHTML(e, b) {
  return Object.entries(combatStatuses(e, b))
    .filter(([k, v]) => v > 0)
    .map(
      ([k, v]) =>
        `<span class="status">${ic(statusIcons[k] || 'sparkles')}${keywordSpan(`${GLOSSARY[k].name} ${v}`, k, k === 'flame' ? `Próximo dano: ${(v * (v + 1)) / 2}.` : '')}</span>`
    )
    .join('');
}
function intentHTML(b, e) {
  if (e.hp <= 0) return '<span>Derrotado</span>';
  let [k, n, m = 1] = intention(e);
  return `${ic(statusIcons[k])}${keywordSpan(`${NAMES[k]} ${k === 'attack' ? damageValue(e, b.p, n) : n}${m > 1 ? ' × ' + m : ''}`, k)}`;
}
function entityContent(b, entity, intent, icon) {
  return `<div class="intent">${intent}</div>
    <div class="portrait">${ic(icon)}</div>
    <strong>${esc(entity.name)}</strong>
    <div class="lifeBar"><div style="width:${(entity.hp / entity.max) * 100}%"></div></div>
    <small>${entity.hp}/${entity.max} Vida</small>
    <div class="statuses">${statusHTML(entity, b)}</div>`;
}

function renderBattle() {
  const previousScroll = app.querySelector('.hand')?.scrollLeft || 0;
  const focusedCard = document.activeElement?.closest(
    '.hand .card:focus-visible'
  );
  const { battle: b, type } = run.room;
  const card = b.hand.find((x) => x.uid === selected);
  const target = card && CARDS[card.i].target;
  const title =
    type === 'boss'
      ? 'O Eclipse'
      : type === 'elite'
        ? 'O guardião'
        : 'Arena arcana';
  const player = entityContent(
    b,
    b.p,
    b.powers.length ? `${b.powers.length} poderes ativos` : 'Sua escola',
    WIZARDS[run.mage].icon
  );
  const enemies = b.enemies
    .map((enemy) => {
      const alive = enemy.hp > 0;
      const icon =
        enemy.kind === 7 ? 'crown' : enemy.kind >= 5 ? 'skull' : 'swords';
      return `<button class="entity enemy ${alive ? '' : 'dead'} ${target && alive ? 'selected' : ''}"
      data-action="target" data-value="${enemy.slot}" data-name="${esc(enemy.name)}"
      ${!target || !alive || locked ? 'aria-disabled="true"' : ''} aria-label="Alvo ${esc(enemy.name)}">
      ${entityContent(b, enemy, intentHTML(b, enemy), icon)}
    </button>`;
    })
    .join('');
  const piles = Object.entries({
    draw: 'Compra',
    discard: 'Descarte',
    exhaust: 'Exaustão',
    powers: 'Poderes',
  });
  const pileButtons = piles
    .map(([key, label]) =>
      btn(`${label} ${b[key].length}`, 'pile', { value: key })
    )
    .join('');
  const endButton = b.result
    ? btn(
        b.result === 'win' ? 'Receber recompensa' : 'Ver resultado',
        'battlefinish',
        { cls: 'primary', icon: 'arrow' }
      )
    : btn('Encerrar turno', 'end', { cls: 'primary', disabled: locked });
  const instruction = b.result
    ? 'Combate concluído.'
    : locked
      ? 'Resolvendo ação...'
      : target
        ? `Escolha um alvo para ${esc(CARDS[card.i].nome)}. Use as setas ou Tab e confirme com Enter.`
        : 'Arraste ataques e cartas com alvo até um inimigo. Solte as outras cartas sobre seu mago.';
  const hand = b.hand
    .map((c) => cardHTML(c, 'play', c.uid, locked || !canPlay(b, c), b))
    .join('');
  const log = b.log
    .slice(-12)
    .map((x) => `<p>${keywordHTML(x)}</p>`)
    .join('');
  app.innerHTML = `<section class="battle">
    <div class="sectionhead">
      <div><div class="kicker">03 / ${roomNames[type]} · Sala ${run.path.length + 1}</div><h2>${title}</h2></div>
      <div class="pill">Turno ${b.turn}</div>
    </div>
    <div class="arena">
      <canvas id="arenaCanvas" width="1100" height="300" aria-hidden="true"></canvas>
      <div class="entity player cast-zone">${player}</div>${enemies}
    </div>
    <div class="combatline">
      <div class="energyOrb">${ic('flask')}${keywordSpan(`${b.energy} / 3 Elixir`, 'energy')}</div>
      <div class="actions">${pileButtons}</div>${endButton}
    </div>
    <div class="muted" id="hand-instruction" aria-live="polite">${instruction}</div>
    <div class="preview-target" aria-live="polite"></div>
    <div class="hand">${hand || '<div class="empty">Mão vazia.</div>'}</div>
    <div class="log" aria-label="Registro do combate">${log}</div>
  </section>`;
  let logEl = app.querySelector('.log');
  logEl.scrollTop = logEl.scrollHeight;
  const handEl = app.querySelector('.hand');
  handEl.scrollLeft = previousScroll;
  if (focusedCard) {
    const replacement = handEl.querySelector(
      `[data-value="${focusedCard.dataset.value}"]`
    );
    const fallback =
      handEl.querySelector('.card:not([aria-disabled])') ||
      app.querySelector('[data-action="end"]');
    (replacement || fallback)?.focus({ preventScroll: true });
  }
  startArenaMotion(app.querySelector('#arenaCanvas'), WIZARDS[run.mage].color);
  refreshDamagePreviews();
}
function renderRoom() {
  let room = run.room;
  let title = {
    tesouro: 'O relicário perdido',
    loja: 'O mercante arcano',
    descanso: 'O santuário silencioso',
  }[room.type];
  app.innerHTML = `<section class="shell"><div class="kicker">${roomNames[room.type]} / Sala ${run.path.length + 1}</div><h2>${title}</h2>${room.type === 'descanso' ? `<div class="panel center" style="margin-top:24px"><div class="school-emblem" style="--school:#bca16c">${ic('flame')}</div><h3>Descanse e restaure suas forças.</h3><p>Vida atual: ${run.hp}/${run.max}. Dormir recupera ${run.max - run.hp} de Vida.</p>${btn('Dormir e continuar', 'rest', { cls: 'primary' })}</div>` : room.type === 'tesouro' ? `<p>Escolha uma das três cartas para adicionar ao deck da expedição.</p><div class="card-grid">${room.offers.map((o, j) => cardHTML({ i: o.i, level: 0 }, 'treasure', j, false, null, 'Adicionar ao deck')).join('')}</div><div class="actions" style="margin-top:20px">${CONFIG.recusar_tesouro ? btn('Recusar tesouro', 'treasure', { value: -1 }) : ''}</div>` : `<p>Seis ofertas; cada uma pode ser comprada uma vez. Ouro disponível: <strong>${run.gold}</strong>.</p><div class="card-grid">${room.offers.map((o, j) => cardHTML({ i: o.i, level: 0 }, 'buy', j, o.sold || run.gold < o.price, null, o.sold ? 'Vendido' : `${o.price} ouro · Comprar`)).join('')}</div><div class="panel" style="margin-top:24px"><h3>Oficina de aprimoramento</h3><p>Melhore uma carta do deck por ${CONFIG.precos.aprimoramento} ouro.</p><div class="actions">${btn('Escolher carta', 'upgradeMenu', { disabled: run.gold < CONFIG.precos.aprimoramento || !run.deck.some((c) => !c.level || c.i === 22) })}${btn('Sair da loja', 'leave', { cls: 'primary', icon: 'arrow' })}</div></div>`}</section>`;
}
function renderOutcome() {
  const win = run.outcome === 'win';
  app.innerHTML = `<section class="shell"><div class="panel outcome">${ic(win ? 'crown' : 'skull')}<div class="kicker">Expedição concluída</div><h2>${win ? 'Vitória arcana' : 'O labirinto venceu'}</h2><p>${win ? `${run.mage} derrotou o Arquimago do Eclipse.${run.mage === 'Tesla' ? ' Hefesto está disponível.' : run.mage === 'Hefesto' ? ' Netuno está disponível.' : ''}` : 'Sua Vida chegou a zero. Uma nova expedição começa com o deck inicial.'}</p><div class="resultStat"><div><strong>${run.path.length + (win ? 1 : 0)}</strong><small>Salas vencidas</small></div><div><strong>${run.deck.length}</strong><small>Cartas no deck</small></div><div><strong>${run.gold}</strong><small>Ouro restante</small></div></div>${btn('Nova expedição', 'select', { cls: 'primary' })} ${btn('Menu principal', 'home')}</div></section>`;
}
function openModal(html) {
  hideKeyword();
  if (!modal.open) modal.showModal();
  modalContent.innerHTML = html;
}
function closeModal() {
  hideKeyword();
  if (chooser) return;
  modal.close();
}
function displayCards(title, items) {
  openModal(
    `<div class="sectionhead"><h3>${esc(title)} (${items.length})</h3>${btn('Fechar', 'close')}</div><div class="card-grid">${items.map((c) => cardHTML(c)).join('') || '<p>Nenhuma carta nesta pilha.</p>'}</div>`
  );
}
function catalog() {
  openModal(
    `<div class="sectionhead"><h3>Grimório · 126 modelos</h3>${btn('Fechar', 'close')}</div><p>Consulte qualquer escola, mesmo antes do desbloqueio.</p><div class="filters"><input id="searchCards" placeholder="Buscar carta" aria-label="Buscar carta"><select id="schoolFilter" aria-label="Escola"><option value="">Todas as escolas</option>${mageNames.map((m) => `<option>${m}</option>`).join('')}</select><select id="rarityFilter" aria-label="Raridade"><option value="">Todas as raridades</option>${['inicial', 'comum', 'incomum', 'rara'].map((m) => `<option>${m}</option>`).join('')}</select><label><input id="plusFilter" type="checkbox"> Aprimoradas</label></div><div id="catalogGrid" class="card-grid"></div>`
  );
  function update() {
    hideKeyword();
    let q = document
        .getElementById('searchCards')
        .value.toLocaleLowerCase('pt-BR'),
      m = document.getElementById('schoolFilter').value,
      r = document.getElementById('rarityFilter').value,
      level = +document.getElementById('plusFilter').checked;
    document.getElementById('catalogGrid').innerHTML = CARDS.filter(
      (c) =>
        (!m || c.mago === m) &&
        (!r || c.raridade === r) &&
        c.nome.toLocaleLowerCase('pt-BR').includes(q)
    )
      .map((c) => cardHTML({ i: c.index, level }))
      .join('');
  }
  modalContent
    .querySelectorAll('input,select')
    .forEach((e) => e.addEventListener('input', update));
  update();
}
function choose(list, label) {
  return new Promise((resolve) => {
    chooser = { list, resolve };
    openModal(
      `<h3>${esc(label)}</h3><p>Selecione uma carta para concluir o efeito.</p><div class="card-grid">${list.map((c, j) => cardHTML(c, 'choice', j)).join('')}</div>`
    );
  });
}
function help() {
  openModal(
    `<div class="sectionhead"><h3>Como jogar</h3>${btn('Fechar', 'close')}</div><p>Escolha uma das três entradas. Resolva a sala e siga pelos caminhos ligados ao nó atual. Chegue ao boss final para desbloquear a escola seguinte.</p><p>Você tem 3 Elixir a cada turno. Arraste ataques e cartas com alvo até um inimigo, mesmo quando houver apenas um. Ataques em área e aleatórios podem ser soltos sobre qualquer inimigo vivo. Para jogar as demais cartas, arraste até seu mago. Um deslize lateral no toque percorre a mão.</p><p>Para jogar pelo teclado, use 1–9 ou 0, ou Enter sobre uma carta. Se houver um alvo, escolha com as setas ou Tab e confirme com Enter. Esc cancela. Fora dos botões, Enter encerra o turno.</p><p>O dano dos Ataques na mão é calculado para o inimigo destacado. Passe o mouse, toque ou foque outro inimigo para mudar o alvo da prévia. A perda de Vida considera a Barreira. Golpes aleatórios mostram a faixa possível.</p><p>Palavras coloridas têm explicação ao passar o mouse, tocar ou focar pelo teclado.</p>${Object.entries(
      GLOSSARY
    )
      .map(
        ([k, g]) =>
          `<p><strong>${keywordSpan(g.name, k)}</strong> — ${esc(g.desc)}</p>`
      )
      .join('')}`
  );
}
function settings() {
  const options = Object.entries(motionModes)
    .map(
      ([value, label]) =>
        `<option value="${value}" ${value === profile.motionMode ? 'selected' : ''}>${label}</option>`
    )
    .join('');
  openModal(
    `<div class="sectionhead"><h3>Configurações</h3>${btn('Fechar', 'close')}</div>
    <p><label for="motion-mode">Animações</label> <select id="motion-mode" aria-describedby="motion-status">${options}</select></p>
    <p id="motion-status" class="muted" aria-live="polite"></p>
    <p><label><input type="checkbox" id="mute" ${profile.mute ? 'checked' : ''}> Silenciar áudio</label> (efeitos sonoros simples)</p>
    <p>Progresso local: ${profile.unlocked}/3 escolas; ${profile.wins} vitórias; ${profile.losses} derrotas.</p>${btn('Reiniciar todo o progresso', 'reset')}`
  );
  syncMotionPreference();
  modalContent
    .querySelector('#motion-mode')
    .addEventListener('change', (event) => {
      profile.motionMode = event.target.value;
      save();
      render();
    });
  modalContent.querySelector('#mute').addEventListener('change', (event) => {
    profile.mute = event.target.checked;
    save();
  });
}
function beep() {
  if (profile.mute) return;
  try {
    let ac = new (window.AudioContext || window.webkitAudioContext)(),
      o = ac.createOscillator(),
      g = ac.createGain();
    o.connect(g);
    g.connect(ac.destination);
    o.frequency.value = 220;
    g.gain.setValueAtTime(0.035, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.14);
    o.start();
    o.stop(ac.currentTime + 0.15);
    o.onended = () => ac.close();
  } catch (e) {}
}
function completeBattle() {
  let outcome = settle(run);
  if (outcome) {
    if (outcome.result === 'win' || outcome.result === 'loss') {
      profile.unlocked = progression(
        profile.unlocked,
        run.mage,
        outcome.result === 'win'
      );
      if (outcome.result === 'win') profile.wins++;
      else profile.losses++;
    }
    save();
  }
  if (run.outcome) {
    render();
    return;
  }
  if (run.room?.reward !== undefined) {
    openModal(
      `<div class="center"><div class="school-emblem" style="--school:#bca16c">${ic('coins')}</div><h3>Combate vencido</h3><p>Você recebeu ${run.room.reward} ouro.</p>${btn('Voltar ao mapa', 'claim', { cls: 'primary', icon: 'arrow' })}</div>`
    );
  }
}
function handMode(card) {
  const model = CARDS[card.i];
  return model.target ? 'target' : model.type === 'Ataque' ? 'area' : 'cast';
}
function handAction(uid) {
  const battle = currentBattle();
  if (!battle || locked || modal.open) return null;
  const card = battle.hand.find((item) => item.uid === uid);
  return card && canPlay(battle, card)
    ? { battle, card, mode: handMode(card) }
    : null;
}
function playDroppedCard(uid, slot) {
  const action = handAction(uid);
  if (!action) return;
  const { battle, card, mode } = action;
  const enemy = alive(battle).find((item) => item.slot === slot);
  if (mode === 'cast' ? slot !== null : !enemy) return;
  useCard(card, mode === 'target' ? enemy : null, true);
}
async function useCard(c, e, fromDrop = false) {
  const b = currentBattle();
  if (locked || !b || !canPlay(b, c)) return;
  if (CARDS[c.i].target && (!e || !alive(b).includes(e))) return;
  await runCombatAction(b, {
    previousHand: b.hand,
    prepare: () => (fromDrop ? pause(130) : cardLaunch(c.uid)),
    resolve: async () => {
      await play(run, b, c, e, choose);
      beep();
    },
    errorMessage: 'Erro ao resolver carta.',
  });
}
async function resolveEndTurn(b) {
  if (locked || b.result) return;
  await runCombatAction(b, {
    previousHand: b.hand.filter((card) => card.i === 63),
    prepare: () => discardHand(b),
    resolve: () => endTurn(run, b),
    errorMessage: 'Erro ao resolver o turno.',
  });
}
async function dispatch(a, v, keyboard = false) {
  if (a === 'choice' && chooser) {
    let c = chooser;
    chooser = null;
    modal.close();
    c.resolve(c.list[Number(v)]);
    return;
  }
  if (locked || handControls.inProgress()) return;
  const b = run?.room?.battle;
  switch (a) {
    case 'home':
      screen = 'home';
      break;
    case 'resume':
      screen = 'run';
      break;
    case 'select':
      screen = 'select';
      break;
    case 'start':
      if (mageNames.indexOf(v) < 0 || mageNames.indexOf(v) >= profile.unlocked)
        return;
      if (run && !run.outcome && !confirm('Abandonar a expedição atual?'))
        return;
      run = newRun(v);
      screen = 'run';
      selected = null;
      save();
      break;
    case 'enter':
      if (enter(run, v)) {
        selected = null;
        previewSlot = null;
        save();
      }
      break;
    case 'play': {
      const action = handAction(Number(v));
      if (!action) return;
      const { card, mode } = action;
      if (!keyboard) {
        app.querySelector('#hand-instruction').textContent =
          mode === 'cast'
            ? 'Arraste esta carta até seu mago e solte para jogar.'
            : 'Arraste esta carta até um inimigo e solte para jogar.';
        return;
      }
      if (mode !== 'target') {
        await useCard(card, null);
        return;
      }
      selected = card.uid;
      render();
      app.querySelector('.arena .enemy:not([aria-disabled])')?.focus();
      return;
    }
    case 'target': {
      if (!keyboard) return;
      const c = b?.hand.find((x) => x.uid === selected);
      const e = b && alive(b).find((x) => x.slot === Number(v));
      if (c && e && handMode(c) === 'target') {
        previewSlot = e.slot;
        await useCard(c, e);
        return;
      }
      break;
    }
    case 'end':
      if (b && !b.result) {
        await resolveEndTurn(b);
        return;
      }
      break;
    case 'battlefinish':
      completeBattle();
      return;
    case 'claim':
      closeModal();
      if (run.room?.settled) finishRoom(run);
      save();
      break;
    case 'treasure':
      if (treasure(run, Number(v))) save();
      break;
    case 'rest':
      if (rest(run)) save();
      break;
    case 'buy':
      if (buy(run, Number(v))) {
        save();
        notify('Carta adicionada ao deck.');
      }
      break;
    case 'upgradeMenu':
      openModal(
        `<div class="sectionhead"><h3>Aprimorar carta</h3>${btn('Fechar', 'close')}</div><div class="card-grid">${run.deck
          .filter((c) => !c.level || c.i === 22)
          .map((c) =>
            cardHTML(
              c,
              'upgrade',
              c.uid,
              false,
              null,
              `${CONFIG.precos.aprimoramento} ouro`
            )
          )
          .join('')}</div>`
      );
      return;
    case 'upgrade':
      if (upgrade(run, Number(v))) {
        save();
        closeModal();
        notify('Carta aprimorada.');
      }
      break;
    case 'leave':
      if (run.room?.type === 'loja') finishRoom(run);
      save();
      break;
    case 'catalog':
      catalog();
      return;
    case 'deck':
      displayCards('Deck da expedição', run.deck);
      return;
    case 'pile':
      if (b && ['draw', 'discard', 'exhaust', 'powers'].includes(v))
        displayCards(
          {
            draw: 'Pilha de compra',
            discard: 'Descarte',
            exhaust: 'Exaustão',
            powers: 'Poderes ativos',
          }[v],
          b[v]
        );
      return;
    case 'help':
      help();
      return;
    case 'settings':
      settings();
      return;
    case 'close':
      closeModal();
      return;
    case 'reset':
      if (confirm('Apagar todos os desbloqueios, estatísticas e expedição?')) {
        profile = {
          unlocked: 1,
          wins: 0,
          losses: 0,
          motionMode: profile.motionMode,
          mute: profile.mute,
        };
        run = null;
        screen = 'home';
        closeModal();
        save();
      }
      break;
    default:
      return;
  }
  render();
}
document.addEventListener('click', (e) => {
  let b = e.target.closest('[data-action]');
  if (b && !b.disabled && b.getAttribute('aria-disabled') !== 'true')
    dispatch(b.dataset.action, b.dataset.value, e.detail === 0);
});
modal.addEventListener('cancel', (e) => {
  if (chooser) e.preventDefault();
});
document.addEventListener('keydown', (e) => {
  if (modal.open || locked || screen !== 'run' || !run?.room?.battle) return;
  if (e.key === 'Escape' && handControls.cancel()) {
    e.preventDefault();
    return;
  }
  if (handControls.inProgress()) return;
  if (e.key === 'Escape' && selected !== null) {
    const uid = selected;
    selected = null;
    render();
    app.querySelector(`.hand .card[data-value="${uid}"]`)?.focus();
    return;
  }
  if (
    selected !== null &&
    ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)
  ) {
    const enemies = [
      ...app.querySelectorAll('.arena .enemy:not([aria-disabled])'),
    ];
    if (enemies.length) {
      e.preventDefault();
      const step = ['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 1;
      const index = enemies.indexOf(document.activeElement);
      enemies[
        index < 0 ? 0 : (index + step + enemies.length) % enemies.length
      ].focus();
    }
    return;
  }
  if (['INPUT', 'SELECT', 'BUTTON'].includes(e.target.tagName)) return;
  if (e.key === 'Enter') {
    e.preventDefault();
    dispatch('end');
  } else if (/^[0-9]$/.test(e.key)) {
    let b = run.room.battle,
      c = b.hand[e.key === '0' ? 9 : Number(e.key) - 1];
    if (c) dispatch('play', c.uid, true);
  }
});
const handControls = installHandControls(app, {
  getMode: (uid) => handAction(uid)?.mode,
  onTarget: setPreviewTarget,
  onDrop: playDroppedCard,
});
systemMotion.addEventListener('change', syncMotionPreference);
render();
