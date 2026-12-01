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
    long: card(longId).locator('.carddesc'),
    short: card(shortId).locator('.carddesc'),
  };
}

function scrollPosition(description) {
  return description.evaluate(el => el.scrollTop);
}

test('Descrição longa percorre o texto inteiro em ciclo; a curta fica parada', async t => {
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

  await page.waitForFunction(
    el => el.scrollTop >= 2 && el.scrollTop < el.scrollHeight - el.clientHeight,
    long,
    { timeout: 12000 }
  );
  await page.waitForFunction(
    el => el.scrollTop >= el.scrollHeight - el.clientHeight - 1,
    long,
    { timeout: 12000 }
  );
  await page.waitForFunction(el => el.scrollTop <= 1, long, { timeout: 12000 });
  assert.equal(await scrollPosition(shortViewport), 0);

  await page.locator('.arena .enemy[data-value="1"]').hover();
  await page.waitForFunction(el => el.querySelector('.carddesc-text').textContent.includes('54 de dano'), long);
  assert.equal(await longText.count(), 1);
  assert(await longViewport.evaluate(el => el.scrollHeight > el.clientHeight));
  assert(await longText.locator('[data-keyword="energy"]').isVisible());
});

test('Rolagem manual pausa o ciclo e movimento reduzido mantém acesso ao texto inteiro', async t => {
  const page = await (await startGame(t))({ viewport: compactCombat });
  const { long } = await setCombatCards(page);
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
  const released = await page.evaluate(() => performance.now());
  const paused = await scrollPosition(scrollArea);
  await page.waitForTimeout(500);
  assert.equal(await scrollPosition(scrollArea), paused);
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
  await page.waitForTimeout(1000);
  assert.equal(await scrollPosition(scrollArea), 0);
  assert.deepEqual(await page.evaluate(() => {
    return [run.room.battle.energy, run.room.battle.hand.length];
  }), [3, 2]);
});

test('Ofertas compactas mostram e rolam uma descrição longa em celular', async t => {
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
  await page.waitForFunction(el => el.closest('.carddesc').classList.contains('is-marquee') && el.scrollTop > 0, viewport);
  assert.match(await description.locator('.carddesc-text').innerText(), /arredondada para cima, e compre 1 carta/);

  await page.evaluate(() => {
    profile.motionMode = 'reduced';
    render();
  });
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
  assert(await scrollPosition(scrollArea) > 0);
  assert.equal(await page.evaluate(() => run.gold), 200);
});
