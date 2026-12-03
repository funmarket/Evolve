import {test} from 'node:test';
import assert from 'node:assert/strict';
import {safeDraftReturn} from '../apps/web/src/auth/returnPath.ts';

test('email return navigation is limited to the explicitly authorized app destinations',()=>{
 assert.equal(safeDraftReturn('/'),'/');
 assert.equal(safeDraftReturn('/posts/11111111-1111-4111-8111-111111111111'),'/posts/11111111-1111-4111-8111-111111111111');
 assert.equal(safeDraftReturn('/notifications'),'/notifications');
 assert.equal(safeDraftReturn('/worlds'),'/worlds');
 assert.equal(safeDraftReturn('/worlds/11111111-1111-4111-8111-111111111111'),'/worlds/11111111-1111-4111-8111-111111111111');
 assert.equal(safeDraftReturn('/messages'),'/messages');
 assert.equal(safeDraftReturn('/messages/11111111-1111-4111-8111-111111111111'),'/messages/11111111-1111-4111-8111-111111111111');
 assert.equal(safeDraftReturn('/profile'),'/profile');
 assert.equal(safeDraftReturn('/drafts/new'),'/drafts/new');
 assert.equal(safeDraftReturn('/drafts/11111111-1111-4111-8111-111111111111'),'/drafts/11111111-1111-4111-8111-111111111111');
 for (const path of ['https://wrong.test/drafts','//wrong.test/drafts','/drafts%2f..','/drafts/new?redirect=bad','/admin','/drafts/unknown','/notifications?next=bad','/worlds/unknown','/worlds?continue=bad','/messages/unknown','/messages?continue=bad','/posts/unknown','/posts/11111111-1111-4111-8111-111111111111?next=x']) {
  assert.equal(safeDraftReturn(path),'/drafts');
 }
});
