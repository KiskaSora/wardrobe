(() => {
  'use strict';

  const dialog = document.createElement('dialog');
  dialog.id = 'originalArchive';
  dialog.setAttribute('aria-label', 'Гардероб · Архив');
  document.body.append(dialog);

  function setArchiveUrl(open) {
    const url = new URL(location.href);
    if (open) url.searchParams.set('view', 'archive');
    else if (url.searchParams.get('view') === 'archive') url.searchParams.delete('view');
    history.replaceState(history.state, '', url);
  }

  window.openWardrobeArchive = (character, hash) => {
    if (dialog.open) return;
    const frame = document.createElement('iframe');
    const url = new URL('archive.html', location.href);
    url.searchParams.set('v', '2');
    url.searchParams.set('theme', 'arc');
    url.hash = hash || (character ? '/h/' + encodeURIComponent(character) : '/');
    frame.title = 'Оригинальный архив гардероба';
    frame.src = url;
    dialog.replaceChildren(frame);
    setArchiveUrl(true);
    dialog.showModal();
    frame.focus();
  };

  dialog.addEventListener('close', () => {
    dialog.replaceChildren();
    setArchiveUrl(false);
    if (TH.pal === 'arc') {
      TH.pal = 'pud';
      saveTh();
    }
    render();
  });

  window.wardrobeArchive = {
    snapshot: () => ({state:structuredClone(S), dirty}),
    canEdit: () => can(),
    saveCatalog(next) {
      if (!dialog.open) return Promise.resolve(false);
      const state = structuredClone(next);
      for (const outfit of state.items) {
        if (Object.prototype.hasOwnProperty.call(outfit,'nai')) outfit.naiPrompt = outfit.nai;
        delete outfit.nai;
      }
      for (const collection of state.cats) {
        if (!collection.img?.startsWith('data:image/jpeg;')) continue;
        collection.magazine = {...collection.magazine, coverType:'upload', coverImage:collection.img};
        delete collection.img;
      }
      const retained = new Set(state.items.map(i => i.id));
      for (const outfit of S.items) {
        if (retained.has(outfit.id)) continue;
        const collection = S.cats.find(c => c.id === outfit.cat);
        const title = collection ? charName(collection.char) + ' · ' + collection.name : 'Категория удалена';
        (state.trash ||= []).push({...outfit, deletedAt:Date.now(), deletedCatName:title});
      }
      try {
        S = WardrobeSync.normalize(state);
        mark(true);
        return save();
      } catch (e) {
        toast('Архив не сохранён: '+e.message);
        return Promise.resolve(false);
      }
    },
    async push() {
      if (!dialog.open || !can()) return false;
      return push();
    },
    async pull() {
      if (!dialog.open) return false;
      return pull(true);
    },
    close: () => dialog.close(),
    settings() {
      dialog.close();
      openGh();
    }
  };

  wardrobeReady.then(() => {
    if (new URL(location.href).searchParams.get('view') === 'archive' || TH.pal === 'arc') {
      window.openWardrobeArchive(null, location.hash.startsWith('#/') ? location.hash : '');
    }
  });
})();
