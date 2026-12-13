/* Real Chromium smoke test of the actual repository, not a mock. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const themes=[['pud','Серо-розовая · Classic'],['arc','Архив'],['oly','Олимп'],['sky','Небосвод']];
const sections={home:'nEditorial',characters:'nChars',shelf:'nShelf',fav:'nFav',looks:'nLooks'};
const original=id=>['arc','oly','sky'].includes(id);
async function run(browser,viewport){
 const context=await browser.newContext({viewport});
 await context.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8765/')?r.continue():r.abort());
 const page=await context.newPage();
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const surface=async()=>{
  if(await page.locator('#originalArchive[open]').count()){
   const f=page.frameLocator('#originalArchive iframe');
   await f.locator('.wd-global-nav').waitFor({state:'visible'});
   return {scope:f,frame:true};
  }
  return {scope:page,frame:false};
 };
 async function tab(id){
  const {scope,frame}=await surface();
  await scope.locator(frame?'[data-section="'+id+'"]':'#'+sections[id]).click();
  if(id==='home'||id==='looks')await page.locator(id==='home'?'.wd-overview':'.wd-looks-head').waitFor({state:'visible'});
  else await page.waitForTimeout(100);
 }
 async function theme(id,name){
  const {scope}=await surface();
  const b=scope.locator('button[aria-label="Тема"]');
  assert.equal(await b.count(),1);
  await b.click();
  const menu=scope.getByRole('menu',{name:'Тема гардероба'});
  await menu.waitFor({state:'visible'});
  assert.equal(await menu.getByRole('menuitemradio').count(),4);
  await menu.getByRole('menuitemradio',{name,exact:true}).click();
  await page.waitForFunction(id=>window.WardrobeThemes.active(TH)===id,id);
 }
 async function checkNav(){
  const {scope,frame}=await surface();
  for(const [id,nativeId] of Object.entries(sections))assert.ok(await scope.locator(frame?'[data-section="'+id+'"]':'#'+nativeId).isVisible(),id+' absent');
  assert.ok(await scope.locator('button[aria-label="Тема"]').isVisible());
  assert.ok(await scope.locator('button[aria-label="Меню гардероба"]').isVisible());
 }
 async function checkMissing(){
  for(const entry of ['stat','continue']){
   await tab('home');
   const expected=await page.evaluate(()=>S.items.filter(i=>!String(i.desc||'').trim()).slice(0,60).map(i=>i.id));
   assert.ok(expected.length,'fixture must contain incomplete outfits');
   if(entry==='stat')await page.locator('.mh-stat').filter({hasText:'Без описания'}).click();
   else await page.getByRole('button',{name:'Продолжить работу ↗',exact:true}).click();
   const next=await surface();
   const filter=next.scope.locator('.wd-completion-tools button').filter({hasText:'Без описания'});
   await filter.waitFor({state:'visible'});
   assert.equal(await filter.getAttribute('aria-pressed'),'true');
   const cards=next.scope.locator(next.frame?'#g [data-outfit-id]':'#main .gr [data-outfit-id]');
   await cards.first().waitFor({state:'visible'});
   assert.deepEqual(await cards.evaluateAll(nodes=>nodes.map(n=>n.dataset.outfitId)),expected,'first render must contain only missing descriptions, no toggle required');
   if(next.frame)assert.match(await page.locator('#originalArchive iframe').getAttribute('src'),/all\/missing/);
  }
  const next=await surface();
  await next.scope.locator('.wd-completion-tools button').filter({hasText:/^Все$/}).click();
  assert.equal(await next.scope.locator('.wd-completion-tools button').filter({hasText:/^Все$/}).getAttribute('aria-pressed'),'true');
 }
 async function checkTools(){
  const {scope}=await surface();
  await scope.locator('button[aria-label="Меню гардероба"]').click();
  const menu=scope.getByRole('menu',{name:'Меню гардероба'});
  await menu.waitFor({state:'visible'});
  for(const name of ['Все образы / поиск','Настройки оформления','Ателье карточек','GitHub и резервные копии'])assert.ok(await menu.getByRole('menuitem',{name,exact:true}).isVisible(),name+' absent');
  await menu.getByRole('menuitem',{name:'Все образы / поиск',exact:true}).click();
  const next=await surface();
  const search=next.scope.locator('#q');await search.waitFor({state:'visible'});
  await search.fill('zzzz-smoke-test-no-match');
  await next.scope.locator('.empty').filter({hasText:/Ничего/}).first().waitFor({state:'visible'});
  await search.fill('');
  await next.scope.getByText(/Ещё наряды/).first().waitFor({state:'visible'});
 }
 try{
  await page.goto('http://127.0.0.1:8765/?theme=pud',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.WardrobeThemes&&typeof window.wardrobeHostNavigate==='function'&&S.chars.length>0);
  await page.evaluate(async()=>{await wardrobeReady;});
  await tab('home');
  for(const [id,name] of themes){
   await theme(id,name);
   await checkNav();await tab('characters');
   if(original(id))await page.locator('#originalArchive[open]').waitFor({state:'visible'});
   await checkNav();await tab('shelf');await checkNav();
   await checkTools();await checkMissing();await tab('fav');await checkNav();
   await tab('looks');await checkNav();
   await tab('home');await checkNav();
   console.log(viewport.width+' × '+viewport.height+' '+name+': passed');
  }
  assert.deepEqual(errors,[]);
 }finally{await context.close()}
}
(async()=>{const browser=await chromium.launch({headless:true});try{for(const viewport of [{width:1366,height:768},{width:390,height:844}])await run(browser,viewport)}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
