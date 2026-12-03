import {test} from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {preserveOriginal,processAvatar} from '../apps/api/src/modules/media/infrastructure/processing.ts';
import {avatarKey,mayReadAsset} from '../apps/api/src/modules/media/domain/policy.ts';

const a='11111111-1111-4111-8111-111111111111';
const b='22222222-2222-4222-8222-222222222222';
const id='33333333-3333-4333-8333-333333333333';
const asset={owner:a,visibility:'restricted',status:'ready'};
test('typed namespace rejects user filenames and traversal; publication still requires domain authorization',()=>{
 assert.equal(avatarKey(a,id,'card'),'passport-avatar/'+a+'/'+id+'/card.webp');
 assert.throws(()=>avatarKey(a,'../../secret','card'));
 assert.throws(()=>avatarKey(a,id,'original'));
 assert.equal(mayReadAsset(asset,a,true),true);
 assert.equal(mayReadAsset(asset,b,true),false);
 assert.equal(mayReadAsset(asset,null,true),false);
 assert.equal(mayReadAsset({...asset,visibility:'public'},null,false),false);
 assert.equal(mayReadAsset({...asset,visibility:'public'},null,true),true);
 assert.equal(mayReadAsset({...asset,visibility:'public',status:'retired'},null,true),false);
});
test('real decoder validates format/pixels and emits clean WebP variants',async()=>{
 const png=await sharp({create:{width:740,height:320,channels:3,background:'#128655'}}).png().toBuffer();
 const variants=await processAvatar(png,'image/png');
 assert.deepEqual(Object.keys(variants),['thumb','card']);
 for(const [label,bytes] of Object.entries(variants)){
   const m=await sharp(bytes).metadata();assert.equal(m.format,'webp');
   assert.ok(Math.max(m.width,m.height)<=(label==='thumb'?96:320));
   assert.equal(m.exif,undefined);
 }
 await assert.rejects(()=>processAvatar(png,'image/jpeg'));
 await assert.rejects(()=>processAvatar(Buffer.from('<svg/>'),'image/svg+xml'));
 await assert.rejects(()=>processAvatar(Buffer.from([137,80,78,71]),'image/png'));
 await assert.rejects(()=>processAvatar(Buffer.alloc(3*1024*1024+1),'image/png'));
 const huge=await sharp({create:{width:4096,height:4096,channels:3,background:'#000'}}).png().toBuffer();
 await assert.rejects(()=>processAvatar(huge,'image/png'));
});
test('future evidence adapter preserves exact original bytes separately, never a derivative',()=>{
 const supplied=Buffer.from([0,255,13,10]);
 const {bytes,sha256}=preserveOriginal(supplied);
 supplied[2]=10;
 assert.deepEqual(bytes,Buffer.from([0,255,13,10]));
 assert.equal(sha256,'e9489f37fb3051e9efa1dc916004d7274e7b63975e3209708947267f2393a9be');
});
