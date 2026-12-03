import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {MAX_AVATAR_BYTES,type AvatarVariant} from '../domain/policy.ts';
const MIME=new Map([['image/jpeg','jpeg'],['image/png','png'],['image/webp','webp']]);
const LIMIT_PIXELS=8_000_000;

export async function processAvatar(bytes:Uint8Array,contentType:string):Promise<Record<AvatarVariant,Uint8Array>>{
 if(bytes.length===0||bytes.length>MAX_AVATAR_BYTES||!MIME.has(contentType))throw new Error('Invalid avatar file');
 const source=sharp(bytes,{failOn:'warning',limitInputPixels:LIMIT_PIXELS,sequentialRead:true});
 const m=await source.metadata();
 if(m.format!==MIME.get(contentType)||!m.width||!m.height||m.width*m.height>LIMIT_PIXELS||(m.pages??1)!==1)
  throw new Error('Invalid avatar image format or dimensions');
 // Re-encoding strips metadata. Auto-rotate first; never upscale small originals.
 const derivative=(edge:number)=>source.clone().rotate().resize(edge,edge,{fit:'inside',withoutEnlargement:true}).webp({quality:83}).toBuffer();
 const [thumb,card]=await Promise.all([derivative(96),derivative(320)]);
 return {thumb,card};
}
export function preserveOriginal(input:Uint8Array){
 const bytes=Buffer.from(input);
 return {bytes,sha256:createHash('sha256').update(bytes).digest('hex')};
}
