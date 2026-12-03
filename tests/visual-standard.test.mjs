import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {themeIds} from '../apps/web/src/preferences/palettes.ts';
import {normalize,resolvePalette} from '../apps/web/src/preferences/model.ts';
const get=path=>readFile(new URL('../apps/web/src/'+path,import.meta.url),'utf8');
test('the shared outline controls support focus, pressed and disabled states with reduced motion',async()=>{
 const css=await get('design/controlStyles.css');
 assert.match(css,/--control-hit-size:\s*44px/);
 assert.match(css,/--control-radius:\s*999px/);
 for(const state of [':focus-visible',':active:not(:disabled)',':disabled','prefers-reduced-motion']) assert.ok(css.includes(state),state);
 assert.match(css,/\.ui-pill\s*\{[^}]*var\(--control-hit-size\)/);
 assert.match(css,/\.ui-pill\s*\{[^}]*var\(--control-radius\)/);
});
test('Home and Cast inherit central card geometry while all original theme selections persist',async()=>{
 const css=await get('pages/daily.css');
 assert.match(css,/var\(--card-radius\)/);
 assert.match(css,/\.daily-banner::after/);
 assert.deepEqual(themeIds,['green','black','gold','indigo','ember','navy','harbor','jade','pillars','carbon','light']);
 for(const theme of themeIds.filter(x=>x!=='light')) {
  const p=normalize({mode:'dark',theme,locale:'ar'});
  assert.equal(resolvePalette(p,false),theme);
  assert.equal(resolvePalette({...p,mode:'light'},false),'light');
 }
});

test('filled action labels and glyphs maintain readable contrast across all palettes',async()=>{
 const css=await get('design/controlStyles.css');
 assert.match(css,/\.ui-pill--primary:not\(:disabled\) svg\s*\{color:var\(--on-accent\)/);
 function ratio(a,b){
  const luminance=channels=>channels.reduce((total,v,i)=>{
   const x=v/255;return total+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
  },0);
  const [lo,hi]=[luminance(a),luminance(b)].sort((x,y)=>x-y);
  return (hi+.05)/(lo+.05);
 }
 const rgb=h=>h.slice(1).match(/../g).map(v=>parseInt(v,16));
 for(const [name,p] of Object.entries((await import('../apps/web/src/preferences/palettes.ts')).palettes)){
  const ink=rgb(p[7]),accent=rgb(p[6]);
  for(const state of ['hover','active']){
   const expression=new RegExp('\\.ui-pill--primary:'+state+':not\\(:disabled\\)\\{background:color-mix\\(in srgb,var\\(--accent\\) ([0-9]+)%,var\\(--on-accent\\)\\)');
   const match=css.match(expression);assert.ok(match,state);
   const mix=Number(match[1])/100;
   const bg=accent.map((x,i)=>Math.round(x*mix+ink[i]*(1-mix)));
   assert.ok(ratio(bg,ink)>=4.5,name+': '+state);
  }
  assert.ok(ratio(accent,ink)>=4.5,name+': normal');
 }
});
