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
  let archiveLayout = 'books';
  try {
    if (localStorage.getItem('wdArchiveLayout') === 'board') archiveLayout = 'board';
  } catch (error) {}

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

  function setArchiveLayout(layout) {
    archiveLayout = layout;
    try { localStorage.setItem('wdArchiveLayout', layout) } catch (error) {}
  }

  function archiveHeroes(cards) {
    const stage = element('section', 'wt-archive-heroes');
    const art = element('div', 'wt-archive-art');
    art.setAttribute('aria-hidden', 'true');
    const menu = element('div', 'wt-archive-list');
    const names = element('div', 'wt-archive-names');
    const caption = element('div', 'wt-archive-caption');
    const name = element('h3');
    const meta = element('p');
    const actions = element('div', 'wt-archive-entrances');
    for (const [mode, label] of [['books','Книжная полка'], ['board','Доска улик']]) {
      actions.append(button(label, () => {
        setArchiveLayout(mode);
        cards[positions.get('heroes:arc')].open();
      }));
    }

    function select(index) {
      positions.set('heroes:arc', index);
      const card = cards[index];
      const image = portrait(card.img);
      image.loading = 'eager';
      const optional = portrait('heroes/' + encodeURIComponent(card.id) + '.jpg', 'wt-still-life');
      optional.onload = () => { optional.classList.add('wt-loaded') };
      art.replaceChildren(image, optional);
      name.textContent = card.name;
      meta.textContent = card.meta;
      for (const [i, node] of entries.entries()) node.setAttribute('aria-pressed', String(i === index));
    }

    const entries = cards.map((card, index) => button(card.name, () => select(index)));
    names.append(...entries);
    menu.append(names);
    caption.append(name, meta, actions);
    stage.append(art, element('h2', 'wt-archive-heading', 'Выбор героя'), menu, caption);
    select(Math.min(positions.get('heroes:arc') || 0, cards.length - 1));
    return stage;
  }

  function archiveShelves(cards) {
    const stage = element('section', 'wt-stage wt-library');
    const switcher = element('div', 'wt-library-switch');
    const controls = element('div', 'wt-archive-controls');
    const viewport = element('div', 'wt-archive-viewport');
    const open = button('', () => cards[index].open(), 'wt-archive-open');
    const previous = button('‹', () => focusCard(index - 1, true));
    const next = button('›', () => focusCard(index + 1, true));
    const wholeBoard = button('Вся доска', () => {
      if (overview) {
        focusCard(index, false);
        return;
      }
      overview = true;
      const width = canvas.offsetWidth;
      const height = canvas.offsetHeight;
      const scale = Math.min(viewport.clientWidth / width, viewport.clientHeight / height, 1);
      const left = (viewport.clientWidth - width * scale) / 2;
      const top = (viewport.clientHeight - height * scale) / 2;
      viewport.scrollTo(0, 0);
      viewport.classList.add('wt-board-overview');
      canvas.style.transform = `translate(${left}px,${top}px) scale(${scale})`;
      wholeBoard.textContent = 'Приблизить';
      wholeBoard.setAttribute('aria-pressed', 'true');
    });
    previous.setAttribute('aria-label', 'Предыдущая коллекция');
    next.setAttribute('aria-label', 'Следующая коллекция');
    controls.append(previous, open, next, wholeBoard);

    const modes = [['books','Книжная полка'], ['board','Доска улик']];
    const modeButtons = modes.map(([mode,label]) => button(label, () => {
      setArchiveLayout(mode);
      draw();
    }));
    switcher.append(...modeButtons);
    const title = element('h2', 'wt-stage-title', 'Гардероб ' + charName(charId));
    stage.append(title, element('p', 'wt-archive-shelf-count', shelves(cards.length) + ' · ' + outfits(itemsOf(charId).length)), switcher, controls, viewport);

    const key = 'archive-shelves:' + charId;
    let index = Math.min(positions.get(key) || 0, cards.length - 1);
    let canvas, tiles, overview;

    function focusCard(selected, animate) {
      overview = false;
      viewport.classList.remove('wt-board-overview');
      canvas.style.transform = '';
      wholeBoard.textContent = 'Вся доска';
      wholeBoard.setAttribute('aria-pressed', 'false');
      index = (selected + cards.length) % cards.length;
      positions.set(key, index);
      tiles.forEach((tile, i) => tile.setAttribute('aria-current', String(i === index)));
      open.textContent = 'Открыть · ' + cards[index].name;
      const tile = tiles[index];
      requestAnimationFrame(() => {
        if (!tile.isConnected || tile !== tiles[index] || overview) return;
        viewport.scrollTo({
          left:tile.offsetLeft + (tile.offsetWidth - viewport.clientWidth) / 2,
          top:tile.offsetTop + (tile.offsetHeight - viewport.clientHeight) / 2,
          behavior:animate && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant'
        });
      });
    }

    function drawBoard() {
      const columns = Math.min(5, Math.ceil(Math.sqrt(cards.length * 1.65)));
      const points = cards.map((_, i) => {
        const row = Math.floor(i / columns);
        const column = row % 2 ? columns - 1 - i % columns : i % columns;
        return [118 + column * 213, 74 + row * 306 + [0,51,19,64][column % 4]];
      });
      canvas.style.width = (Math.max(...points.map(([x]) => x)) + 121) + 'px';
      canvas.style.height = (Math.max(...points.map(([,y]) => y)) + 264) + 'px';
      for (const [i, [x, y]] of points.entries()) {
        const scrap = element('span', 'wt-case-scrap');
        scrap.setAttribute('aria-hidden', 'true');
        scrap.style.left = (x - 99) + 'px';
        scrap.style.top = (i % 2 ? y - 93 : y + 137) + 'px';
        canvas.append(scrap);
        if (i) {
          const [a, b] = points[i - 1];
          const thread = element('span', 'wt-case-thread');
          thread.setAttribute('aria-hidden', 'true');
          thread.style.left = a + 'px';
          thread.style.top = b + 'px';
          thread.style.width = Math.hypot(x - a, y - b) + 'px';
          thread.style.transform = `rotate(${Math.atan2(y - b, x - a)}rad)`;
          canvas.append(thread);
        }
        tiles[i].style.left = (x - 77) + 'px';
        tiles[i].style.top = (y - 10) + 'px';
        tiles[i].style.setProperty('--tilt', [-4,3,-2,5][i % 4] + 'deg');
      }
    }

    function draw() {
      const board = archiveLayout === 'board';
      viewport.dataset.layout = archiveLayout;
      wholeBoard.hidden = !board || cards.length < 2;
      previous.disabled = next.disabled = cards.length < 2;
      modes.forEach(([mode], i) => modeButtons[i].setAttribute('aria-pressed', String(mode === archiveLayout)));
      canvas = element('div', board ? 'wt-case-board' : 'wt-bookcase');
      tiles = cards.map((card, i) => {
        const tile = button('', () => {
          if (i === index && !overview) card.open();
          else focusCard(i, true);
        }, board ? 'wt-case-photo' : 'wt-book');
        tile.setAttribute('aria-label', card.name + ', ' + card.meta);
        tile.append(artwork(card));
        if (!board)tile.append(element('span', 'wt-book-spine', card.name));
        const caption = element('span', 'wt-shelf-caption');
        caption.append(element('strong', '', card.name), element('small', '', card.meta));
        tile.append(caption);
        return tile;
      });
      if (board)drawBoard();
      canvas.append(...tiles);
      viewport.replaceChildren(canvas);
      focusCard(index, false);
    }

    stage.addEventListener('keydown', event => {
      if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      focusCard(index + (event.key === 'ArrowLeft' ? -1 : 1), true);
    });
    let drag;
    let moved = false;
    viewport.addEventListener('pointerdown', event => {
      if (event.pointerType === 'touch' || event.button !== 0 || overview) return;
      drag = [event.clientX, event.clientY, viewport.scrollLeft, viewport.scrollTop];
      moved = false;
    });
    viewport.addEventListener('pointermove', event => {
      if (!drag) return;
      const [x,y,left,top] = drag;
      if (!moved && Math.hypot(event.clientX - x,event.clientY - y) < 6) return;
      if (!moved)viewport.setPointerCapture(event.pointerId);
      moved = true;
      viewport.scrollTo(left + x - event.clientX, top + y - event.clientY);
    });
    viewport.addEventListener('pointerup', () => { drag = undefined });
    viewport.addEventListener('pointercancel', () => { drag = undefined; moved = false });
    viewport.addEventListener('click', event => {
      if (!moved) return;
      event.stopPropagation();
      moved = false;
    }, true);
    draw();
    return stage;
  }

  const descriptionFields = [
    [/^Main colou?r$/i, 'Цвет'], [/^Silhouette$/i, 'Силуэт'], [/^Fabric(?:\s*\/\s*transparency)?$/i, 'Ткань'],
    [/^Accessories$/i, 'Аксессуары'], [/^Footwear$/i, 'Обувь'], [/^Hairstyle$/i, 'Причёска']
  ];
  const facts = element('dl', 'wt-facts');
  $('det').querySelector('.db').prepend(facts);
  function paintFacts() {
    facts.replaceChildren();
    if (document.body.dataset.pal !== 'arc') return;
    const desc = item()?.desc || '';
    const fields = [...desc.matchAll(/(?:^|[.\n]\s*)([A-Za-z][A-Za-z /]{1,35}):\s*([^]*?)(?=[.\n]\s*[A-Z][A-Za-z /]{1,35}:|$)/g)];
    for (const [pattern, label] of descriptionFields) {
      const value = fields.find(([, key]) => pattern.test(key.trim()))?.[2].trim();
      if (!value) continue;
      const row = element('div');
      row.append(element('dt', '', label), element('dd', '', value));
      facts.append(row);
    }
  }

  function themedViews() {
    const theme = document.body.dataset.pal;
    if (theme !== 'oly' && theme !== 'arc') return;
    const main = $('main');
    if (V === 'chars' && !document.body.classList.contains('we-active')) {
      const cards = S.chars.map(c => ({
        id:c.id, name:c.name, img:c.img, meta:shelves(catsOf(c.id).length) + ' · ' + outfits(itemsOf(c.id).length),
        open:() => enterChar(c.id)
      }));
      if (!cards.length) return;
      if (theme === 'arc') $('title').textContent = 'Архив';
      const stage = theme === 'oly' ? olympus('Выбор героя', cards, 'heroes:oly') : archiveHeroes(cards);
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
    const stage = theme === 'oly' ? olympus('Коллекции', cards, 'shelves:' + charId) : archiveShelves(cards);
    const anchor = theme === 'arc' ? main.querySelector('.cb') : main.querySelector('.cd') || main.querySelector('.cb');
    if (anchor) anchor.after(stage);
    else main.prepend(stage);
  }

  const renderBase = render;
  render = function () {
    renderBase();
    themedViews();
  };
  const paintBase = paint;
  paint = function (...args) {
    const override = V === 'chars' ? TH.ch[S.cats.find(c => c.id === item()?.cat)?.char] : null;
    applyTh(override);
    paintBase(...args);
    paintFacts();
  };
  render();
})();
