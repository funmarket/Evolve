import type {ResolveVerifiedActor} from '../../identity/verifiedActor.ts';
import type {CompanyInput,Organizations} from '../application/companies.ts';
const base='/api/v1/organizations';
const uuid=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const header={'cache-control':'private, no-store','x-content-type-options':'nosniff'};
const ok=(data:unknown,status=200)=>Response.json({data},{status,headers:header});
const err=(code:string,status:number)=>Response.json({error:{code}},{status,headers:header});
const strict=(value:Record<string,unknown>,keys:string[])=>Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
async function read(req:Request):Promise<Record<string,unknown>|null>{
 if(!req.body||req.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()!=='application/json')return null;
 const r=req.body.getReader(),buffer=new Uint8Array(4096);let offset=0;
 try{
  for(;;){const chunk=await r.read();if(chunk.done)break;if(offset+chunk.value.length>buffer.length){void r.cancel().catch(()=>{});return null;}
   buffer.set(chunk.value,offset);offset+=chunk.value.length;}
  const x:unknown=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,offset)));
  return x&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:null;
 }catch{return null;}finally{r.releaseLock();}
}
function profile(x:Record<string,unknown>):CompanyInput|null{
 if(!strict(x,['name','summary'])||typeof x.name!=='string'||typeof x.summary!=='string')return null;
 const name=x.name.trim(),summary=x.summary.trim();
 return name&&[...name].length<=100&&[...summary].length<=500&&!/[\u0000-\u001f\u007f]/u.test(name+summary)?{name,summary}:null;
}
export function makeOrganizationsHandler(org:Organizations|null,resolve:ResolveVerifiedActor){
 return async(req:Request)=>{
  const url=new URL(req.url),path=url.pathname,m=req.method;
  if(path!==base&&!path.startsWith(base+'/'))return err('not_found',404);
  const relative=path.slice(base.length);
  const pair=/^\/(companies|invites)\/([0-9a-f-]+)$/i.exec(relative);
  const id=pair?.[2]?.toLowerCase();
  if(pair&&(!id||!uuid.test(id)))return err('not_found',404);
  try{
   const actor=await resolve(req);
   if(!actor)return err('authentication_required',401);
   if(!org)return err('organizations_unavailable',503);
   if(url.search)return err('invalid_query',400);
   const a=actor.accountId;
   if(!relative&&m==='GET')return ok({accountReference:a,...await org.list(a)});
   if(id&&pair?.[1]==='companies'&&m==='GET'){
    const row=await org.get(a,id);return row?ok(row):err('not_found',404);
   }
   if((relative==='/companies'&&m==='POST')||(id&&pair?.[1]==='companies'&&m==='PATCH')){
    const body=await read(req),value=body&&profile(body);if(!value)return err('invalid_input',400);
    const row=id?await org.update(a,id,value):await org.create(a,value);
    return row?ok(row,id?200:201):err('not_found',404);
   }
   if(relative==='/invites'&&m==='POST'){
    const body=await read(req);
    if(!body||!strict(body,['companyId','recipient'])||typeof body.companyId!=='string'||typeof body.recipient!=='string'||
     !uuid.test(body.companyId)||!uuid.test(body.recipient))return err('invalid_input',400);
    const row=await org.invite(a,body.companyId.toLowerCase(),body.recipient.toLowerCase());
    return row?ok(row,201):err('not_found',404);
   }
   if(id&&pair?.[1]==='invites'&&m==='PATCH'){
    const body=await read(req);
    if(!body||!strict(body,['action'])||(body.action!=='accept'&&body.action!=='decline'&&body.action!=='revoke'))return err('invalid_input',400);
    const row=await org.transition(a,id,body.action);
    return row?ok(row):err('not_found',404);
   }
   return err('not_found',404);
  }catch{return err('internal_error',500);}
 };
}
