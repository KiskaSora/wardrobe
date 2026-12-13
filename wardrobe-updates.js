(function(root){
'use strict';
const upstream='https://raw.githubusercontent.com/KiskaSora/wardrobe/main/';
const project='https://github.com/KiskaSora/wardrobe';
const el=(tag,cls='',str)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(str!=null)a.textContent=str;return a};
const link=(text,url)=>{const a=el('a','wd-update-link',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a};
const button=(text,fn)=>{const b=el('button','ghost',text);b.type='button';b.onclick=fn;return b};
async function json(url){const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);return r.json()}
function create(api){
 const d=el('dialog','wd-settings-dialog');d.id='wdUpdateDialog';d.setAttribute('aria-label','Обновления гардероба');document.body.append(d);
 async function open(){
  d.replaceChildren();const head=el('div','wd-settings-head');head.append(el('h2','','Обновления'),button('✕',()=>d.close()));const body=el('div','wd-settings-content');const status=el('p','note','Проверяю версию…');body.append(status);d.append(head,body);if(!d.open)d.showModal();
  const repo=api.repo();try{
   const [local,remote]=await Promise.all([json('wardrobe-release.json').catch(()=>null),json(upstream+'wardrobe-release.json')]);
   if(!d.open||!status.isConnected)return;
   const same=local?.ref===remote.ref;
   status.textContent=same?'Установлена опубликованная версия':local?'Доступно обновление':'Версия не зарегистрирована';
   const versions=el('div','wd-connection');versions.append(el('b','', 'Установлено: '+(local?.version||'до системы обновлений')),el('small','','Доступно: '+remote.version));body.append(versions);
   const notes=el('section','wd-settings-section');notes.append(el('h3','','Что нового'));for(const line of remote.notes||[])notes.append(el('p','note','• '+line));body.append(notes);
  }catch(e){if(!status.isConnected)return;status.textContent='Не удалось проверить версию. Можно повторить позже.'}
  if(!d.open||!status.isConnected)return;
  const actions=el('section','wd-settings-section');actions.append(el('h3','','Установка'),el('p','note','Обновляется только программа. Каталог, изображения и настройки не заменяются.'));
  if(repo&&repo.toLowerCase()!=='kiskasora/wardrobe'){
   const url='https://github.com/'+repo;actions.append(link('Открыть обновление в GitHub ↗',url+'/actions/workflows/wardrobe-update.yml'),link('Настроить автообновление ↗',url+'/settings/variables/actions'));
  }else if(!repo)actions.append(el('p','note','Укажи свой репозиторий в настройках GitHub или открой сайт через GitHub Pages.'));
  else actions.append(el('p','note','Это исходный гардероб автора. Обновления для друзей публикуются отдельно.'));
  actions.append(button('Скачать резервную копию',()=>api.backup()),link('Инструкция для друзей ↗',project+'/blob/main/distribution/README.md'),link('Файл установки ↗',project+'/blob/main/distribution/wardrobe-update.yml'));body.append(actions);
 }
 return {open};
}
root.WardrobeUpdates={create};
})(window);
