/* Short-lived elemental effects. These never touch the combat state or its RNG. */
const arenaElementPainters = (() => {
  const limit = (value) => Math.max(0, Math.min(1, value));
  const easeOut = (progress) => 1 - (1 - progress) ** 2;
  function variation(index) {
    const value = Math.sin(index * 127.1 + 311.7) * 43758.5453;
    return value - Math.floor(value);
  }

  function trace(context, points) {
    context.beginPath();
    context.moveTo(...points[0]);
    for (const point of points.slice(1)) context.lineTo(...point);
  }

  function stroke(context, color, width, opacity) {
    context.globalAlpha = limit(opacity);
    context.lineWidth = width;
    context.strokeStyle = color;
    context.stroke();
  }

  function glow(context, x, y, radius, color, opacity) {
    const light = context.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, '#ffffff');
    light.addColorStop(0.3, `${color}cc`);
    light.addColorStop(1, `${color}00`);
    context.globalAlpha = limit(opacity);
    context.fillStyle = light;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function lightning(context, distance, size, elapsed) {
    const reach = limit((elapsed + 16) / 143);
    const intensity = 1 - easeOut(limit((elapsed - 123) / 350));
    const segments = Math.max(6, Math.min(15, Math.round(distance / 27)));
    const flicker = Math.floor(elapsed / 48) * 19;
    const points = [[0, 0]];

    for (let index = 1; index < segments && index / segments < reach; index++) {
      const progress = index / segments;
      const y = (variation(index + flicker) - 0.5) * size * 1.1;
      points.push([distance * progress, y * Math.sin(Math.PI * progress)]);
    }
    points.push([distance * reach, 0]);

    glow(context, 0, 0, size * 1.4, '#54eaff', intensity * 0.73);
    trace(context, points);
    stroke(context, '#415aff', size * 0.68, intensity * 0.23);
    stroke(context, '#3cd3ff', size * 0.29, intensity * 0.73);
    stroke(context, '#edffff', size * 0.105, intensity);

    for (let index = 1; index < points.length - 1; index += 2) {
      const [x, y] = points[index];
      const side = (index + Math.floor(index / 2)) % 2 ? -1 : 1;
      const branch = size * (0.5 + variation(index + flicker + 6));
      trace(context, [
        [x, y],
        [x + branch * 0.3, y + side * branch * 0.48],
        [x + branch * 0.52, y + side * branch * 0.31],
        [x + branch, y + side * branch],
      ]);
      stroke(context, '#527aff', size * 0.19, intensity * 0.38);
      stroke(context, '#98f7ff', size * 0.053, intensity * 0.95);
    }

    const impact = limit((elapsed - 113) / 410);
    if (!impact) return;
    const fade = 1 - impact;
    glow(context, distance, 0, size * (1.45 + impact), '#51daff', fade * 0.92);
    for (let index = 0; index < 12; index++) {
      const angle = (index / 12) * Math.PI * 2 + variation(index) * 0.6;
      const radius =
        size * (0.35 + easeOut(impact) * (1.1 + variation(index + 2)));
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      trace(context, [
        [distance + x * 0.73, y * 0.73],
        [distance + x, y],
      ]);
      stroke(context, index % 2 ? '#68dfff' : '#ecffff', size * 0.05, fade);
    }
  }

  function fire(context, distance, size, elapsed) {
    const progress = limit((elapsed + 15) / 161);
    const fade = 1 - easeOut(limit((elapsed - 165) / 330));
    const arc = Math.min(distance * 0.18, size * 1.8);
    const tail = Math.max(
      0,
      progress - 0.57 + limit((elapsed - 180) / 450) * 0.43
    );
    const flamePosition = (fraction) => {
      const p = tail + (progress - tail) * fraction;
      const bow = Math.sin(Math.PI * p);
      const flutter = Math.sin(p * 26 + elapsed / 68) * size * 0.08 * bow;
      return [distance * p, -bow * arc + flutter];
    };
    const points = Array.from({ length: 21 }, (_, index) => flamePosition(index / 20));
    const [headX, headY] = points.at(-1);
    glow(context, 0, 0, size * 1.35, '#ff7f34', fade * (1 - progress) * 0.75);
    trace(context, points);
    stroke(context, '#ff461e', size * 1.48, fade * 0.2);

    // Filled tongues peel away from both edges of the current.
    for (let index = 0; index < 13; index++) {
      const fraction = (index + variation(index + 9) * 0.8) / 13;
      const [x, y] = flamePosition(fraction);
      const side = variation(index + 32) < 0.7 ? -1 : 1;
      const flicker = Math.sin(elapsed / 45 + index * 2.6) * 0.22;
      const rise = side * size * (0.42 + variation(index + 26) * 1.08 + flicker);
      const length = size * (0.42 + variation(index + 53) * 1.37);
      context.beginPath();
      context.moveTo(x + length * 0.35, y + rise * 0.08);
      context.bezierCurveTo(
        x + length * 0.1, y + rise * 0.8,
        x - length * 0.62, y + rise * (0.2 + flicker),
        x - length, y + rise
      );
      context.bezierCurveTo(
        x - length * 0.91, y + rise * 0.39,
        x - length * 0.77, y + rise * 0.18,
        x - length * 0.45, y - rise * 0.05
      );
      context.closePath();
      context.fillStyle = ['#f64425', '#ff7326', '#ffab3f'][index % 3];
      context.globalAlpha = fade * (0.34 + 0.56 * fraction);
      context.fill();
    }

    // The layered body widens and narrows so it reads as fire in motion.
    for (const [scale, colors] of [
      [1, ['#a12e2000', '#ff561f', '#ffad36']],
      [0.51, ['#f0701a05', '#ffab2f', '#ffe887']],
    ]) {
      const top = [];
      const bottom = [];
      points.forEach(([x, y], index) => {
        const fraction = index / 20;
        const ripple = Math.sin(fraction * 15 + elapsed / 53) * 0.12;
        const thickness = size * scale * (0.16 + 0.34 * fraction + ripple);
        top.push([x, y - thickness * 0.83]);
        bottom.push([x, y + thickness * 0.63]);
      });
      trace(context, top);
      context.quadraticCurveTo(headX + size * 0.48, headY, ...bottom.at(-1));
      for (let index = bottom.length - 2; index >= 0; index--)
        context.lineTo(...bottom[index]);
      context.closePath();
      const gradient = context.createLinearGradient(points[0][0], 0, headX + 1, 0);
      colors.forEach((color, index) => gradient.addColorStop(index * 0.5, color));
      context.globalAlpha = fade * 0.92;
      context.fillStyle = gradient;
      context.fill();
    }

    for (let index = 0; index < 23; index++) {
      const fraction = variation(index + 84);
      const [x, y] = flamePosition(fraction);
      const age = ((elapsed + variation(index + 100) * 350) % 350) / 350;
      const side = index % 4 === 0 ? 1 : -1;
      const lift = side * size * (0.2 + age * variation(index + 65));
      const embers = size * (0.027 + variation(index + 105) * 0.065);
      context.beginPath();
      context.ellipse(x - age * size, y + lift, embers * 1.75, embers, -0.3, 0, Math.PI * 2);
      context.fillStyle = index % 3 ? '#ff993f' : '#ffdf7e';
      context.globalAlpha = fade * (1 - age) * 0.98;
      context.fill();
    }

    context.save();
    context.translate(headX, headY);
    context.rotate(
      Math.atan2(-Math.cos(Math.PI * progress) * arc * Math.PI, distance)
    );
    glow(context, 0, 0, size * 1.3, '#ff8117', fade * 0.85);
    for (const [color, scale] of [
      ['#ff6b24', 1],
      ['#ffd150', 0.65],
      ['#fff2bb', 0.32],
    ]) {
      const length = size * scale;
      context.beginPath();
      context.moveTo(length * 0.65, 0);
      context.bezierCurveTo(
        length * 0.24, -length * 0.62,
        -length * 0.69, -length * 0.45,
        -length * 1.55, -length * 0.62
      );
      context.bezierCurveTo(
        -length * 0.82, length * 0.01,
        -length * 0.34, length * 0.6,
        length * 0.65, 0
      );
      context.fillStyle = color;
      context.globalAlpha = fade * 0.86;
      context.fill();
    }
    context.restore();

    const impact = limit((elapsed - 137) / 420);
    if (!impact) return;
    const impactRadius = size * (1.8 + impact * 0.8);
    glow(context, distance, 0, impactRadius, '#ff701e', (1 - impact) ** 2 * 0.93);
    for (let index = 0; index < 17; index++) {
      const direction = variation(index + 15) * Math.PI * 2;
      const radius = size * easeOut(impact) * (0.9 + variation(index + 38) * 1.65);
      const x = distance + Math.cos(direction) * radius;
      const y = Math.sin(direction) * radius - size * impact * 0.68;
      const color = ['#ff6328', '#ffaf49', '#fff2ac'][index % 3];
      context.beginPath();
      context.ellipse(x, y, size * 0.071, size * 0.15, direction, 0, Math.PI * 2);
      context.globalAlpha = (1 - impact) * (0.58 + variation(index + 43) * 0.42);
      context.fillStyle = color;
      context.fill();
    }
  }

  function water(context, distance, size, elapsed) {
    const progress = limit((elapsed + 14) / 177);
    const fade = 1 - easeOut(limit((elapsed - 162) / 370));
    const arc = Math.min(distance * 0.14, size * 1.25);
    const tail = Math.max(
      0,
      progress - 0.66 + limit((elapsed - 177) / 500) * 0.49
    );
    const crests = [];
    const troughs = [];
    const ripples = [];
    const cycles = 2.4 + limit((distance - 150) / 490) * 0.9;

    for (let index = 0; index <= 30; index++) {
      const fraction = index / 30;
      const p = tail + (progress - tail) * fraction;
      const angle = fraction * cycles * 2 * Math.PI - elapsed / 49;
      const roll = Math.sin(angle);
      const wakes = Math.sin(angle * 1.87 + 0.7);
      const x = p * distance;
      const center =
        -Math.sin(Math.PI * p) * arc +
        size * (0.17 + fraction * 0.24) * (roll + wakes * 0.19);
      const width = size * (0.12 + fraction * 0.57 + roll * fraction * 0.13);
      crests.push([x, center - width]);
      troughs.push([x, center + width * 0.81]);
      ripples.push([x, center + width * (0.23 + wakes * 0.18)]);
    }
    trace(context, crests);
    const [crestX, crestY] = crests.at(-1);
    const [, troughY] = troughs.at(-1);
    context.quadraticCurveTo(
      crestX + size * 0.5, (crestY + troughY) / 2,
      crestX, troughY
    );
    for (let index = troughs.length - 2; index >= 0; index--)
      context.lineTo(...troughs[index]);
    context.closePath();
    const surface = context.createLinearGradient(0, -arc - size, 0, size);
    surface.addColorStop(0, '#d3fdff');
    surface.addColorStop(0.29, '#63f2e7');
    surface.addColorStop(0.59, '#1bb9e4');
    surface.addColorStop(1, '#2774d8');
    context.fillStyle = surface;
    context.globalAlpha = fade * 0.82;
    context.fill();
    stroke(context, '#3ab8ef', size * 0.22, fade * 0.3);
    trace(context, crests);
    stroke(context, '#cffffb', size * 0.11, fade * 0.97);
    trace(context, ripples);
    stroke(context, '#94fcff', size * 0.062, fade * 0.53);

    for (let index = 0; index < 18; index++) {
      const [x, y] = crests[(index * 7) % crests.length];
      const rise = (0.09 + variation(index + 132) * 0.56) * size;
      const drift = (variation(index + 109) - 0.54) * size * 0.82;
      const radius = (0.034 + variation(index + 113) * 0.055) * size;
      context.beginPath();
      context.ellipse(x + drift, y - rise, radius * 1.32, radius, -0.3, 0, Math.PI * 2);
      context.globalAlpha = fade * (0.26 + variation(index + 115) * 0.56);
      context.fillStyle = index % 3 ? '#94fff7' : '#e1ffff';
      context.fill();
    }

    // A thick curling breaker with a pale cap at the front of the wave.
    context.save();
    context.translate(crestX, crestY);
    context.scale(size, size);
    context.beginPath();
    context.moveTo(-1.9, 0.55);
    context.bezierCurveTo(-1.16, 0.4, -0.72, -1.07, 0.14, -1.14);
    context.bezierCurveTo(1.03, -1.25, 1.39, -0.46, 0.94, -0.01);
    context.bezierCurveTo(0.6, 0.33, 0.18, 0.07, 0.26, -0.26);
    context.bezierCurveTo(0.42, -0.1, 0.71, -0.28, 0.6, -0.51);
    context.bezierCurveTo(0.38, -0.81, -0.04, -0.57, -0.12, -0.13);
    context.bezierCurveTo(-0.13, 0.53, -0.52, 0.93, -1.1, 1.15);
    context.closePath();
    const foam = context.createLinearGradient(0, -1.19, 0, 1.14);
    foam.addColorStop(0, '#eeffff');
    foam.addColorStop(0.28, '#aafcef');
    foam.addColorStop(0.56, '#48e5e0');
    foam.addColorStop(1, '#209fdc00');
    context.globalAlpha = fade * 0.95;
    context.fillStyle = foam;
    context.fill();
    context.beginPath();
    context.moveTo(-1.56, 0.34);
    context.bezierCurveTo(-0.98, 0.01, -0.65, -1.15, 0.16, -1.14);
    context.bezierCurveTo(0.99, -1.23, 1.28, -0.52, 0.97, -0.04);
    stroke(context, '#e3ffff', 0.084, fade * 0.96);
    context.restore();

    const splash = limit((elapsed - 145) / 420);
    if (!splash) return;
    const spread = easeOut(splash);
    const impactRadius = size * (1.6 + splash);
    glow(context, distance, 0, impactRadius, '#46e6ed', (1 - splash) ** 2 * 0.8);
    for (let ring = 0; ring < 2; ring++) {
      const radius = size * (0.4 + spread * 1.55 + ring * 0.26);
      const opacity = (1 - splash) * (ring ? 0.59 : 0.93);
      context.beginPath();
      context.ellipse(
        distance, size * splash * 0.52,
        radius, radius * 0.33, 0, 0, Math.PI * 2
      );
      stroke(context, ring ? '#4bb6ed' : '#bbfffc', size * 0.075, opacity);
    }
    for (let index = 0; index < 15; index++) {
      const direction = variation(index + 12) * Math.PI * 2;
      const radius = size * spread * (0.7 + variation(index + 20) * 1.52);
      const dropX = distance + Math.cos(direction) * radius;
      const dropY = Math.sin(direction) * radius + size * splash ** 2 * 1.3;
      const dropSize = size * (0.05 + variation(index + 40) * 0.09);
      context.beginPath();
      context.ellipse(dropX, dropY, dropSize, dropSize * 1.76, direction, 0, Math.PI * 2);
      context.globalAlpha = (1 - splash) * 0.91;
      context.fillStyle = index % 2 ? '#63e7ee' : '#c1ffff';
      context.fill();
    }
  }

  return new Map([
    ['Tesla', lightning],
    ['Hefesto', fire],
    ['Netuno', water],
  ]);
})();

