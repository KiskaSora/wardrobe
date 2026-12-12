/* Smart import: optional independent text fields, Markdown and raw prompt input. */
(function(root){
'use strict';
const fields=['name','desc','naiPrompt'];
const clean=s=>String(s??'').trim();
const unstyle=s=>clean(s).replace(/^#{1,6}\s+/,'').replace(/^[-*+]\s+/,'').replace(/^(?:[>\s]+|[^\p{L}\p{N}*_:]+(?=\s))/u,'').replace(/\*\*|__|\x60/g,'').replace(/\\\s*$/,'').trim();
function label(line){
 const text=clean(line).replace(/\\\s*$/,'');
 const m=text.match(/^([^:：–—]+?)(?:\s*[:：–—]\s*(.*))?$/);
 if(!m)return null;
 const h=unstyle(m[1]).replace(/\s*\((?:english|en|английский|на английском|ru|русский|на русском|optional|необязательно)\)\s*$/i,'').trim();
 let key='';
 if(/^(?:(?:artistic|art|creative|literary|visual|detailed|fashion|outfit|clothing|artistic outfit|artistic clothing|artistic fashion|artistic visual)\s+(?:description|prompt)|description(?:\s+of\s+(?:the\s+)?outfit)?|художественн(?:ое описание|ый промпт)|описание(?:\s+наряда)?|литературное описание)$/i.test(h))key='desc';
 else if(/^(?:(?:novel\s*ai|nai)(?:\s*[- ]?\s*prompt)?|prompt\s*(?:for\s*)?(?:novel\s*ai|nai)|промпт\s*(?:для\s*)?(?:novel\s*ai|nai|новелл[а-я]*))$/i.test(h))key='naiPrompt';
 else if(/^(?:outfit name|название наряда|название|title)$/i.test(h))key='name';
 return key?{key,value:clean(m[2]).replace(/^(?:\*\*|__)\s*/,'')}:null;
}
const separator=s=>/^\s*(?:-{3,}|_{3,}|\*{3,})\s*$/.test(s);
const fence=s=>s.match(/^\s*(\x60{3,}|~{3,})(.*)$/);
function heading(s){
 const m=s.match(/^\s*#{1,6}\s+(.+?)\s*#*\s*$/)||s.match(/^\s*(?:\*\*)?(\d{1,3}[.)]\s+.+?)(?:\*\*)?\s*$/);
 return m?unstyle(m[1]).replace(/^\d{1,3}[.)]\s*/,'').trim():'';
}
function rawRows(lines,mode){
 const rows=[];let buf=[],code=null;
 function add(){
   const value=buf.join('\n').trim();buf=[];
   if(!value)return;
   // Auto: structured outfit prose wins over comma-tag heuristics.
   const desc=/^\s*(?:main colou?r|dress|outfit|silhouette|fabric|accessories|цвет|силуэт)\s*:/im.test(value);
   const tags=/\b(?:[1-9](?:girl|boy)s?|solo|masterpiece|best quality|artist:|rating:|looking at viewer)\b/i.test(value)||value.split(',').length>=3||/\d+(?:\.\d+)?::/.test(value);
   const key=mode==='nai'?'naiPrompt':mode==='desc'?'desc':desc?'desc':tags?'naiPrompt':'';
   rows.push({name:'',desc:key==='desc'?value:'',naiPrompt:key==='naiPrompt'?value:'',error:key?'':'Выбери тип текста: NovelAI или описание',raw:key?'':value});
 }
 for(const line of lines){
   const f=fence(line);
   if(code){if(f&&f[1][0]===code[0]&&f[1].length>=code.length&&!f[2].trim()){code=null;add()}else buf.push(line);continue}
   if(f){add();code=f[1];continue}
   if(separator(line)){add();continue}
   buf.push(line);
 }
 add();if(code&&rows.length)rows[rows.length-1].error='Незакрытый блок кода';
 return rows;
}
function parse(raw,mode='auto'){
 const lines=String(raw??'').replace(/\r\n?/g,'\n').split('\n');
 let explicit=false,scan=null;
 for(const line of lines){
   const f=fence(line);
   if(scan){if(f&&f[1][0]===scan[0]&&f[1].length>=scan.length&&!f[2].trim())scan=null;continue}
   if(f){scan=f[1];continue}
   if(label(line)){explicit=true;break}
 }
 if(!explicit)return rawRows(lines,mode);
 const rows=[];let row={name:'',desc:'',naiPrompt:''},field='',buf=[],code=null,error='';
 function finishField(){if(field){row[field]=buf.join('\n').trim();field='';buf=[]}}
 function finishRow(){finishField();if(row.name||row.desc||row.naiPrompt||error)rows.push({...row,error:error||(!row.desc&&!row.naiPrompt?'Добавь описание или NovelAI Prompt':'')});row={name:'',desc:'',naiPrompt:''};error=''}
 function begin(key,value){finishField();if(row[key])finishRow();field=key;buf=value?[value]:[]}
 for(let i=0;i<lines.length;i++){
   const line=lines[i],f=fence(line);
   if(code){
     if(f&&f[1][0]===code[0]&&f[1].length>=code.length&&!f[2].trim()){code=null;finishField()}
     else if(field)buf.push(line);
     continue;
   }
   if(f){if(!field){field=mode==='desc'?'desc':'naiPrompt';if(row[field]){const k=field;field='';finishRow();field=k}}code=f[1];continue}
   const l=label(line);
   if(l){begin(l.key,l.value);continue}
   if(separator(line)){finishRow();continue}
   const h=heading(line);
   const next=lines.slice(i+1).find(x=>x.trim());
   if(h&&(!field||/^\s*#{1,6}\s+/.test(line)||(next&&label(next)))){finishRow();row.name=h;continue}
   if(field)buf.push(line);
 }
 if(code)error='Незакрытый блок кода';
 finishRow();return rows;
}
function patch(row){
 const p={};for(const k of fields){const v=clean(row[k]);if(v)p[k]=v}return p;
}
const api={parse,patch};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.WardrobeImport=api;
})(typeof globalThis!=='undefined'?globalThis:this);
