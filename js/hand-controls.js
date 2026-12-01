function installHandControls(
  container,
  { getMode, onTarget, onDrop, onSwipe }
) {
  const cardSelector = '.hand .card[data-action="play"]';
  const tiltSelector = `${cardSelector}, .offers-grid .offer-card`;
  const tiltProperties = ['--tilt-x', '--tilt-y', '--shine-x', '--shine-y'];
  let tilted = null;
  let gesture = null;
  let releaseVisual = null;
  let suppressClick = false;

  function resetTilt() {
    if (!tilted) return;
    tilted.classList.remove('is-tilting');
    for (const property of tiltProperties)
      tilted.style.removeProperty(property);
    tilted = null;
  }

  function tiltCard(event) {
    const card = event.target.closest(tiltSelector);
    if (
      gesture ||
      event.pointerType !== 'mouse' ||
      reducedMotion() ||
      !card ||
      (card.matches(cardSelector) && !getMode(Number(card.dataset.value)))
    ) {
      resetTilt();
      return;
    }
    if (card !== tilted) {
      resetTilt();
      tilted = card;
      card.classList.add('is-tilting');
    }
    const rect = card.getBoundingClientRect();
    const unit = (value) => Math.max(0, Math.min(value, 1));
    const x = unit((event.clientX - rect.left) / rect.width);
    const y = unit((event.clientY - rect.top) / rect.height);
    card.style.setProperty('--tilt-x', `${((0.5 - y) * 36).toFixed(2)}deg`);
    card.style.setProperty('--tilt-y', `${((x - 0.5) * 36).toFixed(2)}deg`);
    card.style.setProperty('--shine-x', `${x * 100}%`);
    card.style.setProperty('--shine-y', `${y * 100}%`);
  }

  function showDestination(drag) {
    const target = document
      .elementFromPoint(drag.x, drag.y)
      ?.closest('.is-drop-eligible');
    if (target === drag.target) return;
    drag.target?.classList.remove('is-drop-target');
    drag.target = target;
    target?.classList.add('is-drop-target');
    drag.instruction.textContent =
      target?.matches('.enemy') && drag.mode === 'target'
        ? `Solte para jogar em ${target.dataset.name}.`
        : target
          ? 'Solte para jogar esta carta.'
          : drag.dropMessage;
    if (target?.matches('.enemy')) {
      Promise.resolve(onTarget(target)).then(() => {
        if (gesture !== drag || drag.target !== target) return;
        for (const selector of ['.damage-preview', '.carddesc-text']) {
          const source = drag.card.querySelector(selector);
          const clone = drag.ghost.querySelector(selector);
          if (source && clone) clone.innerHTML = source.innerHTML;
        }
      });
    }
  }

  function liftBlock(drag) {
    resetTilt();
    hideKeyword();
    drag.phase = 'drag';
    gameAudio.play('grab');
    drag.battle.classList.add('is-dragging');
    drag.card.classList.add('is-drag-source');
    drag.instruction = drag.battle.querySelector('#hand-instruction');
    drag.previousMessage = drag.instruction.textContent;
    drag.dropMessage = {
      target: 'Solte a carta sobre o inimigo que você quer atingir.',
      area: 'Solte sobre um inimigo para jogar o ataque em área ou aleatório.',
      cast: 'Solte a carta sobre seu mago para jogar.',
    }[drag.mode];
    drag.instruction.textContent = drag.dropMessage;
    const targets =
      drag.mode === 'cast' ? '.arena .cast-zone' : '.arena .enemy:not(.dead)';
    drag.eligible = [...drag.battle.querySelectorAll(targets)];
    drag.eligible.forEach((target) => target.classList.add('is-drop-eligible'));

    const ghost = document.createElement('div');
    ghost.className = `card hand-card-ghost ${drag.card.classList.contains('rare') ? 'rare' : ''} ${drag.card.classList.contains('uncommon') ? 'uncommon' : ''}`;
    ghost.setAttribute('aria-hidden', 'true');
    ghost.inert = true;
    ghost.style.setProperty(
      '--cardaccent',
      drag.card.style.getPropertyValue('--cardaccent')
    );
    ghost.style.width = `${drag.width}px`;
    ghost.style.height = `${drag.height}px`;
    ghost.append(drag.card.querySelector('.card-face').cloneNode(true));
    document.body.append(ghost);
    drag.ghost = ghost;
  }

  function moveBlock(drag, event) {
    const angle = Math.max(-13, Math.min(13, (event.clientX - drag.x) * 0.65));
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.ghost.style.left = `${drag.x - drag.grabX}px`;
    drag.ghost.style.top = `${drag.y - drag.grabY}px`;
    drag.ghost.style.setProperty('--drag-angle', `${angle}deg`);
    showDestination(drag);
  }

  function clearReleaseVisual() {
    if (!releaseVisual) return;
    releaseVisual.card.classList.remove('is-drag-source');
    releaseVisual.ghost.remove();
    releaseVisual = null;
  }

  function releaseBlock(drag, outcome) {
    const { card, ghost } = drag;
    if (!outcome || reducedMotion()) {
      card.classList.remove('is-drag-source');
      ghost.remove();
      return;
    }

    const { left, top } = card.getBoundingClientRect();
    const frames =
      outcome === 'played'
        ? [{ opacity: 1 }, { opacity: 0, scale: 0.68 }]
        : [
            { left: ghost.style.left, top: ghost.style.top, opacity: 1 },
            {
              left: `${left}px`,
              top: `${top}px`,
              opacity: 0.35,
              transform: 'none',
            },
          ];
    releaseVisual = drag;
    const animation = ghost.animate(frames, {
      duration: outcome === 'played' ? 160 : 220,
      easing: 'cubic-bezier(.22,.75,.25,1)',
      fill: 'forwards',
    });
    animation.onfinish = () => {
      if (releaseVisual === drag) clearReleaseVisual();
    };
  }

  function finishGesture(outcome) {
    const drag = gesture;
    if (!drag) return;
    gesture = null;
    if (container.hasPointerCapture(drag.pointerId))
      container.releasePointerCapture(drag.pointerId);
    if (drag.phase !== 'drag') return;
    drag.battle.classList.remove('is-dragging');
    drag.eligible.forEach((target) =>
      target.classList.remove('is-drop-eligible', 'is-drop-target')
    );
    drag.instruction.textContent = drag.previousMessage;
    releaseBlock(drag, outcome);
  }

  container.addEventListener('pointerdown', (event) => {
    if (event.target.closest('[data-marquee-grip]')) return;
    const card = event.target.closest(cardSelector);
    if (!card || !event.isPrimary || event.button !== 0 || gesture) return;
    const uid = Number(card.dataset.value);
    const mode = getMode(uid);
    const battle = card.closest('.battle');
    const canSwipe =
      event.pointerType === 'touch' &&
      battle.querySelector('.hand-pager:not([hidden])');
    if (!mode && !canSwipe) return;
    clearReleaseVisual();
    const { left, top, width, height } = card.getBoundingClientRect();
    gesture = {
      pointerId: event.pointerId,
      uid,
      mode,
      card,
      canSwipe,
      battle,
      phase: 'pending',
      x: event.clientX,
      y: event.clientY,
      width,
      height,
      grabX: event.clientX - left,
      grabY: event.clientY - top,
    };
  });

  window.addEventListener(
    'pointermove',
    (event) => {
      const drag = gesture;
      if (!drag || event.pointerId !== drag.pointerId) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (drag.phase === 'pending') {
        if (Math.hypot(dx, dy) < 9) return;
        const swipe = drag.canSwipe && Math.abs(dx) > 1.3 * Math.abs(dy);
        if (!swipe && (!drag.mode || getMode(drag.uid) !== drag.mode)) {
          finishGesture();
          return;
        }
        suppressClick = true;
        container.setPointerCapture(drag.pointerId);
        if (swipe) {
          drag.phase = 'swipe';
          hideKeyword();
        } else {
          liftBlock(drag);
        }
      }
      if (event.cancelable) event.preventDefault();
      if (drag.phase === 'drag') moveBlock(drag, event);
    },
    { passive: false }
  );

  window.addEventListener('pointerup', (event) => {
    const drag = gesture;
    if (!drag || event.pointerId !== drag.pointerId) return;
    if (drag.phase !== 'drag') {
      finishGesture();
      const dx = event.clientX - drag.x;
      if (drag.phase === 'swipe' && Math.abs(dx) >= 40)
        onSwipe(dx < 0 ? 1 : -1);
      return;
    }
    moveBlock(drag, event);
    const target = getMode(drag.uid) === drag.mode && drag.target;
    finishGesture(target ? 'played' : 'return');
    if (target)
      onDrop(
        drag.uid,
        target.matches('.enemy') ? Number(target.dataset.value) : null
      );
  });

  const interruptPointer = (event) => {
    if (gesture?.pointerId === event.pointerId) finishGesture();
  };
  window.addEventListener('pointercancel', interruptPointer);
  container.addEventListener('lostpointercapture', (event) => {
    if (event.target === container) interruptPointer(event);
  });
  window.addEventListener('blur', () => {
    finishGesture();
    resetTilt();
  });
  container.addEventListener('pointermove', tiltCard);
  container.addEventListener('pointerout', (event) => {
    if (tilted && !tilted.contains(event.relatedTarget)) resetTilt();
  });
  // Pointer capture can produce a click after release, even if the block has moved.
  window.addEventListener(
    'pointerdown',
    () => {
      if (!gesture) suppressClick = false;
    },
    true
  );
  window.addEventListener(
    'click',
    (event) => {
      if (!suppressClick || event.detail === 0) return;
      suppressClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    true
  );

  return {
    inProgress: () => gesture?.phase === 'drag',
    cancel() {
      if (!gesture) return false;
      finishGesture('return');
      return true;
    },
    reset() {
      finishGesture();
      clearReleaseVisual();
      resetTilt();
    },
  };
}
