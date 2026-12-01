const assert = require('node:assert/strict');
const { test } = require('node:test');
const { startGame, desktop, dragCard } = require('./browser-fixture.js');

const mobileViewport = { width: 390, height: 640 };
const target = '.arena .enemy[data-value="0"]';
const attackCases = [
  { school: 'Tesla', card: 1, status: 'vulnerable', recipient: target, enemyHealth: 104 },
  { school: 'Hefesto', card: 42, status: 'flame', recipient: target, enemyHealth: 117 },
  { school: 'Netuno', card: 85, status: 'barrier', recipient: '.arena .player', enemyHealth: 114 },
  { school: 'Hefesto', card: 43, status: 'flame', recipient: target, enemyHealth: 120, mobile: true },
];

async function createBattleScene(page, options = {}) {
  await page.evaluate(({
    school = 'Tesla', card = 1, enemies = 1, barrier = 0, motion = 'full'
  }) => {
    profile.motionMode = motion;
    profile.mute = true;
    run = newRun(school, 123);
    screen = 'run';
    enter(run, available(run)[0]);
    const battle = run.room.battle;
    battle.hand = [inst(run, card)];
    battle.energy = 3;
    battle.p.barrier = barrier;
    battle.enemies = Array.from({ length: enemies }, (_, slot) => ({
      ...entity('Sentinela ' + (slot + 1), 120), kind: 0, slot, step: 0, phase: 0
    }));
    previewSlot = null;
    render();
  }, options);
}

async function observeEffects(page) {
  await page.evaluate(() => {
    const selectors = [
      '.battle.fx-player-damage',
      '.arena .entity.fx-status-glow',
      'canvas.arena-element-fx[data-school]',
    ];
    window.observedEffects = new Set();
    new MutationObserver(() => {
      selectors.forEach(selector => {
        if (document.querySelector(selector)) observedEffects.add(selector);
      });
    }).observe(document.getElementById('app'), {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'data-school'],
    });
  });
}

test('Ataques das três escolas e Brasa Viva pintam a arena e iluminam o status certo', async t => {
  const openPage = await startGame(t);
  const page = await openPage(desktop);
  for (const scenario of attackCases) {
    if (scenario.mobile) await page.setViewportSize(mobileViewport);
    await createBattleScene(page, scenario);
    const activeCanvas = page.waitForFunction(school => {
      const canvas = document.querySelector('canvas.arena-element-fx[data-school="' + school + '"]');
      if (!canvas) return false;
      const sample = document.createElement('canvas');
      sample.width = 96;
      sample.height = 48;
      const context = sample.getContext('2d', { willReadFrequently: true });
      context.drawImage(canvas, 0, 0, sample.width, sample.height);
      return context.getImageData(0, 0, sample.width, sample.height).data.some(
        (value, index) => index % 4 === 3 && value > 8
      );
    }, scenario.school);
    const correctGlow = page.waitForFunction(({ recipient, status }) => {
      const affected = document.querySelector(recipient);
      const glowing = document.querySelectorAll('.arena .entity.fx-status-glow');
      if (glowing.length !== 1 || glowing[0] !== affected ||
          !affected.querySelector('.statuses [data-keyword="' + status + '"]')) {
        return false;
      }
      const frame = getComputedStyle(affected, '::before');
      return frame.animationName !== 'none' && Number.parseFloat(frame.opacity) > 0.05;
    }, scenario);

    await Promise.all([
      activeCanvas,
      correctGlow,
      dragCard(page, page.locator('.hand .card:not([hidden])'), page.locator(target)),
    ]);
    await page.waitForFunction(() => !locked);
    assert.equal(await page.locator(target + ' small').innerText(), scenario.enemyHealth + '/120 Vida');
    assert.equal(await page.locator('canvas.arena-element-fx[data-school]').count(), 0);
  }
});

test('Pisca vermelho só quando o jogador perde Vida, mesmo com bloqueio parcial', async t => {
  const openPage = await startGame(t);
  const page = await openPage(desktop);
  await createBattleScene(page, { barrier: 8 });
  await observeEffects(page);

  const end = page.getByRole('button', { name: 'Encerrar turno' });
  const player = page.locator('.arena .player');
  await Promise.all([
    player.locator('.combat-impact[data-impact="block"]').waitFor({ state: 'attached' }),
    end.click(),
  ]);
  await page.waitForFunction(() => !locked);
  assert.equal(await player.locator('small').innerText(), '100/100 Vida');
  assert.equal(await page.evaluate(() => observedEffects.has('.battle.fx-player-damage')), false);

  await createBattleScene(page, { barrier: 3 });
  await Promise.all([
    page.waitForFunction(() => {
      const arena = document.querySelector('.battle.fx-player-damage > .arena');
      if (!arena) return false;
      const flash = getComputedStyle(arena, '::before');
      return flash.animationName !== 'none' && Number.parseFloat(flash.opacity) > 0.05;
    }),
    end.click(),
  ]);
  await page.waitForFunction(() => !locked);
  assert.equal(await player.locator('small').innerText(), '95/100 Vida');
  assert.equal(await page.evaluate(() => observedEffects.has('.battle.fx-player-damage')), true);
  assert.equal(await page.locator('.battle.fx-player-damage').count(), 0);
});

