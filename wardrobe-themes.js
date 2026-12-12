(() => {
  'use strict';

  const element = (tag, className, label) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (label) node.textContent = label;
    return node;
  };
  const button = (label, action, className = 'ghost') => {
    const node = element('button', className, label);
    node.type = 'button';
    node.onclick = action;
    return node;
  };
  const portrait = (source, className = '') => {
    const image = element('img', className);
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    if (source) image.src = source;
    else image.hidden = true;
    image.onerror = () => { image.hidden = true };
    return image;
  };
  const artwork = card => {
    const frame = element('span', 'wt-artwork');
    const initial = element('span', '', Array.from(card.name || '')[0] || '✦');
    initial.setAttribute('aria-hidden', 'true');
    frame.append(initial, portrait(card.img));
    return frame;
  };
  const plural = new Intl.PluralRules('ru');
  const count = (n, forms) => n + ' ' + forms[plural.select(n)];
  const outfits = n => count(n, {one:'образ', few:'образа', many:'образов', other:'образа'});
  const shelves = n => count(n, {one:'коллекция', few:'коллекции', many:'коллекций', other:'коллекции'});
  const positions = new Map();
  function olympus(title, cards, key) {
    const stage = element('section', 'wt-stage');
    stage.setAttribute('aria-label', title);
    stage.append(element('h2', 'wt-stage-title', title));
    const display = element('div', 'wt-orbit');
    const status = element('span', 'wt-orbit-status');
    status.setAttribute('aria-live', 'polite');

    function select(index) {
      const current = (index + cards.length) % cards.length;
      positions.set(key, current);
      for (const [index, node] of tiles.entries()) {
        let distance = index - current;
        if (distance > cards.length / 2) distance -= cards.length;
        if (distance < -cards.length / 2) distance += cards.length;
        node.hidden = Math.abs(distance) > 2;
        if (node.hidden) continue;
        node.dataset.offset = distance;
        node.style.setProperty('--step', distance);
        node.setAttribute('aria-current', String(distance === 0));
      }
      status.textContent = (current + 1) + ' / ' + cards.length;
    }

    const tiles = cards.map((card, index) => {
      const tile = button('', () => positions.get(key) === index ? card.open() : select(index), 'wt-orbit-tile');
      tile.setAttribute('aria-label', card.name + ', ' + card.meta);
      tile.append(artwork(card), element('strong', '', card.name), element('small', '', card.meta));
      return tile;
    });
    display.append(...tiles);
    stage.append(display);
    if (cards.length > 1) {
      const controls = element('div', 'wt-orbit-controls');
      const move = direction => select(positions.get(key) + direction);
      const previous = button('‹', () => move(-1));
      const next = button('›', () => move(1));
      previous.setAttribute('aria-label', 'Предыдущая карточка');
      next.setAttribute('aria-label', 'Следующая карточка');
      controls.append(previous, status, next);
      stage.append(controls);
      stage.addEventListener('keydown', event => {
        if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
        event.preventDefault();
        event.stopPropagation();
        move(event.key === 'ArrowLeft' ? -1 : 1);
        tiles[positions.get(key)].focus({preventScroll:true});
      });
      let start;
      let dragged = false;
      display.addEventListener('pointerdown', event => {
        start = event.clientX;
        dragged = false;
      });
      display.addEventListener('pointerup', event => {
        if (start === undefined) return;
        const distance = event.clientX - start;
        start = undefined;
        if (Math.abs(distance) < 38) return;
        dragged = true;
        move(distance < 0 ? 1 : -1);
      });
      display.addEventListener('pointercancel', () => { start = undefined });
      display.addEventListener('click', event => {
        if (!dragged) return;
        event.stopPropagation();
        dragged = false;
      }, true);
    }
    select(Math.min(positions.get(key) || 0, cards.length - 1));
    return stage;
  }

  function themedViews() {
    const theme = document.body.dataset.pal;
    if (theme !== 'oly') return;
    const main = $('main');
    if (V === 'chars' && !document.body.classList.contains('we-active')) {
      const cards = S.chars.map(c => ({
        id:c.id, name:c.name, img:c.img, meta:shelves(catsOf(c.id).length) + ' · ' + outfits(itemsOf(c.id).length),
        open:() => enterChar(c.id)
      }));
      if (!cards.length) return;
      const stage = olympus('Выбор героя', cards, 'heroes:oly');
      const grid = main.querySelector('.cgr');
      if (grid) {
        grid.before(stage);
        for (const card of grid.querySelectorAll('.ch')) card.hidden = true;
      } else main.append(stage);
    }
    if (V !== 'shelf' || selOn || filterOn()) return;
    const cards = catsOf(charId).map(c => {
      const items = S.items.filter(i => i.cat === c.id);
      const custom = c.magazine?.coverType === 'upload' ? c.magazine.coverImage : '';
      const image = items.find(i => i.id === c.magazine?.coverId) || items.find(i => c.coverIds?.includes(i.id)) || items[0];
      return {name:c.magazine?.title || c.name, img:custom || image?.img, meta:outfits(items.length), open:() => go('cat', c.id)};
    });
    if (!cards.length) return;
    const stage = olympus('Коллекции', cards, 'shelves:' + charId);
    const anchor = main.querySelector('.cd') || main.querySelector('.cb');
    if (anchor) anchor.after(stage);
    else main.prepend(stage);
  }

  const renderBase = render;
  render = function () {
    renderBase();
    // Original Olympus is rendered exclusively by the original theme surface.
    // Amber remains a color palette; never append a second orbit to another layout.
  };
  const paintBase = paint;
  paint = function (...args) {
    const override = V === 'chars' ? TH.ch[S.cats.find(c => c.id === item()?.cat)?.char] : null;
    applyTh(override);
    paintBase(...args);
  };
  render();
})();
