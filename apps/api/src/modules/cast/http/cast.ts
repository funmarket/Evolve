import type {ResolveVerifiedActor} from '../../identity/verifiedActor.ts';
import type {CastPool} from '../application/pool.ts';

const root='/api/v1/cast';
const idPattern=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff'};
const ok=(data:unknown,status=200)=>Response.json({data},{status,headers});
const error=(code:string,status:number)=>Response.json({error:{code}},{status,headers});
const absent=()=>error('not_found',404);
const invalid=()=>error('invalid_input',400);

async function launchInput(req:Request){
 if(req.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()!=='application/json')return null;
 // Shared HTTP server bounds the request body.
 try{
  const value=await req.json();
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==2||
   typeof value.nonce!=='string'||!idPattern.test(value.nonce)||typeof value.body!=='string')return null;
  const body=value.body.replace(/\r\n?/g,'\n').trim();
  return body&&[...body].length<=240&&!/[\x00-\x08\x0B-\x1F\x7F-\x9F\uD800-\uDFFF]/u.test(body)
   ? {body,nonce:value.nonce.toLowerCase()}:null;
 }catch{return null;}
}

export function makeCastHandler(pool:CastPool|null,resolve:ResolveVerifiedActor){
 return async(req:Request)=>{
  try{
   const {pathname,search}=new URL(req.url);
   if(!pool||search||!pathname.startsWith(root+'/'))return absent();
   const actor=await resolve(req);
   if(!actor)return error('authentication_required',401);
   const path=pathname.slice(root.length),a=actor.accountId;
   if(path==='/bottles'&&req.method==='GET'){
    const rows=await pool.floating(a);
    return rows?ok(rows):absent();
   }
   if(path==='/availability'&&req.method==='GET'){
    const status=await pool.availability(a);
    return status?ok(status):absent();
   }
   if(path==='/bottles'&&req.method==='POST'){
    const input=await launchInput(req);
    if(!input)return invalid();
    const result=await pool.launch(a,input.body,input.nonce);
    if(!result)return absent();
    if('conflict' in result)return error('cast_retry_conflict',409);
    if('limit' in result)return error('rate_limited',429);
    return ok(result,201);
   }
   const [empty,bottles,id,action,extra]=path.split('/');
   if(empty===''&&bottles==='bottles'&&id&&idPattern.test(id)&&action==='pickup'&&extra===undefined&&req.method==='POST'&&!req.body){
    const chat=await pool.pickUp(a,id.toLowerCase());
    return chat?ok(chat):absent();
   }
   return absent();
  }catch{return error('internal_error',500);}
 };
}
