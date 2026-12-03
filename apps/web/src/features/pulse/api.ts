import {privateApi} from '../../auth/privateApi.ts';
export const pulseEnabled=import.meta.env.VITE_EVOLVE_PULSE_ENABLED==='true';
export const pulsePostId=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export type PulsePost={id:string;body:string;createdAt:string;isMine:boolean;reactionCount:number;commentCount:number;reacted:boolean;bookmarked:boolean};
export type PulseComment={id:string;body:string;createdAt:string;isMine:boolean};
type Page<T>={items:T[];nextCursor:string|null};
const root='/api/v1/pulse/posts';
const page=(path:string,cursor:string|null)=>path+(cursor?'?'+new URLSearchParams({cursor}):'');
const path=(id:string)=>root+'/'+encodeURIComponent(id);
const payload=(body:string)=>({body:JSON.stringify({body}),method:'POST'});
export const pulseApi={
 list:(user:string,signal:AbortSignal,cursor:string|null=null)=>privateApi<Page<PulsePost>>(page(root,cursor),user,{signal}),
 get:(user:string,id:string,signal:AbortSignal)=>privateApi<PulsePost>(path(id),user,{signal}),
 post:(user:string,body:string,signal:AbortSignal)=>privateApi<PulsePost>(root,user,{...payload(body),signal}),
 remove:(user:string,id:string,signal:AbortSignal)=>privateApi<{deleted:true}>(path(id),user,{method:'DELETE',signal}),
 toggle:(user:string,id:string,kind:'reaction'|'bookmark',enable:boolean,signal:AbortSignal)=>privateApi<PulsePost>(path(id)+'/'+kind,user,{method:enable?'POST':'DELETE',signal}),
 comments:(user:string,id:string,signal:AbortSignal,cursor:string|null=null)=>privateApi<Page<PulseComment>>(page(path(id)+'/comments',cursor),user,{signal}),
 comment:(user:string,id:string,body:string,signal:AbortSignal)=>privateApi<PulseComment>(path(id)+'/comments',user,{...payload(body),signal}),
 removeComment:(user:string,id:string,commentId:string,signal:AbortSignal)=>privateApi<{deleted:true}>(path(id)+'/comments/'+encodeURIComponent(commentId),user,{method:'DELETE',signal}),
};
