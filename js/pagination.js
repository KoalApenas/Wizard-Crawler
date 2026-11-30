// The viewport stylesheet sets how many full cards fit on each screen.
const cardPages = { hand: 0, room: 0, dialog: 0, log: 0 };

function cardPageSize(group) {
  if (group === 'log') return 4;
  const value = getComputedStyle(document.documentElement).getPropertyValue(
    `--${group}-page-size`
  );
  return Number.parseInt(value, 10) || 2;
}

function cardPager(group, label) {
  return `<nav class="card-pager ${group === 'hand' ? 'hand-pager' : ''}" data-card-pager aria-label="${label}" hidden>
    <button type="button" data-action="cardPage" data-value="${group}:-1" aria-label="Página anterior">‹</button>
    <span data-page-count aria-live="polite"></span>
    <button type="button" data-action="cardPage" data-value="${group}:1" aria-label="Próxima página">›</button>
  </nav>`;
}

function updateCardPages() {
  for (const container of document.querySelectorAll('[data-paged-cards]')) {
    const group = container.dataset.pagedCards;
    const entries = [...container.querySelector('[data-page-items]').children];
    const capacity = cardPageSize(group);
    const last = Math.max(0, Math.ceil(entries.length / capacity) - 1);
    const page = Math.max(0, Math.min(cardPages[group], last));
    cardPages[group] = page;

    entries.forEach((entry, index) => {
      entry.hidden = index < page * capacity || index >= (page + 1) * capacity;
    });
    const pager = container.querySelector('[data-card-pager]');
    pager.hidden = last === 0;
    const [back, forward] = pager.querySelectorAll('button');
    const focused = document.activeElement;
    const count = pager.querySelector('[data-page-count]');
    const label = `${page + 1} / ${last + 1}`;
    if (count.textContent !== label) count.textContent = label;
    back.disabled = page === 0;
    forward.disabled = page === last;
    if (focused === back && back.disabled && !forward.disabled) forward.focus();
    if (focused === forward && forward.disabled && !back.disabled) back.focus();
  }
}

function stepCardPage(group, direction) {
  cardPages[group] += direction;
  hideKeyword();
  updateCardPages();
}

// Some touch browsers suppress the next synthesized click after a swipe.
document.addEventListener(
  'touchend',
  (event) => {
    const selector = '[data-card-pager] button';
    const button = event.target.closest(selector);
    if (
      !button ||
      button.disabled ||
      !event.cancelable ||
      event.touches.length ||
      event.changedTouches.length !== 1
    )
      return;
    const { clientX, clientY } = event.changedTouches[0];
    if (
      document.elementFromPoint(clientX, clientY)?.closest(selector) !== button
    )
      return;
    event.preventDefault();
    button.click();
  },
  { passive: false }
);
