import {privateApi} from '../../auth/privateApi.ts';
export const linkEnabled=import.meta.env.VITE_EVOLVE_LINK_ENABLED==='true';
export const linkId=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export type Thread={id:string;state:'pending'|'accepted'|'declined';incoming:boolean;createdAt:string;updatedAt:string};
export type Message={id:string;body:string;isMine:boolean;createdAt:string};
type Page<T>={items:T[];nextCursor:string|null};
const root='/api/v1/link';
const target=(id:string)=>'/threads/'+encodeURIComponent(id);
const page=(path:string,cursor:string|null)=>cursor?path+'?'+new URLSearchParams({cursor}):path;
const request=<T>(path:string,user:string,signal:AbortSignal,method='GET',data?:unknown)=>privateApi<T>(root+path,user,{signal,method,...(data===undefined?{}:{body:JSON.stringify(data)})});
export const linkApi={
 reference:(user:string,signal:AbortSignal,method='GET')=>request<{reference:string|null}>('/reference',user,signal,method),
 list:(user:string,signal:AbortSignal,cursor:string|null)=>request<Page<Thread>>(page('/threads',cursor),user,signal),
 start:(user:string,signal:AbortSignal,reference:string)=>request<Thread>('/threads',user,signal,'POST',{reference}),
 thread:(user:string,signal:AbortSignal,id:string)=>request<Thread>(target(id),user,signal),
 decide:(user:string,signal:AbortSignal,id:string,accept:boolean)=>request<Thread>(target(id)+'/decision',user,signal,'POST',{accept}),
 messages:(user:string,signal:AbortSignal,id:string,cursor:string|null)=>request<Page<Message>>(page(target(id)+'/messages',cursor),user,signal),
 send:(user:string,signal:AbortSignal,id:string,body:string,nonce:string)=>request<Message>(target(id)+'/messages',user,signal,'POST',{body,nonce}),
 blocks:(user:string,signal:AbortSignal,cursor:string|null)=>request<Page<{id:string;createdAt:string}>>(page('/blocks',cursor),user,signal),
 unblock:(user:string,signal:AbortSignal,id:string)=>request<{blocked:false}>(target(id)+'/unblock',user,signal,'POST'),
 block:(user:string,signal:AbortSignal,id:string)=>request<{blocked:true}>(target(id)+'/block',user,signal,'POST'),
};
