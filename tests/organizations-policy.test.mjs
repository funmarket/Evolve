import {test} from 'node:test';
import assert from 'node:assert/strict';
import {companyCapabilities,decideRepresentativeTransition} from '../apps/api/src/modules/organizations/domain/organizationPolicy.ts';
const owner='11111111-1111-4111-8111-111111111111';
const recipient='22222222-2222-4222-8222-222222222222';
const outsider='33333333-3333-4333-8333-333333333333';
const invitation={owner,recipient,state:'pending'};
test('The private company and delegated representation do not imply verification or publication',()=>{
 assert.deepEqual(companyCapabilities({role:'owner',state:'active'}),{readPrivate:true,editPrivate:true,manageRepresentatives:true});
 assert.deepEqual(companyCapabilities({role:'representative',state:'active'}),{readPrivate:true,editPrivate:false,manageRepresentatives:false});
 for(const membership of [null,{role:'owner',state:'revoked'},{role:'representative',state:'pending'},{role:'platform-admin',state:'active'}]){
  assert.deepEqual(companyCapabilities(membership),{readPrivate:false,editPrivate:false,manageRepresentatives:false});
 }
});
test('Only the named recipient can consent; owners can revoke without impersonating consent',()=>{
 assert.equal(decideRepresentativeTransition(invitation,recipient,'accept'),'active');
 assert.equal(decideRepresentativeTransition(invitation,recipient,'decline'),'declined');
 assert.equal(decideRepresentativeTransition(invitation,owner,'revoke'),'revoked');
 assert.equal(decideRepresentativeTransition({...invitation,state:'active'},owner,'revoke'),'revoked');
 assert.equal(decideRepresentativeTransition(invitation,owner,'accept'),null);
 assert.equal(decideRepresentativeTransition(invitation,outsider,'accept'),null);
 assert.equal(decideRepresentativeTransition(invitation,recipient,'revoke'),null);
 assert.equal(decideRepresentativeTransition({...invitation,state:'revoked'},recipient,'accept'),null);
 assert.equal(decideRepresentativeTransition({...invitation,recipient:owner},owner,'accept'),null);
});

test('Organizations copy is complete across the existing product locales',async()=>{
 const {organizationCopy}=await import('../apps/web/src/features/organizations/copy.ts');
 const {locales}=await import('../apps/web/src/localization/locales.ts');
 const keys=Object.keys(organizationCopy('en'));
 for(const locale of Object.keys(locales)){
  const copy=organizationCopy(locale);
  assert.deepEqual(Object.keys(copy),keys);
  assert.ok(Object.values(copy).every(x=>typeof x==='string'&&x.trim()),locale);
 }
});
