(() => {
  'use strict';

  const dialog = document.createElement('dialog');
  dialog.id = 'originalArchive';
  dialog.setAttribute('aria-label', 'Гардероб · Архив');
  document.body.append(dialog);

  let frame=null, pendingTheme=null, closing=false, pendingRoute=null, hostAction=null, lastOriginalCharacter=null;
  const themeState=window.WardrobeThemes;
  function setArchiveUrl(theme) {
    const url=new URL(location.href);
    if(themeState.original(theme)){url.searchParams.delete('section');url.searchParams.set('view','archive');url.searchParams.set('theme',theme)}
    else {url.searchParams.delete('section');url.searchParams.delete('view');url.searchParams.delete('theme');if(url.hash.startsWith('#/'))url.hash=''}
    history.replaceState(history.state,'',url);
  }
  const route=()=>window.wardrobeHostRoute?.()||{view:V,charId,catId,query:F.q};
  const frameRoute=()=>{try{return frame?.contentWindow?.wardrobeThemeRoute?.()||null}catch(_){return null}};
  function currentPalette(){return themeState.native(TH.pal)?TH.pal:'pud'}
  function choices(){
    return themeState.choices(TH);
  }
  function applyInFrame(theme){
    pendingTheme=theme;
    try{if(frame?.contentWindow?.wardrobeApplyTheme){frame.contentWindow.wardrobeApplyTheme(theme);pendingTheme=null}}catch(e){toast('Не удалось переключить оформление: '+e.message)}
  }
  function openOriginal(theme,initialHash){
    if(dialog.open){if(frame)frame.title='Гардероб · '+choices().find(t=>t.id===theme).name;applyInFrame(theme);return}
    const from=route();
    if(!$('det').hidden)flush();
    window.wardrobeLeaveVinyl?.();
    frame=document.createElement('iframe');
    const url=new URL('archive.html',location.href);
    url.searchParams.set('v','35-pagination-theme');url.searchParams.set('theme',theme);
    url.hash=initialHash||themeState.hashFor(from);
    frame.title='Гардероб · '+choices().find(t=>t.id===theme).name;
    frame.src=url;
    frame.addEventListener('load',()=>{if(pendingTheme)applyInFrame(pendingTheme)});
    dialog.replaceChildren(frame);dialog.showModal();
  }
  function nativeTheme(id,restore=true,remember=true){
    if(!themeState.native(id))return false;
    const wasOpen=dialog.open;
    if(wasOpen){
      try{frame?.contentWindow?.wardrobeFlushTheme?.()}catch(e){toast('Не удалось сохранить текущий наряд: '+e.message);return false}
      pendingRoute=restore?frameRoute():null;
    }
    themeState.select(TH,id);if(remember)TH.personalTheme=true;saveTh();setArchiveUrl(id);
    if(wasOpen){closing=true;dialog.close()}
    else render();
    return true;
  }
  window.selectWardrobeTheme=(id,initialHash,remember=true)=>{
    if(!choices().some(t=>t.id===id))return false;
    if(themeState.native(id))return nativeTheme(id,true,remember);
    themeState.select(TH,id);if(remember)TH.personalTheme=true;saveTh();
    if(!dialog.open&&!initialHash&&['home','looks','showcase','journals'].includes(route().view)){
      const url=new URL(location.href);url.searchParams.delete('view');url.searchParams.delete('theme');if(url.hash.startsWith('#/'))url.hash='';
      url.searchParams.set('section','shared');history.replaceState(history.state,'',url);
      render();return true;
    }
    setArchiveUrl(id);openOriginal(id,initialHash);return true;
  };
  window.openWardrobeArchive=(character,hash)=>window.selectWardrobeTheme('arc',hash||(character?'#/h/'+encodeURIComponent(character):undefined));
  dialog.addEventListener('cancel',e=>{e.preventDefault();nativeTheme(currentPalette())});
  dialog.addEventListener('close',()=>{
    const restore=pendingRoute,action=hostAction;hostAction=null;pendingRoute=null;pendingTheme=null;frame=null;dialog.replaceChildren();
    if(!closing){themeState.select(TH,currentPalette());saveTh();setArchiveUrl(TH.pal)}
    closing=false;
    if(action){action();return}
    if(restore)window.wardrobeRestoreRoute?.(restore);else render();
  });

  function suspendOriginal(action){
    if(!dialog.open){action();return true}
    try{frame?.contentWindow?.wardrobeFlushTheme?.()}catch(e){toast('Не удалось сохранить текущий наряд: '+e.message);return false}
    const current=frameRoute();lastOriginalCharacter=current?.charId||lastOriginalCharacter;
    // Keep the selected theme, but let the shared catalog render a common tool/page.
    const url=new URL(location.href);url.searchParams.delete('view');url.searchParams.delete('theme');if(url.hash.startsWith('#/'))url.hash='';
    url.searchParams.set('section','shared');history.replaceState(history.state,'',url);
    hostAction=action;closing=true;dialog.close();return true;
  }
  window.wardrobeResumeOriginal=section=>{
    if(dialog.open||!themeState.original(TH.view))return false;
    const c=route().charId||lastOriginalCharacter;
    const hash=section==='characters'?'#/':section==='fav'?'#/favall':section==='all'?'#/all':c?'#/h/'+encodeURIComponent(c):'#/all';
    const url=new URL(location.href);url.searchParams.delete('section');history.replaceState(history.state,'',url);
    window.selectWardrobeTheme(TH.view,hash,false);return true;
  };
  window.wardrobeArchive = {
    navigate(section,character){return suspendOriginal(()=>window.wardrobeHostNavigate?.(section,character))},
    menuEntries(){return (window.wardrobeMenuEntries?.()||[]).map(({id,name,icon,group})=>({id,name,icon,group}))},
    openTool(id){
      const action=window.wardrobeMenuEntries?.().find(a=>a.id===id);
      if(!action)return false;
      const current=frameRoute();
      return suspendOriginal(()=>{
        if(current)window.wardrobeRestoreRoute?.(current);
        action.run();
      });
    },
    async saveCatalogExact(next){if(!dialog.open||!can()||wdSyncBusy)return false;const state=structuredClone(next);for(const outfit of [...state.items,...(state.drafts||[]),...(state.trash||[])]){if(Object.prototype.hasOwnProperty.call(outfit,'nai'))outfit.naiPrompt=outfit.nai;delete outfit.nai}const normalized=WardrobeSync.normalize(state);await persistWardrobe(normalized,true);S=normalized;mark(true);return true},
    async saveImportedFields(mapped){if(!dialog.open||!can()||wdSyncBusy)return false;const byId=new Map(mapped.map(x=>[x.target.id,x]));if(mapped.some(x=>{const i=S.items.find(i=>i.id===x.target.id);return !i||['name','desc','img','naiPrompt'].some(k=>(k==='naiPrompt'?(i[k]||''):i[k])!==x.target[k])}))throw Error('Наряды изменились. Открой импорт заново.');const next={...S,items:S.items.map(i=>byId.has(i.id)?{...i,...WardrobeImport.patch(byId.get(i.id))}:i)};await persistWardrobe(next,true);S=next;mark(true);return true},
    selectionTool(kind,ids){const current=frameRoute();if(!current||!can()||!['smart','add','manage'].includes(kind))return false;return suspendOriginal(()=>window.wdHostSelectionTool(kind,ids,current))},
    showcaseEnabled:()=>window.wardrobeShowcaseEnabled?.()!==false,
    setShowcase:on=>window.wardrobeSetShowcase?.(on),
    refreshNavigation(){try{frame?.contentWindow?.wardrobeRefreshNavigation?.()}catch(_){}},

    themeChoices:choices,
    syncRoute(hash){if(!dialog.open||!themeState.original(TH.view)||typeof hash!=='string'||!hash.startsWith('#/'))return;const url=new URL(location.href);if(url.hash!==hash){url.hash=hash;history.replaceState(history.state,'',url)}},
    selectTheme:id=>window.selectWardrobeTheme(id),
    currentTheme:()=>themeState.active(TH),
    nativePalette:currentPalette,
    snapshot: () => ({state:structuredClone(S), dirty}),
    canEdit: () => can(),
    localOnly:()=>wdBeta,
    async saveHeroArt(id,art){
      if(!dialog.open||!can()||wdSyncBusy)return false;
      const next=structuredClone(S),character=next.chars.find(c=>c.id===id);
      if(!character)return false;
      if(art){if(typeof art.img!=='string'||!art.img||!['cover','contain'].includes(art.fit))return false;character.archiveArt=structuredClone(art)}
      else delete character.archiveArt;
      try{await persistWardrobe(WardrobeSync.normalize(next),true);S=next;mark(true);return true}catch(e){toast('Фон не сохранён: '+e.message);return false}
    },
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
    close: () => nativeTheme(currentPalette()),
    settings() {return this.openTool('github')},
    defaultThemeSettings(){return this.openTool('appearance')}

  };

  wardrobeReady.then(()=>{
    const url=new URL(location.href),requested=url.searchParams.get('theme');
    const explicit=themeState.valid(requested)?requested:url.searchParams.get('view')==='archive'?'arc':null;
    const selected=window.wardrobeStartupTheme?.(explicit)||themeState.active(TH);
    if(url.searchParams.get('section')==='shared'){
      themeState.select(TH,selected);render();return;
    }
    window.selectWardrobeTheme(selected,themeState.original(selected)?(location.hash.startsWith('#/')?location.hash:'#/'):undefined,false);
  });
})();
