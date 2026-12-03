import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize, resolvePalette, direction } from '../apps/web/src/preferences/model.ts';
import { palettes, themeIds } from '../apps/web/src/preferences/palettes.ts';
import { messages } from '../apps/web/src/localization/messages.ts';
test('all eleven themes are distinct and language dictionaries have all labels', () => {
 const keys=Object.keys(messages.en).sort();
 assert.equal(new Set(themeIds).size, 11);
 for (const lang of ['fr','ar'])assert.deepEqual(Object.keys(messages[lang]).sort(),keys);
});
test('invalid persisted preferences are rejected', () => {
 assert.deepEqual(normalize({mode:'invalid',theme:'light',locale:'xx'}),{mode:'system',theme:'green',locale:'en'});
});
test('light mode preserves the separately selected dark palette', () => {
 const p=normalize({mode:'light',theme:'navy',locale:'ar'});
 assert.equal(resolvePalette(p,true),'light');
 assert.equal(resolvePalette({...p,mode:'dark'},false),'navy');
 assert.equal(resolvePalette({...p,mode:'system'},false),'light');
 assert.equal(resolvePalette({...p,mode:'system'},true),'navy');
});
test('Arabic only flips page content', () => {
 assert.deepEqual(direction('ar'),{shell:'ltr',content:'rtl'});
 assert.deepEqual(direction('fr'),{shell:'ltr',content:'ltr'});
});

test('Black & White stays grayscale and Dark Gold is restored after Light mode', () => {
 for (const hex of palettes.black) {
  const [r,g,b] = hex.slice(1).match(/../g);
  assert.equal(r,g);
  assert.equal(g,b);
 }
 const saved = normalize({mode:'light',theme:'gold',locale:'en'});
 assert.equal(saved.theme,'gold');
 assert.equal(resolvePalette(saved,true),'light');
 assert.equal(resolvePalette({...saved,mode:'dark'},false),'gold');
});
test('New dark palettes have readable text and primary actions', () => {
 const luminance = hex => hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255)
  .map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4)
  .reduce((total,x,i)=>total+x*[0.2126,0.7152,0.0722][i],0);
 const contrast = (a,b) => {
  const values=[luminance(a),luminance(b)].sort((x,y)=>x-y);
  return (values[1]+0.05)/(values[0]+0.05);
 };
 for (const theme of ['gold','indigo','ember']) {
  assert.equal(normalize({mode:'dark',theme}).theme,theme);
  const [bg,surface,raised,,fg,muted,accent,onAccent] = palettes[theme];
  for (const layer of [bg,surface,raised]) {
   assert.ok(contrast(fg,layer)>=4.5,theme);
   assert.ok(contrast(muted,layer)>=4.5,theme);
   assert.ok(contrast(accent,layer)>=4.5,theme);
  }
  assert.ok(contrast(onAccent,accent)>=4.5,theme);
 }
});
