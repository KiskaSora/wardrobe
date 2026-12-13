const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const themes=require('../wardrobe-theme-state.js');
test('all themes have unique ids and original layouts are independent',()=>{
 assert.equal(themes.themes.length,4);
 assert.equal(new Set(themes.themes.map(t=>t[0])).size,4);
 assert.deepEqual(themes.themes.filter(t=>themes.original(t[0])).map(t=>t[0]),['arc','oly','sky']);
});
test('migrate duplicate Olympus to original layout without losing color accents',()=>{
 const t=themes.migrate({pal:'oly',ch:{a:'arc',b:'cherry'}});
 assert.equal(t.view,'oly');assert.equal(t.pal,'pud');assert.deepEqual(t.ch,{a:'pud',b:'pud'});
});
test('all three original layouts switch directly and preserve native colors',()=>{
 const t=themes.migrate({pal:'cherry',ch:{a:'got'}});
 for(const id of ['arc','oly','sky','oly','arc']){
  assert.ok(themes.select(t,id));assert.equal(themes.active(t),id);assert.equal(t.pal,'pud');assert.equal(t.ch.a,'pud');
 }
 themes.select(t,'pud');assert.equal(t.view,'wardrobe');assert.equal(themes.active(t),'pud');
});
test('refresh keeps one selected theme',()=>{
 const t=themes.migrate({pal:'cherry'});themes.select(t,'sky');
 const r=themes.migrate(JSON.parse(JSON.stringify(t)));assert.equal(themes.active(r),'sky');assert.equal(r.pal,'pud');
});
test('invalid theme does not alter settings',()=>{
 const t=themes.migrate({pal:'cherry'});assert.equal(themes.select(t,'unknown'),false);assert.equal(themes.active(t),'pud');
});
test('removed palettes cannot be selected and old saved choices migrate safely',()=>{
 for(const id of ['amber','ink','got','cherry']){const t=themes.migrate({pal:id});assert.equal(t.pal,'pud');assert.equal(themes.active(t),'pud');assert.equal(themes.select(t,id),false);assert.equal(themes.native(id),false);}
 assert.equal(themes.active(themes.migrate({pal:'ink',view:'sky'})),'sky');
});
test('shelf, category and favorites route transfer',()=>{
 assert.equal(themes.hashFor({view:'cat',catId:'c123'}),'#/s/c123');
 assert.equal(themes.hashFor({view:'fav',charId:'h1'}),'#/favall');
 assert.equal(themes.hashFor({view:'fav'}),'#/favall');
 assert.equal(themes.hashFor({view:'all',favAll:true}),'#/favall');
});
function mockSurface(){
 const mockNode=tag=>({
  tag,open:false,children:[],events:{},setAttribute(){},addEventListener(e,fn){this.events[e]=fn},
  replaceChildren(...nodes){this.children=nodes},
  showModal(){this.open=true},
  close(){this.open=false;this.events.close?.()},
  contentWindow:tag==='iframe'?{wardrobeApplyTheme(id){applied.push(id)},wardrobeFlushTheme(){},wardrobeThemeRoute(){return {view:'cat',catId:'c1',charId:'h1'}}}:undefined
 });
 let applied=[],restored=[],navigated=[],opened=[],frames=0,showcase=true;
 const dialog=mockNode('dialog');
 const window={WardrobeThemes:themes,wardrobeHostRoute:()=>({view:'cat',catId:'c1',charId:'h1'}),wardrobeRestoreRoute:r=>restored.push(r),wardrobeHostNavigate:(section,character)=>navigated.push({section,character}),wardrobeShowcaseEnabled:()=>showcase,wardrobeSetShowcase:on=>{showcase=on},wardrobeMenuEntries:()=>['all','appearance','atelier','github','trash','drafts','duplicates'].map(id=>({id,name:id,run:()=>opened.push(id)}))};
 const TH=themes.migrate({pal:'cherry'});
 const location={href:'https://example.test/wardrobe/',hash:''};
 const history={state:null,replaceState(_,__,url){location.href=String(url);location.hash=new URL(url).hash}};
 const context={window,TH,location,history,URL,document:{body:{append(){}},createElement(tag){if(tag==='dialog')return dialog;if(tag==='iframe')frames++;return mockNode(tag)}},saveTh(){},render(){},toast(){},$:()=>({hidden:true}),wardrobeReady:new Promise(()=>{})};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../wardrobe-archive.js'),'utf8'),context);
 return {window,dialog,TH,location,applied,restored,navigated,opened,frames:()=>frames};
}
test('original theme switching uses one surface and native theme restores category',()=>{
 const m=mockSurface();
 m.window.selectWardrobeTheme('arc');assert.equal(m.dialog.open,true);assert.equal(m.frames(),1);assert.equal(m.TH.view,'arc');
 assert.ok(m.dialog.children[0].src instanceof URL);assert.equal(m.dialog.children[0].src.hash,'#/s/c1');
 m.window.selectWardrobeTheme('oly');m.window.selectWardrobeTheme('sky');
 assert.equal(m.frames(),1);assert.deepEqual(m.applied,['oly','sky']);
 assert.equal(m.window.wardrobeArchive.themeChoices().filter(t=>t.active).map(t=>t.id).join(','),'sky');
 assert.equal(m.window.wardrobeArchive.themeChoices().length,4);
 m.window.selectWardrobeTheme('pud');assert.equal(m.dialog.open,false);assert.equal(m.TH.view,'wardrobe');
 assert.deepEqual(m.restored,[{view:'cat',catId:'c1',charId:'h1'}]);assert.equal(new URL(m.location.href).searchParams.has('theme'),false);
});

