const {test}=require('node:test');
const assert=require('node:assert/strict');
const {parse,patch}=require('../wardrobe-import.js');
const cases=[
 ['NovelAI only','**NovelAI Prompt:**\nblack dress, lace, ribbons',[{naiPrompt:'black dress, lace, ribbons',desc:''}]],
 ['English artistic only','**Artistic Description:**\nMain color: black\nDress: long skirt',[{desc:'Main color: black\nDress: long skirt',naiPrompt:''}]],
 ['English inline','**Artistic Description**: Black silk.\n**NovelAI Prompt**: black dress, lace',[{desc:'Black silk.',naiPrompt:'black dress, lace'}]],
 ['English header variant','### Artistic Outfit Description (English)\nDark satin dress.',[{desc:'Dark satin dress.'}]],
 ['Raw tags','black dress, lace, white ribbons',[{naiPrompt:'black dress, lace, white ribbons'}]],
 ['Short raw text with explicit mode','black dress',[{naiPrompt:'black dress'}],'nai'],
 ['Raw descriptions with explicit mode','Silk dress with a narrow waist.',[{desc:'Silk dress with a narrow waist.'}],'desc'],
 ['Raw separate prompts','black dress, lace, ribbons\n---\nred dress, velvet, heels',[{naiPrompt:'black dress, lace, ribbons'},{naiPrompt:'red dress, velvet, heels'}]],
 ['Raw fenced prompts','\x60\x60\x60\nblack dress, lace, ribbons\n\x60\x60\x60\n\x60\x60\x60\nred dress, velvet, heels\n\x60\x60\x60',[{naiPrompt:'black dress, lace, ribbons'},{naiPrompt:'red dress, velvet, heels'}]],
 ['Two named outfits','### 1. Lily\nArtistic Description:\nSilk\nNovelAI Prompt:\n\x60\x60\x60text\nwhite dress, lace, silk\n\x60\x60\x60\n### 2. Rose\nNovelAI Prompt: red dress, velvet, rose',[{name:'Lily',desc:'Silk',naiPrompt:'white dress, lace, silk'},{name:'Rose',desc:'',naiPrompt:'red dress, velvet, rose'}]],
 ['Repeated NAI labels','NovelAI Prompt: a, b, c\nNovelAI Prompt: d, e, f',[{naiPrompt:'a, b, c'},{naiPrompt:'d, e, f'}]],
 ['Structured description without heading','Main color: blue, white, grey\nDress: long silk dress',[{desc:'Main color: blue, white, grey\nDress: long silk dress'}]],
 ['Prompt syntax remains intact','NovelAI Prompt: 1.3::black dress::, __lace__, ribbons',[{naiPrompt:'1.3::black dress::, __lace__, ribbons'}]],
 ['Russian mixed','Художественное описание: Платье.\nПромпт для NovelAI: black dress',[{desc:'Платье.',naiPrompt:'black dress'}]],
 ['Reverse order','NovelAI Prompt: black dress\nArtistic Description: Silk',[{desc:'Silk',naiPrompt:'black dress'}]],
 ['Empty optional field','Artistic Description:\nNovelAI Prompt: black dress',[{desc:'',naiPrompt:'black dress'}]]
];
for(const [name,raw,expected,mode] of cases)test(name,()=>{
 const rows=parse(raw,mode);assert.equal(rows.length,expected.length);
 for(const [i,row] of rows.entries()){assert.equal(row.error,'');for(const [key,value] of Object.entries(expected[i]))assert.equal(row[key],value)}
});
test('existing description is preserved during prompt-only import',()=>{
 const original={name:'Lily',desc:'Original',naiPrompt:'old'};
 const result={...original,...patch(parse('NovelAI Prompt: new')[0])};
 assert.deepEqual(result,{name:'Lily',desc:'Original',naiPrompt:'new'});
});
test('existing prompt is preserved during description-only import',()=>{
 const original={name:'Lily',desc:'Old',naiPrompt:'original'};
 const result={...original,...patch(parse('Artistic Description: New')[0])};
 assert.deepEqual(result,{name:'Lily',desc:'New',naiPrompt:'original'});
});
