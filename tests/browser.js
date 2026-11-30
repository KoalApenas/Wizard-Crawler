const assert = require('node:assert/strict');
const { test } = require('node:test');
const { buildHtml } = require('../build.js');
const { startGame, desktop, mobile, screenshot, enterFirstBattle } = require('./browser-fixture.js');

test('Menu, mapa, combate, grimório e checkpoint em Chromium desktop e mobile', async t => {
  const openPage = await startGame(t);
  const page = await openPage(desktop);
  const play = page.locator('.hand .card[data-action="play"]');
  const energy = page.locator('.energyOrb');
  const resume = page.getByRole('button', { name: 'Continuar expedição' });

  await page.getByRole('button', { name: 'Nova expedição' }).click();
  assert(await page.getByRole('button', { name: 'Vença com Tesla' }).isDisabled());
  await page.getByRole('button', { name: 'Iniciar expedição' }).click();
  assert.equal(await page.locator('.node.available').count(), 3);
  await page.locator('.node.available').first().click();
  assert.equal(await play.count(), 5);
  await screenshot(page, 'desktop');

  await play.first().click();
  const selected = page.locator('.enemy.selected:not([aria-disabled="true"])');
  if (await selected.count()) await selected.first().click();
  await page.waitForFunction(() => !locked);
  assert.match(await energy.innerText(), /^[12] /);

  await page.getByRole('button', { name: 'Encerrar turno' }).click();
  await page.waitForFunction(() => !locked);
  assert.match(await energy.innerText(), /^3 /);

  await page.getByRole('button', { name: 'Grimório', exact: true }).click();
  assert.equal(await page.locator('#catalogGrid .card').count(), 126);
  await page.locator('#schoolFilter').selectOption('Netuno');
  assert.equal(await page.locator('#catalogGrid .card').count(), 42);
  await page.getByRole('button', { name: 'Fechar' }).click();
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await resume.click();
  assert.equal(await page.locator('.arena').count(), 1);

  const listHand = () => play.evaluateAll(cards => cards.map(card => card.dataset.value));
  const turn = page.locator('.battle .sectionhead .pill');
  const savedHand = await listHand();
  const savedTurn = await turn.innerText();
  await page.reload();
  await resume.click();
  assert.deepEqual(await listHand(), savedHand);
  assert.equal(await turn.innerText(), savedTurn);

  const touchPage = await openPage(mobile);
  await enterFirstBattle(touchPage);
  await screenshot(touchPage, 'mobile');
  assert(await touchPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
});

test('O HTML de distribuição inicia a partida com CSS e JavaScript embutidos', async t => {
  const html = buildHtml();
  assert.doesNotMatch(html, /<(?:link[^>]*href=["']css\/|script[^>]*src=["']js\/)/i);
  const openPage = await startGame(t);
  const page = await openPage(desktop, html);
  await enterFirstBattle(page);
  assert.equal(await page.locator('.hand .card').count(), 5);
  assert.equal(await page.locator('.hand').evaluate(el => getComputedStyle(el).display), 'flex');
});
