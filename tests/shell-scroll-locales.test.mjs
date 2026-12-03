import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nextNavVisibility} from '../apps/web/src/shell/scrollVisibility.ts';
import {locales} from '../apps/web/src/localization/locales.ts';
import {messages} from '../apps/web/src/localization/messages.ts';
import {direction,normalize} from '../apps/web/src/preferences/model.ts';
test('nav hides after downward travel and reveals after upward travel without jitter',()=>{
 let s={hidden:false,anchor:0};
 for(const position of [12,32,64]) s=nextNavVisibility(s,position);
 assert.equal(s.hidden,true);
 s=nextNavVisibility(s,160);
 s=nextNavVisibility(s,158);
 assert.equal(s.hidden,true);
 s=nextNavVisibility(s,146);
 assert.equal(s.hidden,false);
 s=nextNavVisibility(s,10);
 assert.deepEqual(s,{hidden:false,anchor:10});
});
test('all ten locales persist and translate every UI string',()=>{
 const codes=['en','fr','ar','ja','es','ru','pt','zh-Hans','de','fa'];
 assert.deepEqual(Object.keys(locales),codes);
 for(const code of codes){
  assert.equal(normalize({locale:code}).locale,code);
  assert.deepEqual(Object.keys(messages[code]).sort(),Object.keys(messages.en).sort());
  assert.ok(Object.values(messages[code]).every(x=>x.trim().length));
 }
});
test('Arabic and Persian only mirror content',()=>{
 for(const lang of ['ar','fa']) assert.deepEqual(direction(lang),{shell:'ltr',content:'rtl'});
 for(const lang of ['en','ja','es','ru','pt','zh-Hans','de']) assert.deepEqual(direction(lang),{shell:'ltr',content:'ltr'});
});
