import {privateApi} from '../../auth/privateApi.ts';
export const worldsEnabled=import.meta.env.VITE_EVOLVE_WORLDS_ENABLED==='true';
export const worldId=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export type Visibility='public'|'private';
export type World={id:string;name:string;summary:string;visibility:Visibility;role:'owner'|'member'|'visitor';createdAt:string};
export type Application={id:string;state:'pending'|'active'|'declined'|'revoked';createdAt:string};
export type Review=Application&{note:string};
export type Page<T>={items:T[];nextCursor:string|null};
const root='/api/v1/worlds';
function send<T>(path:string,user:string,signal:AbortSignal,method='GET',payload?:unknown){
 return privateApi<T>(root+path,user,{signal,method,...(payload===undefined?{}:{body:JSON.stringify(payload)})});
}
const idPath=(id:string)=>'/'+encodeURIComponent(id);
const page=(path:string,cursor:string|null)=>cursor?path+'?'+new URLSearchParams({cursor}):path;
export const worldsApi={
 list:(u:string,s:AbortSignal,view:'catalog'|'mine',c:string|null=null)=>send<Page<World>>(page('/'+view,c),u,s),
 applications:(u:string,s:AbortSignal,c:string|null=null)=>send<Page<Application>>(page('/applications',c),u,s),
 get:(u:string,s:AbortSignal,id:string)=>send<World>(idPath(id),u,s),
 create:(u:string,s:AbortSignal,p:{name:string;summary:string;visibility:Visibility})=>send<World>('',u,s,'POST',p),
 redeem:(u:string,s:AbortSignal,code:string,note:string)=>send<Application>('/redeem',u,s,'POST',{code,note}),
 request:(u:string,s:AbortSignal,id:string,note:string)=>send<Application>(idPath(id)+'/request',u,s,'POST',{note}),
 invite:(u:string,s:AbortSignal,id:string)=>send<{code:string;expiresAt:string}>(idPath(id)+'/invite',u,s,'POST'),
 revokeInvite:(u:string,s:AbortSignal,id:string)=>send<{revoked:true}>(idPath(id)+'/invite',u,s,'DELETE'),
 requests:(u:string,s:AbortSignal,id:string,c:string|null=null)=>send<Page<Review>>(page(idPath(id)+'/requests',c),u,s),
 decide:(u:string,s:AbortSignal,id:string,m:string,action:'approve'|'decline'|'revoke')=>send<Application>(idPath(id)+'/requests/'+encodeURIComponent(m),u,s,'POST',{action}),
};
