/* One global theme choice, independent of character colors and screen navigation. */
(function(root){
'use strict';
const themes=[
 ['pud','Серо-розовая · Classic',['#f6edef','#fff8fa','#a03c64','#382931'],'Пудровые страницы и мягкие рамки'],
 ['got','Midnight Pearl',['#15191e','#232a32','#d9cdb5','#f4f0e9'],'Холодный графит и жемчужные края'],
 ['cherry','Black Cherry',['#20151c','#302129','#efa8ba','#faedf0'],'Вишнёвый бархат и розовая фольга'],
 ['arc','Архив',['#201a14','#33281e','#eed09b','#f4e8d2'],'Оригинальная книжная полка и доска улик'],
 ['oly','Олимп',['#432b20','#5c3c2c','#f5d69f','#fff8ec'],'Оригинальная панорамная карусель'],
 ['sky','Небосвод',['#171b38','#30305e','#a09afa','#f4efff'],'Оригинальный звёздный коллаж'],
 ['amber','Янтарная классика',['#432b20','#5c3c2c','#f5d69f','#fff8ec'],'Тёплая палитра обычного гардероба'],
 ['ink','Тёмный пергамент',['#201a14','#33281e','#eed09b','#f4e8d2'],'Архивные цвета обычного гардероба']
];
const original=id=>['arc','oly','sky'].includes(id);
const native=id=>themes.some(t=>t[0]===id)&&!original(id);
const color=id=>id==='oly'?'amber':id==='arc'?'ink':id==='sky'?'got':native(id)?id:'';
const css=id=>id==='amber'?'oly':id==='ink'?'arc':native(id)?id:'pud';
function migrate(saved={}){
 const t={...saved,ch:{...saved.ch}};
 t.pal=color(saved.pal)||'pud';
 t.view=original(saved.view)?saved.view:original(saved.pal)?saved.pal:'wardrobe';
 // Old per-character settings remain color accents, not a second layout switch.
 for(const id of Object.keys(t.ch)){const p=color(t.ch[id]);if(p)t.ch[id]=p;else delete t.ch[id]}
 return t;
}
const active=t=>original(t.view)?t.view:native(t.pal)?t.pal:'pud';
function select(t,id){
 if(!themes.some(x=>x[0]===id))return false;
 if(original(id))t.view=id;
 else {t.pal=id;t.view='wardrobe'}
 return true;
}
function hashFor(route={}){
 const char=route.charId,cat=route.catId;
 let h='#/';
 if(route.view==='cat'&&cat)h='#/s/'+encodeURIComponent(cat);
 else if(route.view==='shelf'&&char)h='#/h/'+encodeURIComponent(char);
 else if(route.view==='fav'&&char)h='#/fav/'+encodeURIComponent(char);
 else if(route.view==='find'&&char)h='#/find/'+encodeURIComponent(char);
 else if(route.view==='all')h=route.favAll?'#/favall':'#/all';
 return h;
}
const api={themes,original,native,color,css,migrate,active,select,hashFor};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.WardrobeThemes=api;
})(typeof globalThis!=='undefined'?globalThis:this);
