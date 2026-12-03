import type {ResolveVerifiedActor} from '../../identity/verifiedActor.ts';
import type {LinkCursor,LinkService} from '../application/link.ts';

const base='/api/v1/link';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const timestamp=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff'};
const ok=(data:unknown,status=200)=>Response.json({data},{status,headers});
const fail=(code:string,status:number)=>Response.json({error:{code}},{status,headers});
const absent=()=>fail('not_found',404);
const invalid=()=>fail('invalid_input',400);
const limit=25;

async function json(req:Request,keys:string[]):Promise<Record<string,unknown>|null>{
 if(req.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()!=='application/json'||!req.body)return null;
 const reader=req.body.getReader(),buffer=new Uint8Array(8192);let size=0;
 try{
  for(;;){
   const chunk=await reader.read();if(chunk.done)break;
   if(size+chunk.value.length>buffer.length){void reader.cancel().catch(()=>{});return null;}
   buffer.set(chunk.value,size);size+=chunk.value.length;
  }
  const value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,size)));
  return value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k))?value:null;
 }catch{return null;}finally{reader.releaseLock();}
}
function cursor(url:URL):LinkCursor|null|false{
 const pairs=[...url.searchParams];if(!pairs.length)return null;
 if(pairs.length!==1||pairs[0]?.[0]!=='cursor')return false;
 const [time,id,extra]=pairs[0][1].split('~');
 if(!time||!id||extra!==undefined||!timestamp.test(time)||!uuid.test(id))return false;
 const instant=new Date(time);
 return Number.isFinite(instant.getTime())&&instant.toISOString()===time?{time,id:id.toLowerCase()}:false;
}
function normalize(item:Record<string,unknown>){
 return {...item,...Object.fromEntries(['createdAt','updatedAt'].flatMap(key=>typeof item[key]==='string'?[[key,new Date(item[key]).toISOString()]]:[]))};
}
function readResult(value:unknown){
 return value&&typeof value==='object'&&!Array.isArray(value)?ok(normalize(value as Record<string,unknown>)):absent();
}
function writeResult(value:unknown,status=200){
 if(!value||typeof value!=='object')return absent();
 if('conflict' in value)return fail('message_retry_conflict',409);
 if('limit' in value)return fail('rate_limited',429);
 return ok(normalize(value as Record<string,unknown>),status);
}
function page(raw:unknown,key:'createdAt'|'updatedAt'){
 if(!Array.isArray(raw))return absent();
 const items=raw.slice(0,limit).map(normalize);
 const last=items.at(-1);
 return ok({items,nextCursor:raw.length>limit&&last?`${last[key]}~${last.id}`:null});
}
function message(value:string){
 const text=value.replace(/\r\n?/g,'\n').trim();
 return text&&[...text].length<=2000&&!/[\x00-\x08\x0B-\x1F\x7F-\x9F\uD800-\uDFFF]/u.test(text)?text:null;
}

export function makeLinkHandler(repo:LinkService|null,resolve:ResolveVerifiedActor){
 return async(req:Request)=>{
  const url=new URL(req.url);
  if(!url.pathname.startsWith(base+'/'))return absent();
  const [part,id,action,extra]=url.pathname.slice(base.length+1).split('/');
  try{
   const actor=await resolve(req);
   if(!actor)return fail('authentication_required',401);
   if(!repo)return fail('link_unavailable',503);
   const a=actor.accountId,m=req.method;
   if(part==='reference'&&id===undefined&&!url.search){
    if(m==='GET')return readResult(await repo.read(a,'reference'));
    if(!req.body&&(m==='POST'||m==='DELETE'))return writeResult(await repo.write(a,m==='POST'?'reference':'revoke_reference'));
   }
   if(part==='blocks'&&id===undefined&&m==='GET'){
    const c=cursor(url);return c===false?invalid():page(await repo.read(a,'blocks',undefined,c),'createdAt');
   }
   if(part!=='threads'||extra!==undefined)return absent();
   if(id===undefined){
    if(m==='GET'){
     const c=cursor(url);return c===false?invalid():page(await repo.read(a,'list',undefined,c),'updatedAt');
    }
    if(m==='POST'&&!url.search){
     const row=await json(req,['reference']);
     return typeof row?.reference==='string'&&uuid.test(row.reference)?writeResult(await repo.write(a,'request',row.reference.toLowerCase()),201):invalid();
    }
    return absent();
   }
   if(!uuid.test(id))return absent();
   const key=id.toLowerCase();
   if(m==='GET'&&action===undefined&&!url.search){
    return readResult(await repo.read(a,'thread',key));
   }
   if(action==='messages'&&m==='GET'){
    const c=cursor(url);return c===false?invalid():page(await repo.read(a,'messages',key,c),'createdAt');
   }
   if(m!=='POST'||url.search)return absent();
   if((action==='block'||action==='unblock')&&!req.body)return writeResult(await repo.write(a,action,key));
   if(action==='decision'){
    const row=await json(req,['accept']);
    return typeof row?.accept==='boolean'?writeResult(await repo.write(a,'decision',key,{accept:row.accept})):invalid();
   }
   if(action==='messages'){
    const row=await json(req,['body','nonce']);
    const body=typeof row?.body==='string'?message(row.body):null;
    return body&&typeof row?.nonce==='string'&&uuid.test(row.nonce)
     ?writeResult(await repo.write(a,'send',key,{body,nonce:row.nonce.toLowerCase()}),201):invalid();
   }
   return absent();
  }catch{return fail('internal_error',500);}
 };
}
