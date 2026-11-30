const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');
const { buildHtml } = require('../build.js');
const { startGame, desktop, mobile, dragCard, enterFirstBattle } = require('./browser-fixture.js');

const files = {
  hover: 'passando-o-mouse-carta.wav',
  grab: 'segurando-carta.wav',
  play: 'jogand-carta.wav',
  draw: 'segurando-carta.wav',
  purchase: 'comprando-carta.mp3',
  treasure: 'pegando-carta-tesouro.wav',
  status: 'aplicando-status.wav',
  flame: 'aplicando-chama.wav',
  barrier: 'dano-na-barreira.wav',
  sword: 'dano-na-vida-por-espada.mp3',
};
const audioFiles = [...new Set(Object.values(files))];
const mime = file => file.endsWith('.wav') ? 'wav' : 'mpeg';

async function observeSounds(page) {
  await page.evaluate(() => {
    window.audioProbe = { starts: [], master: null };
    const startBuffer = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      startBuffer.apply(this, args);
      const sound = { kind: 'file', duration: this.buffer.duration, state: this.context.state, ended: false };
      this.addEventListener('ended', () => { sound.ended = true; }, { once: true });
      audioProbe.starts.push(sound);
    };
    const startOscillator = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      startOscillator.apply(this, args);
      audioProbe.starts.push({ kind: 'button', state: this.context.state });
    };
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (target, ...args) {
      if (this instanceof GainNode && target instanceof AudioDestinationNode) audioProbe.master = this;
      return connect.call(this, target, ...args);
    };
  });
}

function observeAudioResponses(page) {
  const responses = new Map();
  page.on('response', response => {
    const url = new URL(response.url());
    const [, file] = decodeURIComponent(url.pathname).split('/audios/');
    if (file) responses.set(file, response);
  });
  return responses;
}

async function checkCues(page) {
  await observeSounds(page);
  assert.equal(await page.evaluate(() => gameAudio.play('play')), false);
  assert.equal(await page.evaluate(() => audioProbe.starts.length), 0);
  await page.keyboard.press('Space');

  for (const cue of Object.keys(files)) {
    const result = await page.evaluate(async cue => {
      gameAudio.configure({ mute: false, volume: 0.55 });
      const started = await gameAudio.play(cue);
      const last = audioProbe.starts.at(-1);
      gameAudio.configure({ mute: true });
      return { started, last };
    }, cue);
    assert.equal(result.started, true, cue);
    assert.equal(result.last.kind, 'file', cue);
    assert.equal(result.last.state, 'running', cue);
    assert(result.last.duration > 0.1, cue);
  }

  const volumeCheck = await page.evaluate(async () => {
    const muted = await gameAudio.play('button');
    gameAudio.configure({ mute: false, volume: 0 });
    const zero = await gameAudio.play('button');
    gameAudio.configure({ mute: false, volume: 0.25 });
    const removedThunder = await gameAudio.play('thunder');
    const [played, overlap] = await Promise.all([gameAudio.play('button'), gameAudio.play('button')]);
    return { muted, zero, removedThunder, played, overlap, last: audioProbe.starts.at(-1), gain: audioProbe.master.gain.value };
  });
  assert.deepEqual(volumeCheck, {
    muted: false, zero: false, removedThunder: false, played: true, overlap: false,
    last: { kind: 'button', state: 'running' }, gain: 0.25
  });
}

test('Os nove arquivos de som em uso tocam após interação e são servidos com MIME correto', async t => {
  const openPage = await startGame(t);
  const page = await openPage(desktop);
  const responses = observeAudioResponses(page);
  await checkCues(page);
  for (const file of audioFiles) {
    const response = responses.get(file);
    assert.equal(response?.status(), 200, file);
    assert.equal(response.headers()['content-type'], 'audio/' + mime(file), file);
  }

  const touchPage = await openPage(mobile);
  await observeSounds(touchPage);
  await touchPage.getByRole('button', { name: 'Configurações' }).tap();
  await touchPage.waitForFunction(() => audioProbe.starts.some(sound => sound.kind === 'button'));
  assert(await touchPage.evaluate(() => gameAudio.play('treasure')));
});

test('O HTML autocontido incorpora e reproduz o áudio sem pedir arquivos externos', async t => {
  const html = buildHtml();
  const embedded = [...html.matchAll(/'data:audio\/(wav|mpeg);base64,([^']+)'/g)];
  const fingerprint = (format, data) => format + ':' + createHash('sha256').update(data).digest('hex');
  const embeddedFiles = embedded.map(([, format, data]) => fingerprint(format, Buffer.from(data, 'base64')));
  const expectedFiles = audioFiles.map(file => fingerprint(mime(file), readFileSync(join(__dirname, '../audios', file))));
  assert.deepEqual(embeddedFiles.sort(), expectedFiles.sort());
  const openPage = await startGame(t);
  const page = await openPage(desktop, html);
  const requested = [];
  page.on('request', request => {
    if (/^https?:/.test(request.url())) requested.push(request.url());
  });
  await checkCues(page);
  assert.deepEqual(requested, []);
});

