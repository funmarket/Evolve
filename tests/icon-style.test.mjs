import {test} from 'node:test';
import assert from 'node:assert/strict';
import { iconTones, getIconInk } from '../apps/web/src/design/iconTones.ts';
import { palettes } from '../apps/web/src/preferences/palettes.ts';
import {normalize,resolvePalette} from '../apps/web/src/preferences/model.ts';
import {primaryNavigation} from '../apps/web/src/shell/navigation.ts';

function lum(hex){
 return hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255)
 .map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
 .reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
}
function ratio(a,b){
 const [lo,hi]=[lum(a),lum(b)].sort((x,y)=>x-y);
 return (hi+.05)/(lo+.05);
}
test('each primary action has a distinct icon tone, independent of dark palette',()=>{
 const colors=primaryNavigation.map(x=>getIconInk(x.tone,'dark'));
 assert.equal(new Set(colors).size,5);
 assert.equal(primaryNavigation.find(x=>x.id==='create').tone,'violet');
});
test('icon tones retain at least 3:1 contrast on theme surfaces',()=>{
 for(const [theme,colors] of Object.entries(palettes)){
  const scheme=theme==='light'?'light':'dark';
  for (const [tone, inks] of Object.entries(iconTones)){
   for(const bg of colors.slice(0,3)){
    assert.ok(ratio(inks[scheme],bg)>=3,theme+': '+tone);
   }
  }
 }
});
test('both new reference themes are separate persistent dark palettes',()=>{
 for(const theme of ['pillars','carbon']){
  const p=normalize({mode:'dark',theme,locale:'en'});
  assert.equal(resolvePalette(p,false),theme);
  assert.ok(ratio(palettes[theme][4],palettes[theme][1])>=4.5);
 }
 assert.equal(palettes.carbon[0],'#000000');
 assert.notDeepEqual(palettes.carbon,palettes.black);
});
test('legacy palette choices migrate without changing the selected look',()=>{
 const replacements={discord:'indigo',claude:'ember',telegram:'harbor',whatsapp:'jade',workspace:'carbon'};
 for(const [oldId,newId] of Object.entries(replacements)){
  const p=normalize({mode:'dark',theme:oldId,locale:'en'});
  assert.equal(p.theme,newId);
  assert.equal(resolvePalette(p,true),newId);
  assert.equal(normalize(p).theme,newId);
 }
});
