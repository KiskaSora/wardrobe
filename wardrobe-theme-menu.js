/* Shared compact theme selector, used in every wardrobe surface. */
(function(root){
'use strict';
let closeCurrent=null;
function close(){closeCurrent?.()}
function toggle(trigger,choices,onSelect){
 if(closeCurrent){close();return}
 if(!trigger||!Array.isArray(choices)||!choices.length)return;
 const m=document.createElement('div');m.className='wd-theme-menu';m.setAttribute('role','menu');m.setAttribute('aria-label','Тема гардероба');
 for(const t of choices){
   const b=document.createElement('button');b.type='button';b.className=t.active?'on':'';b.setAttribute('role','menuitemradio');b.setAttribute('aria-checked',String(t.active));
   const dot=document.createElement('i');dot.style.background=t.colors[2]||t.colors[0];b.append(dot,document.createTextNode(t.name));
   b.onclick=()=>{close();onSelect(t.id)};m.append(b);
 }
 document.body.append(m);
 trigger.setAttribute('aria-expanded','true');
 const position=()=>{
   const r=trigger.getBoundingClientRect();
   const top=r.bottom+8+m.offsetHeight<=innerHeight-8?r.bottom+8:r.top-m.offsetHeight-8;
   m.style.top=Math.max(8,Math.min(innerHeight-m.offsetHeight-8,top))+'px';
   m.style.left=Math.max(8,Math.min(innerWidth-m.offsetWidth-8,r.right-m.offsetWidth))+'px';
 };
 const off=e=>{if(!m.contains(e.target)&&!trigger.contains(e.target))close()};
 const key=e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();trigger.focus({preventScroll:true});return}
   if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
   const buttons=[...m.querySelectorAll('button')],i=buttons.indexOf(document.activeElement);
   e.preventDefault();e.stopImmediatePropagation();
   const n=e.key==='Home'?0:e.key==='End'?buttons.length-1:e.key==='ArrowDown'?(i+1)%buttons.length:(i<0?buttons.length-1:(i+buttons.length-1)%buttons.length);
   buttons[n]?.focus({preventScroll:true});
 };
 closeCurrent=()=>{closeCurrent=null;m.remove();trigger.setAttribute('aria-expanded','false');document.removeEventListener('pointerdown',off,true);document.removeEventListener('keydown',key,true);root.removeEventListener('resize',position)};
 document.addEventListener('pointerdown',off,true);document.addEventListener('keydown',key,true);root.addEventListener('resize',position);position();
}
root.WardrobeThemeMenu={toggle,close};
})(window);
