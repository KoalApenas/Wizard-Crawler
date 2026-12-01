/* Damage previews and visual-only combat sequencing. */
let previewSlot = null,
  previewRevision = 0;
const SIMPLE_DAMAGE = new Set([
  0, 1, 2, 4, 6, 9, 12, 16, 17, 18, 19, 20, 22, 23, 35, 42, 44, 46, 48, 85, 91,
  93, 97, 106, 111,
]);
function previewTarget(b) {
  let e = alive(b).find((e) => e.slot === previewSlot) || alive(b)[0];
  if (e) previewSlot = e.slot;
  return e;
}
function currentBattle() {
  return screen === 'run' && !run?.outcome ? run?.room?.battle : null;
}
function setPreviewTarget(el) {
  let b = currentBattle();
  if (!b || locked || b.result || modal.open) return;
  let slot = Number(el.dataset.value);
  if (previewSlot === slot || !alive(b).some((e) => e.slot === slot)) return;
  previewSlot = slot;
  return refreshDamagePreviews();
}
function describePreview(p) {
  if (p.random) {
    let range = p.min === p.max ? String(p.min) : `${p.min}–${p.max}`;
    return {
      headline: `${range} × ${p.count} aleatórios`,
      detail: `Neste alvo: ${p.perHit} por golpe`,
      title:
        'Os alvos são sorteados a cada golpe. A faixa mostra o dano possível antes da Barreira; o total por inimigo é incerto.',
    };
  }
  let expr =
    p.hits.length > 1
      ? p.perHit !== null
        ? `${p.perHit} × ${p.hits.length} = ${p.total}`
        : `${p.hits.join(' + ')} = ${p.total}`
      : String(p.total);
  return {
    headline: expr,
    detail: `Vida −${p.life}${p.blocked ? ` · Barreira −${p.blocked}` : ''}`,
    title:
      'Dano calculado antes da Barreira; a perda de Vida é limitada pela Vida restante. Golpes interrompidos por derrota não entram no total.',
  };
}
async function refreshDamagePreviews() {
  const revision = ++previewRevision,
    b = currentBattle();
  if (!b || b.result || locked) return;
  const target = previewTarget(b);
  if (!target) return;
  const label = app.querySelector('.preview-target');
  if (label)
    label.textContent = `Prévia de dano em: ${target.name}${alive(b).filter((e) => e.name === target.name).length > 1 ? ` (${target.slot + 1})` : ''}. Passe o mouse ou toque em outro inimigo.`;
  app
    .querySelectorAll('.enemy')
    .forEach((el) =>
      el.classList.toggle(
        'previewed',
        Number(el.dataset.value) === target.slot &&
          !el.classList.contains('dead')
      )
    );
  const cards = [...app.querySelectorAll('.hand .card[data-action="play"]')];
  await Promise.all(
    cards.map(async (el) => {
      let c = b.hand.find((x) => x.uid === Number(el.dataset.value)),
        out = el.querySelector('.damage-preview');
      if (!c || !out) return;
      try {
        const p = await previewDamage(run, b, c, target);
        if (!p || revision !== previewRevision || !el.isConnected || locked)
          return;
        const d = describePreview(p);
        out.innerHTML = `<span class="preview-head">${esc(p.all ? 'Dano neste alvo' : 'Dano')}: <b>${esc(d.headline)}</b></span><span class="preview-detail">${esc(d.detail)}</span>`;
        out.title = d.title;
        out.dataset.total = p.random ? 'random' : String(p.total);
        out.dataset.target = String(target.slot);
        // Simple direct attacks replace their printed per-hit damage. Formula-based and AoE
        // descriptions retain their formula/base text, with the real calculated value above.
        let desc = el.querySelector('.carddesc-text'),
          text = cardText(c),
          m =
            SIMPLE_DAMAGE.has(c.i) && p.perHit !== null
              ? text.match(/\b(\d+) de dano\b/i)
              : null;
        if (m) {
          let i = m.index,
            base = Number(m[1]),
            n = p.perHit;
          desc.innerHTML =
            keywordHTML(text.slice(0, i)) +
            `<span class="live-damage ${n > base ? 'buffed' : n < base ? 'weakened' : ''}" title="Dano base: ${base}; calculado para o alvo atual">${n}</span>` +
            keywordHTML(text.slice(i + m[1].length));
        } else if (!desc.querySelector('.keyword[aria-describedby]'))
          desc.innerHTML = keywordHTML(text);
      } catch (err) {
        if (revision === previewRevision && el.isConnected) {
          out.textContent = 'Prévia indisponível';
          console.error(err);
        }
      }
    })
  );
}
document.addEventListener('pointerover', (e) => {
  let el = e.target.closest?.('.arena .enemy');
  if (el && e.pointerType !== 'touch') setPreviewTarget(el);
});
document.addEventListener('pointerdown', (e) => {
  let el = e.target.closest?.('.arena .enemy');
  if (el) setPreviewTarget(el);
});
document.addEventListener('focusin', (e) => {
  let el = e.target.closest?.('.arena .enemy');
  if (el) setPreviewTarget(el);
});
function lockCombatUI() {
  previewRevision++;
  hideKeyword();
  app.querySelector('.battle')?.classList.add('is-resolving');
  app.querySelectorAll('.hand .card,.arena .enemy').forEach((el) => {
    el.setAttribute('aria-disabled', 'true');
    el.classList.remove('selected');
  });
  let end = app.querySelector('[data-action=end]');
  if (end) end.disabled = true;
  let msg = app.querySelector('.battle > .muted');
  if (msg) msg.textContent = 'Resolvendo ação...';
  let label = app.querySelector('.preview-target');
  if (label)
    label.textContent = 'Ação em andamento · aguarde a sequência de combate.';
}
const pause = (ms) =>
  reducedMotion()
    ? Promise.resolve()
    : new Promise((resolve) => setTimeout(resolve, ms));
