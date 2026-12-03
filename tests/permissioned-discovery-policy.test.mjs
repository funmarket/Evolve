import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readTeaserConsent,mayReadTeaser,projectTeaser} from '../apps/api/src/modules/discovery/domain/teasers.ts';

const fields={title:'Accessible studio tooling',summary:'A toolkit to improve mobile workflows.',category:'software',stage:'prototype',consent:true};
const live={listing:'active',project:'draft',creator:'active',organization:'active',membership:'active',consent:'current'};
test('teaser consent accepts only deliberately entered safe projection fields',()=>{
 assert.deepEqual(readTeaserConsent(fields),fields);
 for(const invalid of [{...fields,consent:false},{...fields,privateNotes:'not a projection'},{...fields,originFingerprint:'bad'},{...fields,stage:'unknown'},{...fields,title:'  '}]) {
  assert.equal(readTeaserConsent(invalid),null);
 }
});
test('discovery reads require live named membership and current explicit audience consent',()=>{
 assert.equal(mayReadTeaser(live),true);
 for(const [field,value] of [['listing','withdrawn'],['project','closed'],['project','archived'],['creator','suspended'],['organization','inactive'],['membership','pending'],['membership','revoked'],['consent','none']]) {
  assert.equal(mayReadTeaser({...live,[field]:value}),false,field);
 }
});
test('reviewer data cannot leak project, account, grant, evidence or unrelated content',()=>{
 const row={...fields,id:'teaser-ref',projectId:'private-project',accountId:'private-user',fingerprint:'private-proof',objectKey:'private-file',credit:'private-credit'};
 assert.deepEqual(projectTeaser(row),{id:'teaser-ref',title:fields.title,summary:fields.summary,category:'software',stage:'prototype'});
});

test('Discovery consent UI has labels in all baseline locales',async()=>{
 const {discoveryCopy}=await import('../apps/web/src/features/discovery/copy.ts');
 const {locales}=await import('../apps/web/src/localization/locales.ts');
 const keys=Object.keys(discoveryCopy('en'));
 for(const locale of Object.keys(locales)){
  const copy=discoveryCopy(locale);
  assert.deepEqual(Object.keys(copy),keys);
  assert.ok(Object.values(copy).every(x=>typeof x==='string'&&x.trim()),locale);
 }
});