test('Archive can open shared pages without losing the selected theme',()=>{
 const m=mockSurface();m.window.selectWardrobeTheme('arc');
 m.window.wardrobeArchive.navigate('looks','h1');
 assert.equal(m.dialog.open,false);assert.equal(m.TH.view,'arc');
 assert.deepEqual(m.navigated,[{section:'looks',character:'h1'}]);
 assert.equal(new URL(m.location.href).searchParams.get('section'),'shared');
 assert.ok(m.window.wardrobeResumeOriginal('shelf'));
 assert.equal(m.dialog.open,true);assert.equal(m.TH.view,'arc');
 assert.equal(m.dialog.children[0].src.hash,'#/h/h1');
});
test('showcase settings are shared without resetting theme',()=>{
 const m=mockSurface();m.window.selectWardrobeTheme('sky');
 assert.equal(m.window.wardrobeArchive.showcaseEnabled(),true);
 m.window.wardrobeArchive.setShowcase(false);
 assert.equal(m.window.wardrobeArchive.showcaseEnabled(),false);assert.equal(m.TH.view,'sky');
 m.window.wardrobeArchive.setShowcase(true);assert.equal(m.window.wardrobeArchive.showcaseEnabled(),true);
});
test('all five archive navigation destinations exist and standalone Persona 5 is not loaded',()=>{
 const archive=fs.readFileSync(path.join(__dirname,'../archive.html'),'utf8');
 const index=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 const living=fs.readFileSync(path.join(__dirname,'../living-archive.js'),'utf8');
 assert.deepEqual([...archive.matchAll(/data-section="([^"]+)"/g)].map(m=>m[1]),['home','characters','shelf','fav','looks']);
 assert.doesNotMatch(index,/<script[^>]+src="phantom-vinyl\.js/);
 assert.match(living,/\['vinyl','Виниловые альбомы'\]/);
 assert.match(index,/\$\('nShelf'\)\.hidden=\$\('nFav'\)\.hidden=false/);
});

test('favorites resume the global route regardless of selected character',()=>{
 const m=mockSurface();m.window.selectWardrobeTheme('arc');
 m.window.wardrobeArchive.navigate('looks','h1');
 assert.ok(m.window.wardrobeResumeOriginal('fav'));
 assert.equal(m.dialog.children[0].src.hash,'#/favall');
});
test('all catalog views use global favorites rather than per-character lists',()=>{
 const archive=fs.readFileSync(path.join(__dirname,'../archive.html'),'utf8');
 const index=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 assert.ok(index.includes("const all=V==='fav'?S.items.filter(i=>i.fav):S.items,f=all.filter(match)"));
 assert.ok(index.includes("if(V==='fav')l=S.items.filter(x=>x.fav)"));
 assert.ok(index.includes("const scopeItems=()=>V==='fav'?S.items.filter(i=>i.fav)"));
 assert.ok(archive.includes("if(section==='fav'){openFavAll();return}"));
 assert.ok(archive.includes("if(V==='fav'||(V==='all'&&favAll))LIST=S.items.filter(i=>i.fav)"));
 assert.ok(archive.includes("V='all';favAll=true;charId=p[1]"));
});

test('showcases live only on the homepage, with all magazines and compact custom shelves',()=>{
 const archive=fs.readFileSync(path.join(__dirname,'../archive.html'),'utf8');
 const index=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 const living=fs.readFileSync(path.join(__dirname,'../living-archive.js'),'utf8');
 assert.doesNotMatch(archive,/data-section="showcase"/);
 assert.doesNotMatch(living,/navButton\.id='nLivingShowcase'/);
 assert.ok(index.includes("if(view==='showcase')view='home'"));
 assert.ok(living.includes("keys=state.cats.map(c=>'cover:'+c.id)"));
 assert.ok(living.includes("content.append(block)"));
 assert.ok(living.includes("data.exhibits.filter(e=>e.entries.some(source))"));
 assert.ok(living.includes("overview.append(shelf)"));
 assert.ok(living.includes("if(!showcaseEnabled())return"));
 assert.ok(living.includes("shelfLayout:shelfFormat(x.shelfLayout)"));
 assert.ok(living.includes("['vinyl','Винил']"));
 assert.ok(living.includes("wd-shelf-track"));
});

test('original themes expose all shared tools without changing selected theme',()=>{
 for(const theme of ['arc','oly','sky']){
  const m=mockSurface();m.window.selectWardrobeTheme(theme);
  assert.deepEqual(Array.from(m.window.wardrobeArchive.menuEntries(),x=>x.id),['all','appearance','atelier','github','trash','drafts','duplicates']);
  assert.ok(m.window.wardrobeArchive.openTool('drafts'));
  assert.equal(m.dialog.open,false);assert.equal(m.TH.view,theme);
  assert.deepEqual(m.opened,['drafts']);assert.equal(m.restored[0].catId,'c1');
 }
});
test('archive uses one persistent toolbar, including character selection',()=>{
 const archive=fs.readFileSync(path.join(__dirname,'../archive.html'),'utf8');
 const index=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 assert.equal([...archive.matchAll(/class="tb thb"/g)].length,1);
 assert.ok(archive.includes('body.select .bar{display:flex;position:fixed'));
 assert.doesNotMatch(archive,/\$\{tools\(\)\}/);
 assert.ok(archive.includes('openWardrobeMenu(this)'));
 assert.ok(index.includes('openWardrobeMenu(this)'));
 assert.ok(index.includes("if(section==='all')go('all')"));
});

test('original smart import opens inside the original surface',()=>{const a=fs.readFileSync(path.join(__dirname,'../archive.html'),'utf8');assert.match(a,/function wdSmartSelected\(\).*window\.smartImportExisting/);assert.match(a,/bridge\.saveImportedFields\(mapped\)/);assert.doesNotMatch(a,/bridge\.selectionTool\('smart'/);});

test('legacy magazine interface settings migrate to one rounded style',()=>{const t=themes.migrate({sty:'mag',journal:'paper'});assert.equal(t.sty,'cl');assert.equal(t.journal,'theme');const index=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');const archive=fs.readFileSync(path.join(__dirname,'../archive.html'),'utf8');for(const html of [index,archive])assert.match(html,/wardrobe-ui\.css/);assert.doesNotMatch(index,/top\.append\(modeControl\(\)\)/);});

test('completion routes include all or collection filters',()=>{assert.equal(themes.hashFor({view:'all',completion:'missing'}),'#/all/missing');assert.equal(themes.hashFor({view:'cat',catId:'c1',completion:'nai'}),'#/s/c1/nai');});

test('homepage renders one library with switchable views rather than repeated shelves',()=>{const n=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),l=fs.readFileSync(path.join(__dirname,'../living-archive.js'),'utf8');assert.ok(!n.includes("const recent=section('Свежие коллекции'"));assert.ok(!n.includes("const pinned=section('Мои любимые полки'"));assert.ok(l.includes("homeShelfTab='all'"));assert.ok(l.includes("content.replaceChildren()"));});

test('collection editor is shared and new draft creation is retired',()=>{for(const f of ['index.html','archive.html']){const html=fs.readFileSync(path.join(__dirname,'..',f),'utf8');assert.ok(html.includes('WardrobeCoverEditor.create'));assert.ok(!html.includes('Сохранить как черновики'));assert.ok(!html.includes("button('В черновики'"));}const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');assert.ok(html.includes('wd-settings-danger'));assert.ok(!html.includes("action('drafts','Черновики'"));});
