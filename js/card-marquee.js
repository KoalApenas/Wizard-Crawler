function installCardMarquees(app, dialog) {
  const delay = 800;
  const pixelsPerMillisecond = 0.008;
  const cards = new Map();
  let frame = null;
  let previousTime = null;
  let scrub = null;
  let hoveredCard = null;

  function setHoveredCard(card) {
    if (card === hoveredCard) return;
    hoveredCard = card;
    previousTime = null;
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    start();
  }

  function trackPointer(event) {
    const target =
      event.type === 'pointerout' ? event.relatedTarget : event.target;
    setHoveredCard(
      event.pointerType === 'mouse'
        ? (target?.closest?.('.card') ?? null)
        : null
    );
  }

  function move(state, position) {
    state.position = Math.max(0, Math.min(position, state.max));
    // Keep native scrolling for input and apply the fractional remainder to the text.
    const wholePixels = Math.floor(state.position);
    if (state.written !== wholePixels) {
      state.viewport.scrollTop = wholePixels;
      state.written = state.viewport.scrollTop;
    }
    const remainder = state.written - state.position;
    state.text.style.translate = remainder ? `0 ${remainder.toFixed(3)}px` : '';
    if (document.activeElement === state.grip) {
      state.grip.setAttribute('aria-valuenow', state.written);
    }
  }

  function animate(time, state) {
    frame = null;
    if (!state.max || !state.card.matches(':hover') || reducedMotion()) {
      previousTime = null;
      return;
    }
    const elapsed =
      previousTime === null ? 0 : Math.min(time - previousTime, 50);
    previousTime = time;

    if (
      time >= state.resumeAt &&
      scrub?.state !== state &&
      (!dialog.open || dialog.contains(state.viewport)) &&
      !state.viewport.closest('.battle.is-dragging') &&
      !state.viewport.contains(activeKeyword) &&
      !state.viewport.parentElement.contains(document.activeElement)
    ) {
      move(
        state,
        state.position + elapsed * pixelsPerMillisecond * state.direction
      );
      if (
        state.direction > 0
          ? state.position === state.max
          : state.position === 0
      ) {
        state.direction *= -1;
        state.resumeAt = time + delay;
      }
    }
    start();
  }

  function start() {
    if (frame !== null || !hoveredCard || reducedMotion()) return;
    const state = cards.get(hoveredCard.querySelector('.carddesc-viewport'));
    if (state?.max)
      frame = requestAnimationFrame((time) => animate(time, state));
  }

  function measure(state) {
    const { viewport, grip } = state;
    state.max = viewport.clientHeight
      ? Math.max(0, viewport.scrollHeight - viewport.clientHeight)
      : 0;
    viewport.parentElement.classList.toggle('is-marquee', state.max > 0);
    if (!state.max) {
      state.direction = 1;
      state.resumeAt = 0;
      grip.tabIndex = -1;
      move(state, 0);
      return;
    }

    grip.tabIndex = 0;
    grip.setAttribute('aria-valuemax', state.max);
    move(state, state.position);
    grip.setAttribute('aria-valuenow', state.written);
  }

  const sizes = new ResizeObserver((entries) => {
    const changed = new Set(
      entries.map(({ target }) => target.closest('.carddesc-viewport'))
    );
    for (const viewport of changed) {
      const state = cards.get(viewport);
      if (state) measure(state);
    }
    start();
  });

  function refresh() {
    const viewports = new Set([
      ...app.querySelectorAll('.carddesc-viewport'),
      ...dialog.querySelectorAll('.carddesc-viewport'),
    ]);
    for (const [viewport, state] of cards) {
      if (viewports.has(viewport)) continue;
      sizes.unobserve(viewport);
      sizes.unobserve(state.text);
      cards.delete(viewport);
      if (state.card === hoveredCard) setHoveredCard(null);
      if (scrub?.state === state) scrub = null;
    }
    for (const viewport of viewports) {
      if (cards.has(viewport)) continue;
      const text = viewport.querySelector('.carddesc-text');
      const grip = viewport.parentElement.querySelector('[data-marquee-grip]');
      const state = {
        viewport,
        text,
        grip,
        card: viewport.closest('.card'),
        max: 0,
        position: 0,
        written: 0,
        direction: 1,
        resumeAt: 0,
      };
      cards.set(viewport, state);
      sizes.observe(viewport);
      sizes.observe(text);
    }
  }

  const content = new MutationObserver(refresh);
  content.observe(app, { childList: true, subtree: true });
  content.observe(dialog, { childList: true, subtree: true });
  new MutationObserver(start).observe(document.body, {
    attributes: true,
    attributeFilter: ['class'],
  });
  refresh();

  function hold(state) {
    if (state.position === 0) state.direction = 1;
    else if (state.position === state.max) state.direction = -1;
    state.resumeAt = performance.now() + delay;
  }

  function fromGrip(grip) {
    return (
      grip && cards.get(grip.parentElement.querySelector('.carddesc-viewport'))
    );
  }

  document.addEventListener(
    'scroll',
    (event) => {
      const state = cards.get(event.target);
      if (state && state.written !== state.viewport.scrollTop) {
        move(state, state.viewport.scrollTop);
        hold(state);
      }
    },
    true
  );

  document.addEventListener(
    'wheel',
    (event) => {
      const state = cards.get(event.target.closest?.('.carddesc-viewport'));
      if (!state?.max || !event.deltaY || event.ctrlKey || !event.cancelable)
        return;
      event.preventDefault();
      const scale =
        event.deltaMode === 1
          ? 16
          : event.deltaMode === 2
            ? state.viewport.clientHeight
            : 1;
      move(state, state.position + event.deltaY * scale);
      hold(state);
    },
    { passive: false }
  );

  document.addEventListener('pointerover', trackPointer);
  document.addEventListener('pointerout', trackPointer);
  window.addEventListener('blur', () => setHoveredCard(null));

  document.addEventListener('pointerdown', (event) => {
    trackPointer(event);
    const grip = event.target.closest?.('[data-marquee-grip]');
    const state = fromGrip(grip);
    if (!state?.max || scrub || event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    grip.setPointerCapture(event.pointerId);
    scrub = {
      state,
      pointer: event.pointerId,
      startY: event.clientY,
      start: state.position,
    };
  });

  document.addEventListener('pointermove', (event) => {
    trackPointer(event);
    if (scrub?.pointer !== event.pointerId) return;
    move(scrub.state, scrub.start + scrub.startY - event.clientY);
  });

  function finishScrub(event) {
    if (scrub?.pointer !== event.pointerId) return;
    hold(scrub.state);
    scrub = null;
    if (event.type === 'pointerup' && event.pointerType === 'mouse') {
      const target = document.elementFromPoint(event.clientX, event.clientY);
      setHoveredCard(target?.closest('.card') ?? null);
    }
  }
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    document.addEventListener(name, finishScrub);
  }

  window.addEventListener(
    'click',
    (event) => {
      if (!event.target.closest?.('[data-marquee-grip]')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    true
  );

  document.addEventListener('focusin', (event) => {
    const state = fromGrip(event.target.closest?.('[data-marquee-grip]'));
    if (state)
      state.grip.setAttribute('aria-valuenow', state.viewport.scrollTop);
  });

  document.addEventListener(
    'keydown',
    (event) => {
      const state = fromGrip(event.target.closest?.('[data-marquee-grip]'));
      if (!state?.max) return;
      const current = state.position;
      const positions = {
        ArrowUp: current - 16,
        ArrowDown: current + 16,
        PageUp: current - state.viewport.clientHeight,
        PageDown: current + state.viewport.clientHeight,
        Home: 0,
        End: state.max,
      };
      if (
        !Object.hasOwn(positions, event.key) &&
        !['Enter', ' '].includes(event.key)
      )
        return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (Object.hasOwn(positions, event.key))
        move(state, positions[event.key]);
      hold(state);
    },
    true
  );
}
