import {createHash,createPublicKey,sign,verify,type KeyObject} from 'node:crypto';

export type EvidenceMode='exact_bytes'|'explicit_fingerprint';
export type OriginClaims=Readonly<{
  certificateId:string;
  version:number;
  issuedAt:string;
  mode:EvidenceMode;
  commitment:string;
}>;
export type OriginCertificate=Readonly<OriginClaims & {
  format:'evolve.origin.receipt.v1';
  keyId:string;
  signature:string;
}>;

const format='evolve.origin.receipt.v1';
const hex32=/^[0-9a-f]{64}$/;
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const iso=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const claimKeys=['certificateId','version','issuedAt','mode','commitment'] as const;
const receiptKeys=[...claimKeys,'format','keyId','signature'];

export function evidenceDigest(bytes:Uint8Array):string {
  return createHash('sha256').update(bytes).digest('hex');
}

export function commitToDigest(digest:string,salt:string):string {
  if(!hex32.test(digest)||!hex32.test(salt)) throw new TypeError('Expected 32-byte lowercase hex inputs');
  return createHash('sha256').update('EVOLVE-ORIGIN-COMMITMENT-V1\0')
    .update(Buffer.from(salt,'hex')).update(Buffer.from(digest,'hex')).digest('hex');
}

function isClaims(value:unknown):value is OriginClaims {
  if(!value || typeof value!=='object')return false;
  const x=value as Record<string,unknown>;
  return typeof x.certificateId==='string' && uuid.test(x.certificateId) &&
    typeof x.version==='number' && Number.isSafeInteger(x.version) && x.version>0 &&
    typeof x.issuedAt==='string' && iso.test(x.issuedAt) && Number.isFinite(Date.parse(x.issuedAt)) &&
    new Date(x.issuedAt).toISOString()===x.issuedAt &&
    (x.mode==='exact_bytes'||x.mode==='explicit_fingerprint') &&
    typeof x.commitment==='string' && hex32.test(x.commitment);
}

function signingBytes(claims:OriginClaims,keyId:string):Buffer {
  return Buffer.from(JSON.stringify([format,keyId,...claimKeys.map(k=>claims[k])]),'utf8');
}

function publicKeyId(publicKey:KeyObject):string {
  return evidenceDigest(publicKey.export({type:'spki',format:'der'}));
}

export function makeOriginSigner(privateKey:KeyObject) {
  if(privateKey.type!=='private'||privateKey.asymmetricKeyType!=='ed25519')throw new TypeError('ORIGIN requires an Ed25519 private key');
  const publicKey=createPublicKey(privateKey);
  const keyId=publicKeyId(publicKey);
  return {
    keyId,
    publicKey,
    issue(claims:OriginClaims):OriginCertificate {
      if(!isClaims(claims)||Object.keys(claims).length!==claimKeys.length||
         !Object.keys(claims).every(key=>claimKeys.some(k=>k===key))) throw new TypeError('Invalid ORIGIN claims');
      const {certificateId,version,issuedAt,mode,commitment}=claims;
      const signature=sign(null,signingBytes(claims,keyId),privateKey).toString('base64url');
      return {format,keyId,certificateId,version,issuedAt,mode,commitment,signature};
    },
  };
}

// The supplied key must come from a trusted registry. Do not trust a key embedded in an untrusted receipt.
export function verifyCertificate(receipt:unknown,publicKey:KeyObject):boolean {
  if(!isClaims(receipt)||Object.keys(receipt).length!==receiptKeys.length||
     !Object.keys(receipt).every(key=>receiptKeys.some(k=>k===key))||
     publicKey.type!=='public'||publicKey.asymmetricKeyType!=='ed25519')return false;
  const r=receipt as OriginCertificate;
  if(r.format!==format||r.keyId!==publicKeyId(publicKey)||
     typeof r.signature!=='string'||!/^[-_A-Za-z0-9]{86}$/.test(r.signature))return false;
  const signature=Buffer.from(r.signature,'base64url');
  return signature.toString('base64url')===r.signature && verify(null,signingBytes(r,r.keyId),publicKey,signature);
}
