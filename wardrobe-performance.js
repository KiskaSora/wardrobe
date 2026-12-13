(function(root){
'use strict';
const lookup=()=>root.WardrobeThumbs||{};
function preview(src){if(typeof src!=='string'||!/^images\/[\w.-]+\.(?:png|jpe?g|webp)$/i.test(src))return src;return lookup()[src]||src}
function image(img,src,strict=false){img.loading='lazy';img.decoding='async';if(!src)return img;const p=preview(src);if(p!==src)img.addEventListener('error',()=>{img.src=src},{once:true});if(strict){img.dataset.wdLazy=p;img.dataset.wdOriginal=src}else img.src=p;return img}
const observer=typeof IntersectionObserver==='function'?new IntersectionObserver((entries,o)=>{for(const e of entries)if(e.isIntersecting){o.unobserve(e.target);load(e.target)}},{rootMargin:'150px'}):null;
function load(img){const src=img.dataset.wdLazy;if(!src)return;delete img.dataset.wdLazy;img.src=src}
function watch(container){if(!container)return;for(const img of container.querySelectorAll('img[data-wd-lazy]')){if(observer)observer.observe(img);else load(img)}}
function unwatch(container){if(observer&&container)for(const img of container.querySelectorAll('img[data-wd-lazy]'))observer.unobserve(img)}
function markup(src){const p=preview(src);return p===src?'': ' data-wd-original="'+String(src).replace(/&/g,'&amp;').replace(/"/g,'&quot;')+'"'}
document.addEventListener('error',e=>{const img=e.target;if(img instanceof HTMLImageElement&&img.dataset.wdOriginal&&img.src!==new URL(img.dataset.wdOriginal,location.href).href){const src=img.dataset.wdOriginal;delete img.dataset.wdOriginal;img.src=src}},true);
root.WardrobePerf={preview,image,watch,unwatch,markup,reset:()=>observer?.disconnect()};
})(window);
