import type {ResolveVerifiedActor} from '../../identity/verifiedActor.ts';
import type {FundingInquiries} from '../infrastructure/fundingInquiries.ts';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const ok=(data:unknown,status=200)=>Response.json({data},{status,headers});
const fail=(status:number,code:string)=>Response.json({error:{code}},{status,headers});
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export function makeFundingHandler(service:FundingInquiries|null,resolve:ResolveVerifiedActor){
 return async(request:Request)=>{
  const url=new URL(request.url);
  if(url.pathname!=='/api/v1/funding-inquiries'||url.search)return fail(404,'not_found');
  try{
   const actor=await resolve(request);
   if(!actor)return fail(401,'authentication_required');
   if(!service)return fail(503,'funding_inquiries_unavailable');
   if(request.method==='GET')return ok(await service.list(actor));
   if(request.method!=='POST')return fail(405,'method_not_allowed');
   if(request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()!=='application/json')return fail(415,'unsupported_media_type');
   // The server-wide HTTP boundary enforces an 8 KiB streaming limit.
   const raw=await request.text();
   let input:unknown;
   try{if(new TextEncoder().encode(raw).length>4096)return fail(413,'body_too_large');input=JSON.parse(raw);}
   catch{return fail(400,'invalid_input');}
   if(!input||typeof input!=='object'||Array.isArray(input))return fail(400,'invalid_input');
   const data=input as Record<string,unknown>, note=typeof data.note==='string'?data.note.trim():'';
   if(Object.keys(data).length!==2||typeof data.share!=='string'||!uuid.test(data.share)||!note||
     [...note].length>800||/[\u0000-\u001f\u007f]/u.test(note))return fail(400,'invalid_input');
   const result=await service.submit(actor,data.share,note);
   return result?ok(result,201):fail(404,'not_found');
  }catch{return fail(500,'internal_error');}
 };
}
