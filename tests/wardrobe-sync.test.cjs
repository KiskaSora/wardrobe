/* Run with Node.js 20+: node --test tests/wardrobe-sync.test.cjs */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {webcrypto,createHash}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const sync=require('../wardrobe-sync.js');
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const base=sync.normalize({chars:[{id:'ch1',name:'A'}],cats:[{id:'c1',char:'ch1',name:'C'}],items:[{id:'i1',cat:'c1',desc:'base',img:'x.jpg',fav:false,nai:'old'}]});
const copy=()=>structuredClone(base);
const blobSha='a'.repeat(40);
const response=(data,status=200)=>({ok:status>=200&&status<300,status,json:async()=>data});
const b64=data=>Buffer.from(JSON.stringify(data),'utf8').toString('base64');
test('real catalog is normalized without losing any outfit, portrait or collection',()=>{
 const raw=JSON.parse(fs.readFileSync(path.join(__dirname,'../wardrobe.json'),'utf8')),normalized=sync.normalize(raw);
 for(const key of ['chars','cats','items','looks','trash','drafts'])assert.equal(normalized[key].length,raw[key].length);
 for(const [i,row] of normalized.items.entries())assert.equal(row.img,raw.items[i].img);
});
test('legacy alias is removed; explicit empty canonical prompt wins',()=>{
 const a=copy();a.items[0].naiPrompt='';a.items[0].nai='old';
 assert.equal(sync.normalize(a).items[0].naiPrompt,'');
 assert.ok(!('nai' in sync.normalize(a).items[0]));
});
test('local description and remote favorite merge',()=>{
 const l=copy(),r=copy();l.items[0].desc='L';r.items[0].fav=true;
 const x=sync.merge(base,l,r).items[0];assert.equal(x.desc,'L');assert.equal(x.fav,true);
});
test('local cover and remote new outfit merge',()=>{
 const l=copy(),r=copy();l.cats[0].magazine={coverType:'upload',coverImage:'cover.jpg'};r.items.push({...r.items[0],id:'i2'});
 const x=sync.merge(base,l,r);assert.equal(x.items.length,2);assert.equal(x.cats[0].magazine.coverImage,'cover.jpg');
});
test('two new records on separate devices both survive',()=>{
 const l=copy(),r=copy();l.items.push({...l.items[0],id:'i2'});r.items.push({...r.items[0],id:'i3'});
 assert.equal(sync.merge(base,l,r).items.length,3);
});
test('conflicting descriptions, deletes and status moves stop',()=>{
 const l=copy(),r=copy();l.items[0].desc='L';r.items[0].desc='R';
 assert.throws(()=>sync.merge(base,l,r),/Конфликт/);
 l.items=[];assert.throws(()=>sync.merge(base,l,r));
 l.trash=copy().items;assert.throws(()=>sync.merge(base,l,r));
});
test('unknown metadata survives',()=>{
 const l=copy(),r=copy();l.items[0].future={foo:'bar'};r.items[0].fav=true;
 assert.equal(sync.merge(base,l,r).items[0].future.foo,'bar');
});
test('invalid active references and duplicate status IDs are rejected',()=>{
 const l=copy();l.cats=[];assert.throws(()=>sync.normalize(l));
 const r=copy();r.drafts=r.items;assert.throws(()=>sync.normalize(r));
});
test('legacy cache without a common base can only add to an unchanged remote',()=>{
 const l=copy();l.items.push({...l.items[0],id:'i2'});assert.equal(sync.reconcile(null,l,base).items.length,2);
 l.items[0].desc='changed';assert.throws(()=>sync.reconcile(null,l,base));
});
test('large catalogs use immutable blob fallback and UTF-8',async()=>{
 const data=copy();data.items[0].desc='Наряд ♥ '.repeat(130000);
 const calls=[];
 const api=sync.transport({u:'owner',r:'repo',t:'test'},async(url,options)=>{
   calls.push(url);assert.equal(options.cache,'no-store');
   return url.includes('/git/blobs/')?response({sha:blobSha,encoding:'base64',content:b64(data)}):response({sha:blobSha,encoding:'none',content:''});
 });
 const out=await api.read();assert.equal(out.sha,blobSha);assert.equal(out.state.items[0].desc,data.items[0].desc);
 assert.equal(calls.length,2);assert.ok(calls[1].endsWith('/git/blobs/'+blobSha));
});
test('catalog write uses the exact SHA read, and rejects concurrent update',async()=>{
 const api=sync.transport({u:'owner',r:'repo',t:'test'},async(url,options)=>{
   assert.equal(options.method,'PUT');const b=JSON.parse(options.body);assert.equal(b.sha,blobSha);
   assert.equal(JSON.parse(Buffer.from(b.content,'base64').toString()).items[0].desc,'base');
   return response({message:'sha does not match'},409);
 });
 await assert.rejects(api.writeCatalog(base,blobSha),/409/);
});
test('image upload retries reuse same content-addressed asset',async()=>{
 const bytes=Buffer.from('test image bytes'),src='data:image/png;base64,'+bytes.toString('base64');
 const gitSha=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 const stored=new Map();let writes=0;
 const api=sync.transport({u:'owner',r:'repo',t:'test'},async(url,options)=>{
   if(options.method==='PUT'){writes++;stored.set(url,gitSha);return response({},201)}
   return stored.has(url)?response({sha:stored.get(url)}):response({},404);
 });
 const l=copy();l.items[0].img=src;l.chars[0].img=src;
 const a=await api.upload(l),b=await api.upload(l);
 assert.equal(writes,1);assert.equal(a.items[0].img,a.chars[0].img);assert.equal(a.items[0].img,b.items[0].img);
 assert.match(a.items[0].img,/^images\/asset-[a-f0-9]{64}\.png$/);
});
