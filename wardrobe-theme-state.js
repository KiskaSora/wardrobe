/* One global theme choice, independent of character colors and screen navigation. */
(function(root){
'use strict';
const themes=[
 ['pud','Серо-розовая · Classic',['#f6edef','#fff8fa','#a03c64','#382931'],'Пудровые страницы и мягкие рамки'],
 ['got','Midnight Pearl',['#15191e','#232a32','#d9cdb5','#f4f0e9'],'Холодный графит и жемчужные края'],
 ['cherry','Black Cherry',['#20151c','#302129','#efa8ba','#faedf0'],'Вишнёвый бархат и розовая фольга'],
 ['arc','Архив',['#201a14','#33281e','#eed09b','#f4e8d2'],'Оригинальная книжная полка и доска улик'],
 ['oly','Олимп',['#432b20','#5c3c2c','#f5d69f','#fff8ec'],'Оригинальная панорамная карусель'],
 ['sky','Небосвод',['#171b38','#30305e','#a09afa','#f4efff'],'Оригинальный звёздный коллаж']
];
const original=id=>['arc','oly','sky'].includes(id);
const native=id=>themes.some(t=>t[0]===id)&&!original(id);
const color=id=>native(id)?id:['oly','arc','sky','amber','ink'].includes(id)?'pud':'';
const css=id=>native(id)?id:'pud';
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
const choices=t=>themes.map(([id,name,colors,note])=>({id,name,colors,note,active:active(t)===id}));
const valid=id=>themes.some(t=>t[0]===id);
const siteDefault=site=>valid(site?.defaultTheme)?site.defaultTheme:null;
// The published default controls new visitors; an explicit personal choice remains local.
function startupTheme(t,site,requested){
 if(valid(requested))return requested;
 if(t.personalTheme===true)return active(t);
 return siteDefault(site)||active(t);
}
const api={themes,original,native,color,css,migrate,active,select,hashFor,choices,valid,siteDefault,startupTheme};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.WardrobeThemes=api;
})(typeof globalThis!=='undefined'?globalThis:this);
