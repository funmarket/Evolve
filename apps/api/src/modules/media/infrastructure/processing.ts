import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {MAX_AVATAR_BYTES,type AvatarVariant} from '../domain/policy.ts';
const MIME=new Map([['image/jpeg','jpeg'],['image/png','png'],['image/webp','webp']]);
const LIMIT_PIXELS=8_000_000;

async function decodeImage(bytes:Uint8Array,contentType:string){
 if(bytes.length===0||bytes.length>MAX_AVATAR_BYTES||!MIME.has(contentType))throw new Error('Invalid avatar file');
 const source=sharp(bytes,{failOn:'warning',limitInputPixels:LIMIT_PIXELS,sequentialRead:true});
 const m=await source.metadata();
 if(m.format!==MIME.get(contentType)||!m.width||!m.height||m.width*m.height>LIMIT_PIXELS||(m.pages??1)!==1)
  throw new Error('Invalid profile image format or dimensions');
 return source;
}
export async function processAvatar(bytes:Uint8Array,contentType:string):Promise<Record<AvatarVariant,Uint8Array>>{
 const source=await decodeImage(bytes,contentType);
 // Re-encoding strips metadata. Auto-rotate first; never upscale small originals.
 const derivative=(edge:number)=>source.clone().rotate().resize(edge,edge,{fit:'inside',withoutEnlargement:true}).webp({quality:83}).toBuffer();
 const [thumb,card]=await Promise.all([derivative(96),derivative(320)]);
 return {thumb,card};
}
export async function processCover(bytes:Uint8Array,contentType:string):Promise<Record<AvatarVariant,Uint8Array>>{
 const source=await decodeImage(bytes,contentType);
 const derivative=(width:number)=>source.clone().rotate().resize(width,Math.round(width/3),
  {fit:'cover',position:'centre',withoutEnlargement:true}).webp({quality:80}).toBuffer();
 const [thumb,card]=await Promise.all([derivative(480),derivative(1200)]);
 if(thumb.length>512*1024||card.length>512*1024)throw new Error('Cover derivative exceeds limit');
 return {thumb,card};
}
export function preserveOriginal(input:Uint8Array){
 const bytes=Buffer.from(input);
 return {bytes,sha256:createHash('sha256').update(bytes).digest('hex')};
}
