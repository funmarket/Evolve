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
