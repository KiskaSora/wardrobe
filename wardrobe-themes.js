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

  function archiveHeroes(cards) {
    const stage = element('section', 'wt-archive-heroes');
    const art = element('div', 'wt-archive-art');
    const list = element('div', 'wt-archive-list');
    const title = element('h2', '', 'Выбор героя');
    const names = element('div', 'wt-archive-names');
    const name = element('h3');
    const meta = element('p');
    const enter = button('Войти в гардероб', () => cards[positions.get('heroes:arc')].open());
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
    list.append(title, names, name, meta, enter);
    stage.append(art, list);
    select(Math.min(positions.get('heroes:arc') || 0, cards.length - 1));
    return stage;
  }

  function archiveShelves(cards) {
    const stage = element('section', 'wt-stage wt-library');
    const switcher = element('div', 'wt-library-switch');
    const grid = element('div', 'wt-library-grid');
    const views = [['books','Книжная полка'], ['board','Доска улик']];
    const controls = views.map(([id,label]) => button(label, () => {
      archiveLayout = id;
      try { localStorage.setItem('wdArchiveLayout', id) } catch (error) {}
      update();
    }));
    function update() {
      grid.dataset.layout = archiveLayout;
      for (const [i, control] of controls.entries()) {
        control.setAttribute('aria-pressed', String(views[i][0] === archiveLayout));
      }
    }
    switcher.append(...controls);
    grid.append(...cards.map(card => {
      const tile = button('', card.open, 'wt-library-tile');
      tile.append(artwork(card), element('strong', '', card.name), element('small', '', card.meta));
      return tile;
    }));
    stage.append(element('h2', 'wt-stage-title', 'Коллекции'), switcher, grid);
    update();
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
    const editorialHome = main.querySelector('.we-hero');
    if (V === 'chars' && (editorialHome || !document.body.classList.contains('we-active'))) {
      const cards = S.chars.map(c => ({
        id:c.id, name:c.name, img:c.img, meta:shelves(catsOf(c.id).length) + ' · ' + outfits(itemsOf(c.id).length),
        open:() => enterChar(c.id)
      }));
      if (!cards.length) return;
      const stage = theme === 'oly' ? olympus('Выбор героя', cards, 'heroes:oly') : archiveHeroes(cards);
      if (editorialHome) editorialHome.before(stage);
      else {
        const grid = main.querySelector('.cgr');
        if (grid) {
          grid.before(stage);
          for (const card of grid.querySelectorAll('.ch')) card.hidden = true;
        }
        else main.append(stage);
      }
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
    const anchor = main.querySelector('.cd') || main.querySelector('.cb');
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
