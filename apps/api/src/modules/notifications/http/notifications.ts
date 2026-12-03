import type {ResolveVerifiedActor} from '../../identity/verifiedActor.ts';
import type {NotificationCursor,NotificationsService} from '../application/notifications.ts';
const base='/api/v1/notifications';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const timestamp=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff'};
const ok=(data:unknown)=>Response.json({data},{headers});
const fail=(code:string,status:number)=>Response.json({error:{code}},{status,headers});
const absent=()=>fail('not_found',404);
const limit=25;
function cursor(url:URL):NotificationCursor|null|false{
 const pairs=[...url.searchParams];if(!pairs.length)return null;
 if(pairs.length!==1||pairs[0]?.[0]!=='cursor')return false;
 const [time,id,extra]=pairs[0][1].split('~');
 if(!time||!id||extra!==undefined||!timestamp.test(time)||!uuid.test(id))return false;
 const instant=new Date(time);
 return Number.isFinite(instant.getTime())&&instant.toISOString()===time?{time,id:id.toLowerCase()}:false;
}
const iso=(x:string)=>new Date(x).toISOString();
type Row={id:string;kind:'link_request'|'link_accepted'|'link_message';createdAt:string;readAt:string|null;destination:{kind:'link';id:string}};
function page(raw:unknown){
 if(!Array.isArray(raw))return absent();
 const items=(raw as Row[]).slice(0,limit).map(n=>({
  id:n.id,kind:n.kind,createdAt:iso(n.createdAt),readAt:n.readAt?iso(n.readAt):null,
  destination:{kind:'link',id:n.destination.id},
 }));
 const last=items.at(-1);
 return ok({items,nextCursor:raw.length>limit&&last?`${last.createdAt}~${last.id}`:null});
}
export function makeNotificationsHandler(repo:NotificationsService|null,resolve:ResolveVerifiedActor){
 return async(req:Request)=>{
  const url=new URL(req.url);
  if(url.pathname!==base&&!url.pathname.startsWith(base+'/'))return absent();
  try{
   const actor=await resolve(req);
   if(!actor)return fail('authentication_required',401);
   if(!repo)return fail('notifications_unavailable',503);
   const a=actor.accountId,m=req.method;
   if(url.pathname===base&&m==='GET'){
    const c=cursor(url);
    return c===false?fail('invalid_cursor',400):page(await repo.read(a,'list',c));
   }
   if(url.pathname===base+'/count'&&m==='GET'&&!url.search){
    const result=await repo.read(a,'count');
    return result?ok(result):absent();
   }
   const [id,action,extra]=url.pathname.slice(base.length+1).split('/');
   if(id&&uuid.test(id)&&action==='read'&&extra===undefined&&m==='POST'&&!url.search&&!req.body){
    const result=await repo.markRead(a,id.toLowerCase()) as {readAt:string}|null;
    return result?ok({readAt:iso(result.readAt)}):absent();
   }
   return absent();
  }catch{return fail('internal_error',500);}
 };
}