function fxEntity(key) {
  return key === 'player'
    ? app.querySelector('.arena .player')
    : app.querySelector(`.arena .enemy[data-value="${key}"]`);
}
function combatStatuses(e, b) {
  return {
    barrier: e.barrier,
    strength: strength(e),
    thorns: thorns(e),
    flame: e.flame,
    vulnerable: e.vulnerable,
    weak: e.weak,
    inertia: e.inertia,
    ...(e === b.p ? { heat: b.heat, echo: b.echo, cap: b.cap } : {}),
  };
}
function fxState(snap) {
  let entities = [
    ['player', snap.p],
    ...snap.enemies.map((e) => [String(e.slot), e]),
  ];
  return Object.fromEntries(
    entities.map(([key, e]) => [key, { hp: e.hp, ...combatStatuses(e, snap) }])
  );
}
function recordVisuals(b) {
  const events = [];
  let before = fxState(combatSnapshot(b));
  let activePowers = new Set(b.powers.map((card) => card.uid));
  const off = observeCombat(b, (event, state) => {
    let snap = combatSnapshot(state),
      now = fxState(snap),
      gains = [];
    for (let [key, v] of Object.entries(now))
      for (let [k, n] of Object.entries(v))
        if (k !== 'hp' && n > (before[key]?.[k] || 0))
          gains.push({ key, k, delta: n - (before[key]?.[k] || 0) });
    let heals = Object.keys(now)
      .filter((k) => now[k].hp > before[k]?.hp)
      .map((k) => ({ key: k, delta: now[k].hp - before[k].hp }));
    const newPowers = snap.powers.filter(
      (card) => !activePowers.has(card.uid)
    ).length;
    if (event.type !== 'change' || gains.length || heals.length || newPowers)
      events.push({ ...event, snap, gains, heals, newPowers });
    before = now;
    activePowers = new Set(snap.powers.map((card) => card.uid));
  });
  return { events, off };
}
function patchCombat(snap) {
  for (let [key, e] of [
    ['player', snap.p],
    ...snap.enemies.map((e) => [String(e.slot), e]),
  ]) {
    let el = fxEntity(key);
    if (!el) continue;
    el.querySelector('.lifeBar div').style.width = `${(100 * e.hp) / e.max}%`;
    el.querySelector('small').textContent = `${e.hp}/${e.max} Vida`;
    el.classList.toggle('dead', e.hp <= 0);
    let status = el.querySelector('.statuses'),
      markup = statusHTML(e, snap);
    if (status.innerHTML !== markup) status.innerHTML = markup;
    let intent = el.querySelector('.intent');
    if (key !== 'player') intent.innerHTML = intentHTML(snap, e);
    else
      intent.textContent = snap.powers.length
        ? `${snap.powers.length} poderes ativos`
        : 'Sua escola';
  }
  let life = topbar.querySelector('.life');
  if (life)
    life.innerHTML =
      ic('heart') + keywordHTML(`${snap.p.hp}/${snap.p.max} Vida`);
  let orb = app.querySelector('.energyOrb');
  if (orb)
    orb.innerHTML =
      ic('flask') + keywordSpan(`${snap.energy} / 3 Elixir`, 'energy');
  let logEl = app.querySelector('.log');
  if (logEl)
    logEl.innerHTML = snap.log
      .slice(-1)
      .map((x) => `<p>${keywordHTML(x)}</p>`)
      .join('');
  let turn = app.querySelector('.battle .sectionhead .pill');
  if (turn) turn.textContent = `Turno ${snap.turn}`;
}
function restartFX(el, cls) {
  if (!el || reducedMotion()) return;
  if (['fx-hit', 'fx-lunge-left', 'fx-lunge-right', 'fx-cast'].includes(cls))
    el.classList.remove('fx-hit', 'fx-lunge-left', 'fx-lunge-right', 'fx-cast');
  else el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}
