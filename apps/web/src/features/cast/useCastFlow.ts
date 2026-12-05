import {useCallback,useEffect,useRef,useState} from 'react';
import {PrivateApiError} from '../../auth/privateApi.ts';
import {castApi,type FloatingBottle,type Pickup} from './api.ts';

export function useCastFlow(user:string){
 const [tab,setTab]=useState<'launch'|'floating'>('launch');
 const [bottles,setBottles]=useState<FloatingBottle[]|null>(null);
 const [chat,setChat]=useState<Pickup|null>(null);
 const [busy,setBusy]=useState(false),[readError,setReadError]=useState(false);
 const [notice,setNotice]=useState<'castDone'|'error'|'closed'|null>(null);
 const [retryId,setRetryId]=useState<string|null>(null);
 const [body,setBody]=useState('');
 const nonce=useRef<{body:string;id:string}|null>(null);
 const reading=useRef<AbortController|null>(null),writing=useRef<AbortController|null>(null);

 const refresh=useCallback(async()=>{
  if(writing.current)return;
  reading.current?.abort();
  const r=new AbortController();reading.current=r;
  try{
   const result=await castApi.floating(user,r.signal);
   if(!r.signal.aborted){setBottles(result);setReadError(false);}
  }catch{if(!r.signal.aborted){setReadError(true);setBottles(null);}}
  finally{if(reading.current===r)reading.current=null;}
 },[user]);
 useEffect(()=>{
  if(tab!=='floating')return;
  void refresh();
  const timer=window.setInterval(()=>{if(!document.hidden&&!reading.current)void refresh();},5000);
  return ()=>{clearInterval(timer);reading.current?.abort();};
 },[tab,refresh]);
 useEffect(()=>()=>{writing.current?.abort();},[]);

 async function perform(pending:(signal:AbortSignal)=>Promise<void>){
  if(writing.current)return;
  reading.current?.abort();
  const r=new AbortController();writing.current=r;setBusy(true);setNotice(null);
  try{await pending(r.signal);}
  catch(e){
   if(!r.signal.aborted){
    const gone=e instanceof PrivateApiError&&e.status===404;
    if(gone)setRetryId(null);
    setNotice(gone?'closed':'error');
   }
  }finally{
   if(writing.current===r){writing.current=null;if(!r.signal.aborted)setBusy(false);}
   if(!r.signal.aborted&&tab==='floating')void refresh();
  }
 }

 async function launch(){
  const message=body.trim();
  if(!message||[...message].length>240)return;
  if(nonce.current?.body!==message)nonce.current={body:message,id:crypto.randomUUID()};
  const id=nonce.current.id;
  await perform(async signal=>{
   await castApi.launch(user,signal,message,id);
   if(signal.aborted)return;
   setBody('');nonce.current=null;setNotice('castDone');setTab('floating');
  });
 }

 async function pickUp(id:string){
  await perform(async signal=>{
   setRetryId(id);
   const result=await castApi.pickUp(user,signal,id);
   if(signal.aborted)return;
   setRetryId(null);setChat(result);setBottles(list=>list?.filter(item=>item.id!==id)??null);
  });
 }
 return {tab,setTab,bottles,chat,setChat,busy,notice,retryId,body,setBody,refresh,launch,pickUp,readError};
}
