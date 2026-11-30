const assert = require('node:assert/strict');
const { test } = require('node:test');
const { startGame, desktop, mobile, screenshot, centerOf, grabCard, dragCard } = require('./browser-fixture.js');

function waitForPreview(page, total) {
  return page.waitForFunction(total => {
    return document.querySelector('.hand .damage-preview')?.dataset.total === String(total);
  }, total);
}

function canvasChanges(canvas) {
  return canvas.evaluate(async canvas => {
    const sample = document.createElement('canvas');
    sample.width = 160;
    sample.height = 60;
    const context = sample.getContext('2d', { willReadFrequently: true });
    const pixels = () => {
      context.clearRect(0, 0, sample.width, sample.height);
      context.drawImage(canvas, 0, 0, sample.width, sample.height);
      return context.getImageData(0, 0, sample.width, sample.height).data;
    };
    const before = pixels();
    for (let frame = 0; frame < 10; frame++) await new Promise(requestAnimationFrame);
    return pixels().some((value, index) => value !== before[index]);
  });
}

function combatState(page) {
  return page.evaluate(() => {
    const { energy, hand, enemies } = run.room.battle;
    return { energy, hand: hand.map(card => card.uid), enemies: enemies.map(enemy => [enemy.hp, enemy.barrier]) };
  });
}

