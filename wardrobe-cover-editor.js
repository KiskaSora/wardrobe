
(function(root){
'use strict';
const el=(tag,cls='',str)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(str!=null)a.textContent=str;return a};
const button=(text,fn,primary=false)=>{const b=el('button',primary?'':'ghost',text);b.type='button';b.onclick=fn;return b};
const field=(label,control)=>{const w=el('label','wd-cover-field');w.append(el('span','',label),control);return w};
const select=(options,val)=>{const s=el('select');for(const [v,t] of options)s.add(new Option(t,v));s.value=val;return s};
const clamp=(v,d,min,max)=>v==null||v===''||!Number.isFinite(Number(v))?d:Math.max(min,Math.min(max,Number(v)));
function typography(m){return {titleSize:clamp(m.titleSize,82,45,145),titleY:clamp(m.titleY,22,12,84),titleInk:/^#[0-9a-f]{6}$/i.test(m.titleInk||'')?m.titleInk:'#ffffff',titleAlign:['left','center','right'].includes(m.titleAlign)?m.titleAlign:'center',coverShade:clamp(m.coverShade,35,0,85),showTop:m.showTop!==false,showBottom:m.showBottom!==false}}
function source(c,items,m=c.magazine||{}){
 if(m.coverType==='upload'&&m.coverImage)return m.coverImage;
 if(!m.coverType&&c.img)return c.img;
 return (items.find(i=>i.id===m.coverId)||items.find(i=>(c.coverIds||[]).includes(i.id))||items[0])?.img||'';
}
async function readFile(file){const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();const k=Math.min(1,1200/Math.max(img.naturalWidth,img.naturalHeight));const c=el('canvas');c.width=Math.max(1,Math.round(img.naturalWidth*k));c.height=Math.max(1,Math.round(img.naturalHeight*k));const ctx=c.getContext('2d');const png=file.type==='image/png'||/\.png$/i.test(file.name);if(!png){ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height)}ctx.drawImage(img,0,0,c.width,c.height);return c.toDataURL(png?'image/png':'image/jpeg',.9)}finally{URL.revokeObjectURL(url)}}
function create(api){
 const d=el('dialog','wd-cover-dialog');d.id='wdCollectionEditor';d.setAttribute('aria-label','Редактор коллекции');document.body.append(d);
 function open(id){
  if(!api.can())return;const c=api.state().cats.find(x=>x.id===id);if(!c)return;
  const items=api.state().items.filter(i=>i.cat===id),old=c.magazine||{},m={...old,...typography(old)};
  let name=c.name,busy=false,raf=0; if(!m.coverType&&c.img){m.coverType='upload';m.coverImage=c.img}
  m.coverType=['auto','item','upload'].includes(m.coverType)?m.coverType:'auto';m.coverFit=['blur','plain','crop'].includes(m.coverFit)?m.coverFit:'blur';
  const head=el('div','wd-cover-head');head.append(el('h2','','Коллекция и обложка'),button('✕',()=>{if(!busy)d.close()}));
  const body=el('div','wd-cover-body'),preview=el('div','wd-cover-preview'),form=el('div','wd-cover-form'),art=el('div','wd-cover-art'),back=el('img','wd-cover-back'),im=el('img','wd-cover-front'),type=el('div','wd-cover-type'),top=el('small'),title=el('strong'),sub=el('small');
  back.alt=im.alt='';type.append(top,title,sub);art.append(back,im,type);preview.append(art,el('small','note','Предпросмотр обложки'));body.append(preview,form);
  const foot=el('div','wd-cover-foot'),status=el('p','note'),save=button('Сохранить',async()=>{if(busy)return;if(!name.trim()){status.textContent='Укажи название коллекции';return}if(m.coverType==='upload'&&!m.coverImage){status.textContent='Выбери изображение';return}busy=true;save.disabled=true;try{const clean={...m,...typography(m)};if(clean.coverType!=='upload')delete clean.coverImage;if(clean.coverType!=='item')delete clean.coverId;const next={...c,name:name.trim(),magazine:clean};delete next.img;if(await api.save(next)){d.close();api.toast('Коллекция сохранена')}else status.textContent='Не удалось сохранить'}catch(e){status.textContent=e.message}finally{busy=false;save.disabled=false}},true);
  foot.append(status,button('Отмена',()=>{if(!busy)d.close()}),save);d.replaceChildren(head,body,foot);
  const section=(t)=>{const s=el('section','wd-cover-section');s.append(el('h3','',t));form.append(s);return s};
  const text=(key,label,placeholder,section)=>{const input=el(key==='description'?'textarea':'input');input.placeholder=placeholder;input.value=m[key]||'';input.maxLength=key==='description'?1200:100;input.oninput=()=>{m[key]=input.value;redraw()};section.append(field(label,input))};
  const basics=section('1. Коллекция');const nm=el('input');nm.value=name;nm.maxLength=100;nm.oninput=()=>{name=nm.value;redraw()};basics.append(field('Название коллекции',nm));
  const image=section('2. Изображение');const mode=select([['auto','Первый образ / автоматическая'],['item','Наряд из коллекции'],['upload','Загрузить свою обложку']],m.coverType);
  const pick=select([['','Первый наряд'],...items.map((i,k)=>[i.id,(k+1)+'. '+(i.name||i.desc||'Без описания').replace(/\s+/g,' ').slice(0,45)])],m.coverId||'');
  const pickField=field('Выбрать наряд',pick),file=el('input');file.type='file';file.accept='image/*';const fileField=field('Файл обложки',file);
  const fit=select([['blur','Целиком · размытые края'],['plain','Целиком · простой фон'],['crop','Заполнить формат']],m.coverFit);
  image.append(field('Источник',mode),pickField,fileField,field('Как вписать изображение',fit));
  const labels=section('3. Надписи');const layout=select([['plain','Только изображение'],['text','Добавить надписи']],m.showCoverText===false?'plain':'text');labels.append(field('Вид обложки',layout));
  const advanced=el('div','wd-cover-labels');labels.append(advanced);text('title','Заголовок на обложке',name,advanced);text('subtitle','Подзаголовок','Необязательно',advanced);text('volume','Номер выпуска','Необязательно',advanced);
  const details=el('details','wd-cover-advanced');details.append(el('summary','','Размер, цвет и расположение текста'));advanced.append(details);
  function range(k,label,min,max){const x=el('input');x.type='range';x.min=min;x.max=max;x.value=m[k];const f=field(label+' · '+x.value+'%',x);x.oninput=()=>{m[k]=+x.value;f.firstChild.textContent=label+' · '+x.value+'%';redraw()};details.append(f)}
  range('titleSize','Размер',45,145);range('titleY','Положение',12,84);range('coverShade','Затемнение',0,85);
  const ink=el('input');ink.type='color';ink.value=m.titleInk;ink.oninput=()=>{m.titleInk=ink.value;redraw()};details.append(field('Цвет текста',ink));
  const align=select([['left','Слева'],['center','По центру'],['right','Справа']],m.titleAlign);align.onchange=()=>{m.titleAlign=align.value;redraw()};details.append(field('Выравнивание',align));
  for(const [k,label] of [['showTop','Верхняя подпись'],['showBottom','Нижняя подпись']]){const x=el('input');x.type='checkbox';x.checked=m[k];x.onchange=()=>{m[k]=x.checked;redraw()};const f=el('label','wd-cover-check');f.append(x,el('span','',label));details.append(f)}
  const info=el('details','wd-cover-advanced');info.append(el('summary','','Описание коллекции (необязательно)'));text('description','Описание','Заметка о коллекции',info);form.append(info);
  function paint(){raf=0;const src=source(c,items,m);if(src){if(im.getAttribute('src')!==src)im.src=src;if(m.coverFit==='blur'&&back.getAttribute('src')!==src)back.src=src}else{im.removeAttribute('src');back.removeAttribute('src')}back.hidden=!src||m.coverFit!=='blur';im.hidden=!src;art.dataset.fit=m.coverFit;type.hidden=m.showCoverText===false;type.style.color=m.titleInk;type.style.textAlign=m.titleAlign;type.style.setProperty('--cover-title-y',m.titleY+'%');type.style.setProperty('--cover-title-size',m.titleSize/82);type.style.setProperty('--cover-shade',m.coverShade/100);top.textContent=m.volume||'PRIVATE COLLECTION';top.hidden=!m.showTop;title.textContent=m.title||name;sub.textContent=m.subtitle||'LOOKBOOK';sub.hidden=!m.showBottom}
  function redraw(){if(!raf)raf=requestAnimationFrame(paint)}
  function refresh(){pickField.hidden=m.coverType!=='item';fileField.hidden=m.coverType!=='upload';advanced.hidden=m.showCoverText===false;redraw()}
  mode.onchange=()=>{m.coverType=mode.value;if(mode.value==='auto')delete m.coverId;refresh()};pick.onchange=()=>{m.coverId=pick.value;redraw()};fit.onchange=()=>{m.coverFit=fit.value;redraw()};layout.onchange=()=>{m.showCoverText=layout.value==='text';refresh()};
  file.onchange=async()=>{if(!file.files[0]||busy)return;busy=true;save.disabled=mode.disabled=true;status.textContent='Обработка изображения…';try{m.coverImage=await readFile(file.files[0]);status.textContent='Изображение готово';redraw()}catch(e){status.textContent='Не удалось открыть изображение: '+e.message}finally{busy=false;save.disabled=mode.disabled=false;file.value=''}};
  d.oncancel=e=>{if(busy)e.preventDefault()};refresh();d.showModal();form.scrollTop=0;d.scrollTop=0;
 }
 return {open};
}
root.WardrobeCoverEditor={create,source};
})(window);
