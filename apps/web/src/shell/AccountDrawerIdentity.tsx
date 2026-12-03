import {useEffect,useState} from 'react';
import {privateApi} from '../auth/privateApi.ts';
import {AccountAvatar} from './AccountAvatar.tsx';

export function AccountDrawerIdentity({user,src,account,profile,guest}:{
 user:string|null;src:string|null;account:string;profile:string;guest:string;
}){
 const [saved,setSaved]=useState<{user:string;displayName:string}|null>(null);
 useEffect(()=>{
  if(!user)return;
  const controller=new AbortController();
  void privateApi<{displayName:string}|null>('/api/v1/passport/profile',user,{signal:controller.signal})
   .then(value=>{if(!controller.signal.aborted)setSaved(value?.displayName?{user,displayName:value.displayName}:null);})
   .catch(()=>{if(!controller.signal.aborted)setSaved(null);});
  return ()=>controller.abort();
 },[user]);
 return <div className="drawer-identity">
  <span className="avatar"><AccountAvatar src={src}/></span>
  <div><strong dir="auto">{saved?.user===user?saved.displayName:account}</strong><p>{user?profile:guest}</p></div>
 </div>;
}
