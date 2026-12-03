import {test} from 'node:test';
import assert from 'node:assert/strict';
import {primaryNavigation, notificationPath} from '../apps/web/src/shell/navigation.ts';
import {getGigsView, gigsHref} from '../apps/web/src/features/gigs/model.ts';
import {messages} from '../apps/web/src/localization/messages.ts';
test('primary navigation follows the five-item contract and keeps the bell separate',()=>{
 assert.deepEqual(primaryNavigation.map(x=>x.id),['home','explore','cast','gigs','inbox']);
 assert.equal(primaryNavigation[2].path,'/cast');
 assert.equal(primaryNavigation[3].path,'/gigs');
 assert.equal(notificationPath,'/notifications');
 assert.ok(primaryNavigation.every(x=>x.path!==notificationPath));
});
test('GigSwap work and talent views have safe, refreshable routes',()=>{
 assert.equal(getGigsView(null),'work');
 assert.equal(getGigsView('other'),'work');
 assert.equal(getGigsView('talent'),'talent');
 assert.equal(gigsHref('work'),'/gigs');
 assert.equal(gigsHref('talent'),'/gigs?view=talent');
});
test('the new surfaces have translated labels in every shipped locale',()=>{
 for(const labels of Object.values(messages)){
  for(const key of ['gigs','findWork','findTalent','notifications','workEmptyTitle','talentEmptyTitle','notificationsEmptyTitle']){
   assert.ok(labels[key]?.trim(),key);
  }
 }
});