test('Movimento reduzido preserva Chama e dano com os efeitos adicionais desligados', async t => {
  const openPage = await startGame(t);
  const page = await openPage(desktop);
  await createBattleScene(page, { school: 'Hefesto', card: 42, motion: 'reduced' });
  await observeEffects(page);

  const enemy = page.locator(target);
  await dragCard(page, page.locator('.hand .card:not([hidden])'), enemy);
  await page.waitForFunction(() => !locked);
  assert.match(await enemy.locator('.statuses').innerText(), /Chama 1/);
  assert.equal(await enemy.locator('small').innerText(), '117/120 Vida');
  await page.getByRole('button', { name: 'Encerrar turno' }).click();
  await page.waitForFunction(() => !locked);
  assert.equal(await page.locator('.arena .player small').innerText(), '82/90 Vida');
  assert.deepEqual(await page.evaluate(() => [...observedEffects]), []);
});

test('Quadros das pontas mantêm recuos simétricos quando a arena e os estados mudam', async t => {
  const openPage = await startGame(t);
  const page = await openPage(desktop);
  const reference = { width: 1920, height: 949 };
  const arena = page.locator('.arena');

  async function checkInsets(viewport, enemies, context) {
    const { bounds, fighters } = await arena.evaluate(async el => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const rect = item => item.getBoundingClientRect().toJSON();
      return { bounds: rect(el), fighters: [...el.querySelectorAll('.entity')].map(rect) };
    });
    const caseName = viewport.width + 'x' + viewport.height + ', ' + enemies + ' inimigos, ' + context;
    const [player, ...opponents] = fighters;
    assert.equal(opponents.length, enemies, caseName);
    const last = opponents.at(-1);
    const edgePanels = [
      { rect: player, side: player.left - bounds.left, name: 'mago' },
      { rect: last, side: bounds.right - last.right, name: 'último inimigo' },
    ];
    for (const { rect, side, name } of edgePanels) {
      const top = rect.top - bounds.top;
      const bottom = bounds.bottom - rect.bottom;
      const detail = caseName + ', ' + name + ' (lateral ' + side + ', superior ' + top + ', inferior ' + bottom + ')';
      assert(Math.abs(top - bottom) <= 1, detail);
      assert(Math.abs(side - top) <= 1 && Math.abs(side - bottom) <= 1, detail);
    }
    const gaps = fighters.slice(1).map((fighter, index) => fighter.left - fighters[index].right);
    assert(gaps.every(gap => gap >= -0.5), caseName);
    assert(fighters.every(fighter =>
      fighter.width > 0 && fighter.height > 0 &&
      fighter.left >= bounds.left - 1 && fighter.right <= bounds.right + 1 &&
      fighter.top >= bounds.top - 1 && fighter.bottom <= bounds.bottom + 1
    ), caseName);
    if (viewport.width >= 900 && gaps.length > 1) {
      assert(gaps[0] > Math.max(...gaps.slice(1)), caseName);
    }
    assert.deepEqual(await page.evaluate(() => [scrollX, scrollY]), [0, 0], caseName);
  }

  for (const enemies of [1, 3]) {
    await page.setViewportSize(reference);
    await createBattleScene(page, { school: 'Netuno', card: 84, enemies, motion: 'reduced' });
    await checkInsets(reference, enemies, 'antes da Barreira');
    const mage = arena.locator('.player');
    const last = arena.locator('.enemy').last();
    await dragCard(page, page.locator('.hand .card:not([hidden])'), mage);
    await page.waitForFunction(() => !locked);
    assert.match(await mage.locator('.statuses').innerText(), /Barreira 6/);
    assert.equal((await last.locator('.statuses').innerText()).trim(), '');
    await checkInsets(reference, enemies, 'Netuno com Barreira e último inimigo sem estado');

    await page.evaluate(() => {
      const battle = run.room.battle;
      battle.p.barrier = 12;
      battle.p.thorns = 3;
      Object.assign(battle.enemies.at(-1), { flame: 4, weak: 2, vulnerable: 3 });
      patchCombat(combatSnapshot(battle));
    });
    assert.match(await mage.locator('.statuses').innerText(), /Espinhos 3/);
    assert.match(await last.locator('.statuses').innerText(), /Chama 4/);
    await checkInsets(reference, enemies, 'estados alterados durante o combate');

    for (const viewport of [mobileViewport, { width: 320, height: 568 }, { width: 667, height: 375 }, desktop.viewport, reference]) {
      await page.setViewportSize(viewport);
      await checkInsets(viewport, enemies, 'depois de redimensionar');
    }
  }
});
