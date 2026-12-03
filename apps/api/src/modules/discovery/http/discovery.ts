import type {ResolveVerifiedActor} from '../../identity/verifiedActor.ts';
import type {PermissionedDiscovery} from '../application/discovery.ts';
import {readTeaserConsent,categoryFilter} from '../domain/teasers.ts';

const base='/api/v1/discovery',uuid=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff'};
const ok=(data:unknown,status=200)=>Response.json({data},{headers,status});
const err=(error:string,status:number)=>Response.json({error:{code:error}},{headers,status});
async function consentBody(req:Request){
 if(!req.body||req.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()!=='application/json')return null;
 const r=req.body.getReader(),buffer=new Uint8Array(4096);let offset=0;
 try{
  for(;;){const block=await r.read();if(block.done)break;if(offset+block.value.length>buffer.length){void r.cancel().catch(()=>{});return null;}
   buffer.set(block.value,offset);offset+=block.value.length;}
  const raw:unknown=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,offset)));
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
  const {projectId,organizationId,...text}=raw as Record<string,unknown>;
  if(typeof projectId!=='string'||!uuid.test(projectId)||typeof organizationId!=='string'||!uuid.test(organizationId))return null;
  const safe=readTeaserConsent(text);
  return safe?{projectId:projectId.toLowerCase(),organizationId:organizationId.toLowerCase(),safe}:null;
 }catch{return null;}finally{r.releaseLock();}
}
export function makeDiscoveryHandler(repo:PermissionedDiscovery|null,resolve:ResolveVerifiedActor){
 return async(req:Request)=>{
  const url=new URL(req.url),n=url.pathname,m=req.method;
  if(!n.startsWith(base+'/'))return err('not_found',404);
  try{
   const actor=await resolve(req);if(!actor)return err('authentication_required',401);
   if(!repo)return err('discovery_unavailable',503);
   const a=actor.accountId;
   if(n===base+'/review'&&m==='GET'){
    const q=url.searchParams,org=q.get('organization'),raw=q.get('category');
    if([...q.keys()].some(k=>k!=='organization'&&k!=='category')||q.getAll('organization').length!==1||
      q.getAll('category').length>1||!org||!uuid.test(org)||(raw!==null&&!categoryFilter(raw)))return err('invalid_query',400);
    return ok(await repo.review(a,org.toLowerCase(),raw===null?null:categoryFilter(raw)));
   }
   if(url.search)return err('invalid_query',400);
   if(n===base+'/mine'&&m==='GET')return ok(await repo.own(a));
   if(n===base+'/teasers'&&m==='POST'){
    const body=await consentBody(req);if(!body)return err('invalid_input',400);
    const row=await repo.consent(a,body.projectId,body.organizationId,body.safe);
    return row?ok(row,201):err('not_found',404);
   }
   const id=n.startsWith(base+'/teasers/')?n.slice(base.length+9):null;
   if(id&&uuid.test(id)&&m==='DELETE')return await repo.withdraw(a,id.toLowerCase())?ok({withdrawn:true}):err('not_found',404);
   return err('not_found',404);
  }catch{return err('internal_error',500);}
 };
}
