import type {ResolveVerifiedActor} from '../../identity/verifiedActor.ts';
import type {PassportService} from '../application/credit.ts';
import {parseProfessionalDetails} from '../domain/professionalDetails.ts';
import type {PassportDetailsRepository} from '../application/details.ts';

const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const root='/api/v1/passport';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const ok=(data:unknown,status=200)=>Response.json({data},{headers,status});
const fail=(status:number,code:string)=>Response.json({error:{code}},{status,headers});
function clean(value:unknown,max:number,empty=false){
 if(typeof value!=='string')return null;
 const s=value.trim();return (empty||s)&&[...s].length<=max&&!/[\u0000-\u001f\u007f]/u.test(s)?s:null;
}
async function body(request:Request,limit=4096):Promise<Record<string,unknown>|null>{
 if(!request.body||request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()!=='application/json')return null;
 const reader=request.body.getReader();const all=new Uint8Array(limit);let pos=0;
 try{
  for(;;){
   const r=await reader.read();
   if(r.done)break;
   if(pos+r.value.length>limit){void reader.cancel().catch(()=>undefined);return null;}
   all.set(r.value,pos);pos+=r.value.length;
  }
  const x:unknown=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(all.subarray(0,pos)));
  return x&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:null;
 }catch{return null;}
 finally{reader.releaseLock();}
}
function fields(value:Record<string,unknown>,keys:string[]){
 return Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
}
export function makePassportHandler(service:PassportService|null,resolve:ResolveVerifiedActor,details:PassportDetailsRepository|null=null){
 return async(request:Request):Promise<Response>=>{
  const url=new URL(request.url), path=url.pathname;
  if(![root,root+'/profile',root+'/details',root+'/credits',root+'/withdraw',root+'/contact'].includes(path))return fail(404,'not_found');
  try{
   const actor=await resolve(request);
   if(!actor)return fail(401,'authentication_required');
   if(!service)return fail(503,'passport_unavailable');
   if(url.search)return fail(400,'invalid_query');
   if(request.method==='GET'&&path===root+'/profile')return ok(await service.profile(actor));
   if(path===root+'/details'){
    if(!details)return fail(503,'professional_details_unavailable');
    if(request.method==='GET')return ok(await details.read(actor));
    if(request.method!=='POST')return fail(405,'method_not_allowed');
    const value=await body(request,8192),input=value&&parseProfessionalDetails(value);
    if(!input)return fail(400,'invalid_input');
    const saved=await details.save(actor,input);
    return saved?ok(saved):fail(404,'passport_profile_required');
   }
   if(request.method==='GET'&&path===root){
    const [profile,shared,received,inquiries]=await Promise.all([service.profile(actor),service.own(actor),service.inbox(actor),service.inquiries(actor)]);
    return ok({profile,shared,received,inquiries});
   }
   if(request.method!=='POST'||path===root)return fail(405,'method_not_allowed');
   const value=await body(request);
   if(!value)return fail(400,'invalid_input');
   if(path===root+'/profile'){
    const displayName=clean(value.displayName,80),headline=clean(value.headline,140,true);
    if(!fields(value,['displayName','headline'])||!displayName||headline===null)return fail(400,'invalid_input');
    return ok(await service.saveProfile(actor,{displayName,headline}));
   }
   if(path===root+'/credits'){
    const role=clean(value.role,80),statement=clean(value.statement,400);
    if(!fields(value,['project','recipient','role','statement','allowHiring','consent'])||!role||!statement||
       typeof value.project!=='string'||!uuid.test(value.project)||typeof value.recipient!=='string'||!uuid.test(value.recipient)||
       typeof value.allowHiring!=='boolean'||value.consent!==true)return fail(400,'consent_required');
    const result=await service.share(actor,{project:value.project,recipient:value.recipient,role,statement,allowHiring:value.allowHiring,consent:true});
    return result?ok(result,201):fail(404,'not_found');
   }
   if(typeof value.credit!=='string'||!uuid.test(value.credit))return fail(400,'invalid_input');
   if(path===root+'/withdraw'&&fields(value,['credit']))return await service.withdraw(actor,value.credit)?ok({withdrawn:true}):fail(404,'not_found');
   const note=clean(value.note,800);
   if(path!==root+'/contact'||!note||!fields(value,['credit','note']))return fail(400,'invalid_input');
   const contact=await service.contact(actor,value.credit,note);
   return contact?ok(contact,201):fail(404,'not_found');
  }catch{return fail(500,'internal_error');}
 };
}
