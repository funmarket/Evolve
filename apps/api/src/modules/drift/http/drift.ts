import type { ResolveVerifiedActor } from '../../identity/verifiedActor.ts';
import type { LinkRoomDelivery } from '../../link/application/roomDelivery.ts';
import type { DriftMembership } from '../application/membership.ts';

const headers = {'cache-control':'private, no-store','x-content-type-options':'nosniff'};
const data = (value:unknown,status=200)=>Response.json({data:value},{status,headers});
const error = (code:string,status:number)=>Response.json({error:{code}},{status,headers});
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const invalid = ()=>error('invalid_input',400);
const absent = ()=>error('not_found',404);

async function body(req:Request, keys:string[]):Promise<Record<string,unknown>|null>{
 if(req.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()!=='application/json')return null;
 // The shared HTTP server enforces the byte limit before constructing this request.
 try {
  const value=await req.json();
  return value && typeof value==='object' && !Array.isArray(value) &&
   Object.keys(value).length===keys.length && keys.every(key=>Object.hasOwn(value,key)) ? value : null;
 } catch {return null;}
}

export function makeDriftHandler(services:{membership:DriftMembership;delivery:LinkRoomDelivery}|null,resolve:ResolveVerifiedActor){
 return async(req:Request)=>{
  try {
   const {pathname,search}=new URL(req.url);
   if(search || !['/api/v1/drift/session','/api/v1/drift/messages'].includes(pathname))return absent();
   if(!services)return absent();
   const actor=await resolve(req);
   if(!actor)return error('authentication_required',401);
   const account=actor.accountId, {membership,delivery}=services;
   if(pathname.endsWith('/session')){
    const method=req.method;
    if(!['GET','POST','PATCH','DELETE'].includes(method))return absent();
    const result=method==='GET'||method==='DELETE'
     ? await membership.execute(account,{kind:method==='GET'?'current':'leave'})
     : await (async()=>{
       const input=await body(req,['alias']);
       if(typeof input?.alias!=='string'||!/^[A-Za-z0-9_]{2,32}$/.test(input.alias.trim()))return {invalidAlias:true} as const;
       return membership.execute(account,{kind:method==='POST'?'join':'rename',alias:input.alias.trim()});
      })();
    if(!result)return method==='GET'?data(null):absent();
    if('invalidAlias' in result)return invalid();
    if('aliasTaken' in result)return error('alias_taken',409);
    if('left' in result)return data(result);
    return data({alias:result.alias,expiresAt:new Date(result.expiresAt).toISOString()});
   }
   if(req.method!=='GET'&&req.method!=='POST')return absent();
   const session=await membership.execute(account,{kind:'current'});
   if(!session||!('roomId' in session))return absent();
   if(req.method==='GET'){
    const rows=await delivery.read(account,session.roomId);
    return rows?data(rows.slice(0,25)):absent();
   }
   const input=await body(req,['body','nonce']);
   const message=typeof input?.body==='string'?input.body.replace(/\r\n?/g,'\n').trim():'';
   if(!message||[...message].length>2000||/[\x00-\x08\x0B-\x1F\x7F-\x9F\uD800-\uDFFF]/u.test(message)
     ||typeof input?.nonce!=='string'||!uuid.test(input.nonce))return invalid();
   const result=await delivery.send(account,session.roomId,message,input.nonce.toLowerCase());
   if(!result)return absent();
   if('conflict' in result)return error('message_retry_conflict',409);
   if('limit' in result)return error('rate_limited',429);
   return data(result,201);
  }catch{return error('internal_error',500);}
 };
}