function playArenaElement(school, sourceEntity, targetEntity) {
  const paint = arenaElementPainters.get(school);
  const arena = sourceEntity?.closest('.arena');
  if (
    !paint ||
    !arena?.isConnected ||
    sourceEntity === targetEntity ||
    arena !== targetEntity?.closest('.arena') ||
    reducedMotion()
  ) return null;

  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) return null;
  canvas.className = 'arena-element-fx';
  canvas.dataset.school = school;
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, {
    position: 'absolute',
    inset: '0',
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    zIndex: '3',
  });
  arena.append(canvas);

  const sourcePortrait = sourceEntity.querySelector('.portrait') ?? sourceEntity;
  const targetPortrait = targetEntity.querySelector('.portrait') ?? targetEntity;
  const lifetime = 565;
  const start = performance.now();
  let frame;
  const expiry = setTimeout(cleanup, lifetime + 80);

  function cleanup() {
    clearTimeout(expiry);
    cancelAnimationFrame(frame);
    canvas.remove();
  }

  function draw(time) {
    const elapsed = time - start;
    if (
      elapsed >= lifetime ||
      !canvas.isConnected ||
      !arena.contains(sourcePortrait) ||
      !arena.contains(targetPortrait) ||
      reducedMotion()
    ) {
      cleanup();
      return;
    }

    const bounds = canvas.getBoundingClientRect();
    const scale = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.max(1, Math.round(bounds.width * scale));
    const height = Math.max(1, Math.round(bounds.height * scale));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, width / scale, height / scale);

    const from = sourcePortrait.getBoundingClientRect();
    const to = targetPortrait.getBoundingClientRect();
    const x = from.left + from.width / 2;
    const y = from.top + from.height / 2;
    const dx = to.left + to.width / 2 - x;
    const dy = to.top + to.height / 2 - y;
    const size = Math.max(10, Math.min(34, (from.width + to.width) * 0.19));
    context.save();
    context.translate(x - bounds.left, y - bounds.top);
    context.rotate(Math.atan2(dy, dx));
    context.lineCap = 'round';
    context.lineJoin = 'round';
    paint(context, Math.max(1, Math.hypot(dx, dy)), size, elapsed);
    context.restore();

    frame = requestAnimationFrame(draw);
  }

  draw(start);
  return canvas;
}
