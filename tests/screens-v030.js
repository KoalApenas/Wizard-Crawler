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

async function checkOffers(page) {
  const grid = page.locator('.offers-grid');
  const cards = grid.locator('.offer-card');
  const { rows, angles } = await grid.evaluate((element) => {
    const slots = [...element.querySelectorAll('.offer-slot')];
    const tops = slots.map((slot) => slot.getBoundingClientRect().top);
    return {
      rows: [...new Set(tops)].map(
        (top) => tops.filter((value) => value === top).length
      ),
      angles: slots.map(
        (slot) =>
          getComputedStyle(slot.querySelector('.card-face')).animationName
      ),
    };
  });
  assert.deepEqual(rows, [5, 5]);
  assert.deepEqual(angles, Array(10).fill('hand-levitate'));
  assert.equal(await page.locator('.room-offers .card-pager').count(), 0);
  await checkViewport(page, [
    '.room-offers .sectionhead',
    '.offer-slot',
    '.offer-inspect',
    '.room-actions',
  ]);

  for (let index = 0; index < 10; index++) {
    const card = cards.nth(index);
    await card.hover({ position: { x: 12, y: 12 } });
    assert(
      await card.evaluate((element) => {
        const face = element.querySelector('.card-face');
        return (
          element.classList.contains('is-tilting') &&
          getComputedStyle(face, '::after').animationName === 'hand-foil'
        );
      })
    );
  }
  await page.mouse.move(1, 1);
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
  await checkOffers(page);
  const name = await cards
    .last()
    .locator('.cardtitle > span')
    .first()
    .innerText();
  await page.locator('.offer-inspect').last().tap();
  assert(await page.getByRole('heading', { name, exact: true }).isVisible());
  assert.match(await page.locator('#modal-content').innerText(), /Elixir/);
  await page.getByRole('button', { name: 'Fechar' }).tap();
  await cards.first().click();
  await cards.last().click();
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
  await checkOffers(page);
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

test('Seleção de escola compacta e arena menor com retratos destacados', async (t) => {
  const openPage = await startGame(t);
  const page = await openPage({ viewport: { width: 1920, height: 949 } });
  await page.getByRole('button', { name: 'Nova expedição' }).click();
  const schoolHeights = await page
    .locator('.school')
    .evaluateAll((schools) =>
      schools.map((school) => school.getBoundingClientRect().height)
    );
  assert.equal(schoolHeights.length, 3);
  assert(schoolHeights.every((height) => height >= 210 && height <= 420));
  await checkViewport(page, [
    '.school-screen .school',
    '.school-screen .school button',
  ]);
  await screenshot(page, 'schools-v031', false);
  await page.getByRole('button', { name: 'Iniciar expedição' }).click();
  await page.locator('.node.available').first().click();
  const arena = await page.locator('.arena').boundingBox();
  assert(arena.height < 360 && arena.width < 1480);
  const portraits = await page
    .locator('.arena .portrait')
    .evaluateAll((items) =>
      items.map((item) => item.getBoundingClientRect().width)
    );
  assert(portraits.every((width) => width >= 100));
  await checkViewport(page, [
    '.arena .entity',
    '.combatline button',
    '.hand .card:not([hidden])',
  ]);
  await screenshot(page, 'arena-v031', false);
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
