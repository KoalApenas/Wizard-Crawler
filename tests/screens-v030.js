const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  startGame,
  enterFirstBattle,
  dragCard,
  screenshot,
} = require('./browser-fixture.js');

async function checkViewport(page, selectors) {
  const result = await page.evaluate((selectors) => {
    window.scrollTo(100, 100);
    const visible = selectors.flatMap((selector) => [
      ...document.querySelectorAll(selector),
    ]);
    const outside = visible
      .filter((element) => {
        const { left, top, right, bottom, width, height } =
          element.getBoundingClientRect();
        return (
          !width ||
          !height ||
          left < -1 ||
          top < -1 ||
          right > innerWidth + 1 ||
          bottom > innerHeight + 1
        );
      })
      .map(
        (element) => element.getAttribute('class') || element.textContent.trim()
      );
    return { outside, x: scrollX, y: scrollY };
  }, selectors);
  assert.deepEqual(result, { outside: [], x: 0, y: 0 });
}

async function openRoomFromMap(page, type) {
  const destination = await page.evaluate((type) => {
    run = newRun('Tesla', 773);
    run.gold = 200;
    const nodes = new Map(run.map.flat().map((node) => [node.id, node]));
    function find(id, path) {
      const node = nodes.get(id);
      if (node.type === type) return { path, id };
      for (const next of node.next) {
        const found = find(next, [...path, id]);
        if (found) return found;
      }
      return null;
    }
    const route = run.map[0].map((node) => find(node.id, [])).find(Boolean);
    run.path = route.path;
    screen = 'run';
    render();
    return route.id;
  }, type);
  await page.locator(`.node.available[data-value="${destination}"]`).click();
}

test('Mapa de 20 andares, tesouro de dez ofertas e duas escolhas persistidas', async (t) => {
  const openPage = await startGame(t);
  const page = await openPage({
    viewport: { width: 390, height: 640 },
    isMobile: true,
    hasTouch: true,
  });
  await openRoomFromMap(page, 'tesouro');
  const cards = page.locator('[data-action="treasure"]');
  assert.equal(await cards.count(), 10);
  await checkViewport(page, [
    '.room-offers .sectionhead',
    '.room-offers .card:not([hidden])',
    '.room-actions',
  ]);
  await cards.first().click();
  await page
    .getByRole('navigation', { name: 'Ofertas da sala' })
    .getByRole('button', { name: 'Próxima página' })
    .click();
  const second = page.locator('[data-action="treasure"]:not([hidden])').first();
  await second.click();
  assert.equal(
    await page.locator('[data-action="treasure"][aria-pressed="true"]').count(),
    2
  );
  assert.equal(
    await page
      .locator('[data-action="treasure"][aria-disabled="true"]')
      .count(),
    8
  );
  const chosen = await page.evaluate(() =>
    run.room.selected.map((index) => run.room.offers[index].i)
  );
  await page.reload();
  await page.getByRole('button', { name: 'Continuar expedição' }).click();
  await page.getByRole('button', { name: 'Levar 2 cartas' }).click();
  assert.deepEqual(
    await page.evaluate(() => run.deck.slice(-2).map((card) => card.i)),
    chosen
  );
  assert.equal(await page.evaluate(() => run.deck.length), 7);
  assert.match(
    await page.locator('.map-screen .fine').innerText(),
    /20 no percurso/
  );
  assert.match(
    await page.locator('.node[data-value="boss"]').getAttribute('aria-label'),
    /20/
  );
  assert(
    await page
      .locator('.mapwrap')
      .evaluate((el) => el.scrollHeight > el.clientHeight)
  );
});