test('Som acompanha arraste e combate com animações reduzidas; áudio e volume ficam salvos', async t => {
  const openPage = await startGame(t);
  const page = await openPage(desktop);
  const responses = observeAudioResponses(page);
  await observeSounds(page);
  await page.evaluate(() => {
    profile.motionMode = 'reduced';
    run = newRun('Tesla', 123);
    screen = 'run';
    enter(run, available(run)[0]);
    const battle = run.room.battle;
    battle.hand = [inst(run, 1)];
    battle.enemies = [{ ...entity('Sentinela', 80), kind: 0, slot: 0, step: 0, phase: 0, barrier: 5 }];
    render();
  });
  await page.keyboard.press('Space');
  const card = page.locator('.hand .card');
  const enemy = page.locator('.arena .enemy');
  const awaitedFiles = ['hover', 'grab', 'play', 'barrier', 'sword', 'status'].map(cue => files[cue]);
  const heard = awaitedFiles.map(file => page.waitForResponse(response => {
    return decodeURIComponent(new URL(response.url()).pathname) === '/audios/' + file;
  }));
  await card.hover({ position: { x: 24, y: 30 } });
  await dragCard(page, card, enemy);
  await Promise.all(heard);
  await page.waitForFunction(() => !locked && audioProbe.starts.filter(sound => sound.kind === 'file').length >= 6);
  assert(await page.locator('body').evaluate(body => body.classList.contains('reduced')));
  assert.equal(await enemy.locator('small').innerText(), '69/80 Vida');
  assert.equal(responses.size, awaitedFiles.length);

  await page.getByRole('button', { name: 'Configurações' }).click();
  const volume = page.locator('#volume');
  await volume.press('Home');
  assert.equal(Number(await volume.inputValue()), 0);
  assert.equal(await page.evaluate(() => audioProbe.master.gain.value), 0);
  await volume.press('End');
  await volume.press('ArrowLeft');
  const savedValue = await volume.inputValue();
  await page.locator('#mute').check();
  assert.equal(await page.evaluate(() => gameAudio.play('sword')), false);
  await page.reload();
  await page.getByRole('button', { name: 'Configurações' }).click();
  assert(await page.locator('#mute').isChecked());
  assert.equal(await volume.inputValue(), savedValue);
});

test('Entrada e compra de cartas em combate usam papel, e só a compra na loja toca caixa', async t => {
  const openPage = await startGame(t);
  const page = await openPage(desktop);
  const responses = observeAudioResponses(page);
  await observeSounds(page);
  await page.evaluate(() => {
    profile.motionMode = 'reduced';
    render();
  });
  await enterFirstBattle(page);
  await page.waitForFunction(() => audioProbe.starts.some(sound => sound.kind === 'file' && sound.ended));
  assert.deepEqual([...responses.keys()], [files.draw]);

  const drawDuration = await page.evaluate(() => audioProbe.starts.find(sound => sound.kind === 'file').duration);
  await page.getByRole('button', { name: 'Encerrar turno' }).click();
  await page.waitForFunction(duration => {
    return !locked && audioProbe.starts.filter(sound => sound.kind === 'file' && sound.duration === duration).length === 2;
  }, drawDuration);
  assert.equal(responses.has(files.purchase), false);

  await page.evaluate(() => {
    run.gold = 0;
    run.room = { type: 'loja', offers: offers(run, 10, 'loja') };
    render();
  });
  const offer = page.locator('[data-action="buy"]:not([hidden])').first();
  await offer.click({ force: true });
  assert.equal(responses.has(files.purchase), false);
  await page.evaluate(() => {
    run.gold = 200;
    render();
  });
  await Promise.all([
    page.waitForResponse(response => new URL(response.url()).pathname === '/audios/' + files.purchase),
    offer.click()
  ]);
  assert.equal(await page.evaluate(() => run.room.offers[0].sold), true);
});

test('Abrir o index.html direto também permite tocar o som da pasta ao lado', async t => {
  const openPage = await startGame(t);
  const page = await openPage(desktop);
  await page.goto(pathToFileURL(join(__dirname, '../index.html')).href);
  await page.keyboard.press('Space');
  assert.equal(await page.evaluate(() => gameAudio.play('play')), true);
});
