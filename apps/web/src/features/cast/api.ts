import {privateApi} from '../../auth/privateApi.ts';

export const castEnabled=import.meta.env.VITE_EVOLVE_CAST_ENABLED==='true';
export type FloatingBottle={id:string;expiresAt:string};
export type CastReceipt=FloatingBottle&{createdAt:string};
export type Pickup={
 id:string;expiresAt:string;peerAlias:string;
 firstMessage:{id:string;body:string;createdAt:string;isMine:boolean};
};

function request<T>(path:string,user:string,signal:AbortSignal,method='GET',payload?:unknown){
 return privateApi<T>('/api/v1/cast/'+path,user,{method,signal,...(payload===undefined?{}:{body:JSON.stringify(payload)})});
}
export const castApi={
 floating:(user:string,signal:AbortSignal)=>request<FloatingBottle[]>('bottles',user,signal),
 launch:(user:string,signal:AbortSignal,body:string,nonce:string)=>request<CastReceipt>('bottles',user,signal,'POST',{body,nonce}),
 pickUp:(user:string,signal:AbortSignal,id:string)=>request<Pickup>('bottles/'+encodeURIComponent(id)+'/pickup',user,signal,'POST'),
};