test('Loja de dez ofertas, compra e remoção permanente no Caldeirão', async (t) => {
  const openPage = await startGame(t);
  const page = await openPage({
    viewport: { width: 667, height: 375 },
    isMobile: true,
    hasTouch: true,
  });
  await openRoomFromMap(page, 'loja');
  assert.equal(await page.locator('[data-action="buy"]').count(), 10);
  await checkViewport(page, [
    '.room-offers .card:not([hidden])',
    '.room-actions',
  ]);
  await page.getByRole('button', { name: /Caldeirão/ }).click();
  assert.equal(
    await page.getByRole('heading', { name: 'O Caldeirão da Bruxa' }).count(),
    1
  );
  const removal = page
    .locator('#modal [data-action="remove"]:not([hidden])')
    .first();
  const uid = Number(await removal.getAttribute('data-value'));
  await checkViewport(page, [
    '#modal[open]',
    '#modal [data-action="remove"]:not([hidden])',
  ]);
  await screenshot(page, 'cauldron-v030', false);
  await removal.click();
  assert.deepEqual(
    await page.evaluate(() => [run.gold, run.deck.length]),
    [180, 4]
  );
  assert.equal(
    await page.evaluate(
      (uid) => run.deck.some((card) => card.uid === uid),
      uid
    ),
    false
  );
  await page.reload();
  await page.getByRole('button', { name: 'Continuar expedição' }).click();
  const offer = await page.evaluate(() => run.room.offers[0]);
  await page.locator('[data-action="buy"]').first().click();
  assert.deepEqual(
    await page.evaluate(() => [
      run.gold,
      run.deck.length,
      run.room.offers[0].sold,
    ]),
    [180 - offer.price, 5, true]
  );
});

test('Combate cabe na janela com quatro retratos e dez cartas paginadas', async (t) => {
  const openPage = await startGame(t);
  const page = await openPage({ viewport: { width: 390, height: 640 } });
  await enterFirstBattle(page);
  await page.evaluate(() => {
    profile.motionMode = 'reduced';
    const battle = run.room.battle;
    battle.hand = Array.from({ length: 10 }, () => inst(run, 0));
    battle.enemies = Array.from({ length: 3 }, (_, slot) => ({
      ...entity('Sentinela', 80),
      kind: 0,
      slot,
      step: 0,
      phase: 0,
    }));
    render();
  });
  const visibleCards = page.locator('.hand .card:not([hidden])');
  for (const viewport of [
    { width: 390, height: 640 },
    { width: 320, height: 568 },
    { width: 667, height: 375 },
    { width: 1024, height: 600 },
    { width: 1920, height: 1080 },
  ]) {
    await page.setViewportSize(viewport);
    await page.waitForFunction(
      () =>
        document.querySelectorAll('.hand .card:not([hidden])').length ===
        Math.min(10, cardPageSize('hand'))
    );
    await checkViewport(page, [
      '.arena .entity',
      '.combatline button',
      '.hand .card:not([hidden])',
      '.hand-pager:not([hidden])',
    ]);
  }
  await page.setViewportSize({ width: 390, height: 640 });
  const pager = page.getByRole('navigation', { name: 'Páginas da mão' });
  await pager.getByRole('button', { name: 'Próxima página' }).click();
  assert.match(await pager.innerText(), /2 \/ 5/);
  await dragCard(
    page,
    visibleCards.first(),
    page.locator('.enemy[data-value="2"]')
  );
  await page.waitForFunction(() => !locked);
  assert.deepEqual(
    await page.evaluate(() => run.room.battle.enemies.map((enemy) => enemy.hp)),
    [80, 80, 68]
  );
  await screenshot(page, 'viewport-v030', false);
  await page.getByRole('button', { name: 'Registro', exact: true }).click();
  assert.equal(
    await page
      .locator('#modal')
      .evaluate((el) => el.classList.contains('modal-scroll')),
    false
  );
  await page.getByRole('button', { name: 'Fechar' }).click();
  for (const name of ['Grimório', 'Deck', 'Regras']) {
    await page.getByRole('button', { name, exact: true }).click();
    assert.equal(
      await page
        .locator('#modal')
        .evaluate((el) => el.classList.contains('modal-scroll')),
      true
    );
    await page.getByRole('button', { name: 'Fechar' }).click();
  }
});
