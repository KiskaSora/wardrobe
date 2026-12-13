/* Shared compact theme selector, used in every wardrobe surface. */
(function(root){
'use strict';
let closeCurrent=null,activeTrigger=null;
function close(){closeCurrent?.()}
function toggle(trigger,choices,onSelect,kind='theme'){
 if(closeCurrent){const same=activeTrigger===trigger&&trigger?.isConnected;close();if(same)return}
 if(!trigger?.isConnected||!Array.isArray(choices)||!choices.length)return;
 activeTrigger=trigger;
 const m=document.createElement('div');m.className='wd-theme-menu';m.setAttribute('role','menu');m.setAttribute('aria-label',kind==='theme'?'Тема гардероба':'Меню гардероба');
 let group='';
 for(const t of choices){
   if(kind==='actions'&&t.group&&t.group!==group){group=t.group;const label=document.createElement('div');label.className='wd-menu-group';label.textContent=group;label.setAttribute('role','presentation');m.append(label)}
   const b=document.createElement('button');b.type='button';b.className=t.active?'on':'';b.setAttribute('role',kind==='theme'?'menuitemradio':'menuitem');if(kind==='theme')b.setAttribute('aria-checked',String(t.active));
   if(kind==='theme'){const dot=document.createElement('i');dot.style.background=t.colors[2]||t.colors[0];b.append(dot)}
   else{const icon=document.createElement('span');icon.className='wd-menu-icon';icon.setAttribute('aria-hidden','true');icon.textContent=t.icon||'·';b.append(icon)}
   b.append(document.createTextNode(t.name));
   b.onclick=()=>{close();onSelect(t.id)};m.append(b);
 }
 document.body.append(m);
 trigger.setAttribute('aria-expanded','true');
 const position=()=>{
   if(!trigger.isConnected||!trigger.getClientRects().length){close();return}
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
 closeCurrent=()=>{closeCurrent=null;activeTrigger=null;m.remove();trigger.setAttribute('aria-expanded','false');document.removeEventListener('pointerdown',off,true);document.removeEventListener('keydown',key,true);root.removeEventListener('resize',position)};
 document.addEventListener('pointerdown',off,true);document.addEventListener('keydown',key,true);root.addEventListener('resize',position);position();
}
function actions(trigger,choices){toggle(trigger,choices,id=>choices.find(c=>c.id===id)?.run?.(),'actions')}
root.WardrobeThemeMenu={toggle,actions,close};
})(window);
