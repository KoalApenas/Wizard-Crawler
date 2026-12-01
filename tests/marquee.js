const assert = require('node:assert/strict');
const { test } = require('node:test');
const { startGame, mobile, centerOf } = require('./browser-fixture.js');

const compactCombat = { width: 320, height: 568 };
const compactOffers = { width: 390, height: 640 };

async function setCombatCards(page) {
  const [longId, shortId] = await page.evaluate(() => {
    profile.motionMode = 'full';
    profile.mute = true;
    run = newRun('Tesla', 123);
    screen = 'run';
    enter(run, available(run)[0]);
    const battle = run.room.battle;
    const long = inst(run, 16);
    const short = inst(run, 33);
    battle.energy = 3;
    battle.hand = [long, short];
    battle.enemies = [
      { ...entity('Sentinela', 120), kind: 0, slot: 0, step: 0, phase: 0 },
      { ...entity('Rastejante', 120), kind: 1, slot: 1, step: 0, phase: 0, vulnerable: 2 }
    ];
    previewSlot = null;
    render();
    return [long.uid, short.uid];
  });
  const card = id => page.locator('.hand .card[data-value="' + id + '"]');
  return {
    longCard: card(longId),
    long: card(longId).locator('.carddesc'),
    shortCard: card(shortId),
    short: card(shortId).locator('.carddesc'),
  };
}

function scrollPosition(description) {
  return description.evaluate(el => el.scrollTop);
}

function sampleVisiblePositions(description, frames) {
  return description.evaluate(async (viewport, frames) => {
    const text = viewport.querySelector('.carddesc-text');
    const samples = [];
    for (let frame = 0; frame < frames; frame++) {
      const time = await new Promise(requestAnimationFrame);
      const translateY = Number.parseFloat(getComputedStyle(text).translate.split(' ')[1]) || 0;
      samples.push({ time, position: viewport.scrollTop - translateY });
    }
    return samples;
  }, frames);
}

function speedBetween(first, last) {
  return 1000 * (last.position - first.position) / (last.time - first.time);
}

test('Descrição longa rola suavemente só com o mouse na própria carta', async t => {
  const page = await (await startGame(t))({ viewport: compactCombat });
  const descriptions = await setCombatCards(page);
  const longText = descriptions.long.locator('.carddesc-text');
  const longViewport = descriptions.long.locator('.carddesc-viewport');
  const shortViewport = descriptions.short.locator('.carddesc-viewport');
  const long = await longViewport.elementHandle();
  await page.waitForFunction(el => el.closest('.carddesc').classList.contains('is-marquee'), long);
  assert.equal(await descriptions.short.evaluate(el => el.classList.contains('is-marquee')), false);
  assert.equal(await descriptions.short.locator('[data-marquee-grip]').isVisible(), false);
  assert.equal(await scrollPosition(shortViewport), 0);
  assert.match(await longText.innerText(), /36 de dano/);

  await page.waitForTimeout(1050);
  const [idle] = await sampleVisiblePositions(longViewport, 1);
  assert.equal(idle.position, 0);

  const artwork = descriptions.longCard.locator('.cardart');
  await artwork.hover({ force: true });
  assert(await descriptions.longCard.evaluate(card => card.matches(':hover')));
  await page.waitForFunction(
    el => el.scrollTop >= 2 && el.scrollTop < el.scrollHeight - el.clientHeight,
    long,
    { timeout: 12000 }
  );

  const positions = await sampleVisiblePositions(longViewport, 35);
  const distinct = new Set(positions.map(({ position }) => Math.round(position * 100)));
  assert(distinct.size >= 16, 'Posições visíveis distintas em 35 quadros: ' + distinct.size);
  const speed = speedBetween(positions[0], positions.at(-1));
  assert(speed >= 6 && speed <= 10, 'Velocidade observada em pixels por segundo: ' + speed);

  await descriptions.longCard.locator('.cardtitle > span:first-child').hover({ force: true });
  assert(await descriptions.longCard.evaluate(card => card.matches(':hover')), 'Ponteiro sobre o título.');
  const onTitle = await sampleVisiblePositions(longViewport, 22);
  const titleSpeed = speedBetween(onTitle[0], onTitle.at(-1));
  assert(titleSpeed >= 6 && titleSpeed <= 10, 'Velocidade sobre o título: ' + titleSpeed);

  await page.mouse.move(8, 8);
  const [left] = await sampleVisiblePositions(longViewport, 1);
  await page.waitForTimeout(950);
  const [outside] = await sampleVisiblePositions(longViewport, 1);
  assert(Math.abs(outside.position - left.position) < 0.03);

  await descriptions.shortCard.hover({ force: true });
  const onOtherCard = await sampleVisiblePositions(longViewport, 22);
  assert(onOtherCard.every(({ position }) => Math.abs(position - left.position) < 0.03));

  await artwork.hover({ force: true });
  const [returned] = await sampleVisiblePositions(longViewport, 1);
  assert(returned.position >= left.position - 0.03 && returned.position < left.position + 1);
  await page.waitForFunction(({ el, top }) => el.scrollTop > top + 1, { el: long, top: left.position });

  await page.waitForFunction(
    el => el.scrollTop >= el.scrollHeight - el.clientHeight - 1,
    long,
    { timeout: 12000 }
  );
  await page.waitForFunction(el => el.scrollTop <= 1, long, { timeout: 12000 });
  assert.equal(await scrollPosition(shortViewport), 0);
  const [shortSample] = await sampleVisiblePositions(shortViewport, 1);
  assert.equal(shortSample.position, 0);

  await page.locator('.arena .enemy[data-value="1"]').hover();
  await page.waitForFunction(el => el.querySelector('.carddesc-text').textContent.includes('54 de dano'), long);
  assert.equal(await longText.count(), 1);
  assert(await longViewport.evaluate(el => el.scrollHeight > el.clientHeight));
  assert(await longText.locator('[data-keyword="energy"]').isVisible());
});

