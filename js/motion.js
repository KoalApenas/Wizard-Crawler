/* Presentation only. Animation never reads or advances the run seed. */
const systemMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const motionModes = {
  system: 'Seguir o sistema',
  full: 'Completas',
  reduced: 'Reduzidas',
};

function reducedMotion() {
  return (
    profile.motionMode === 'reduced' ||
    (profile.motionMode === 'system' && systemMotion.matches)
  );
}

function syncMotionPreference() {
  const reduced = reducedMotion();
  document.body.classList.toggle('reduced', reduced);
  const status = document.getElementById('motion-status');
  if (!status) return;

  const current = reduced ? 'Animações reduzidas' : 'Animações completas';
  if (profile.motionMode !== 'system') {
    status.textContent = `${current} por escolha no jogo.`;
  } else {
    status.textContent = `${current} conforme a preferência do sistema.`;
  }
}

function drawArenaArchitecture(context, width, height) {
  const gradient = context.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, '#111c2e');
  gradient.addColorStop(1, '#273045');
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);

  context.strokeStyle = '#3b455b';
  context.lineWidth = 2;
  for (let x = 40; x < width; x += 200) {
    context.beginPath();
    context.moveTo(x, height);
    context.lineTo(x, 70);
    context.quadraticCurveTo(x + 70, -30, x + 140, 70);
    context.lineTo(x + 140, height);
    context.stroke();
  }

  context.strokeStyle = '#86754b44';
  for (let line = 0; line < 8; line++) {
    const y = height - line * 8;
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(width, y);
    context.stroke();
  }
}

let stopArenaMotion = () => {};

function startArenaMotion(canvas, color) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const { width, height } = canvas;
  const backdrop = document.createElement('canvas');
  backdrop.width = width;
  backdrop.height = height;
  drawArenaArchitecture(backdrop.getContext('2d'), width, height);

  const motes = Array.from({ length: 32 }, (_, index) => ({
    x: ((index + 1) * 173) % width,
    y: (index * 47) % height,
    speed: 8 + (index % 7),
    radius: 1 + (index % 4) * 0.4,
  }));
  function draw(time) {
    context.drawImage(backdrop, 0, 0);
    const glowX = width * (0.42 + Math.sin(time * 0.4) * 0.15);
    const glowY = height * 0.43;
    const glow = context.createRadialGradient(
      glowX,
      glowY,
      0,
      glowX,
      glowY,
      width * 0.47
    );
    glow.addColorStop(0, `${color}33`);
    glow.addColorStop(1, `${color}00`);
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);

    context.fillStyle = '#ddf2ff';
    for (const mote of motes) {
      const y = height - ((mote.y + time * mote.speed) % height);
      const x = mote.x + Math.sin(time * 0.65 + mote.y) * 13;
      const edge = Math.min(1, y / 28, (height - y) / 28);
      context.globalAlpha = edge * (0.36 + Math.sin(time * 1.1 + mote.x) * 0.2);
      context.beginPath();
      context.arc(x, y, mote.radius, 0, 2 * Math.PI);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  let frame = null;
  let lastDraw = -Infinity;
  function update(timestamp) {
    if (!canvas.isConnected) return;
    // Keep a lightweight 30 fps background on high-refresh screens, too.
    if (timestamp - lastDraw >= 32) {
      draw(timestamp / 1000);
      lastDraw = timestamp;
    }
    frame = requestAnimationFrame(update);
  }
  function syncMotion() {
    cancelAnimationFrame(frame);
    if (reducedMotion()) {
      draw(0);
      return;
    }
    lastDraw = performance.now();
    draw(lastDraw / 1000);
    frame = requestAnimationFrame(update);
  }

  systemMotion.addEventListener('change', syncMotion);
  stopArenaMotion = () => {
    cancelAnimationFrame(frame);
    systemMotion.removeEventListener('change', syncMotion);
    stopArenaMotion = () => {};
  };
  syncMotion();
}
