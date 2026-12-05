import {privateApi} from '../../auth/privateApi.ts';

export const driftEnabled=import.meta.env.VITE_EVOLVE_DRIFT_ENABLED==='true';
export type DriftSession={alias:string;expiresAt:string};
export type DriftMessage={id:string;alias:string;body:string;isMine:boolean;createdAt:string;expiresAt:string};

function request<T>(user:string,signal:AbortSignal,part:'session'|'messages',method='GET',value?:unknown){
 return privateApi<T>('/api/v1/drift/'+part,user,{signal,method,...(value===undefined?{}:{body:JSON.stringify(value)})});
}
export const driftApi={
 session:(user:string,signal:AbortSignal)=>request<DriftSession|null>(user,signal,'session'),
 nickname:(user:string,signal:AbortSignal,alias:string,editing:boolean)=>request<DriftSession>(user,signal,'session',editing?'PATCH':'POST',{alias}),
 leave:(user:string,signal:AbortSignal)=>request<{left:true}>(user,signal,'session','DELETE'),
 messages:(user:string,signal:AbortSignal)=>request<DriftMessage[]>(user,signal,'messages'),
 send:(user:string,signal:AbortSignal,body:string,nonce:string)=>request<DriftMessage>(user,signal,'messages','POST',{body,nonce}),
};