test('Rolagem manual pausa o ciclo e movimento reduzido mantém acesso ao texto inteiro', async t => {
  const page = await (await startGame(t))({ viewport: compactCombat });
  const { long, longCard } = await setCombatCards(page);
  const scrollArea = long.locator('.carddesc-viewport');
  const grip = long.locator('[data-marquee-grip]');
  await grip.waitFor();
  let viewport = await scrollArea.elementHandle();
  const beforeScrub = await scrollPosition(scrollArea);
  const point = await centerOf(grip);
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.mouse.move(point.x, point.y - 10, { steps: 4 });
  await page.waitForFunction(({ el, before }) => el.scrollTop >= before + 3, {
    el: viewport,
    before: beforeScrub,
  });
  await page.mouse.up();
  assert(await longCard.evaluate(card => card.matches(':hover')));
  const released = await page.evaluate(() => performance.now());
  const paused = await scrollPosition(scrollArea);
  const [releasedSample] = await sampleVisiblePositions(scrollArea, 1);
  await page.waitForTimeout(500);
  const [pausedSample] = await sampleVisiblePositions(scrollArea, 1);
  assert(Math.abs(pausedSample.position - releasedSample.position) < 0.03);
  const resumed = await page.waitForFunction(({ el, top }) => {
    return Math.abs(el.scrollTop - top) > 2 && performance.now();
  }, {
    el: viewport,
    top: paused,
  });
  assert(await resumed.jsonValue() - released >= 700);

  await page.evaluate(() => {
    profile.motionMode = 'reduced';
    render();
  });
  viewport = await scrollArea.elementHandle();
  assert(await page.locator('body').evaluate(body => body.classList.contains('reduced')));
  assert(await scrollArea.evaluate(el => el.scrollHeight > el.clientHeight));
  await grip.press('End');
  await page.waitForFunction(el => el.scrollTop >= el.scrollHeight - el.clientHeight - 1, viewport);
  await grip.press('Home');
  await page.waitForFunction(el => el.scrollTop <= 1, viewport);
  await grip.press('ArrowDown');
  await page.waitForFunction(el => el.scrollTop > 0, viewport);
  await grip.press('Home');
  const textPoint = await centerOf(scrollArea);
  await page.mouse.move(textPoint.x, textPoint.y);
  await page.mouse.wheel(0, 12);
  await page.waitForFunction(el => el.scrollTop >= 10, viewport);
  assert.equal(await page.evaluate(() => scrollY), 0);
  await grip.press('Home');
  await grip.evaluate(control => control.blur());
  await longCard.locator('.cardart').hover({ force: true });
  await page.waitForTimeout(1050);
  const [reducedHover] = await sampleVisiblePositions(scrollArea, 1);
  assert.equal(reducedHover.position, 0);
  assert.deepEqual(await page.evaluate(() => {
    return [run.room.battle.energy, run.room.battle.hand.length];
  }), [3, 2]);
});

test('Ofertas compactas no celular rolam por toque sem iniciar movimento automático', async t => {
  const page = await (await startGame(t))({ ...mobile, viewport: compactOffers });
  await page.evaluate(() => {
    profile.motionMode = 'full';
    profile.mute = true;
    run = newRun('Hefesto', 123);
    screen = 'run';
    run.gold = 200;
    run.room = {
      type: 'loja',
      offers: [82, 42, 43, 44, 45, 46, 47, 48, 49, 50].map(i => ({ i, price: 40, sold: false })),
    };
    render();
  });
  const offers = page.locator('.offers-grid .offer-card');
  const description = offers.first().locator('.carddesc');
  assert.equal(await offers.count(), 10);
  await description.waitFor({ state: 'visible' });
  const scrollArea = description.locator('.carddesc-viewport');
  const viewport = await scrollArea.elementHandle();
  await page.waitForFunction(el => el.closest('.carddesc').classList.contains('is-marquee'), viewport);
  assert.match(await description.locator('.carddesc-text').innerText(), /arredondada para cima, e compre 1 carta/);
  await page.waitForTimeout(1050);
  const [idle] = await sampleVisiblePositions(scrollArea, 1);
  assert.equal(idle.position, 0);

  const grip = description.locator('[data-marquee-grip]');
  await grip.waitFor();
  const point = await centerOf(grip);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ ...point, id: 0 }],
  });
  for (let distance = 3; distance <= 15; distance += 3) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: point.x, y: point.y - distance, id: 0 }],
    });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const [manuallyPositioned] = await sampleVisiblePositions(scrollArea, 1);
  assert(manuallyPositioned.position > 0);
  await page.waitForTimeout(1050);
  const [afterTouch] = await sampleVisiblePositions(scrollArea, 1);
  assert(Math.abs(afterTouch.position - manuallyPositioned.position) < 0.03);
  assert.equal(await page.evaluate(() => run.gold), 200);
});