function floatFX(el, text, color, offset = 0) {
  if (!el || reducedMotion()) return;
  let p = document.createElement('span');
  p.className = 'combat-float';
  p.textContent = text;
  p.style.setProperty('--fx-color', color);
  p.style.setProperty('--fx-offset', offset + 'px');
  p.setAttribute('aria-hidden', 'true');
  el.append(p);
  setTimeout(() => p.remove(), 660);
}
function impactFX(el, kind, color, status) {
  const portrait = el?.querySelector('.portrait');
  if (!portrait || reducedMotion()) return;

  const burst = document.createElement('span');
  burst.className = 'combat-impact';
  burst.dataset.impact = kind;
  if (status) burst.dataset.status = status;
  burst.style.setProperty('--impact-color', color);
  burst.setAttribute('aria-hidden', 'true');

  for (let i = 0; i < 6; i++) {
    const spark = document.createElement('span');
    spark.className = 'combat-spark';
    burst.append(spark);
  }
  portrait.append(burst);
  setTimeout(() => burst.remove(), 520);
}
function glowEntity(el, color) {
  if (!el) return;
  el.style.setProperty('--status-glow', color);
  restartFX(el, 'fx-status-glow');
}
function statusFX(g, i = 0) {
  let el = fxEntity(g.key),
    color = GLOSSARY[g.k]?.color || '#d8c68c';
  if (!el) return;
  glowEntity(el, color);
  let portrait = el.querySelector('.portrait');
  portrait.style.setProperty('--fx-color', color);
  restartFX(portrait, 'fx-status');
  impactFX(el, 'status', color, g.k);
  floatFX(el, `+${g.delta} ${GLOSSARY[g.k]?.name || g.k}`, color, i * 14);
}
function healFX(heal) {
  const el = fxEntity(heal.key);
  const color = '#9ee6a5';
  glowEntity(el, color);
  impactFX(el, 'heal', color);
  floatFX(el, `+${heal.delta} Vida`, color);
}
function powerFX(count) {
  const el = fxEntity('player');
  const color = GLOSSARY.power.color;
  glowEntity(el, color);
  restartFX(el?.querySelector('.portrait'), 'fx-cast');
  impactFX(el, 'power', color);
  floatFX(
    el,
    count === 1 ? 'Poder ativado' : `${count} poderes ativados`,
    color
  );
}
async function turnBanner(text) {
  let arena = app.querySelector('.arena');
  if (!arena || reducedMotion()) return;
  let el = document.createElement('div');
  el.className = 'turn-banner';
  el.textContent = text;
  el.setAttribute('role', 'status');
  arena.append(el);
  await pause(480);
  el.remove();
}
function combatSounds(event) {
  const sounds = [];
  if (event.type === 'damage') {
    if (event.blocked > 0) sounds.push('barrier');
    if (event.loss > 0)
      sounds.push(event.source === event.target && !event.attack ? 'flame' : 'sword');
  }
  if (event.gains.some(({ k }) => k === 'flame')) sounds.push('flame');
  if (
    event.gains.some(({ k }) => k !== 'flame') ||
    event.heals.length ||
    event.newPowers
  )
    sounds.push('status');
  return sounds;
}
async function playVisuals(events, playedCard) {
  if (reducedMotion()) {
    for (const sound of new Set(events.flatMap(combatSounds)))
      gameAudio.play(sound);
    return;
  }
  const tempo = Math.min(1, 14 / Math.max(14, events.length));
  const paced = (ms) => pause(Math.max(35, ms * tempo));
  const mage = run.mage;
  // A card can both strike and apply a state. Give each direct hit its own
  // trajectory, and also show a cast for targets reached only by a spell.
  const struckTargets = new Set(
    events
      .filter((event) => event.attack && event.source === 'player')
      .map((event) => event.target)
  );
  for (let event of events) {
    if (playedCard && event.type === 'change') {
      for (const { key, k } of event.gains) {
        if (key === 'player' || struckTargets.has(key)) continue;
        if (!['flame', 'vulnerable', 'weak', 'inertia'].includes(k)) continue;
        playArenaElement(mage, fxEntity('player'), fxEntity(key));
        struckTargets.add(key);
      }
    }
    if (event.type === 'enemyAction' && event.kind !== 'attack') {
      restartFX(fxEntity(event.source)?.querySelector('.portrait'), 'fx-cast');
      await paced(140);
    }
    if (event.attack && event.source !== event.target) {
      const source = fxEntity(event.source);
      if (source) {
        if (event.source === 'player')
          playArenaElement(mage, source, fxEntity(event.target));
        restartFX(
          source.querySelector('.portrait'),
          event.source === 'player' ? 'fx-lunge-right' : 'fx-lunge-left'
        );
        await paced(115);
      }
    }
    patchCombat(event.snap);
    combatSounds(event).forEach((sound) => gameAudio.play(sound));
    if (event.type === 'damage') {
      const target = fxEntity(event.target);
      if (event.loss > 0) {
        if (event.target === 'player')
          restartFX(target?.closest('.battle'), 'fx-player-damage');
        // Chama é o golpe não ofensivo que tem a própria entidade como origem.
        const burn = event.source === event.target && !event.attack;
        const color = burn ? GLOSSARY.flame.color : '#ff9b90';
        restartFX(target?.querySelector('.portrait'), 'fx-hit');
        impactFX(target, 'damage', color, burn ? 'flame' : undefined);
        floatFX(target, `−${event.loss} Vida${burn ? ' · Chama' : ''}`, color);
      }
      if (event.blocked > 0) {
        restartFX(target?.querySelector('.portrait'), 'fx-block');
        impactFX(target, 'block', GLOSSARY.barrier.color);
        floatFX(
          target,
          `${event.blocked} bloqueado`,
          GLOSSARY.barrier.color,
          event.loss ? 18 : 0
        );
      }
      if (!event.loss && !event.blocked && event.damage === 0)
        floatFX(target, '0 dano', '#aeb8cb');
      if (target?.classList.contains('dead')) restartFX(target, 'fx-defeat');
    }
    for (let [i, g] of event.gains.entries())
      statusFX(g, event.type === 'damage' ? i + 1 : i);
    for (let h of event.heals) healFX(h);
    if (event.newPowers) powerFX(event.newPowers);
    if (event.type === 'enemyTurn') await turnBanner('Turno dos inimigos');
    else if (event.type === 'turn')
      await turnBanner(`Seu turno · ${event.snap.turn}`);
    else if (event.type === 'damage') await paced(310);
    else if (event.gains.length || event.heals.length) await paced(340);
    else if (event.newPowers) await paced(180);
  }
  await pause(220);
}
function animateHandIn(oldUids) {
  if (reducedMotion()) return;
  let i = 0;
  for (let el of app.querySelectorAll('.hand .card'))
    if (!oldUids.has(Number(el.dataset.value))) {
      el.style.setProperty('--draw-delay', Math.min(i++, 6) * 35 + 'ms');
      el.classList.add('card-drawn');
      const finish = (event) => {
        if (event.target !== el || event.animationName !== 'card-draw') return;
        el.classList.remove('card-drawn');
        el.removeEventListener('animationend', finish);
        el.removeEventListener('animationcancel', finish);
      };
      el.addEventListener('animationend', finish);
      el.addEventListener('animationcancel', finish);
    }
}
async function cardLaunch(uid) {
  if (reducedMotion()) return;
  let el = app.querySelector(`.hand .card[data-value="${uid}"]`);
  if (el) {
    el.classList.add('card-playing');
    await pause(240);
  }
}
async function discardHand(b) {
  if (reducedMotion()) return;
  let i = 0;
  for (let el of app.querySelectorAll('.hand .card')) {
    let c = b.hand.find((c) => c.uid === Number(el.dataset.value));
    if (c?.i === 63) continue;
    el.style.setProperty('--draw-delay', Math.min(i++, 6) * 24 + 'ms');
    el.classList.add('card-discarding');
  }
  await pause(340);
}
async function runCombatAction(
  b,
  { previousHand, prepare, resolve, errorMessage, playedCard = false }
) {
  locked = true;
  selected = null;
  lockCombatUI();
  const oldUids = new Set(previousHand.map((card) => card.uid));
  try {
    await prepare();
    const recording = recordVisuals(b);
    try {
      await resolve();
    } finally {
      recording.off();
    }
    run.hp = b.p.hp;
    save();
    await playVisuals(recording.events, playedCard);
  } catch (err) {
    console.error(err);
    notify(errorMessage);
  } finally {
    locked = false;
    render();
    if (b.hand.some((card) => !oldUids.has(card.uid))) gameAudio.play('draw');
    animateHandIn(oldUids);
  }
  if (b.result) completeBattle();
}
