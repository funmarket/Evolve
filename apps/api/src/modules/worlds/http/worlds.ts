import type {ResolveVerifiedActor} from '../../identity/verifiedActor.ts';
import type {WorldsService} from '../application/worlds.ts';
import {json,pageCursor,text,worldId} from './input.ts';
const base='/api/v1/worlds';
const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff'};
const ok=(data:unknown,status=200)=>Response.json({data},{headers,status});
const fail=(code:string,status:number)=>Response.json({error:{code}},{status,headers});
const absent=()=>fail('not_found',404);
const invalid=()=>fail('invalid_input',400);
function shape(row:Record<string,unknown>){
 return {...row,...Object.fromEntries(['createdAt','expiresAt'].flatMap(key=>typeof row[key]==='string'?[[key,new Date(row[key]).toISOString()]]:[]))};
}
function one(raw:unknown,status=200){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return absent();
 if('limit' in raw)return fail('rate_limited',429);
 return ok(shape(raw as Record<string,unknown>),status);
}
function many(raw:unknown){
 if(!Array.isArray(raw))return absent();
 const items=raw.slice(0,25).map(shape),last=items.at(-1);
 return ok({items,nextCursor:raw.length>25&&last?`${last.createdAt}~${last.id}`:null});
}
export function makeWorldsHandler(repo:WorldsService|null,resolve:ResolveVerifiedActor){
 return async(req:Request)=>{
  const url=new URL(req.url);
  if(url.pathname!==base&&!url.pathname.startsWith(base+'/'))return absent();
  try{
   const actor=await resolve(req);
   if(!actor)return fail('authentication_required',401);
   if(!repo)return fail('worlds_unavailable',503);
   const a=actor.accountId,m=req.method;
   if(url.pathname===base&&m==='POST'&&!url.search){
    const row=await json(req,['name','summary','visibility']);
    const name=text(row?.name,80),summary=text(row?.summary,600,true),v=row?.visibility;
    return name&&!name.includes('\n')&&summary!==null&&(v==='private'||v==='public')
     ?one(await repo.create(a,name,summary,v),201):invalid();
   }
   const [key,path,member,extra]=url.pathname.slice(base.length+1).split('/');
   if(!key||extra!==undefined)return absent();
   if(m==='GET'&&path===undefined&&(key==='catalog'||key==='mine'||key==='applications')){
    const c=pageCursor(url);return c===false?invalid():many(await repo.read(a,key,undefined,c));
   }
   if(m==='POST'&&key==='redeem'&&path===undefined&&!url.search){
    const row=await json(req,['code','note']),note=text(row?.note,160,true);
    return typeof row?.code==='string'&&worldId.test(row.code)&&note!==null
     ?one(await repo.request(a,null,row.code.toLowerCase(),note),201):invalid();
   }
   if(!worldId.test(key))return absent();
   const w=key.toLowerCase();
   if(m==='GET'&&path===undefined&&!url.search)return one(await repo.read(a,'world',w));
   if(m==='GET'&&path==='requests'&&member===undefined){
    const c=pageCursor(url);return c===false?invalid():many(await repo.read(a,'requests',w,c));
   }
   if(url.search)return absent();
   if(path==='invite'&&member===undefined&&!req.body&&(m==='POST'||m==='DELETE'))return one(await repo.manageInvite(a,w,m==='POST'));
   if(path==='request'&&m==='POST'&&member===undefined){
    const row=await json(req,['note']),note=text(row?.note,160,true);
    return note===null?invalid():one(await repo.request(a,w,null,note),201);
   }
   if(path==='requests'&&m==='POST'&&member&&worldId.test(member)){
    const row=await json(req,['action']),decision=row?.action;
    return decision==='approve'||decision==='decline'||decision==='revoke'
     ?one(await repo.decide(a,w,member.toLowerCase(),decision)):invalid();
   }
   return absent();
  }catch{return fail('internal_error',500);}
 };
}
