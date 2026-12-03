import type {ResolveVerifiedActor} from '../../identity/verifiedActor.ts';
import type {AvatarMedia} from '../application/avatarMedia.ts';
import {AVATAR_VARIANTS,MAX_AVATAR_BYTES} from '../domain/policy.ts';

const avatarPath='/api/v1/passport/avatar';
const baseHeaders={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const data=(data:unknown,status=200)=>Response.json({data},{status,headers:baseHeaders});
const fail=(status:number,code:string)=>Response.json({error:{code}},{status,headers:baseHeaders});

async function boundedBody(request:Request){
 if(!request.body)return null;
 const reader=request.body.getReader(),chunks:Uint8Array[]=[];let count=0;
 try{
  for(;;){
   const result=await reader.read();
   if(result.done)break;
   count+=result.value.byteLength;
   if(count>MAX_AVATAR_BYTES){void reader.cancel().catch(()=>undefined);return null;}
   chunks.push(result.value);
  }
  return Buffer.concat(chunks,count);
 }finally{reader.releaseLock();}
}

export function makeAvatarHandler(media:AvatarMedia|null,resolve:ResolveVerifiedActor){
 return async(request:Request)=>{
  const url=new URL(request.url);
  if(url.pathname!==avatarPath&&url.pathname!==avatarPath+'/status')return fail(404,'not_found');
  try{
   const actor=await resolve(request);
   if(!actor)return fail(401,'authentication_required');
   if(url.pathname.endsWith('/status')&&request.method==='GET'&&!url.search)
    return data({enabled:Boolean(media),hasAvatar:media?await media.exists(actor.accountId):false});
   if(!media)return fail(503,'media_requires_verified_provider');
   if(request.method==='GET'&&url.pathname===avatarPath){
    const value=url.searchParams.get('variant')??'card';
    const variant=AVATAR_VARIANTS.find(x=>x===value);
    if(!variant||[...url.searchParams.keys()].some(x=>x!=='variant')||url.searchParams.getAll('variant').length>1)return fail(400,'invalid_variant');
    const image=await media.read(actor.accountId,variant);
    if(!image)return fail(404,'not_found');
    return new Response(new Uint8Array(image),{headers:{...baseHeaders,'Content-Type':'image/webp','Cross-Origin-Resource-Policy':'same-site'}});
   }
   if(url.pathname!==avatarPath||url.search)return fail(404,'not_found');
   if(request.method==='DELETE')return data({removed:await media.remove(actor.accountId)});
   if(request.method!=='POST')return fail(405,'method_not_allowed');
   const type=request.headers.get('Content-Type')??'';
   if(!['image/jpeg','image/png','image/webp'].includes(type))return fail(415,'unsupported_media_type');
   const bytes=await boundedBody(request);
   if(!bytes)return fail(413,'body_too_large_or_empty');
   const result=await media.replace(actor.accountId,bytes,type);
   if(result.kind==='missing')return fail(404,'passport_profile_required');
   if(result.kind==='invalid')return fail(422,'invalid_image');
   if(result.kind==='unavailable')return fail(503,'media_unavailable');
   return data({saved:true},201);
  }catch{return fail(500,'internal_error');}
 };
}
