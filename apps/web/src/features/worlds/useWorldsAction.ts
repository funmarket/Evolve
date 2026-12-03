import {useEffect,useRef,useState} from 'react';
import {PrivateApiError} from '../../auth/privateApi.ts';

export function useWorldsAction(){
 const current=useRef<AbortController|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState<number|null>(null);
 useEffect(()=>()=>{current.current?.abort();current.current=null;},[]);
 function run(work:(signal:AbortSignal)=>Promise<void>,denied?:()=>void){
  if(current.current)return;
  const ctl=new AbortController();current.current=ctl;setBusy(true);setError(null);
  void work(ctl.signal).catch(e=>{
   if(ctl.signal.aborted)return;
   const status=e instanceof PrivateApiError?e.status:500;
   if(status===401||status===404)denied?.();
   setError(status);
  }).finally(()=>{if(current.current===ctl){current.current=null;setBusy(false);}});
 }
 return {run,busy,error};
}
