import {Readable} from 'node:stream';
import {DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client} from '@aws-sdk/client-s3';
import type {MediaStorage} from '../application/storage.ts';
const TIMEOUT=10_000;
type R2Config={accountId:string;bucket:string;accessKeyId:string;secretAccessKey:string};

// Only a canonical R2 host and typed profile image keys can reach this adapter.
export function makeR2Storage(config:R2Config):MediaStorage{
 if(!/^[0-9a-f]{32}$/.test(config.accountId)||!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(config.bucket)||
   !config.accessKeyId||!config.secretAccessKey)throw new TypeError('Invalid R2 configuration');
 const s3=new S3Client({
  region:'auto',endpoint:`https://${config.accountId}.r2.cloudflarestorage.com`,
  credentials:{accessKeyId:config.accessKeyId,secretAccessKey:config.secretAccessKey},
  requestChecksumCalculation:'WHEN_REQUIRED',responseChecksumValidation:'WHEN_REQUIRED',maxAttempts:1,
 });
 const key=(Key:string)=>{
  if(!/^passport-(?:avatar|cover)\/[0-9a-f-]{36}\/[0-9a-f-]{36}\/(thumb|card)\.webp$/.test(Key))throw new TypeError('Invalid storage object key');
  return {Bucket:config.bucket,Key};
 };
 const options=()=>({abortSignal:AbortSignal.timeout(TIMEOUT)});
 return {
  async put(name,data,type){
   await s3.send(new PutObjectCommand({...key(name),Body:data,ContentType:type,CacheControl:'private, no-store'}),options());
  },
  async get(name,max){
   try{
    const r=await s3.send(new GetObjectCommand(key(name)),options());
    const stream=r.Body;
    if(!(stream instanceof Readable))throw new Error('Expected Node R2 response stream');
    if(typeof r.ContentLength!=='number'||r.ContentLength>max||r.ContentLength<1){
     stream.destroy();throw new Error('Invalid R2 object size');
    }
    let size=0;const parts:Buffer[]=[];
    for await(const raw of stream){
      const block=Buffer.isBuffer(raw)?raw:Buffer.from(raw);
      size+=block.length;
      if(size>max){stream.destroy();throw new Error('R2 body too large');}
      parts.push(block);
    }
    if(size!==r.ContentLength)throw new Error('R2 object byte length mismatch');
    return Buffer.concat(parts,size);
   }catch(e){
    if(e instanceof Error&&['NoSuchKey','NotFound'].includes(e.name))return null;
    throw e;
   }
  },
  async remove(name){await s3.send(new DeleteObjectCommand(key(name)),options());},
 };
}
