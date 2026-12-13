/* Wardrobe foundation: shared catalog schema, conservative three-way merge and GitHub transport. */
(function(root){
'use strict';
const lists=['chars','cats','items','looks','trash','drafts'];
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const own=(x,k)=>Object.prototype.hasOwnProperty.call(x,k);
const clone=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
function equal(a,b){
  if(a===b)return true;
  if(Array.isArray(a)||Array.isArray(b))return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>equal(v,b[i]));
  if(!obj(a)||!obj(b))return false;
  const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>own(b,k)&&equal(a[k],b[k]));
}
function normalize(input){
  if(!obj(input)||!Array.isArray(input.items)||!Array.isArray(input.cats)||!Array.isArray(input.chars))throw Error('Некорректный каталог: нет основных разделов');
  const d=clone(input);
  for(const key of lists){
    if(d[key]===undefined)d[key]=[];
    if(!Array.isArray(d[key]))throw Error('Некорректный раздел '+key);
    const ids=new Set();
    for(const row of d[key]){
      if(!obj(row)||typeof row.id!=='string'||!row.id||ids.has(row.id))throw Error('Некорректный или повторяющийся ID: '+key);
      ids.add(row.id);
      if(['items','trash','drafts'].includes(key)){
        if(!own(row,'naiPrompt')&&typeof row.nai==='string')row.naiPrompt=row.nai;
        delete row.nai;
      }
    }
  }
  const chars=new Set(d.chars.map(x=>x.id)),cats=new Set(d.cats.map(x=>x.id)),all=new Set();
  for(const c of d.cats)if(!chars.has(c.char))throw Error('Коллекция без персонажа: '+c.id);
  for(const k of ['items','trash','drafts'])for(const i of d[k]){
    if(all.has(i.id))throw Error('Наряд одновременно в нескольких разделах: '+i.id);
    all.add(i.id);
    if(k==='items'&&!cats.has(i.cat))throw Error('Наряд без коллекции: '+i.id);
  }
  return d;
}
function merge(base,local,remote){
  const B=normalize(base),L=normalize(local),R=normalize(remote),conflicts=[];
  function conflict(path){conflicts.push(path);return undefined}
  function value(b,l,r,path){
    if(equal(l,r))return clone(l);
    if(equal(l,b))return clone(r);
    if(equal(r,b))return clone(l);
    if(obj(b)&&obj(l)&&obj(r)){
      const keys=new Set([...Object.keys(b),...Object.keys(l),...Object.keys(r)]);
      return Object.fromEntries([...keys].flatMap(k=>{const v=value(own(b,k)?b[k]:undefined,own(l,k)?l[k]:undefined,own(r,k)?r[k]:undefined,path+'.'+k);return v===undefined?[]:[[k,v]]}));
    }
    return conflict(path);
  }
  function records(b,l,r,path){
    const bm=new Map(b.map(x=>[x.id,x])),lm=new Map(l.map(x=>[x.id,x])),rm=new Map(r.map(x=>[x.id,x]));
    const out=new Map();
    for(const id of new Set([...bm.keys(),...lm.keys(),...rm.keys()])){
      const v=value(bm.get(id),lm.get(id),rm.get(id),path+'/'+id);
      if(v!==undefined)out.set(id,v);
    }
    // Preserve a deliberate reorder; concurrent different reorders require review.
    const common=new Set(b.filter(x=>lm.has(x.id)&&rm.has(x.id)&&out.has(x.id)).map(x=>x.id));
    const order=a=>a.filter(x=>common.has(x.id)).map(x=>x.id);
    const bo=order(b),lo=order(l),ro=order(r),lc=!equal(bo,lo),rc=!equal(bo,ro);
    if(lc&&rc&&!equal(lo,ro))conflict(path+'/порядок');
    const primary=lc&&!rc?l:r,secondary=primary===l?r:l;
    const ids=[...new Set([...primary,...secondary,...b].map(x=>x.id))];
    return ids.filter(id=>out.has(id)).map(id=>out.get(id));
  }
  const other=x=>Object.fromEntries(Object.entries(x).filter(([k])=>!lists.includes(k)));
  const d=value(other(B),other(L),other(R),'каталог')||{};
  for(const k of lists)d[k]=records(B[k],L[k],R[k],k);
  if(conflicts.length){const e=Error('Конфликт изменений: '+conflicts.slice(0,8).join(', ')+(conflicts.length>8?'…':''));e.conflicts=conflicts;throw e}
  return normalize(d);
}
function reconcile(base,local,remote){
  const L=normalize(local),R=normalize(remote);
  if(equal(L,R))return R;
  if(!base){
    // Legacy dirty caches can be recovered automatically only if every remote record
    // remains byte-equivalent and in order; no existing record may be overwritten/deleted.
    const extra=x=>Object.fromEntries(Object.entries(x).filter(([k])=>!lists.includes(k)));
    const additionsOnly=equal(extra(L),extra(R))&&lists.every(k=>{
      const ids=new Set(R[k].map(x=>x.id));
      return equal(L[k].filter(x=>ids.has(x.id)),R[k]);
    });
    if(additionsOnly)return L;
    throw Error('Нет общей версии для безопасного слияния. Скачай локальную копию в настройках GitHub. Данные не перезаписаны.');
  }
  return merge(base,L,R);
}
function decode(s){return new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0)))}
function encode(s){const bytes=new TextEncoder().encode(s);let raw='';for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(raw)}
const repoKey=g=>g.u&&g.r?(g.u+'/'+g.r).toLowerCase():'';
function transport(g,request=fetch){
  const prefix='https://api.github.com/repos/'+encodeURIComponent(g.u)+'/'+encodeURIComponent(g.r);
  const headers={Authorization:'Bearer '+g.t,Accept:'application/vnd.github+json'};
  const contents=path=>prefix+'/contents/'+path.split('/').map(encodeURIComponent).join('/');
  async function check(r){if(r.ok)return r;let m='';try{m=(await r.json()).message||''}catch(_){}throw Error('GitHub HTTP '+r.status+(m?': '+m:''))}
  async function info(path){return (await check(await request(contents(path),{headers:{...headers,Accept:'application/vnd.github.object+json'},cache:'no-store'}))).json()}
  async function read(){
    const meta=await info('wardrobe.json');
    if(!/^[a-f0-9]{40}$/i.test(meta.sha||''))throw Error('Не получена версия каталога GitHub');
    let blob=meta;
    if(meta.encoding!=='base64'||!meta.content){
      blob=await (await check(await request(prefix+'/git/blobs/'+meta.sha,{headers,cache:'no-store'}))).json();
      if(blob.sha!==meta.sha)throw Error('Версия каталога изменилась');
    }
    if(blob.encoding!=='base64'||typeof blob.content!=='string')throw Error('GitHub не вернул содержимое каталога');
    return {sha:meta.sha,state:normalize(JSON.parse(decode(blob.content)))};
  }
  async function writeCatalog(state,sha){
    if(!sha)throw Error('Нет версии каталога для безопасной записи');
    return check(await request(contents('wardrobe.json'),{method:'PUT',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({message:'Update wardrobe catalog (safe sync)',content:encode(JSON.stringify(normalize(state),null,1)),sha})}));
  }
  // The filename is tied to actual bytes, so retries reuse the same immutable file.
  async function asset(src){
    if(typeof src!=='string'||!src.startsWith('data:'))return src;
    const m=/^data:image\/(jpeg|png|webp|gif);base64,([A-Za-z0-9+/=\r\n]+)$/.exec(src);
    if(!m)throw Error('Неподдерживаемый формат изображения: файл не будет потерян');
    const data=m[2].replace(/\s/g,''),bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
    const hex=buf=>Array.from(new Uint8Array(buf),n=>n.toString(16).padStart(2,'0')).join('');
    const hash=hex(await crypto.subtle.digest('SHA-256',bytes));
    const prefixBytes=new TextEncoder().encode('blob '+bytes.length+'\0'),gitBytes=new Uint8Array(prefixBytes.length+bytes.length);
    gitBytes.set(prefixBytes);gitBytes.set(bytes,prefixBytes.length);
    const gitHash=hex(await crypto.subtle.digest('SHA-1',gitBytes));
    const path='images/asset-'+hash+'.'+(m[1]==='jpeg'?'jpg':m[1]);
    async function exists(){
      const r=await request(contents(path),{headers:{...headers,Accept:'application/vnd.github.object+json'},cache:'no-store'});
      if(r.status===404)return false;
      const meta=await (await check(r)).json();
      if(meta.sha!==gitHash)throw Error('Файл с тем же именем имеет другое содержимое');
      return true;
    }
    if(await exists())return path;
    const r=await request(contents(path),{method:'PUT',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({message:'Add wardrobe asset '+hash.slice(0,12),content:data})});
    if(!r.ok){if((r.status===409||r.status===422)&&await exists())return path;await check(r)}
    return path;
  }
  async function upload(state,onProgress=()=>{}){
    const d=normalize(state),cache=new Map();
    async function convert(src,label){
      if(typeof src!=='string'||!src.startsWith('data:'))return src;
      if(!cache.has(src)){onProgress(label);cache.set(src,asset(src))}
      return cache.get(src);
    }
    if(d.siteAppearance?.homeArt?.img)d.siteAppearance.homeArt.img=await convert(d.siteAppearance.homeArt.img,'Главный фон сайта');
    for(const c of d.chars){if(c.img)c.img=await convert(c.img,'Портрет '+c.name);if(c.archiveArt?.img)c.archiveArt.img=await convert(c.archiveArt.img,'Фон Архива · '+c.name);}
    for(const c of d.cats){
      if(c.img)c.img=await convert(c.img,'Обложка '+c.name);
      if(c.magazine?.coverImage)c.magazine.coverImage=await convert(c.magazine.coverImage,'Журнал '+c.name);
    }
    for(const k of ['items','trash','drafts'])for(const i of d[k])if(i.img)i.img=await convert(i.img,'Наряд '+(i.name||i.id));
    return normalize(d);
  }
  return {read,writeCatalog,upload};
}
const api={equal,normalize,merge,reconcile,repoKey,transport};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.WardrobeSync=api;
})(typeof globalThis!=='undefined'?globalThis:this);