test('Arraste, cancelamento, inclinação, ambiente, prévia, impacto e teclado', async t => {
  const openPage = await startGame(t);
  const page = await openPage({ ...desktop, reducedMotion: 'no-preference' });
  await page.evaluate(() => {
    profile.reduced = false;
    profile.mute = true;
    run = newRun('Tesla', 123);
    screen = 'run';
    enter(run, available(run)[0]);
    const battle = run.room.battle;
    battle.enemies = [
      { ...entity('Sentinela', 80), kind: 0, slot: 0, step: 0, phase: 0 },
      { ...entity('Rastejante', 80), kind: 1, slot: 1, step: 0, phase: 0 },
      { ...entity('Derrotado', 80), kind: 0, slot: 2, step: 0, phase: 0, hp: 0 }
    ];
    battle.enemies[1].vulnerable = 2;
    battle.enemies[1].barrier = 5;
    battle.hand = [inst(run, 0), inst(run, 1), inst(run, 12), inst(run, 0)];
    battle.energy = 5;
    previewSlot = null;
    render();
  });
  const hand = page.locator('.hand .card');
  const card = hand.first();
  const firstEnemy = page.locator('.enemy[data-value="0"]');
  const otherEnemy = page.locator('.enemy[data-value="1"]');
  const deadEnemy = page.locator('.enemy.dead');
  const ghost = page.locator('.hand-card-ghost');
  const endTurn = page.getByRole('button', { name: 'Encerrar turno' });
  const arena = page.locator('#arenaCanvas');
  assert(await canvasChanges(arena), 'O cenário deve se mover durante o combate.');

  await waitForPreview(page, 12);
  assert.match(await card.locator('.carddesc').innerText(), /12 de dano/);
  await otherEnemy.hover();
  await waitForPreview(page, 18);
  assert.match(await card.locator('.carddesc').innerText(), /18 de dano/);
  assert.match(await card.locator('.damage-preview').innerText(), /Vida −13.*Barreira −5/);
  assert(await otherEnemy.evaluate(el => el.classList.contains('previewed')));
  await screenshot(page, 'damage-preview');

  await card.hover({ position: { x: 24, y: 30 } });
  const handle = await card.elementHandle();
  await page.waitForFunction(el => {
    const transform = getComputedStyle(el.querySelector('.card-face')).transform;
    if (!transform.startsWith('matrix3d(')) return false;
    const { m13, m23 } = new DOMMatrixReadOnly(transform);
    return el.classList.contains('is-tilting') &&
      Math.abs(Number.parseFloat(el.style.getPropertyValue('--tilt-x'))) > 0 &&
      Math.abs(Number.parseFloat(el.style.getPropertyValue('--tilt-y'))) > 0 &&
      Math.abs(m13) > 0.001 && Math.abs(m23) > 0.001;
  }, handle);
  await firstEnemy.hover();
  await page.waitForFunction(el => !el.classList.contains('is-tilting'), handle);
  await waitForPreview(page, 12);

  const targetedCard = hand.nth(1);
  await targetedCard.press('Enter');
  assert.equal(await targetedCard.getAttribute('aria-pressed'), 'true');
  assert.equal(await firstEnemy.getAttribute('aria-disabled'), null);
  await page.keyboard.press('Escape');
  assert.equal(await targetedCard.getAttribute('aria-pressed'), 'false');
  assert.equal(await firstEnemy.getAttribute('aria-disabled'), 'true');

  const before = await combatState(page);
  await targetedCard.click();
  assert.deepEqual(await combatState(page), before);
  assert.equal(await targetedCard.getAttribute('aria-pressed'), 'false');

  await grabCard(page, targetedCard);
  const outside = await centerOf(page.locator('.energyOrb'));
  await page.mouse.move(outside.x, outside.y, { steps: 8 });
  await page.locator('.battle.is-dragging').waitFor();
  assert(await ghost.isVisible());
  assert.equal(await page.locator('.arena .enemy.is-drop-eligible').count(), 2);
  assert.equal(await deadEnemy.evaluate(el => el.classList.contains('is-drop-eligible')), false);
  const initialGhost = await ghost.boundingBox();
  await page.mouse.move(outside.x + 65, outside.y, { steps: 5 });
  await page.waitForFunction(initialX => {
    const shift = document.querySelector('.hand-card-ghost')?.getBoundingClientRect().left - initialX;
    return Math.abs(shift - 65) < 12;
  }, initialGhost.x);
  await page.mouse.up();
  await ghost.waitFor({ state: 'detached' });
  assert.deepEqual(await combatState(page), before);
  assert.equal(await page.locator('.battle.is-dragging').count(), 0);

  await dragCard(page, targetedCard, deadEnemy);
  await ghost.waitFor({ state: 'detached' });
  assert.deepEqual(await combatState(page), before);

  await grabCard(page, targetedCard);
  const alternatePoint = await centerOf(otherEnemy);
  await page.mouse.move(alternatePoint.x, alternatePoint.y, { steps: 12 });
  await page.locator('.enemy[data-value="1"].is-drop-target').waitFor();
  await screenshot(page, 'drag-card', false);
  await page.keyboard.press('Escape');
  await ghost.waitFor({ state: 'detached' });
  await page.mouse.up();
  assert.equal(await page.locator('.is-drop-target').count(), 0);
  assert.deepEqual(await combatState(page), before);

  await dragCard(page, targetedCard, firstEnemy);
  await page.waitForFunction(() => locked);
  assert(await endTurn.isDisabled());

  await firstEnemy.locator('.portrait.fx-hit .combat-impact[data-impact=damage]').waitFor({ state: 'attached' });
  assert.match(await firstEnemy.locator('small').innerText(), /64\/80/);
  assert.match(await firstEnemy.locator('.combat-float').first().innerText(), /−16 Vida/);
  await screenshot(page, 'impact');
  await firstEnemy.locator('.portrait.fx-status .combat-impact[data-impact=status][data-status=vulnerable]')
    .waitFor({ state: 'attached' });
  assert.equal(await firstEnemy.locator('.statuses').getByText('Vulnerável 2', { exact: true }).count(), 1);
  const statusColor = await firstEnemy.locator('.portrait').evaluate(el => el.style.getPropertyValue('--fx-color'));
  assert.equal(statusColor, '#e7a2ef');
  await screenshot(page, 'status-flash');

  await page.waitForFunction(() => !locked);
  assert.deepEqual(await combatState(page), {
    energy: 3,
    hand: before.hand.filter(uid => uid !== before.hand[1]),
    enemies: [[64, 0], [80, 5], [0, 0]]
  });
  await firstEnemy.hover();
  await waitForPreview(page, 18);
  const banner = page.locator('.turn-banner');
  await Promise.all([
    page.waitForFunction(() => document.querySelector('.turn-banner')?.textContent === 'Turno dos inimigos'),
    endTurn.click()
  ]);
  await page.waitForFunction(() => {
    return locked && document.querySelector('.player .portrait.fx-hit .combat-impact[data-impact=damage]');
  });
  await page.waitForFunction(() => !locked);
  assert.match(await page.locator('.energyOrb').innerText(), /^3 /);
  assert.equal(await page.locator('.battle .sectionhead .pill').innerText(), 'Turno 2');
  const drawnCards = page.locator('.hand .card-drawn');
  assert(await drawnCards.count() > 0);
  await drawnCards.first().waitFor({ state: 'detached' });

  await page.evaluate(() => {
    profile.reduced = true;
    render();
  });
  assert(await page.locator('body').evaluate(el => el.classList.contains('reduced')));
  await card.hover({ position: { x: 24, y: 30 } });
  assert.equal(await card.evaluate(el => el.classList.contains('is-tilting')), false);
  assert.equal(await canvasChanges(arena), false);
  const keyboardBefore = await combatState(page);
  await card.press('Enter');
  assert.equal(await card.getAttribute('aria-pressed'), 'true');
  await firstEnemy.press('Enter');
  await page.waitForFunction(() => !locked);
  const keyboardAfter = await combatState(page);
  assert.equal(keyboardAfter.hand.length, keyboardBefore.hand.length - 1);
  assert(keyboardAfter.energy < keyboardBefore.energy);
  assert(keyboardAfter.enemies[0][0] < keyboardBefore.enemies[0][0]);
  await endTurn.click();
  await page.waitForFunction(() => !locked);
  assert.equal(await banner.count(), 0);
  assert.equal(await page.locator('.combat-impact').count(), 0);

  const touchPage = await openPage(mobile);
  await touchPage.evaluate(() => {
    run = newRun('Tesla', 123);
    screen = 'run';
    enter(run, available(run)[0]);
    const battle = run.room.battle;
    battle.enemies = [
      { ...entity('A', 80), kind: 0, slot: 0, step: 0, phase: 0 },
      { ...entity('B', 80), kind: 0, slot: 1, step: 0, phase: 0 }
    ];
    battle.enemies[1].vulnerable = 2;
    battle.hand = [inst(run, 0), inst(run, 1)];
    render();
  });
  await waitForPreview(touchPage, 12);
  await touchPage.locator('.enemy[data-value="1"]').tap({ force: true });
  await waitForPreview(touchPage, 18);
  assert(await touchPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  assert.equal(await canvasChanges(touchPage.locator('#arenaCanvas')), false);
  await screenshot(touchPage, 'preview-mobile');

  await touchPage.emulateMedia({ reducedMotion: 'no-preference' });
  const touchCard = touchPage.locator('.hand .card').first();
  await touchCard.tap();
  assert.equal(await touchCard.evaluate(el => el.classList.contains('is-tilting')), false);
});

test('Feedback de Poder e Barreira do jogador, Chama e bloqueio de dano', async t => {
  const openPage = await startGame(t);
  const page = await openPage({ ...desktop, reducedMotion: 'no-preference' });
  await page.evaluate(() => {
    run = newRun('Netuno', 123);
    screen = 'run';
    enter(run, available(run)[0]);
    const battle = run.room.battle;
    battle.hand = [inst(run, 119), inst(run, 84)];
    battle.energy = 5;
    battle.enemies = [{ ...entity('Sentinela', 80), kind: 0, slot: 0, step: 0, phase: 0, flame: 2 }];
    render();
  });
  const player = page.locator('.player');
  const enemy = page.locator('.enemy');
  const endTurn = page.getByRole('button', { name: 'Encerrar turno' });

  const castZone = page.locator('.arena .player.cast-zone');
  const powerCard = page.getByRole('button', { name: /Fortaleza Oceânica/ });
  const before = await combatState(page);
  await powerCard.click();
  assert.deepEqual(await combatState(page), before);
  await dragCard(page, powerCard, enemy);
  assert.deepEqual(await combatState(page), before);
  await dragCard(page, powerCard, castZone);
  await player.locator('.combat-impact[data-impact=power]').waitFor({ state: 'attached' });
  assert(await player.getByText('Poder ativado', { exact: true }).isVisible());
  await page.waitForFunction(() => !locked);

  await dragCard(page, page.getByRole('button', { name: /Guarda de Maré/ }), castZone);
  await player.locator('.combat-impact[data-impact=status][data-status=barrier]').waitFor({ state: 'attached' });
  assert(await player.locator('.statuses').getByText('Barreira 6', { exact: true }).isVisible());
  await page.waitForFunction(() => !locked);

  await endTurn.click();
  await enemy.locator('.combat-impact[data-impact=damage][data-status=flame]').waitFor({ state: 'attached' });
  assert(await enemy.getByText('−3 Vida · Chama', { exact: true }).isVisible());
  await player.locator('.combat-impact[data-impact=block]').waitFor({ state: 'attached' });
  assert(await player.getByText('6 bloqueado', { exact: true }).isVisible());
  await page.waitForFunction(() => !locked);
  assert.match(await player.locator('small').innerText(), /73\/75 Vida/);
});

test('Um ataque em área solto num adversário atinge todo o grupo', async t => {
  const openPage = await startGame(t);
  const page = await openPage(desktop);
  await page.evaluate(() => {
    run = newRun('Tesla', 123);
    screen = 'run';
    enter(run, available(run)[0]);
    const battle = run.room.battle;
    battle.hand = [inst(run, 5)];
    battle.enemies = [
      { ...entity('A', 80), kind: 0, slot: 0, step: 0, phase: 0 },
      { ...entity('B', 80), kind: 0, slot: 1, step: 0, phase: 0 }
    ];
    render();
  });
  const areaCard = page.getByRole('button', { name: /Arco Voltaico/ });
  await dragCard(page, areaCard, page.locator('.arena .enemy').last());
  await page.waitForFunction(() => !locked);
  assert.deepEqual(await combatState(page), { energy: 2, hand: [], enemies: [[64, 0], [64, 0]] });
});

function sendTouch(cdp, type, point) {
  const touchPoints = point ? [{ x: point.x, y: point.y, id: 0 }] : [];
  return cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
}

async function moveTouch(cdp, from, to) {
  for (let step = 1; step <= 8; step++) {
    await sendTouch(cdp, 'touchMove', {
      x: from.x + (to.x - from.x) * step / 8,
      y: from.y + (to.y - from.y) * step / 8
    });
  }
}

test('Toque desliza a mão e o arraste solta no alvo único em movimento reduzido', async t => {
  const openPage = await startGame(t);
  const page = await openPage(mobile);
  await page.evaluate(() => {
    run = newRun('Tesla', 123);
    screen = 'run';
    enter(run, available(run)[0]);
    const battle = run.room.battle;
    battle.hand = Array.from({ length: 8 }, () => inst(run, 0));
    battle.energy = 3;
    battle.enemies = [{ ...entity('Sentinela', 80), kind: 0, slot: 0, step: 0, phase: 0 }];
    render();
  });
  const cdp = await page.context().newCDPSession(page);
  const hand = page.locator('.hand .card');
  const firstCard = hand.first();
  const enemy = page.locator('.arena .enemy');
  const ghost = page.locator('.hand-card-ghost');
  const before = await combatState(page);

  await firstCard.tap();
  assert.deepEqual(await combatState(page), before);

  const panStart = await centerOf(hand.nth(1));
  const panEnd = { x: panStart.x - 90, y: panStart.y };
  await sendTouch(cdp, 'touchStart', panStart);
  await moveTouch(cdp, panStart, panEnd);
  await sendTouch(cdp, 'touchEnd');
  await page.waitForFunction(() => document.querySelector('.hand').scrollLeft > 25);
  assert.equal(await ghost.count(), 0);
  assert.deepEqual(await combatState(page), before);
  await page.locator('.hand').evaluate(el => { el.scrollLeft = 0; });
  await page.waitForFunction(() => document.querySelector('.hand').scrollLeft === 0);

  async function dragToEnemy() {
    const from = await centerOf(firstCard);
    const lift = { x: from.x, y: from.y - 36 };
    await sendTouch(cdp, 'touchStart', from);
    await moveTouch(cdp, from, lift);
    await ghost.waitFor();
    await moveTouch(cdp, lift, await centerOf(enemy));
    await page.locator('.arena .enemy.is-drop-target').waitFor();
  }

  await dragToEnemy();
  await sendTouch(cdp, 'touchCancel');
  await ghost.waitFor({ state: 'detached' });
  assert.deepEqual(await combatState(page), before);

  await dragToEnemy();
  await sendTouch(cdp, 'touchEnd');
  await page.waitForFunction(() => !locked);
  await ghost.waitFor({ state: 'detached' });
  assert.deepEqual(await combatState(page), {
    energy: 2,
    hand: before.hand.slice(1),
    enemies: [[68, 0]]
  });
  assert.equal(await page.locator('.combat-impact').count(), 0);
});
