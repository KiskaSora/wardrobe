(function(root){
'use strict';
const el=(tag,cls='',txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};
const btn=(txt,fn)=>{const b=el('button','ghost',txt);b.type='button';b.onclick=fn;return b};
const two=n=>String(n).padStart(2,'0');
function promptFor(count,mode){
 const fields=mode==='desc'?'Artistic description: [detailed English description]':mode==='nai'?'NovelAI Prompt: [English comma-separated clothing tags]':'Artistic description: [detailed English description]\nNovelAI Prompt: [English comma-separated clothing tags]';
 return 'Describe all '+count+' numbered outfits in the attached reference sheets, in exact numerical order. Each number is a separate outfit. Focus on clothing, silhouette, fabric, colors, embroidery, footwear, jewelry and accessories. Do not describe the character’s body, face, background, or art style. For NovelAI V5 Medium, use English comma-separated tags, without negative prompts or artist tags. Do not invent details that are not visible. Return exactly '+count+' blocks separated by a line containing --- . Use the following format for every block (no headings, no Markdown fences):\n\nOutfit name: [short unique English name]\n'+fields+'\n\n---\n\nRepeat in order for every outfit. No introduction or conclusion.';
}
function image(src){return new Promise((ok,no)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=()=>no(Error('Не удалось загрузить изображение'));im.src=src})}
async function sheet(items,offset){
 const w=640,h=920,header=72,cols=Math.min(3,items.length),rows=Math.ceil(items.length/cols);
 const canvas=document.createElement('canvas');canvas.width=cols*w;canvas.height=rows*h;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#eeeae5';ctx.fillRect(0,0,canvas.width,canvas.height);
 for(let i=0;i<items.length;i++){
  const x=i%cols*w,y=Math.floor(i/cols)*h;const im=await image(items[i].img);if(!im.naturalWidth)throw Error('Пустое изображение №'+(offset+i+1));
  ctx.fillStyle='#fff';ctx.fillRect(x+8,y+header,w-16,h-header-8);
  const k=Math.min((w-32)/im.naturalWidth,(h-header-24)/im.naturalHeight);const iw=im.naturalWidth*k,ih=im.naturalHeight*k;
  ctx.drawImage(im,x+(w-iw)/2,y+header+(h-header-ih)/2,iw,ih);
  ctx.fillStyle='#211c1a';ctx.font='bold 34px system-ui';ctx.textAlign='center';ctx.fillText('OUTFIT '+two(offset+i+1),x+w/2,y+48);
 }
 return new Promise((ok,no)=>canvas.toBlob(b=>b?ok(b):no(Error('Не удалось создать лист')),'image/png'));
}
function create(api){
 const d=el('dialog','wd-chat-export');d.setAttribute('aria-label','Выгрузка для ChatGPT');document.body.append(d);
 let items=[],batch=0,mode='both',generation=0,urls=[];
 function revoke(){for(const url of urls)URL.revokeObjectURL(url);urls=[]}
 d.addEventListener('close',()=>{generation++;revoke()});
 const group=()=>items.slice(batch*10,batch*10+10);
 function draw(){
  generation++;revoke();const token=generation,current=group();d.replaceChildren();
  const head=el('div','wd-cover-head');head.append(el('h2','','В ChatGPT'),btn('✕',()=>d.close()));d.append(head);
  const body=el('div','wd-chat-body');d.append(body);
  const intro=el('p','note','Нарядов: '+current.length+' · '+(batch*10+1)+'–'+(batch*10+current.length)+' из '+items.length+'. Порядок сохранится при обратном импорте.');body.append(intro);
  if(items.length>10){const nav=el('div','wd-chat-row'),prev=btn('‹ Предыдущие',()=>{batch--;draw()}),next=btn('Следующие ›',()=>{batch++;draw()});prev.disabled=batch===0;next.disabled=(batch+1)*10>=items.length;nav.append(prev,next);body.append(nav)}
  const modeRow=el('div','wd-chat-row');for(const [v,t] of [['both','Описание + NovelAI'],['desc','Только описание'],['nai','Только NovelAI']]){const b=btn(t,()=>{mode=v;for(const x of modeRow.children)x.setAttribute('aria-pressed',String(x.dataset.mode===mode));prompt.value=promptFor(current.length,mode)});b.dataset.mode=v;b.setAttribute('aria-pressed',String(v===mode));modeRow.append(b)}body.append(modeRow);
  const prompt=el('textarea');prompt.readOnly=true;prompt.rows=4;prompt.value=promptFor(current.length,mode);prompt.setAttribute('aria-label','Промпт для ChatGPT');
  const status=el('p','note','Готовлю пронумерованные листы…');const actions=el('div','wd-chat-row');
  actions.append(btn('Копировать задание',async()=>{try{await navigator.clipboard.writeText(prompt.value);api.toast('Задание скопировано')}catch(e){prompt.focus();prompt.select();status.textContent='Выделено: скопируй Ctrl+C'}}));
  const link=el('a','wd-chat-link','Открыть ChatGPT ↗');link.href='https://chatgpt.com/';link.target='_blank';link.rel='noopener noreferrer';actions.append(link);
  body.append(actions,prompt,status);
  const sheets=el('div','wd-chat-sheets');body.append(sheets);
  const foot=el('div','wd-cover-foot');foot.append(el('p','note','После ответа вставь его в умный импорт. Проверь сопоставление перед сохранением.'),btn('Импорт ответа',()=>{const list=current.map(i=>api.state().items.find(x=>x.id===i.id));if(list.some(i=>!i)){status.textContent='Состав нарядов изменился. Открой выгрузку заново.';return}d.close();api.import(list)}));d.append(foot);
  (async()=>{for(let start=0;start<current.length;start+=5){
   const part=current.slice(start,start+5),box=el('section','wd-chat-sheet');sheets.append(box);box.append(el('b','','Наряды '+two(start+1)+'–'+two(start+part.length)));
   try{const blob=await sheet(part,start);if(token!==generation||!d.open)return;const url=URL.createObjectURL(blob);urls.push(url);const im=el('img');im.src=url;im.alt='Лист нарядов '+two(start+1)+'–'+two(start+part.length);box.append(im);
    const row=el('div','wd-chat-row');row.append(btn('Копировать картинку',async()=>{try{if(!navigator.clipboard?.write||!root.ClipboardItem)throw Error('clipboard');await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);api.toast('Картинка скопирована · вставь Ctrl+V в чат')}catch(e){status.textContent='Буфер недоступен. Скачай лист и прикрепи его в чате.'}}),btn('Скачать PNG',()=>{const a=el('a');a.href=url;a.download='wardrobe-'+two(start+1)+'-'+two(start+part.length)+'.png';a.click()}));box.append(row)
   }catch(e){if(token!==generation)return;box.append(el('p','note',e.message+' — проверь доступность фотографий.'))}
  }if(token===generation)status.textContent='Скопируй задание и каждый лист в один чат или скачай PNG и прикрепи их вместе.'})();
 }
 return {open(list){items=list.filter(i=>i&&i.img);if(!items.length){api.toast('Нет изображений для выгрузки');return}batch=0;mode='both';if(!d.open)d.showModal();draw()}};
}
root.WardrobeChatExport={create,promptFor};
})(window);
