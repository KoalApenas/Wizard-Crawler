/* Short local sound effects. The game releases actions independently of playback. */
const gameAudio = (() => {
  const cardMovement = 'audios/segurando-carta.wav';
  const cues = {
    hover: { file: 'audios/passando-o-mouse-carta.wav', gain: 0.3, gap: 130, quiet: true },
    button: { gain: 0.14, gap: 90, quiet: true },
    grab: { file: cardMovement, gain: 0.58, gap: 100 },
    play: { file: 'audios/jogand-carta.wav', gain: 0.68, gap: 90 },
    draw: { file: cardMovement, gain: 0.34, gap: 230, quiet: true },
    purchase: { file: 'audios/comprando-carta.mp3', gain: 0.56, gap: 550 },
    treasure: { file: 'audios/pegando-carta-tesouro.wav', gain: 0.8, gap: 200 },
    status: { file: 'audios/aplicando-status.wav', gain: 0.64, gap: 120 },
    flame: { file: 'audios/aplicando-chama.wav', gain: 0.72, gap: 155 },
    barrier: { file: 'audios/dano-na-barreira.wav', gain: 0.75, gap: 170 },
    sword: { file: 'audios/dano-na-vida-por-espada.mp3', gain: 0.76, gap: 140 },
  };
  const maxVoices = 5;
  const voices = new Set();
  const buffers = new Map();
  const lastPlayed = new Map();
  let activated = false;
  let muted = false;
  let masterVolume = 0.55;
  let context;
  let masterGain;
  let resume;

  function hasSound() {
    return activated && !muted && masterVolume > 0;
  }

  function wakeContext() {
    if (!context) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      try {
        context = new AudioContextClass();
        masterGain = context.createGain();
        masterGain.gain.value = masterVolume;
        masterGain.connect(context.destination);
      } catch {
        return;
      }
    }
    if (context.state !== 'running' && !resume) {
      resume = context.resume().catch(() => {}).finally(() => {
        resume = null;
      });
    }
    return context;
  }

  function stopVoice(voice) {
    voices.delete(voice);
    voice.stop?.();
  }

  function configure({ mute, volume }) {
    if (typeof mute === 'boolean') muted = mute;
    if (Number.isFinite(volume)) masterVolume = Math.min(1, Math.max(0, volume));
    if (masterGain) masterGain.gain.value = masterVolume;
    if (!hasSound()) {
      for (const voice of voices) stopVoice(voice);
      return;
    }
    for (const voice of voices) voice.setVolume?.();
    wakeContext();
  }

  function getBuffer(file) {
    if (!buffers.has(file)) {
      const decoded = fetch(file)
        .then((response) => {
          if (!response.ok) throw new Error('Áudio indisponível');
          return response.arrayBuffer();
        })
        .then((data) => context.decodeAudioData(data));
      buffers.set(file, decoded);
      decoded.catch(() => buffers.delete(file));
    }
    return buffers.get(file);
  }

  async function playWebAudio(cue, voice) {
    const buffer = cue.file ? await getBuffer(cue.file) : null;
    await resume;
    if (!voices.has(voice) || context.state !== 'running') return false;

    const source = buffer ? context.createBufferSource() : context.createOscillator();
    const gain = context.createGain();
    const now = context.currentTime;
    if (buffer) {
      source.buffer = buffer;
      gain.gain.value = cue.gain;
    } else {
      source.type = 'triangle';
      source.frequency.setValueAtTime(620, now);
      source.frequency.exponentialRampToValueAtTime(360, now + 0.045);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(cue.gain, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    }
    source.connect(gain);
    gain.connect(masterGain);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      voices.delete(voice);
    };
    source.start();
    voice.stop = () => {
      try {
        source.stop();
      } catch {}
    };
    if (!buffer) source.stop(now + 0.055);
    return true;
  }

  async function playMedia(cue, voice) {
    const media = new Audio(cue.file);
    voice.setVolume = () => {
      media.volume = masterVolume * cue.gain;
    };
    voice.stop = () => media.pause();
    voice.setVolume();
    media.addEventListener('ended', () => voices.delete(voice), { once: true });
    media.addEventListener('error', () => voices.delete(voice), { once: true });
    await media.play();
    return voices.has(voice);
  }

  async function play(name) {
    const cue = Object.hasOwn(cues, name) && cues[name];
    if (!cue || !hasSound()) return false;
    const now = performance.now();
    if (now - (lastPlayed.get(name) ?? -Infinity) < cue.gap) return false;
    if (voices.size >= maxVoices) {
      if (cue.quiet) return false;
      const quiet = Array.from(voices).find((voice) => voice.quiet);
      if (!quiet) return false;
      stopVoice(quiet);
    }

    lastPlayed.set(name, now);
    const voice = { quiet: cue.quiet };
    voices.add(voice);
    try {
      // HTML media can load relative files when index.html is opened directly.
      const relativeLocalFile = cue.file && location.protocol === 'file:' && !cue.file.startsWith('data:');
      if (!relativeLocalFile && wakeContext()) {
        if (await playWebAudio(cue, voice)) return true;
      } else if (cue.file && await playMedia(cue, voice)) return true;
    } catch {
      // Browser autoplay rules or a missing file must never interrupt play.
    }
    stopVoice(voice);
    return false;
  }

  function activate(event) {
    if (!event.isTrusted) return;
    activated = true;
    if (hasSound()) wakeContext();
  }

  window.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse') activate(event);
  }, true);
  window.addEventListener('pointerup', activate, true);
  window.addEventListener('keydown', activate, true);

  document.addEventListener('pointerover', (event) => {
    if (event.pointerType !== 'mouse') return;
    const card = event.target.closest?.('.card');
    if (card && !card.contains(event.relatedTarget)) play('hover');
  });

  return { configure, play };
})();
