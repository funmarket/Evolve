import type {ResolveVerifiedActor} from '../../identity/verifiedActor.ts';
import type {RegistryEvidence,RepresentationProof,VerificationRepository} from '../application/verification.ts';
const base='/api/v1/organizations/verification',uuid=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const heads={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const ok=(data:unknown,status=200)=>Response.json({data},{status,headers:heads});
const err=(code:string,status:number)=>Response.json({error:{code}},{status,headers:heads});
const strict=(x:Record<string,unknown>,keys:string[])=>Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
function short(value:unknown,min:number,max:number){
 if(typeof value!=='string'||/[\u0000-\u001f\u007f]/u.test(value))return null;
 const x=value.trim(),n=[...x].length;return n>=min&&n<=max?x:null;
}
async function body(req:Request):Promise<Record<string,unknown>|null>{
 if(!req.body||req.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()!=='application/json')return null;
 const r=req.body.getReader(),buf=new Uint8Array(3000);let p=0;
 try{
  for(;;){const c=await r.read();if(c.done)break;if(p+c.value.length>buf.length){void r.cancel().catch(()=>{});return null;}buf.set(c.value,p);p+=c.value.length;}
  const x:unknown=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,p)));
  return x&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:null;
 }catch{return null;}finally{r.releaseLock();}
}
function evidence(x:Record<string,unknown>):RegistryEvidence|null{
 const jurisdiction=short(x.jurisdiction,2,2)?.toUpperCase(),reference=short(x.registryReference,2,100),candidate=short(x.registryUrl,8,500);
 if(!strict(x,['companyId','jurisdiction','registryReference','registryUrl'])||typeof x.companyId!=='string'||!uuid.test(x.companyId)||
    !jurisdiction||!/^[A-Z]{2}$/.test(jurisdiction)||!reference||!candidate)return null;
 try{
  const u=new URL(candidate);
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||!u.hostname.includes('.')||u.href.length>500||
    !/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(u.hostname))return null;
  return {companyId:x.companyId.toLowerCase(),jurisdiction,registryReference:reference,registryUrl:u.href};
 }catch{return null;}
}
export function makeVerificationHandler(repository:VerificationRepository|null,resolve:ResolveVerifiedActor){
 return async(req:Request)=>{
  const u=new URL(req.url),m=req.method;
  if((u.pathname!==base&&!u.pathname.startsWith(base+'/'))||u.search)return err('not_found',404);
  const path=u.pathname.slice(base.length);
  try{
   const actor=await resolve(req);if(!actor)return err('authentication_required',401);
   if(!repository)return err('verification_unavailable',503);
   const a=actor.accountId;
   if(!path&&m==='GET')return ok(await repository.overview(a));
   if(!path&&m==='POST'){
    const raw=await body(req),value=raw&&evidence(raw);if(!value)return err('invalid_input',400);
    const result=await repository.submit(a,value);return result?ok(result,201):err('not_found',404);
   }
   if(path==='/review'&&m==='GET'){
    const rows=await repository.reviewQueue(a);return rows?ok(rows):err('not_found',404);
   }
   const id=path.startsWith('/review/')?path.slice(8):'';
   if(m==='PATCH'&&uuid.test(id)){
    const raw=await body(req),reason=raw&&short(raw.reason,8,500);
    if(!raw||!reason||(raw.action!=='approve'&&raw.action!=='reject'&&raw.action!=='revoke'))return err('invalid_input',400);
    let authority:RepresentationProof|null=null;
    if(raw.action==='approve'){
     const ref=short(raw.authorityReference,12,300);
     if(!strict(raw,['action','reason','authorityMethod','authorityReference'])||!ref||
      (raw.authorityMethod!=='official_company_contact'&&raw.authorityMethod!=='independent_official_domain'))return err('invalid_input',400);
     authority={method:raw.authorityMethod,reference:ref};
    }else if(!strict(raw,['action','reason']))return err('invalid_input',400);
    return await repository.decide(a,id.toLowerCase(),raw.action,reason,authority)?ok({applied:true}):err('not_found',404);
   }
   return err('not_found',404);
  }catch{return err('internal_error',500);}
 };
}
