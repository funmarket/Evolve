import {test} from 'node:test';
import {generateKeyPairSync} from 'node:crypto';
import assert from 'node:assert/strict';
import {commitToDigest, evidenceDigest, makeOriginSigner, verifyCertificate} from '../apps/api/src/modules/lock/domain/originCertificate.ts';

const {privateKey,publicKey}=generateKeyPairSync('ed25519');
const {publicKey:untrusted}=generateKeyPairSync('ed25519');
const issuedAt='2026-12-03T03:00:00.000Z';
const certificateId='11111111-1111-4111-8111-111111111111';
const twoFiles=[Buffer.from([0,255,13,10]),Buffer.from([0,255,10])];

test('ORIGIN hashes exact bytes and salts the submitted fingerprint',()=>{
 const a=evidenceDigest(twoFiles[0]),b=evidenceDigest(twoFiles[1]);
 assert.equal(a,'e9489f37fb3051e9efa1dc916004d7274e7b63975e3209708947267f2393a9be');
 assert.notEqual(a,b);
 const salt='01'.repeat(32), different='02'.repeat(32);
 assert.notEqual(commitToDigest(a,salt),commitToDigest(a,different));
 assert.throws(()=>commitToDigest(a,'beef'));
 assert.throws(()=>commitToDigest('not-a-digest',salt));
});

test('downloadable receipt selectively discloses a commitment, not a source fingerprint or identity',()=>{
 const digest=evidenceDigest(twoFiles[0]), salt='8e'.repeat(32);
 const signer=makeOriginSigner(privateKey);
 const receipt=signer.issue({certificateId,version:1,issuedAt,mode:'explicit_fingerprint',commitment:commitToDigest(digest,salt)});
 assert.equal(verifyCertificate(receipt,publicKey),true);
 const serialized=JSON.stringify(receipt);
 assert.ok(!serialized.includes(digest)&&!serialized.includes(salt)&&!serialized.includes('projectId')&&!serialized.includes('accountId'));
 assert.equal(verifyCertificate({...receipt,version:2},publicKey),false);
 assert.equal(verifyCertificate({...receipt,issuedAt:'2026-12-02T03:00:00.000Z'},publicKey),false);
 assert.equal(verifyCertificate({...receipt,owner:'untrusted'},publicKey),false);
 assert.equal(verifyCertificate(receipt,untrusted),false);
});
