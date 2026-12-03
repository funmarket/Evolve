import type {KeyObject} from 'node:crypto';
import {verifyCertificate} from '../domain/originCertificate.ts';
import {shareActions,type OriginShares} from '../infrastructure/pgOriginShares.ts';
import type {ResolveVerifiedActor} from '../../identity/verifiedActor.ts';
import type {OriginService} from '../application/originRegistration.ts';

const idPattern='[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const uuid=new RegExp('^'+idPattern+'$','i');
const projectShares=new RegExp('^/api/v1/origin/('+idPattern+')/shares$','i');
const singleShare=new RegExp('^/api/v1/origin/shares/('+idPattern+')/(transition|verify|audit)$','i');
const projectPattern=/^\/api\/v1\/origin\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i;
const noStore={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
function data(value:unknown,status=200){return Response.json({data:value},{status,headers:noStore});}
function error(status:number,code:string,headers:Record<string,string>={}){
  return Response.json({error:{code}},{status,headers:{...noStore,...headers}});
}

function version(value:unknown,min:number){
  return typeof value==='number'&&Number.isInteger(value)&&value>=min&&value<2147483647?value:null;
}

async function payload(request:Request){
  if(!request.body)return null;
  const reader=request.body.getReader();
  const buf=new Uint8Array(1024);
  let offset=0;
  try{
    for(;;){
      const r=await reader.read();
      if(r.done)break;
      if(offset+r.value.length>buf.length){void reader.cancel().catch(()=>undefined);return null;}
      buf.set(r.value,offset);offset+=r.value.length;
    }
    const value:unknown=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,offset)));
    if(!value||typeof value!=='object'||Array.isArray(value))return null;
    const body=value as Record<string,unknown>;
    return body;
  }catch{return null;}
  finally{reader.releaseLock();}
}

export function makeOriginHandler(service:OriginService|null,resolveActor:ResolveVerifiedActor,shares?:OriginShares, trustedKeys:ReadonlyMap<string,KeyObject>=new Map()){
  return async (request:Request):Promise<Response>=>{
    const url=new URL(request.url), route=projectPattern.exec(url.pathname);
    const owner=projectShares.exec(url.pathname), review=singleShare.exec(url.pathname);
    const inbox=url.pathname==='/api/v1/origin/inbox';
    const key=/^\/api\/v1\/origin\/keys\/([0-9a-f]{64})$/.exec(url.pathname);
    if(!route&&!owner&&!review&&!inbox&&!key)return error(404,'not_found');
    try{
      if(key && request.method==='GET' && !url.search){
        const publicKey=trustedKeys.get(key[1]!);
        const der=publicKey?.export({type:'spki',format:'der'});
        return der?data({id:key[1],algorithm:'Ed25519',spki:der.toString('base64')}):error(404,'not_found');
      }
      const actor=await resolveActor(request);
      if(!actor)return error(401,'authentication_required');
      if(!service)return error(503,'origin_unavailable');
      if(request.method==='POST'&&request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()!=='application/json')
        return error(415,'unsupported_media_type');
      if(!route){
        if(!shares||url.search)return error(shares?400:503,shares?'invalid_query':'origin_unavailable');
        if(inbox&&request.method==='GET')return data({accountRef:actor.accountId,items:await shares.inbox(actor)});
        if(owner){
          const id=owner[1]!;
          if(await service.list(actor,id,null)===null)return error(404,'not_found');
          if(request.method==='GET')return data(await shares.byProject(actor,id));
          if(request.method==='POST'){
            const body=await payload(request);
            if(!body||Object.keys(body).some(k=>!['certificateId','recipientAccountId','allowFunding'].includes(k))||(body.allowFunding!==undefined&&typeof body.allowFunding!=='boolean')||typeof body.certificateId!=='string'||!uuid.test(body.certificateId)||
               typeof body.recipientAccountId!=='string'||!uuid.test(body.recipientAccountId))return error(400,'invalid_grant');
            const share=await shares.offer(actor,id,body.certificateId,body.recipientAccountId,body.allowFunding===true);
            return share?data(share,201):error(404,'not_found');
          }
        }
        if(review){
          const id=review[1]!, verb=review[2];
          if(verb==='verify'&&request.method==='GET'){
            const receipt=await shares.verify(actor,id);
            if(!receipt)return error(404,'not_found');
            const key=trustedKeys.get(receipt.keyId);
            return key&&verifyCertificate(receipt,key)?data(receipt):error(503,'verification_unavailable');
          }
          if(verb==='audit'&&request.method==='GET'){
            const result=await shares.audit(actor,id);
            return result.length?data(result):error(404,'not_found');
          }
          if(verb==='transition'&&request.method==='POST'){
            const body=await payload(request);
            const action=shareActions.find(a=>a===body?.action);
            if(!action||Object.keys(body??{}).length!==1)return error(400,'invalid_transition');
            const result=await shares.transition(actor,id,action);
            return result?data(result):error(404,'not_found');
          }
        }
        return error(405,'method_not_allowed');
      }
      const project=route[1]!;
      if(request.method==='GET'){
        const before=url.searchParams.get('before');
        if([...url.searchParams.keys()].some(k=>k!=='before')||url.searchParams.getAll('before').length>1||
          (before!==null&&(!/^[1-9][0-9]{0,9}$/.test(before)||version(Number(before),1)===null)))return error(400,'invalid_query');
        const receipts=await service.list(actor,project,before===null?null:Number(before));
        return receipts?data(receipts):error(404,'not_found');
      }
      if(request.method==='POST'){
        if(url.search)return error(400,'invalid_query');
        const input=await payload(request);
        const expectedVersion=version(input?.expectedVersion,0);
        if(!input||Object.keys(input).length!==2||typeof input.fingerprint!=='string'||
          !/^[0-9a-f]{64}$/.test(input.fingerprint)||expectedVersion===null)return error(400,'invalid_evidence');
        const result=await service.register(actor,project,{fingerprint:input.fingerprint,expectedVersion});
        if(!result)return error(404,'not_found');
        return result.kind==='conflict'?error(409,'stale_evidence_version'):data(result.certificate,201);
      }
      return error(405,'method_not_allowed',{Allow:'GET, POST'});
    }catch{return error(500,'internal_error');}
  };
}
