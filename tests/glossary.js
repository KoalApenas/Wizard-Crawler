const assert = require('node:assert/strict');
const { test } = require('node:test');
const { startGame, desktop, mobile, screenshot, enterFirstBattle } = require('./browser-fixture.js');

test('Descrições das cartas e glossário por mouse, teclado e toque', async t => {
  const openPage = await startGame(t);
  const page = await openPage(desktop);
  const texts = await page.evaluate(() => CARDS.map((card, i) => [
    cardText({ i, level: 0 }), cardText({ i, level: 1 }), card.nome
  ]));
  assert.equal(texts.length, 126);
  const mixedDescriptions = /\d+\s*\(\s*\d+\s*\)|versão aprimorada|Aprimorada:/i;
  for (const [basic, upgraded, name] of texts) {
    assert(basic && upgraded, name);
    assert.doesNotMatch(basic, mixedDescriptions, name);
    assert.doesNotMatch(upgraded, mixedDescriptions, name);
  }
  assert.equal(texts[1][0], 'Causa 16 de dano e aplica 2 turnos de Vulnerável ao alvo.');
  assert.equal(texts[1][1], 'Causa 20 de dano e aplica 3 turnos de Vulnerável ao alvo.');
  assert.match(texts[7][0], /6x/);
  assert.match(texts[7][1], /10x/);
  for (const index of [39, 53]) {
    assert.match(texts[index][0], /Exaure/);
    assert.doesNotMatch(texts[index][1], /Exaure/);
  }
  assert.match(await page.evaluate(() => cardText({ i: 22, level: 4 })), /^Causa 68/);

  const tooltip = page.locator('#keyword-tooltip');
  const keyword = page.locator('#catalogGrid .carddesc [data-keyword=vulnerable]');
  await page.getByRole('button', { name: 'Grimório', exact: true }).click();
  await page.locator('#searchCards').fill('Pulso de Ruptura');
  await keyword.hover();
  assert(await tooltip.isVisible());
  assert.match(await tooltip.innerText(), /50%/);
  await screenshot(page, 'glossary', false);
  await page.locator('#plusFilter').check();
  assert.match(await page.locator('#catalogGrid .carddesc').innerText(), /20 de dano/);
  await keyword.focus();
  assert(await tooltip.isVisible());
  await page.keyboard.press('Escape');
  assert.equal(await tooltip.count(), 0);
  await page.getByRole('button', { name: 'Fechar' }).click();

  await enterFirstBattle(page);
  await page.evaluate(() => {
    profile.motionMode = 'reduced';
    const battle = run.room.battle;
    battle.hand = [inst(run, 1)];
    battle.energy = 0;
    battle.p.flame = 5;
    battle.p.vulnerable = 2;
    battle.enemies[0].weak = 1;
    render();
  });
  const card = page.locator('.hand .card:not([hidden])');
  const vulnerable = card.locator('.carddesc [data-keyword=vulnerable]');
  assert.equal(await card.getAttribute('aria-disabled'), 'true');
  await vulnerable.scrollIntoViewIfNeeded();
  await page.evaluate(() => new Promise(requestAnimationFrame));
  await vulnerable.hover();
  assert(await tooltip.isVisible());
  await vulnerable.click({ force: true });
  assert.equal(await card.count(), 1);
  await page.locator('.entity .statuses [data-keyword=flame]').hover();
  assert.match(await tooltip.innerText(), /Próximo dano: 10/);
  await page.locator('.entity.enemy .statuses [data-keyword=weak]').hover();
  assert.match(await tooltip.innerText(), /25%/);

  const touchPage = await openPage(mobile);
  await touchPage.getByRole('button', { name: 'Grimório', exact: true }).tap();
  await touchPage.locator('#searchCards').fill('Pulso de Ruptura');
  await touchPage.locator('#catalogGrid .carddesc [data-keyword=vulnerable]').tap();
  const touchTooltip = touchPage.locator('#keyword-tooltip');
  assert(await touchTooltip.isVisible());
  assert(await touchTooltip.evaluate(el => {
    const bounds = el.getBoundingClientRect();
    return bounds.left >= 0 && bounds.right <= innerWidth && bounds.top >= 0 && bounds.bottom <= innerHeight;
  }));
});
