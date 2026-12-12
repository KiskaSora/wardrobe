const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const themes=require('../wardrobe-theme-state.js');
test('all themes have unique ids and original layouts are independent',()=>{
 assert.equal(themes.themes.length,6);
 assert.equal(new Set(themes.themes.map(t=>t[0])).size,6);
 assert.deepEqual(themes.themes.filter(t=>themes.original(t[0])).map(t=>t[0]),['arc','oly','sky']);
});
test('migrate duplicate Olympus to original layout without losing color accents',()=>{
 const t=themes.migrate({pal:'oly',ch:{a:'arc',b:'cherry'}});
 assert.equal(t.view,'oly');assert.equal(t.pal,'pud');assert.deepEqual(t.ch,{a:'pud',b:'cherry'});
});
test('all three original layouts switch directly and preserve native colors',()=>{
 const t=themes.migrate({pal:'cherry',ch:{a:'got'}});
 for(const id of ['arc','oly','sky','oly','arc']){
  assert.ok(themes.select(t,id));assert.equal(themes.active(t),id);assert.equal(t.pal,'cherry');assert.equal(t.ch.a,'got');
 }
 themes.select(t,'pud');assert.equal(t.view,'wardrobe');assert.equal(themes.active(t),'pud');
});
test('refresh keeps one selected theme',()=>{
 const t=themes.migrate({pal:'cherry'});themes.select(t,'sky');
 const r=themes.migrate(JSON.parse(JSON.stringify(t)));assert.equal(themes.active(r),'sky');assert.equal(r.pal,'cherry');
});
test('invalid theme does not alter settings',()=>{
 const t=themes.migrate({pal:'cherry'});assert.equal(themes.select(t,'unknown'),false);assert.equal(themes.active(t),'cherry');
});
test('removed palettes cannot be selected and old saved choices migrate safely',()=>{
 for(const id of ['amber','ink']){const t=themes.migrate({pal:id});assert.equal(t.pal,'pud');assert.equal(themes.active(t),'pud');assert.equal(themes.select(t,id),false);assert.equal(themes.native(id),false);}
 assert.equal(themes.active(themes.migrate({pal:'ink',view:'sky'})),'sky');
});
test('shelf, category and favorites route transfer',()=>{
 assert.equal(themes.hashFor({view:'cat',catId:'c123'}),'#/s/c123');
 assert.equal(themes.hashFor({view:'fav',charId:'h1'}),'#/fav/h1');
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
 let applied=[],restored=[],frames=0;
 const dialog=mockNode('dialog');
 const window={WardrobeThemes:themes,wardrobeHostRoute:()=>({view:'cat',catId:'c1',charId:'h1'}),wardrobeRestoreRoute:r=>restored.push(r)};
 const TH=themes.migrate({pal:'cherry'});
 const location={href:'https://example.test/wardrobe/',hash:''};
 const history={state:null,replaceState(_,__,url){location.href=String(url);location.hash=new URL(url).hash}};
 const context={window,TH,location,history,URL,document:{body:{append(){}},createElement(tag){if(tag==='dialog')return dialog;if(tag==='iframe')frames++;return mockNode(tag)}},saveTh(){},render(){},toast(){},$:()=>({hidden:true}),wardrobeReady:new Promise(()=>{})};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../wardrobe-archive.js'),'utf8'),context);
 return {window,dialog,TH,location,applied,restored,frames:()=>frames};
}
test('original theme switching uses one surface and native theme restores category',()=>{
 const m=mockSurface();
 m.window.selectWardrobeTheme('arc');assert.equal(m.dialog.open,true);assert.equal(m.frames(),1);assert.equal(m.TH.view,'arc');
 assert.ok(m.dialog.children[0].src instanceof URL);assert.equal(m.dialog.children[0].src.hash,'#/s/c1');
 m.window.selectWardrobeTheme('oly');m.window.selectWardrobeTheme('sky');
 assert.equal(m.frames(),1);assert.deepEqual(m.applied,['oly','sky']);
 assert.equal(m.window.wardrobeArchive.themeChoices().filter(t=>t.active).map(t=>t.id).join(','),'sky');
 assert.equal(m.window.wardrobeArchive.themeChoices().length,6);
 m.window.selectWardrobeTheme('cherry');assert.equal(m.dialog.open,false);assert.equal(m.TH.view,'wardrobe');
 assert.deepEqual(m.restored,[{view:'cat',catId:'c1',charId:'h1'}]);assert.equal(new URL(m.location.href).searchParams.has('theme'),false);
});
