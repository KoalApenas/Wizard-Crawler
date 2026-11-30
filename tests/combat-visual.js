const assert = require('node:assert/strict');
const { test } = require('node:test');
const { startGame, desktop, mobile, screenshot } = require('./browser-fixture.js');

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

test('Inclinação, ambiente, prévia, impacto e movimento reduzido', async t => {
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
      { ...entity('Rastejante', 80), kind: 1, slot: 1, step: 0, phase: 0 }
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
    const transform = getComputedStyle(el).transform;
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

  await targetedCard.click();
  assert.equal(await firstEnemy.getAttribute('aria-disabled'), null);
  await firstEnemy.click();
  await page.locator('.hand .card-playing').waitFor({ state: 'attached' });
  assert(await page.evaluate(() => locked));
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
  assert.equal(await hand.count(), 3);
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

  await page.getByRole('button', { name: /Fortaleza Oceânica/ }).click();
  await player.locator('.combat-impact[data-impact=power]').waitFor({ state: 'attached' });
  assert(await player.getByText('Poder ativado', { exact: true }).isVisible());
  await page.waitForFunction(() => !locked);

  await page.getByRole('button', { name: /Guarda de Maré/ }).click();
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
