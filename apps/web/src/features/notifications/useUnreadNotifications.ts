import {useEffect,useState} from 'react';
import type {WebSession} from '../../auth/useWebSession.ts';
import {notificationsApi,notificationsEnabled} from './api.ts';

const intervalMs=20_000;
export function useUnreadNotifications(session:WebSession,revision:number,path:string){
 const user=session.state==='signedIn'?session.session.user.id:null;
 const [value,setValue]=useState<{user:string;count:number}|null>(null);
 useEffect(()=>{
  setValue(null);
  if(!notificationsEnabled||!user)return;
  const actor=user;
  let active:AbortController|null=null;
  function refresh(){
   if(document.visibilityState!=='visible')return;
   active?.abort();
   const ctl=new AbortController();
   active=ctl;
   void notificationsApi.count(actor,ctl.signal).then(r=>{
    if(!ctl.signal.aborted)setValue({user:actor,count:r.unread});
   }).catch(()=>{if(!ctl.signal.aborted)setValue(null);});
  }
  refresh();
  const timer=window.setInterval(refresh,intervalMs);
  document.addEventListener('visibilitychange',refresh);
  return ()=>{active?.abort();window.clearInterval(timer);document.removeEventListener('visibilitychange',refresh);};
 },[user,revision,path]);
 return value?.user===user?value?.count??0:0;
}
