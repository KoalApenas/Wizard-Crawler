const assert = require('node:assert/strict');
const { once } = require('node:events');
const { mkdir } = require('node:fs/promises');
const { join } = require('node:path');
const { chromium } = require('playwright');
const { createAppServer, host } = require('../serve.js');

const artifacts = join(__dirname, '.artifacts');
const desktop = { viewport: { width: 1366, height: 850 } };
const mobile = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

async function startGame(test) {
  const server = createAppServer();
  const listening = once(server, 'listening');
  server.listen(0, host);
  await listening;

  let browser;
  const errors = [];
  test.after(async () => {
    try {
      await browser?.close();
    } finally {
      await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    }
    assert.deepEqual(errors, []);
  });

  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const url = 'http://' + host + ':' + server.address().port;

  return async function openPage(options, html) {
    const page = await browser.newPage({ reducedMotion: 'reduce', ...options });
    page.setDefaultTimeout(6000);
    page.on('pageerror', error => errors.push(error.message));
    if (html === undefined) await page.goto(url);
    else await page.setContent(html);
    return page;
  };
}

async function screenshot(page, name, fullPage = true) {
  await mkdir(artifacts, { recursive: true });
  await page.screenshot({ path: join(artifacts, name + '.png'), fullPage });
}

async function enterFirstBattle(page) {
  await page.getByRole('button', { name: 'Nova expedição' }).click();
  await page.getByRole('button', { name: 'Iniciar expedição' }).click();
  await page.locator('.node.available').first().click();
}

async function centerOf(element) {
  const bounds = await element.boundingBox();
  assert(bounds, 'O elemento precisa estar visível para receber entrada do ponteiro.');
  return { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
}

async function grabCard(page, card) {
  await card.scrollIntoViewIfNeeded();
  const point = await centerOf(card);
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
}

async function dragCard(page, card, target) {
  await grabCard(page, card);
  const point = await centerOf(target);
  await page.mouse.move(point.x, point.y, { steps: 12 });
  await page.mouse.up();
}

module.exports = { startGame, desktop, mobile, screenshot, enterFirstBattle, centerOf, grabCard, dragCard };
